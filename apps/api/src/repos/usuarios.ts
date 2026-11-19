/**
 * Usuarios y sesiones.
 *
 * Una sesión es un token aleatorio de 256 bits. El cliente lo recibe una vez (en
 * una cookie y en el cuerpo de la respuesta); la base guarda solo su SHA-256.
 */
import { createHash, randomBytes } from 'node:crypto';
import type { Consultor, Db } from '../db/cliente.js';
import { conflicto, invalido, noEncontrado } from '../errores.js';
import { derivarClave, problemasClave } from '../seguridad/claves.js';
import { ROLES, type Rol } from '../seguridad/permisos.js';
import { actualizarCampos } from './tableros.js';

export interface Usuario {
  id: string;
  correo: string;
  nombre: string;
  rol: Rol;
  rolNombre: string;
  activo: boolean;
  debeCambiarClave: boolean;
  bloqueadoHasta: string | null;
  ultimoAcceso: string | null;
  creadoEn: string;
}

type Fila = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const fecha = (v: unknown) => (v == null ? null : new Date(v as string).toISOString());

export const usuarioDesdeFila = (f: Fila): Usuario => ({
  id: f.id,
  correo: f.correo,
  nombre: f.nombre,
  rol: f.rol,
  rolNombre: ROLES[f.rol as Rol]?.nombre ?? f.rol,
  activo: f.activo,
  debeCambiarClave: f.debe_cambiar_clave,
  bloqueadoHasta: fecha(f.bloqueado_hasta),
  ultimoAcceso: fecha(f.ultimo_acceso),
  creadoEn: fecha(f.creado_en)!,
});

export const normalizarCorreo = (c: string) => c.trim().toLowerCase();

/* ---------- Usuarios ---------- */

export async function listarUsuarios(db: Consultor): Promise<Usuario[]> {
  return (await db.query<Fila>("select * from usuario order by activo desc, case rol when 'cio' then 1 when 'gerente' then 2 else 3 end, nombre")).rows.map(usuarioDesdeFila);
}

export async function obtenerUsuario(db: Consultor, id: string): Promise<Usuario> {
  const f = (await db.query<Fila>('select * from usuario where id = $1', [id])).rows[0];
  if (!f) throw noEncontrado('El usuario');
  return usuarioDesdeFila(f);
}

export async function buscarPorCorreo(db: Consultor, correo: string): Promise<(Usuario & { claveHash: string; intentos: number }) | null> {
  const f = (await db.query<Fila>('select * from usuario where correo = $1', [normalizarCorreo(correo)])).rows[0];
  return f ? { ...usuarioDesdeFila(f), claveHash: f.clave_hash, intentos: f.intentos_fallidos } : null;
}

/** Revisa la política de contraseñas y lanza un error de validación si no se cumple. */
export function exigirClaveValida(clave: string, correo: string, campo = 'clave'): void {
  const p = problemasClave(clave, correo);
  if (p.length) throw invalido('La contraseña no cumple la política.', p.map((mensaje) => ({ campo, mensaje })));
}

export async function crearUsuario(
  db: Consultor,
  u: { correo: string; nombre: string; rol: Rol; clave: string; debeCambiarClave: boolean },
): Promise<Usuario> {
  const correo = normalizarCorreo(u.correo);
  exigirClaveValida(u.clave, correo, u.debeCambiarClave ? 'claveTemporal' : 'clave');
  const f = (
    await db.query<Fila>(
      'insert into usuario (correo, nombre, rol, clave_hash, debe_cambiar_clave) values ($1, $2, $3, $4, $5) returning *',
      [correo, u.nombre.trim(), u.rol, await derivarClave(u.clave), u.debeCambiarClave],
    )
  ).rows[0]!;
  return usuarioDesdeFila(f);
}

/** Cuántos CIO activos quedarían si este usuario dejara de ser CIO activo. */
async function cioActivosSin(tx: Consultor, id: string): Promise<number> {
  return (await tx.query<{ n: number }>("select count(*)::int as n from usuario where rol = 'cio' and activo and id <> $1", [id])).rows[0]!.n;
}

/**
 * Cambia nombre, rol o estado. Nunca deja el sistema sin un CIO activo: sin él
 * nadie podría administrar los accesos.
 */
export async function editarUsuario(tx: Consultor, id: string, c: { nombre?: string; rol?: Rol; activo?: boolean }): Promise<Usuario> {
  const antes = await obtenerUsuario(tx, id);
  const dejaDeSerCio = antes.rol === 'cio' && antes.activo && ((c.rol !== undefined && c.rol !== 'cio') || c.activo === false);
  /* Bloquea a los CIO activos: dos cambios simultáneos no pueden dejar el sistema sin ninguno */
  if (dejaDeSerCio) await tx.query("select id from usuario where rol = 'cio' and activo for update");
  if (dejaDeSerCio && (await cioActivosSin(tx, id)) === 0) {
    throw conflicto('Es el único CIO activo: sin él nadie podría administrar los accesos. Asigne otro CIO antes de hacer este cambio.');
  }
  await actualizarCampos(tx, 'usuario', { nombre: 'nombre', rol: 'rol', activo: 'activo' }, c, 'id = $1', [id]);
  await tx.query('update usuario set actualizado_en = now() where id = $1', [id]);
  if (c.activo === false) await cerrarSesionesDe(tx, id);
  return obtenerUsuario(tx, id);
}

