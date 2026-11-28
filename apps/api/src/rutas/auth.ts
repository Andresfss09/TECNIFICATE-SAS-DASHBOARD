/**
 * Sesión: iniciar, consultar, cambiar la contraseña y cerrar.
 *
 * El token viaja en una cookie httpOnly (para el navegador: JavaScript no puede
 * leerla) y también en el cuerpo de la respuesta (para clientes como scripts o
 * Postman, que lo envían en Authorization: Bearer).
 */
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { App } from '../app.js';
import { registrar } from '../auditoria/registro.js';
import { esquemaYo, permiso, rol } from '../esquemas/usuarios.js';
import { z } from '../esquemas/zod.js';
import { demasiadosIntentos, invalido, noAutenticado } from '../errores.js';
import {
  abrirSesion,
  buscarPorCorreo,
  cambiarClave,
  cerrarSesion,
  cerrarSesionesDe,
  MAX_INTENTOS,
  MINUTOS_BLOQUEO,
  registrarFallo,
} from '../repos/usuarios.js';
import { senuelo, verificarClave } from '../seguridad/claves.js';
import { PERMISOS, permisosDe, ROLES, type Rol } from '../seguridad/permisos.js';
import { autorDe, errores } from './comun.js';

export const COOKIE_SESION = 'tablero_sesion';

/** Token de la petición: primero Authorization: Bearer, luego query (?token= en SSE), luego cookie. */
export function tokenDe(req: FastifyRequest): string | null {
  const h = req.headers.authorization;
  if (h) {
    const m = /^Bearer\s+([A-Za-z0-9_-]{20,200})\s*$/i.exec(h);
    return m ? m[1]! : null;
  }
  if (req.url.includes('/eventos')) {
    const q = (req.query as { token?: string } | undefined)?.token;
    if (q && /^[A-Za-z0-9_-]{20,200}$/.test(q)) return q;
  }
  return req.cookies?.[COOKIE_SESION] || null;
}

const CREDENCIALES = 'El correo o la contraseña no son correctos.';
const minutos = (ms: number) => Math.max(1, Math.ceil(ms / 60_000));

