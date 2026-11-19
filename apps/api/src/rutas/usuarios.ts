/**
 * Administración de usuarios (solo el CIO). Los usuarios no se borran: se
 * desactivan, para que el historial siga diciendo quién hizo cada cambio.
 */
import type { App } from '../app.js';
import { registrar } from '../auditoria/registro.js';
import { clave, correo, esquemaUsuario, nombrePersona, paramUsuario, rol } from '../esquemas/usuarios.js';
import { noVacio } from '../esquemas/comunes.js';
import { z } from '../esquemas/zod.js';
import { cambiarClave, crearUsuario, editarUsuario, listarUsuarios, obtenerUsuario, type Usuario } from '../repos/usuarios.js';
import { claveTemporal } from '../seguridad/claves.js';
import { ROLES } from '../seguridad/permisos.js';
import { autorDe, errores } from './comun.js';

const quien = (u: Usuario) => `${u.nombre} (${u.correo})`;

export function rutasUsuarios(app: App): void {
  app.get(
    '/usuarios',
    { schema: { tags: ['Usuarios'], summary: 'Lista los usuarios', response: { 200: z.array(esquemaUsuario), ...errores } } },
    async () => listarUsuarios(app.db),
  );

  app.get(
    '/usuarios/:usuarioId',
    { schema: { tags: ['Usuarios'], summary: 'Un usuario', params: paramUsuario, response: { 200: esquemaUsuario, ...errores } } },
    async (req) => obtenerUsuario(app.db, req.params.usuarioId),
  );

  app.post(
    '/usuarios',
    {
      schema: {
        tags: ['Usuarios'],
        summary: 'Crea un usuario con una contraseña temporal',
        description:
          'Si no se envía `clave`, se genera una. La persona debe cambiarla al entrar por primera vez. La contraseña generada aparece solo en esta respuesta.',
        body: z.object({ correo, nombre: nombrePersona, rol, clave: clave.optional() }).strict(),
        response: { 201: z.object({ usuario: esquemaUsuario, claveTemporal: z.string().nullable().describe('La contraseña generada, o null si se envió una') }), ...errores },
      },
    },
    async (req, reply) => {
      const generada = req.body.clave ? null : claveTemporal();
      const usuario = await app.db.transaccion(async (tx) => {
        const u = await crearUsuario(tx, { ...req.body, clave: req.body.clave ?? generada!, debeCambiarClave: true });
        await registrar(tx, autorDe(req), {
          tipo: 'seguridad',
          operacion: 'crear-usuario',
          resumen: `Creó el usuario ${quien(u)} con el rol ${ROLES[u.rol].nombre}`,
          cambios: [{ entidad: 'usuario', id: u.id, etiqueta: quien(u), campo: '(creado)', antes: null, despues: { correo: u.correo, nombre: u.nombre, rol: u.rol } }],
        });
        return u;
      });
      return reply.status(201).header('location', `/api/v1/usuarios/${usuario.id}`).send({ usuario, claveTemporal: generada });
    },
  );

  app.patch(
    '/usuarios/:usuarioId',
    {
      schema: {
        tags: ['Usuarios'],
        summary: 'Cambia el nombre, el rol o el estado de un usuario',
        description:
          'Un cambio de rol rige desde la siguiente petición de esa persona. Desactivar cierra todas sus sesiones. Siempre debe quedar al menos un CIO activo.',
        params: paramUsuario,
        body: noVacio(z.object({ nombre: nombrePersona, rol, activo: z.boolean() }).partial()),
        response: { 200: esquemaUsuario, ...errores },
      },
    },
    async (req) =>
      app.db.transaccion(async (tx) => {
        const antes = await obtenerUsuario(tx, req.params.usuarioId);
        const despues = await editarUsuario(tx, req.params.usuarioId, req.body);
        const cambios = (['nombre', 'rol', 'activo'] as const)
          .filter((c) => antes[c] !== despues[c])
          .map((campo) => ({ entidad: 'usuario', id: despues.id, etiqueta: quien(despues), campo, antes: antes[campo], despues: despues[campo] }));
        const partes = cambios.map((c) =>
          c.campo === 'activo' ? (c.despues ? 'lo reactivó' : 'lo desactivó y cerró sus sesiones') : c.campo === 'rol' ? `rol ${ROLES[antes.rol].nombre} → ${ROLES[despues.rol].nombre}` : `nombre «${c.antes}» → «${c.despues}»`,
        );
        await registrar(tx, autorDe(req), {
          tipo: 'seguridad',
          operacion: 'editar-usuario',
          resumen: `Usuario ${quien(despues)}: ${partes.join('; ') || 'sin cambios'}`,
          cambios,
        });
        return despues;
      }),
  );

  app.post(
    '/usuarios/:usuarioId/clave',
    {
      schema: {
        tags: ['Usuarios'],
        summary: 'Restablece la contraseña de un usuario',
        description: 'Asigna una contraseña temporal (generada si no se envía `clave`), desbloquea la cuenta y cierra todas sus sesiones.',
        params: paramUsuario,
        body: z.object({ clave: clave.optional() }).strict().nullish().describe('Opcional: sin cuerpo, la contraseña se genera'),
        response: { 200: z.object({ usuario: esquemaUsuario, claveTemporal: z.string().nullable() }), ...errores },
      },
    },
    async (req) => {
      const generada = req.body?.clave ? null : claveTemporal();
      const usuario = await app.db.transaccion(async (tx) => {
        await cambiarClave(tx, req.params.usuarioId, req.body?.clave ?? generada!, { temporal: true });
        const u = await obtenerUsuario(tx, req.params.usuarioId);
        await registrar(tx, autorDe(req), { tipo: 'seguridad', operacion: 'restablecer-clave', resumen: `Restableció la contraseña de ${quien(u)} y cerró sus sesiones` });
        return u;
      });
      return { usuario, claveTemporal: generada };
    },
  );
}
