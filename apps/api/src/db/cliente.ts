/**
 * Acceso a PostgreSQL con dos motores intercambiables:
 *
 *  - PGlite: PostgreSQL compilado a WebAssembly que corre dentro de Node. No hay
 *    que instalar nada; se usa en desarrollo y en las pruebas.
 *  - pg (node-postgres): el driver de siempre, para un servidor PostgreSQL real.
 *
 * El resto de la API solo conoce la interfaz `Db`, así que el mismo código y el
 * mismo SQL funcionan con los dos.
 */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';

export interface FilaResultado<T> {
  rows: T[];
  /** Filas insertadas, actualizadas o borradas. */
  rowCount: number;
}

/** Lo mínimo para ejecutar SQL: sirve tanto para la base como para una transacción abierta. */
export interface Consultor {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<FilaResultado<T>>;
  /** Ejecuta un guion con varias sentencias y sin parámetros (migraciones). */
  ejecutar(sql: string): Promise<void>;
}

export interface Db extends Consultor {
  readonly tipo: 'pglite' | 'postgres';
  /** Ejecuta `f` dentro de una transacción: si lanza un error, se deshace todo. */
  transaccion<T>(f: (tx: Consultor) => Promise<T>): Promise<T>;
  cerrar(): Promise<void>;
}

/* PostgreSQL entrega numeric como texto para no perder precisión. Aquí los montos
   tienen dos decimales, así que número de JavaScript es suficiente. */
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (v) => (v == null ? null : Number(v)));

export interface OpcionesPostgres {
  /** Tamaño del pool de conexiones. */
  max?: number;
  /** Qué hacer cuando PostgreSQL cierra una conexión del pool; por defecto, avisar en la consola. */
  alPerderConexion?: (e: Error) => void;
}

function configuracionSslPostgres(url: string): { rejectUnauthorized: false } | undefined {
  if (process.env.PGSSLMODE === 'disable') return undefined;
  if (process.env.DATABASE_SSL === 'true' || process.env.PGSSLMODE === 'require') return { rejectUnauthorized: false };
  try {
    const u = new URL(url);
    const sslmode = u.searchParams.get('sslmode');
    if (sslmode === 'disable') return undefined;
    if (sslmode === 'require' || sslmode === 'verify-ca' || sslmode === 'verify-full') return { rejectUnauthorized: false };
    if (/\.(render\.com|neon\.tech|supabase\.co|railway\.app)$/i.test(u.hostname)) return { rejectUnauthorized: false };
  } catch {
    /* conservar defecto de pg */
  }
  return undefined;
}

/**
 * Conecta a un servidor PostgreSQL.
 */
export function crearDbPostgres(url: string, opciones: OpcionesPostgres = {}): Db {
  const ssl = configuracionSslPostgres(url);
  const pool = new pg.Pool({ connectionString: url, max: opciones.max ?? 10, ...(ssl ? { ssl } : {}) });
  /* Si PostgreSQL cierra una conexión (se reinicia, un administrador la termina, se cae
     la red), node-postgres emite el evento 'error', y un evento 'error' que nadie
     escucha detiene el proceso entero. Aquí solo se avisa: el pool descarta la conexión
     y abre otra cuando haga falta. Si ocurre en medio de una consulta, esa consulta
     falla con su propio error y la petición responde 500. */
  const avisar = opciones.alPerderConexion ?? ((e: Error) => console.warn(`PostgreSQL cerró una conexión del pool: ${e.message}`));
  pool.on('error', (e) => avisar(e));
  pool.on('connect', (cliente) => cliente.on('error', () => {}));
  const consultor = (c: pg.Pool | pg.PoolClient): Consultor => ({
    async query<T>(sql: string, params?: unknown[]) {
      const r = await c.query(sql, params as unknown[]);
      return { rows: r.rows as T[], rowCount: r.rowCount ?? 0 };
    },
    async ejecutar(sql: string) {
      await c.query(sql);
    },
  });
  return {
    tipo: 'postgres',
    ...consultor(pool),
    async transaccion(f) {
      const cliente = await pool.connect();
      try {
        await cliente.query('begin');
        const r = await f(consultor(cliente));
        await cliente.query('commit');
        return r;
      } catch (e) {
        await cliente.query('rollback').catch(() => {});
        throw e;
      } finally {
        cliente.release();
      }
    },
    cerrar: () => pool.end(),
  };
}

/** Lo que usamos de PGlite; se declara aquí para cargar la librería solo cuando hace falta. */
interface PGliteLike {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[]; affectedRows?: number }>;
  exec(sql: string): Promise<unknown>;
  transaction<T>(f: (tx: PGliteLike) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** Envuelve una instancia de PGlite ya creada (útil en pruebas). */
export function envolverPglite(db: PGliteLike): Db {
  const consultor = (c: PGliteLike): Consultor => ({
    async query<T>(sql: string, params?: unknown[]) {
      const r = await c.query<T>(sql, params);
      return { rows: r.rows, rowCount: r.affectedRows ?? r.rows.length };
    },
    async ejecutar(sql: string) {
      await c.exec(sql);
    },
  });
  return {
    tipo: 'pglite',
    ...consultor(db),
    transaccion: (f) => db.transaction((tx) => f(consultor(tx))),
    cerrar: () => db.close(),
  };
}

/**
 * Crea una base PGlite. `ruta` es la carpeta donde se guardan los datos;
 * sin ruta, la base vive en memoria y se pierde al cerrar.
 */
export async function crearDbPglite(ruta?: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  /* PGlite no crea las carpetas intermedias: en una instalación nueva ./datos todavía no existe */
  if (ruta) await mkdir(ruta, { recursive: true });
  /* PostgreSQL reserva 128 MB de búfer compartido por defecto. Para los pocos MB de este
     tablero bastan 16, y así la API cabe holgada en un servidor de 512 MB (el plan
     gratuito de Render): con una base ya creada, PGlite pasa de unos 290 a unos 165 MB. */
  const opciones = { startParams: [...PGlite.defaultStartParams, '-c', 'shared_buffers=16MB'] };
  const db = ruta ? await PGlite.create(ruta, opciones) : await PGlite.create(opciones);
  return envolverPglite(db as unknown as PGliteLike);
}

/**
 * Si la URL es de PGlite y la base todavía no existe. Crearla (initdb) pide unos 900 MB
 * de memoria por un momento; abrir una ya creada, unos 200.
 */
export function pgliteSinCrear(url: string): boolean {
  if (!url.startsWith('pglite:')) return false;
  const ruta = url.slice('pglite:'.length);
  return ruta === 'memoria' || ruta === '' || !existsSync(join(ruta, 'PG_VERSION'));
}

/**
 * Elige el motor según la URL:
 *   postgres://usuario:clave@servidor:5432/base  → servidor PostgreSQL
 *   pglite:./datos/pglite                        → PGlite guardado en esa carpeta
 *   pglite:memoria                               → PGlite en memoria
 */
export async function conectar(url: string, opciones: Pick<OpcionesPostgres, 'alPerderConexion'> = {}): Promise<Db> {
  if (/^postgres(ql)?:\/\//i.test(url)) return crearDbPostgres(url, opciones);
  if (url.startsWith('pglite:')) {
    const ruta = url.slice('pglite:'.length);
    return crearDbPglite(ruta === 'memoria' || ruta === '' ? undefined : ruta);
  }
  throw new Error(`DATABASE_URL no reconocida: debe empezar por postgres:// o pglite: (recibido "${url.slice(0, 20)}…")`);
}
