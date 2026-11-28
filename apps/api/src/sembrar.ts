/** Datos iniciales: el tablero del caso TECNIFICATE en su línea base. */
import { CASO_BASE } from '@tecnificate/engine';
import type { Db } from './db/cliente.js';
import { sembrarSgiaSiVacio } from './repos/sgia.js';
import { crearTablero } from './repos/tableros.js';

export const NOMBRE_CASO = 'TECNIFICATE S.A.S. · caso base';

/** Crea el tablero del caso y el esquema SGIA si la base está vacía. */
export async function sembrarSiVacia(db: Db): Promise<string | null> {
  await sembrarSgiaSiVacio(db);
  const n = (await db.query<{ n: number }>('select count(*)::int as n from tablero')).rows[0]!.n;
  if (n > 0) return null;
  return crearTablero(db, { nombre: NOMBRE_CASO, descripcion: 'Datos de los entregables del equipo, en la línea base (mes 0).' }, CASO_BASE);
}
