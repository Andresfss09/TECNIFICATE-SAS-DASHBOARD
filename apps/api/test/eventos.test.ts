/**
 * Canal SSE de sincronización en vivo y cabeceras CORS para despliegues separados.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { construirApp } from '../src/app.js';
import { entorno, type Entorno } from './ayuda.js';

let E: Entorno;
let tableroId: string;
let ruta: string;

before(async () => {
  E = await entorno();
  const t = await E.nuevoTablero();
  tableroId = t.id;
  ruta = t.ruta;
});
after(() => E.cerrar());

describe('Sincronización en tiempo real (SSE) y CORS', () => {
  it('responde JSON instantáneo sin cabecera text/event-stream', async () => {
    const r = await E.pedir<{ tableroId: string; revision: number; ts: string }>('GET', `${ruta}/eventos`);
    assert.equal(r.estado, 200);
    assert.equal(r.cuerpo.tableroId, tableroId);
    assert.equal(typeof r.cuerpo.revision, 'number');
    assert.ok(Date.parse(r.cuerpo.ts) > 0);
  });

  it('emite conectado, incluye CORS y notifica tablero_actualizado al guardar un cambio', async () => {
    const srv = await entorno(undefined, { web: '', corsOrigen: ['https://panel.tecnificate.demo'] });
    try {
      const creado = await srv.nuevoTablero(undefined, 'Tablero SSE');
      const dir = await srv.app.listen({ port: 0, host: '127.0.0.1' });
      const token = srv.usuarios.cio.token;
      const ctrl = new AbortController();

      const streamRes = await fetch(`${dir}/api/v1/tableros/${creado.id}/eventos?token=${encodeURIComponent(token)}`, {
        headers: { accept: 'text/event-stream', origin: 'https://panel.tecnificate.demo' },
        signal: ctrl.signal,
      });
      assert.equal(streamRes.status, 200);
      assert.match(streamRes.headers.get('content-type') ?? '', /text\/event-stream/);
      assert.equal(streamRes.headers.get('access-control-allow-origin'), 'https://panel.tecnificate.demo');

      const reader = streamRes.body!.getReader();
      const decoder = new TextDecoder();
      let recibido = '';
      const leerHasta = async (patron: RegExp) => {
        const limite = Date.now() + 5000;
        while (!patron.test(recibido)) {
          if (Date.now() > limite) throw new Error(`Tiempo agotado esperando ${patron}. Recibido:\n${recibido}`);
          const { value, done } = await reader.read();
          if (done) break;
          recibido += decoder.decode(value, { stream: true });
        }
      };

      await leerHasta(/event: conectado/);
      assert.match(recibido, new RegExp(creado.id));

      const patch = await fetch(`${dir}/api/v1/tableros/${creado.id}/indicadores/F1`, {
        method: 'PATCH',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', origin: 'https://panel.tecnificate.demo' },
        body: JSON.stringify({ meta: 36 }),
      });
      assert.equal(patch.status, 200);

      await leerHasta(/event: tablero_actualizado/);
      assert.match(recibido, /"revision":2/);
      ctrl.abort();
      await reader.cancel().catch(() => undefined);
    } finally {
      await srv.cerrar();
    }
  });

  it('responde preflight OPTIONS y cabeceras CORS en rutas JSON', async () => {
    const app = await construirApp({ db: E.db, web: '', corsOrigen: ['https://panel.tecnificate.demo'] });
    await app.ready();
    try {
      const pre = await app.inject({
        method: 'OPTIONS',
        url: '/api/v1/salud',
        headers: { origin: 'https://panel.tecnificate.demo', 'access-control-request-method': 'GET' },
      });
      assert.equal(pre.statusCode, 204);
      assert.equal(pre.headers['access-control-allow-origin'], 'https://panel.tecnificate.demo');
      assert.equal(pre.headers['access-control-expose-headers'], 'ETag');

      const get = await app.inject({
        method: 'GET',
        url: '/api/v1/salud',
        headers: { origin: 'https://panel.tecnificate.demo' },
      });
      assert.equal(get.statusCode, 200);
      assert.equal(get.headers['access-control-allow-origin'], 'https://panel.tecnificate.demo');
      assert.equal(get.headers['vary'], 'Origin');
    } finally {
      await app.close();
    }
  });
});
