/**
 * Entorno de prueba: PostgreSQL embebido en memoria, migraciones, la API, un usuario
 * por rol con su sesión abierta y un cliente HTTP sin red.
 */
import { CASO_BASE, type Tablero } from '@tecnificate/engine';
import { construirApp, type App, type OpcionesApp } from '../src/app.js';
import { crearDbPglite, crearDbPostgres, type Db } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { crearTablero } from '../src/repos/tableros.js';
import { abrirSesion } from '../src/repos/usuarios.js';
import { derivarClave } from '../src/seguridad/claves.js';
import type { Rol } from '../src/seguridad/permisos.js';

/** 14 de noviembre de 2026: el mes 0 del plan. Las pruebas no dependen del día en que se corren. */
export const AHORA = new Date(2026, 10, 14, 12);

export interface Respuesta<T = any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  estado: number;
  cuerpo: T;
  etag?: string;
  cabeceras: Record<string, unknown>;
  texto: string;
}

export type Pedir = <T = any>(metodo: string, url: string, cuerpo?: unknown, cabeceras?: Record<string, string>) => Promise<Respuesta<T>>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Contraseña de los usuarios de prueba. */
export const CLAVE_PRUEBA = 'Prueba-Tablero-2026';
let hashPrueba: Promise<string> | undefined;
/** scrypt tarda a propósito: el hash de la contraseña de prueba se calcula una sola vez por proceso. */
export const hashDePrueba = () => (hashPrueba ??= derivarClave(CLAVE_PRUEBA));

/** Cliente HTTP en memoria. Con `token`, cada petición lleva Authorization: Bearer (salvo que se envíe otra). */
export function cliente(app: App, token?: string): Pedir {
  return async (metodo, url, cuerpo, cabeceras) => {
    const headers = token && !Object.keys(cabeceras ?? {}).some((k) => k.toLowerCase() === 'authorization') ? { ...cabeceras, authorization: `Bearer ${token}` } : cabeceras;
    const r = await app.inject({ method: metodo as 'GET', url, payload: cuerpo as object, headers });
    const tipo = String(r.headers['content-type'] ?? '');
    return {
      estado: r.statusCode,
      cuerpo: (tipo.includes('json') && r.body ? r.json() : r.body) as never,
      etag: r.headers.etag as string | undefined,
      cabeceras: r.headers,
      texto: r.body,
    };
  };
}

export interface UsuarioPrueba {
  id: string;
  correo: string;
  nombre: string;
  token: string;
}

export interface Entorno {
  db: Db;
  app: App;
  /** Peticiones como CIO (todos los permisos). */
  pedir: Pedir;
  /** Peticiones con la sesión de otro rol. */
  pedirComo(rol: Rol): Pedir;
  /** Peticiones sin sesión. */
  sinSesion: Pedir;
  usuarios: Record<Rol, UsuarioPrueba>;
  /** Cabecera Authorization del CIO, para app.inject directo. */
  auth: { authorization: string };
  /** Adelanta el reloj de la API (sesiones, bloqueos). */
  avanzar(ms: number): void;
  /** Vuelve el reloj a AHORA. */
  reiniciarReloj(): void;
  cerrar(): Promise<void>;
  /** Crea un tablero con el caso base (o con los datos dados) y devuelve su ruta en la API. */
  nuevoTablero(datos?: Tablero, nombre?: string): Promise<{ id: string; ruta: string }>;
}

/**
 * Base de datos para una prueba.
 *
 * Por defecto es PGlite en memoria. Si existe la variable PRUEBAS_DATABASE_URL
 * (por ejemplo postgres://postgres:clave@localhost:5432/postgres), crea una base
 * temporal en ese servidor PostgreSQL, con un pool de 10 conexiones, y la borra al cerrar.
 */
export async function crearDbPrueba(): Promise<Db> {
  const url = process.env.PRUEBAS_DATABASE_URL;
  if (!url) return crearDbPglite();
  const nombre = `prueba_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const admin = crearDbPostgres(url, { max: 1 });
  await admin.query(`create database ${nombre}`);
  await admin.cerrar();
  const u = new URL(url);
  u.pathname = `/${nombre}`;
  /* Al borrar la base se terminan las conexiones que el pool aún no acabó de cerrar:
     ese aviso es esperado. Cualquier otro se muestra. */
  let cerrando = false;
  const db = crearDbPostgres(u.toString(), { max: 10, alPerderConexion: (e) => cerrando || console.warn(`Conexión perdida en una prueba: ${e.message}`) });
  return {
    ...db,
    async cerrar() {
      cerrando = true;
      await db.cerrar();
      const a = crearDbPostgres(url, { max: 1 });
      await a.query(`drop database if exists ${nombre} with (force)`);
      await a.cerrar();
    },
  };
}

/** Crea un usuario por rol (con la contraseña de prueba) y les abre una sesión a cada uno. */
export async function usuariosDePrueba(db: Db): Promise<Record<Rol, UsuarioPrueba>> {
  const hash = await hashDePrueba();
  const salida = {} as Record<Rol, UsuarioPrueba>;
  for (const rol of ['cio', 'gerente', 'analista'] as const) {
    const correo = `${rol}@pruebas.test`;
    const nombre = `${rol[0]!.toUpperCase()}${rol.slice(1)} de prueba`;
    const id = (await db.query<{ id: string }>('insert into usuario (correo, nombre, rol, clave_hash) values ($1, $2, $3, $4) returning id', [correo, nombre, rol, hash])).rows[0]!.id;
    const { token } = await abrirSesion(db, id, AHORA, { ip: '127.0.0.1', agente: 'pruebas' });
    salida[rol] = { id, correo, nombre, token };
  }
  return salida;
}

export async function entorno(db?: Db, opciones: Partial<OpcionesApp> = {}): Promise<Entorno> {
  const base = db ?? (await crearDbPrueba());
  await migrar(base);
  let reloj = AHORA.getTime();
  const app = await construirApp({ db: base, ahora: () => new Date(reloj), ...opciones });
  await app.ready();
  const usuarios = await usuariosDePrueba(base);
  return {
    db: base,
    app,
    pedir: cliente(app, usuarios.cio.token),
    pedirComo: (rol) => cliente(app, usuarios[rol].token),
    sinSesion: cliente(app),
    usuarios,
    auth: { authorization: `Bearer ${usuarios.cio.token}` },
    avanzar: (ms) => {
      reloj += ms;
    },
    reiniciarReloj: () => {
      reloj = AHORA.getTime();
    },
    async cerrar() {
      await app.close();
      await base.cerrar();
    },
    async nuevoTablero(datos = CASO_BASE, nombre = 'Prueba') {
      const id = await crearTablero(base, { nombre }, datos);
      return { id, ruta: `/api/v1/tableros/${id}` };
    },
  };
}

/** Caso base con el mes actual fijo en 0, para que los cálculos sean reproducibles. */
export const casoFijo = (mes = 0): Tablero => ({ ...JSON.parse(JSON.stringify(CASO_BASE)), meta: { ...CASO_BASE.meta, mesActual: mes } });
