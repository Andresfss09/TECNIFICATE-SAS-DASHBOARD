/**
 * Desarrollo: levanta la API (puerto 3000) y la interfaz con Vite (puerto 5173) a la
 * vez, con la salida de cada una marcada. Ctrl+C apaga las dos.
 *
 *   npm run dev        → abra http://localhost:5173
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const vite = join(dirname(createRequire(join(RAIZ, 'apps/web/package.json')).resolve('vite/package.json')), 'bin/vite.js');
const windows = process.platform === 'win32';

/* Cada proceso en su propio grupo, para apagarlo con todo lo que haya lanzado (el --watch de la API) */
const lanzar = (args: string[], cwd: string) => spawn(process.execPath, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'], detached: !windows });

const procesos: [string, string, ChildProcess][] = [
  ['api', '\x1b[36m', lanzar(['--conditions=source', '--watch', '--import', 'tsx', 'src/servidor.ts'], join(RAIZ, 'apps/api'))],
  ['web', '\x1b[35m', lanzar([vite], join(RAIZ, 'apps/web'))],
];

let apagando = false;
function apagar() {
  if (apagando) return;
  apagando = true;
  for (const [, , p] of procesos) {
    if (p.exitCode != null || p.pid == null) continue;
    try {
      if (windows) p.kill();
      else process.kill(-p.pid, 'SIGTERM');
    } catch {
      /* ya terminó */
    }
  }
  setTimeout(() => process.exit(0), 1500).unref();
}

for (const [nombre, color, p] of procesos) {
  const escribir = (d: Buffer) =>
    String(d)
      .split('\n')
      .filter((l) => l.trim())
      .forEach((l) => console.log(`${color}[${nombre}]\x1b[0m ${l}`));
  p.stdout!.on('data', escribir);
  p.stderr!.on('data', escribir);
  p.on('exit', (codigo) => {
    if (!apagando) console.log(`${color}[${nombre}]\x1b[0m terminó (${codigo ?? 'señal'})`);
    apagar();
  });
}

console.log('Interfaz: http://localhost:5173  ·  API: http://127.0.0.1:3000/docs  ·  Ctrl+C para salir');
process.on('SIGINT', apagar);
process.on('SIGTERM', apagar);
