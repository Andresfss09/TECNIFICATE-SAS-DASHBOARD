/**
 * El servidor de verdad: se arranca como proceso aparte, se le habla por HTTP,
 * se apaga con SIGTERM y se vuelve a arrancar para comprobar que los datos
 * quedaron guardados en disco.
 */
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let carpeta: string;
let puerto: number;

const puertoLibre = () =>
  new Promise<number>((ok) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => ok(p));
    });
  });

interface Proceso {
  hijo: ChildProcess;
  salida: () => string;
  terminar: () => Promise<number | null>;
}

async function arrancar(entorno: Record<string, string> = {}): Promise<Proceso> {
  let salida = '';
  const hijo = spawn(process.execPath, ['--conditions=source', '--import', 'tsx', 'src/servidor.ts'], {
    cwd: RAIZ,
    env: { ...process.env, DATABASE_URL: `pglite:${join(carpeta, 'datos', 'pglite')}`, PORT: String(puerto), HOST: '127.0.0.1', LOG_LEVEL: 'info', ...entorno },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  hijo.stdout!.on('data', (d) => (salida += d));
  hijo.stderr!.on('data', (d) => (salida += d));
  const limite = Date.now() + 60_000;
  for (;;) {
    if (hijo.exitCode != null) throw new Error(`El servidor terminó al arrancar:\n${salida}`);
    try {
      if ((await fetch(`http://127.0.0.1:${puerto}/api/v1/salud`)).ok) break;
    } catch {
      /* todavía no escucha */
    }
    if (Date.now() > limite) throw new Error(`El servidor no respondió en 60 s:\n${salida}`);
    await new Promise((r) => setTimeout(r, 250));
  }
  return {
    hijo,
    salida: () => salida,
    terminar: () =>
      new Promise((ok) => {
        hijo.once('exit', (codigo) => ok(codigo));
        hijo.kill('SIGTERM');
      }),
  };
}

let token = '';
const api = (ruta: string, init: RequestInit = {}) =>
  fetch(`http://127.0.0.1:${puerto}/api/v1${ruta}`, { ...init, headers: { authorization: `Bearer ${token}`, ...(init.headers as Record<string, string>) } });

/** Inicia sesión por HTTP y guarda el token para las siguientes peticiones. */
async function entrar(correo: string, clave: string): Promise<Response> {
  const r = await fetch(`http://127.0.0.1:${puerto}/api/v1/auth/sesion`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ correo, clave }),
  });
  if (r.ok) token = ((await r.clone().json()) as { token: string }).token;
  return r;
}

before(async () => {
  carpeta = await mkdtemp(join(tmpdir(), 'tablero-'));
  puerto = await puertoLibre();
});
after(() => rm(carpeta, { recursive: true, force: true }));

describe('Servidor real con datos en disco', () => {
  let id: string;

  it('arranca en una instalación nueva (sin la carpeta de datos), migra, siembra el caso, crea el CIO y responde', async () => {
    const p = await arrancar();
    try {
      assert.match(p.salida(), /Migraciones aplicadas: 001, 002/);
      assert.match(p.salida(), /se creó el tablero del caso TECNIFICATE/);
      /* Sin ADMIN_CLAVE: contraseña temporal en el registro, una sola vez */
      const m = /se creó el CIO cio@tecnificate\.local con la contraseña temporal (\S+) /.exec(p.salida());
      assert.ok(m, `No aparece la contraseña temporal en:\n${p.salida()}`);
      assert.equal((await api('/tableros')).status, 401);
      assert.equal((await entrar('cio@tecnificate.local', m[1]!)).status, 200);
      assert.equal((await api('/tableros')).status, 403, 'con la contraseña temporal solo puede cambiarla');
      const cambio = await api('/auth/clave', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ claveActual: m[1], claveNueva: 'Clave-Servidor-2026' }),
      });
      assert.equal(cambio.status, 200);
      const tableros = (await (await api('/tableros')).json()) as { id: string }[];
      assert.equal(tableros.length, 1);
      id = tableros[0]!.id;
      const r = await api(`/tableros/${id}/indicadores/F1`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', 'if-match': '"1"' },
        body: JSON.stringify({ meta: 35 }),
      });
      assert.equal(r.status, 200);
      assert.equal(r.headers.get('etag'), '"2"');
      const docs = await fetch(`http://127.0.0.1:${puerto}/docs/json`);
      assert.equal(docs.status, 200);
    } finally {
      assert.equal(await p.terminar(), 0, 'debe cerrar limpio con SIGTERM');
    }
    assert.match(p.salida(), /SIGTERM recibida: cerrando/);
  });

  it('al volver a arrancar conserva los datos, los usuarios y el historial, y no siembra de nuevo', async () => {
    const p = await arrancar({ ADMIN_CLAVE: 'Otra-Clave-2026' });
    try {
      assert.doesNotMatch(p.salida(), /Migraciones aplicadas/);
      assert.doesNotMatch(p.salida(), /se creó el tablero/);
      assert.doesNotMatch(p.salida(), /se creó el CIO/, 'ya hay usuarios: ADMIN_CLAVE no cambia nada');
      assert.equal((await entrar('cio@tecnificate.local', 'Otra-Clave-2026')).status, 401);
      assert.equal((await entrar('cio@tecnificate.local', 'Clave-Servidor-2026')).status, 200, 'vale la contraseña que se puso al cambiar la temporal');
      const h = (await (await api(`/tableros/${id}/historial`)).json()) as { entradas: { resumen: string; usuario: { nombre: string } }[] };
      assert.equal(h.entradas[0]!.usuario.nombre, 'Administrador (CIO)');
      assert.match(h.entradas[0]!.resumen, /F1 · .*: meta 40 → 35/);
      const tableros = (await (await api('/tableros')).json()) as { id: string }[];
      assert.equal(tableros.length, 1);
      const f1 = (await (await api(`/tableros/${id}/indicadores/F1`)).json()) as { meta: number };
      assert.equal(f1.meta, 35);
      const t = await api(`/tableros/${id}`);
      assert.equal(t.headers.get('etag'), '"2"');
    } finally {
      assert.equal(await p.terminar(), 0);
    }
  });

  it('con una base de datos inaccesible termina con un error claro', async () => {
    const hijo = spawn(process.execPath, ['--conditions=source', '--import', 'tsx', 'src/servidor.ts'], {
      cwd: RAIZ,
      env: { ...process.env, DATABASE_URL: 'mysql://nada', PORT: String(puerto) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let salida = '';
    hijo.stderr!.on('data', (d) => (salida += d));
    const codigo = await new Promise((ok) => hijo.once('exit', ok));
    assert.equal(codigo, 1);
    assert.match(salida, /No se pudo iniciar la API: DATABASE_URL no reconocida/);
  });
});
