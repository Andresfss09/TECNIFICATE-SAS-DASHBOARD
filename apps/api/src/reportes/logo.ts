/** Cargador compartido del logotipo oficial (PNG) para reportes PDF y libros Excel. */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
let cache: Buffer | null | undefined;

export function cargarLogoAstronauta(): Buffer | null {
  if (cache !== undefined) return cache;
  const candidatos = [
    resolve(DIR, '../datos/tecnificate-astronaut.png'),
    resolve(DIR, '../../../apps/web/public/tecnificate-astronaut.png'),
    resolve(DIR, '../../../../apps/web/public/tecnificate-astronaut.png'),
  ];
  for (const ruta of candidatos) {
    if (existsSync(ruta)) {
      cache = readFileSync(ruta);
      return cache;
    }
  }
  cache = null;
  return null;
}
