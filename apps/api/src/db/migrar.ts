/**
 * Corredor de migraciones.
 *
 * Cada archivo de `migraciones/` (001_…, 002_…) se aplica una sola vez, en orden,
 * dentro de una transacción. La tabla `esquema_migracion` registra cuáles ya se
 * aplicaron, así que correrlo de nuevo no hace nada.
 */
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Db } from './cliente.js';

export const CARPETA_MIGRACIONES = resolve(dirname(fileURLToPath(import.meta.url)), '../../migraciones');

export interface Migracion {
  version: string;
  nombre: string;
  sql: string;
}

export async function leerMigraciones(carpeta = CARPETA_MIGRACIONES): Promise<Migracion[]> {
  const archivos = (await readdir(carpeta)).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
  return Promise.all(
    archivos.map(async (f) => ({
      version: f.slice(0, 3),
      nombre: f.slice(4, -4),
      sql: await readFile(join(carpeta, f), 'utf8'),
    })),
  );
}

/** Aplica las migraciones pendientes y devuelve las versiones aplicadas en esta llamada. */
export async function migrar(db: Db, carpeta = CARPETA_MIGRACIONES): Promise<string[]> {
  await db.ejecutar(`
    create table if not exists esquema_migracion (
      version     text primary key,
      nombre      text not null,
      aplicada_en timestamptz not null default now()
    )`);
  const hechas = new Set((await db.query<{ version: string }>('select version from esquema_migracion')).rows.map((r) => r.version));
  const aplicadas: string[] = [];
  for (const m of await leerMigraciones(carpeta)) {
    if (hechas.has(m.version)) continue;
    await db.transaccion(async (tx) => {
      await tx.ejecutar(m.sql);
      await tx.query('insert into esquema_migracion (version, nombre) values ($1, $2)', [m.version, m.nombre]);
    });
    aplicadas.push(m.version);
  }
  return aplicadas;
}