export function rutasAuth(app: App): void {
  const yo = (u: { rol: Rol }) => permisosDe(u.rol);

  app.post(
    '/auth/sesion',
    {
      schema: {
        tags: ['Sesión'],
        summary: 'Inicia sesión',
        description:
          `Responde con el token y lo deja también en la cookie \`${COOKIE_SESION}\`. La sesión vence tras 8 horas sin uso, y en todo caso a las 24 horas. ` +
          `Tras ${MAX_INTENTOS} contraseñas equivocadas seguidas la cuenta se bloquea ${MINUTOS_BLOQUEO} minutos.`,
        security: [],
        body: z.object({ correo: z.string().trim().min(1, 'Escriba el correo').max(254), clave: z.string().min(1, 'Escriba la contraseña').max(256) }).strict(),
        response: {
          200: esquemaYo.extend({ token: z.string(), expiraEn: z.string(), venceEn: z.string() }),
          400: errores[400],
          401: errores[401],
          429: errores[400].describe('Demasiados intentos fallidos'),
        },
      },
    },
    async (req, reply) => {
      const ahora = app.ahora();
      const autor = autorDe(req);
      const espera = app.limiteIngreso.espera(req.ip, ahora);
      if (espera > 0) {
        throw demasiadosIntentos(`Hubo demasiados intentos fallidos desde esta conexión. Intente de nuevo en ${minutos(espera * 1000)} minutos.`, espera);
      }
      const u = await buscarPorCorreo(app.db, req.body.correo);
      const fallo = async (resumen: string) => {
        app.limiteIngreso.fallo(req.ip, ahora);
        await registrar(app.db, autor, {
          tipo: 'seguridad',
          operacion: 'inicio-fallido',
          resumen,
          usuario: u ? { id: u.id, nombre: u.nombre, rol: u.rol } : { id: null, nombre: '', rol: null },
        });
      };

      if (!u) {
        /* Se verifica contra un hash señuelo para tardar lo mismo que con un correo existente */
        await verificarClave(req.body.clave, await senuelo());
        await fallo(`Intento de inicio de sesión con un correo que no existe (${req.body.correo.slice(0, 80)})`);
        throw noAutenticado(CREDENCIALES);
      }
      if (u.bloqueadoHasta && new Date(u.bloqueadoHasta) > ahora) {
        const ms = new Date(u.bloqueadoHasta).getTime() - ahora.getTime();
        throw demasiadosIntentos(`La cuenta está bloqueada por intentos fallidos. Intente de nuevo en ${minutos(ms)} minutos o pida al CIO que restablezca su contraseña.`, ms / 1000);
      }
      const correcta = await verificarClave(req.body.clave, u.claveHash);
      if (!correcta) {
        const bloqueada = await registrarFallo(app.db, u.id, ahora);
        await fallo(bloqueada ? `Cuenta bloqueada ${MINUTOS_BLOQUEO} minutos tras ${MAX_INTENTOS} contraseñas equivocadas` : 'Contraseña equivocada');
        if (bloqueada) throw demasiadosIntentos(`Demasiadas contraseñas equivocadas: la cuenta quedó bloqueada ${MINUTOS_BLOQUEO} minutos.`, MINUTOS_BLOQUEO * 60);
        throw noAutenticado(CREDENCIALES);
      }
      if (!u.activo) {
        await fallo('Intento de inicio de sesión de un usuario desactivado');
        throw noAutenticado(CREDENCIALES);
      }

      const s = await abrirSesion(app.db, u.id, ahora, { ip: req.ip, agente: String(req.headers['user-agent'] ?? '') });
      await registrar(app.db, autor, { tipo: 'seguridad', operacion: 'iniciar-sesion', resumen: 'Inició sesión', usuario: { id: u.id, nombre: u.nombre, rol: u.rol } });
      reply.setCookie(COOKIE_SESION, s.token, { path: '/api', httpOnly: true, sameSite: 'strict', secure: 'auto', expires: s.venceEn });
      const { claveHash: _h, intentos: _i, ...usuario } = u;
      return { usuario: { ...usuario, ultimoAcceso: ahora.toISOString() }, permisos: yo(u), token: s.token, expiraEn: s.expiraEn.toISOString(), venceEn: s.venceEn.toISOString() };
    },
  );

  app.get(
    '/auth/yo',
    { schema: { tags: ['Sesión'], summary: 'Quién soy: usuario, rol y permisos de la sesión actual', response: { 200: esquemaYo.extend({ expiraEn: z.string() }), 401: errores[401] } } },
    async (req) => {
      const s = req.sesion!;
      return { usuario: s.usuario, permisos: yo(s.usuario), expiraEn: s.expiraEn.toISOString() };
    },
  );

  app.put(
    '/auth/clave',
    {
      schema: {
        tags: ['Sesión'],
        summary: 'Cambia la contraseña propia',
        description: 'Obligatorio después de recibir una contraseña temporal. Cierra las demás sesiones abiertas de la persona.',
        body: z.object({ claveActual: z.string().min(1).max(256), claveNueva: z.string().max(256) }).strict(),
        response: { 200: esquemaYo, 400: errores[400], 401: errores[401], 429: errores[400].describe('Cuenta bloqueada') },
      },
    },
    async (req, reply) => {
      const s = req.sesion!;
      const ahora = app.ahora();
      const u = (await buscarPorCorreo(app.db, s.usuario.correo))!;
      if (!(await verificarClave(req.body.claveActual, u.claveHash))) {
        /* Cuenta como intento fallido: una sesión robada no sirve para adivinar la contraseña */
        if (await registrarFallo(app.db, u.id, ahora)) {
          await cerrarSesionesDe(app.db, u.id);
          await registrar(app.db, autorDe(req), { tipo: 'seguridad', operacion: 'cuenta-bloqueada', resumen: 'Cuenta bloqueada al fallar la contraseña actual en el cambio de contraseña' });
          reply.clearCookie(COOKIE_SESION, { path: '/api' });
          throw demasiadosIntentos(`Demasiadas contraseñas equivocadas: la cuenta quedó bloqueada ${MINUTOS_BLOQUEO} minutos y se cerraron sus sesiones.`, MINUTOS_BLOQUEO * 60);
        }
        throw invalido('La contraseña actual no es correcta.', [{ campo: 'claveActual', mensaje: 'No coincide con la contraseña guardada.' }]);
      }
      if (req.body.claveNueva === req.body.claveActual) {
        throw invalido('La contraseña nueva debe ser distinta de la actual.', [{ campo: 'claveNueva', mensaje: 'Es igual a la actual.' }]);
      }
      await app.db.transaccion(async (tx) => {
        await cambiarClave(tx, u.id, req.body.claveNueva, { temporal: false, conservarSesion: s.tokenHash });
        await registrar(tx, autorDe(req), { tipo: 'seguridad', operacion: 'cambiar-clave', resumen: 'Cambió su contraseña (se cerraron sus otras sesiones)' });
      });
      return { usuario: { ...s.usuario, debeCambiarClave: false, bloqueadoHasta: null }, permisos: yo(s.usuario) };
    },
  );

  app.delete(
    '/auth/sesion',
    { schema: { tags: ['Sesión'], summary: 'Cierra la sesión', description: 'Invalida el token en el servidor y borra la cookie.', security: [], response: { 204: z.null() } } },
    async (req, reply: FastifyReply) => {
      if (req.sesion) {
        await cerrarSesion(app.db, req.sesion.tokenHash);
        await registrar(app.db, autorDe(req), { tipo: 'seguridad', operacion: 'cerrar-sesion', resumen: 'Cerró sesión' });
      }
      reply.clearCookie(COOKIE_SESION, { path: '/api' });
      return reply.status(204).send(null);
    },
  );

  app.get(
    '/auth/roles',
    {
      schema: {
        tags: ['Sesión'],
        summary: 'Los roles y lo que permite cada uno',
        response: {
          200: z.object({
            roles: z.array(z.object({ rol, nombre: z.string(), descripcion: z.string(), permisos: z.array(permiso) })),
            permisos: z.array(z.object({ permiso, descripcion: z.string(), roles: z.array(rol) })),
          }),
          401: errores[401],
        },
      },
    },
    async () => ({
      roles: (Object.keys(ROLES) as Rol[]).map((r) => ({ rol: r, ...ROLES[r], permisos: permisosDe(r) })),
      permisos: Object.entries(PERMISOS).map(([p, d]) => ({ permiso: p as keyof typeof PERMISOS, descripcion: d.descripcion, roles: d.roles })),
    }),
  );
}