/** Pone una contraseña nueva. Cierra las sesiones abiertas, salvo la indicada. */
export async function cambiarClave(
  tx: Consultor,
  id: string,
  clave: string,
  o: { temporal: boolean; conservarSesion?: string },
): Promise<void> {
  const u = await obtenerUsuario(tx, id);
  exigirClaveValida(clave, u.correo, o.temporal ? 'claveTemporal' : 'claveNueva');
  await tx.query(
    `update usuario set clave_hash = $2, debe_cambiar_clave = $3, intentos_fallidos = 0, bloqueado_hasta = null, actualizado_en = now()
      where id = $1`,
    [id, await derivarClave(clave), o.temporal],
  );
  await tx.query('delete from sesion where usuario_id = $1 and token_hash <> $2', [id, o.conservarSesion ?? '']);
}

/* ---------- Intentos fallidos ---------- */

export const MAX_INTENTOS = 5;
export const MINUTOS_BLOQUEO = 15;

/** Suma un intento fallido; al quinto bloquea la cuenta 15 minutos. Devuelve si quedó bloqueada. */
export async function registrarFallo(db: Consultor, id: string, ahora: Date): Promise<boolean> {
  const r = await db.query<{ intentos_fallidos: number }>(
    'update usuario set intentos_fallidos = intentos_fallidos + 1 where id = $1 returning intentos_fallidos',
    [id],
  );
  if (r.rows[0]!.intentos_fallidos < MAX_INTENTOS) return false;
  await db.query('update usuario set intentos_fallidos = 0, bloqueado_hasta = $2 where id = $1', [
    id,
    new Date(ahora.getTime() + MINUTOS_BLOQUEO * 60_000),
  ]);
  return true;
}

/* ---------- Sesiones ---------- */

/** Una sesión vence tras 8 horas sin uso, y en todo caso a las 24 horas. */
export const HORAS_INACTIVIDAD = 8;
export const HORAS_MAXIMAS = 24;

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export interface SesionAbierta {
  token: string;
  expiraEn: Date;
  venceEn: Date;
}

export async function abrirSesion(db: Db, usuarioId: string, ahora: Date, origen: { ip: string; agente: string }): Promise<SesionAbierta> {
  const token = randomBytes(32).toString('base64url');
  const venceEn = new Date(ahora.getTime() + HORAS_MAXIMAS * 3_600_000);
  const expiraEn = new Date(ahora.getTime() + HORAS_INACTIVIDAD * 3_600_000);
  await db.transaccion(async (tx) => {
    /* Limpieza: las sesiones vencidas de cualquier usuario ya no sirven */
    await tx.query('delete from sesion where vence_en <= $1 or expira_en <= $1', [ahora]);
    await tx.query(
      'insert into sesion (token_hash, usuario_id, creada_en, expira_en, vence_en, ultimo_uso, ip, agente) values ($1, $2, $3, $4, $5, $3, $6, $7)',
      [hashToken(token), usuarioId, ahora, expiraEn, venceEn, origen.ip, origen.agente.slice(0, 300)],
    );
    await tx.query('update usuario set intentos_fallidos = 0, bloqueado_hasta = null, ultimo_acceso = $2 where id = $1', [usuarioId, ahora]);
  });
  return { token, expiraEn, venceEn };
}

export interface ContextoSesion {
  usuario: Usuario;
  tokenHash: string;
  expiraEn: Date;
}

/**
 * Busca la sesión de un token. Si sigue vigente, corre su vencimiento por
 * inactividad (sin pasar del máximo) y devuelve el usuario con su rol actual:
 * un cambio de rol rige desde la siguiente petición.
 */
export async function validarSesion(db: Consultor, token: string, ahora: Date): Promise<ContextoSesion | null> {
  const h = hashToken(token);
  const f = (
    await db.query<Fila>(
      `select u.*, s.expira_en as s_expira, s.vence_en as s_vence
         from sesion s join usuario u on u.id = s.usuario_id
        where s.token_hash = $1 and s.expira_en > $2 and s.vence_en > $2 and u.activo`,
      [h, ahora],
    )
  ).rows[0];
  if (!f) return null;
  const vence = new Date(f.s_vence);
  const nueva = new Date(Math.min(ahora.getTime() + HORAS_INACTIVIDAD * 3_600_000, vence.getTime()));
  /* Se escribe solo si avanzó más de un minuto, para no escribir en cada petición */
  if (nueva.getTime() - new Date(f.s_expira).getTime() > 60_000) {
    await db.query('update sesion set expira_en = $2, ultimo_uso = $3 where token_hash = $1', [h, nueva, ahora]);
  }
  return { usuario: usuarioDesdeFila(f), tokenHash: h, expiraEn: nueva };
}

export async function cerrarSesion(db: Consultor, tokenHash: string): Promise<void> {
  await db.query('delete from sesion where token_hash = $1', [tokenHash]);
}

export async function cerrarSesionesDe(db: Consultor, usuarioId: string): Promise<number> {
  return (await db.query('delete from sesion where usuario_id = $1', [usuarioId])).rowCount;
}

export async function contarUsuarios(db: Consultor): Promise<number> {
  return (await db.query<{ n: number }>('select count(*)::int as n from usuario')).rows[0]!.n;
}
