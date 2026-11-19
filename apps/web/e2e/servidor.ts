/**
 * Arranca la aplicación completa para las pruebas en el navegador: la API real con
 * PostgreSQL en memoria (PGlite), los usuarios de demostración y la interfaz
 * compilada (apps/web/dist). Cada archivo de pruebas tiene su propio servidor.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = resolve(dirname(fileURLToPath(import.meta.url)), '../../api');
const WEB = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');

const puertoLibre = () =>
  new Promise<number>((ok) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => ok(p));
    });
  });

export interface Servidor {
  url: string;
  salida: () => string;
  cerrar: () => Promise<void>;
}

export async function arrancarServidor(env: Record<string, string> = {}): Promise<Servidor> {
  if (!existsSync(join(WEB, 'index.html'))) throw new Error('Falta compilar la interfaz: npm run build -w @tecnificate/web');
  const puerto = await puertoLibre();
  let salida = '';
  const hijo: ChildProcess = spawn(process.execPath, ['--conditions=source', '--import', 'tsx', 'src/servidor.ts'], {
    cwd: API,
    env: { ...process.env, DATABASE_URL: 'pglite:memoria', PORT: String(puerto), HOST: '127.0.0.1', LOG_LEVEL: 'warn', USUARIOS_DEMO: 'true', WEB_DIR: WEB, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  hijo.stdout!.on('data', (d) => (salida += d));
  hijo.stderr!.on('data', (d) => (salida += d));
  const url = `http://127.0.0.1:${puerto}`;
  const limite = Date.now() + 60_000;
  for (;;) {
    if (hijo.exitCode != null) throw new Error(`El servidor terminó al arrancar:\n${salida}`);
    try {
      if ((await fetch(`${url}/api/v1/salud`)).ok) break;
    } catch {
      /* todavía no escucha */
    }
    if (Date.now() > limite) throw new Error(`El servidor no respondió en 60 s:\n${salida}`);
    await new Promise((r) => setTimeout(r, 200));
  }
  return {
    url,
    salida: () => salida,
    cerrar: () =>
      new Promise((ok) => {
        if (hijo.exitCode != null) return ok();
        hijo.once('exit', () => ok());
        hijo.kill('SIGTERM');
      }),
  };
}
