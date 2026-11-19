/**
 * La API sirve la interfaz compilada: archivos con caché larga, rutas de la interfaz
 * que devuelven index.html, y una política de contenido que solo permite este origen.
 */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { construirApp, type App } from '../src/app.js';
import { leerConfiguracion, WEB_POR_DEFECTO } from '../src/config.js';
import { crearDbPglite, type Db } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { crearUsuariosDemo } from '../src/seguridad/arranque.js';
import { cliente } from './ayuda.js';

let db: Db;
let app: App;
let carpeta: string;
before(async () => {
  carpeta = await mkdtemp(join(tmpdir(), 'web-'));
  await mkdir(join(carpeta, 'assets'));
  await writeFile(join(carpeta, 'index.html'), '<!doctype html><title>Tablero</title><div id="raiz"></div>');
  await writeFile(join(carpeta, 'assets', 'index-abc123.js'), 'console.log(1)');
  await writeFile(join(carpeta, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  db = await crearDbPglite();
  await migrar(db);
  app = await construirApp({ db, web: carpeta });
  await app.ready();
});
after(async () => {
  await app.close();
  await db.cerrar();
  await rm(carpeta, { recursive: true, force: true });
});

describe('Interfaz web servida por la API', () => {
  it('la raíz y cualquier ruta de la interfaz devuelven index.html, sin caché', async () => {
    for (const url of ['/', '/entrar', '/t/1b4e28ba-2fa1-11d2-883f-0016d3cca427/resumen?mes=12', '/usuarios']) {
      const r = await app.inject({ method: 'GET', url, headers: { accept: 'text/html' } });
      assert.equal(r.statusCode, 200, url);
      assert.match(r.headers['content-type'] as string, /text\/html/);
      assert.match(r.body, /<div id="raiz">/);
      assert.equal(r.headers['cache-control'], 'no-cache');
    }
  });

  it('los archivos con hash se guardan en caché un año; los demás no', async () => {
    const js = await app.inject({ method: 'GET', url: '/assets/index-abc123.js' });
    assert.equal(js.statusCode, 200);
    assert.equal(js.headers['cache-control'], 'public, max-age=31536000, immutable');
    const ico = await app.inject({ method: 'GET', url: '/favicon.svg' });
    assert.equal(ico.headers['cache-control'], 'no-cache');
    assert.equal((await app.inject({ method: 'GET', url: '/assets/no-existe.js' })).statusCode, 404, 'un archivo que falta no devuelve index.html');
  });

  it('la interfaz solo puede cargar código y datos de este mismo servidor, y no se puede incrustar', async () => {
    const r = await app.inject({ method: 'GET', url: '/' });
    const csp = r.headers['content-security-policy'] as string;
    for (const d of ["default-src 'self'", "script-src 'self'", "connect-src 'self'", "frame-ancestors 'none'", "object-src 'none'"]) assert.ok(csp.includes(d), d);
    assert.equal(r.headers['x-frame-options'], 'DENY');
  });

  it('la API sigue respondiendo JSON, también sus errores 404', async () => {
    const r = await cliente(app)('GET', '/api/v1/no-existe');
    assert.equal(r.estado, 404);
    assert.equal(r.cuerpo.error.codigo, 'no-encontrado');
    const info = await cliente(app)('GET', '/api');
    assert.equal(info.cuerpo.web, '/');
    assert.equal(info.cuerpo.api, '/api/v1');
  });

  it('la salud dice si están los usuarios de demostración, para que la entrada los ofrezca', async () => {
    assert.equal((await cliente(app)('GET', '/api/v1/salud')).cuerpo.demo, false);
    await crearUsuariosDemo(db);
    assert.equal((await cliente(app)('GET', '/api/v1/salud')).cuerpo.demo, true);
  });

  it('sin la carpeta compilada, la raíz describe la API como antes', async () => {
    const otra = await construirApp({ db, web: join(carpeta, 'no-existe'), documentacion: false });
    const r = await cliente(otra)('GET', '/');
    assert.equal(r.cuerpo.api, '/api/v1');
    assert.equal(r.cuerpo.web, null);
    assert.equal((await cliente(otra)('GET', '/entrar')).estado, 404);
    await otra.close();
  });

  it('por defecto busca la interfaz en apps/web/dist; WEB_DIR la cambia y vacío la apaga', () => {
    assert.match(leerConfiguracion({}).web!, /apps[\\/]web[\\/]dist$/);
    assert.equal(leerConfiguracion({}).web, WEB_POR_DEFECTO);
    assert.equal(leerConfiguracion({ WEB_DIR: '/srv/web' }).web, '/srv/web');
    assert.equal(leerConfiguracion({ WEB_DIR: '' }).web, null);
  });
});
