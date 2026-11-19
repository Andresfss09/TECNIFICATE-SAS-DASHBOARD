/**
 * Usuarios iniciales.
 *
 *  - Administrador: si la base no tiene usuarios, se crea un CIO para poder entrar.
 *    Con ADMIN_CLAVE se usa esa contraseña; sin ella se genera una temporal que se
 *    muestra una sola vez en el registro del servidor y hay que cambiar al entrar.
 *  - Usuarios de demostración: uno por rol, con una contraseña conocida, para
 *    presentar el proyecto en clase. Nunca en producción.
 */
import type { Db } from '../db/cliente.js';
import { registrar, AUTOR_SISTEMA } from '../auditoria/registro.js';
import { buscarPorCorreo, contarUsuarios, crearUsuario } from '../repos/usuarios.js';
import { claveTemporal } from './claves.js';
import type { Rol } from './permisos.js';

export interface OpcionesAdmin {
  correo: string;
  nombre: string;
  clave?: string;
}

/** Crea el CIO inicial si no hay ningún usuario. Devuelve la contraseña generada (o null si vino de ADMIN_CLAVE). */
export async function crearAdministradorSiFalta(db: Db, o: OpcionesAdmin): Promise<{ correo: string; claveGenerada: string | null } | null> {
  if ((await contarUsuarios(db)) > 0) return null;
  const generada = o.clave ? null : claveTemporal();
  await db.transaccion(async (tx) => {
    const u = await crearUsuario(tx, { correo: o.correo, nombre: o.nombre, rol: 'cio', clave: o.clave ?? generada!, debeCambiarClave: !o.clave });
    await registrar(tx, AUTOR_SISTEMA, {
      tipo: 'seguridad',
      operacion: 'crear-administrador',
      resumen: `Creó el administrador inicial ${u.nombre} (${u.correo}) porque la base no tenía usuarios`,
    });
  });
  return { correo: o.correo.toLowerCase(), claveGenerada: generada };
}

export const CLAVE_DEMO = 'Tablero-Demo-2026';

export const USUARIOS_DEMO: { correo: string; nombre: string; rol: Rol }[] = [
  { correo: 'cio@tecnificate.demo', nombre: 'CIO de demostración', rol: 'cio' },
  { correo: 'gerente@tecnificate.demo', nombre: 'Gerente de demostración', rol: 'gerente' },
  { correo: 'analista@tecnificate.demo', nombre: 'Analista de demostración', rol: 'analista' },
];

/** Crea los tres usuarios de demostración que falten. Devuelve los correos creados. */
export async function crearUsuariosDemo(db: Db): Promise<string[]> {
  const creados: string[] = [];
  for (const u of USUARIOS_DEMO) {
    if (await buscarPorCorreo(db, u.correo)) continue;
    await db.transaccion(async (tx) => {
      await crearUsuario(tx, { ...u, clave: CLAVE_DEMO, debeCambiarClave: false });
      await registrar(tx, AUTOR_SISTEMA, { tipo: 'seguridad', operacion: 'crear-usuario-demo', resumen: `Creó el usuario de demostración ${u.nombre} (${u.correo})` });
    });
    creados.push(u.correo);
  }
  return creados;
}
