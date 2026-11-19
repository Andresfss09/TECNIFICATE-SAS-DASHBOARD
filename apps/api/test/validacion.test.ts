/** Todas las respuestas de error tienen la misma forma y explican qué corregir. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { construirApp } from '../src/app.js';
import { cliente, entorno, type Entorno, type Respuesta } from './ayuda.js';

let E: Entorno;
let ruta: string;
before(async () => {
  E = await entorno();
  ruta = (await E.nuevoTablero()).ruta;
});
after(() => E.cerrar());

function esError(r: Respuesta, estado: number, codigo: string): void {
  assert.equal(r.estado, estado, JSON.stringify(r.cuerpo));
  assert.equal(r.cuerpo.error.codigo, codigo);
  assert.equal(typeof r.cuerpo.error.mensaje, 'string');
  assert.ok(r.cuerpo.error.mensaje.length > 10);
}

describe('Forma de los errores', () => {
  it('campo desconocido: dice cuál es', async () => {
    const r = await E.pedir('PATCH', `${ruta}/indicadores/F1`, { metaa: 30, meta: 30 });
    esError(r, 400, 'validacion');
    assert.deepEqual(r.cuerpo.error.detalles, [{ campo: 'metaa', mensaje: 'Campo no reconocido: revise cómo está escrito.' }]);
  });

  it('tipo equivocado y fuera de rango: dice el campo y el problema en español', async () => {
    const r = await E.pedir('PATCH', `${ruta}/acciones/I-01`, { fase: 'dos', inicio: 0 });
    esError(r, 400, 'validacion');
    const d = Object.fromEntries(r.cuerpo.error.detalles.map((x: { campo: string; mensaje: string }) => [x.campo, x.mensaje]));
    assert.match(d.fase, /se esperaba número/);
    assert.match(d.inicio, /Demasiado pequeño/);
  });

  it('un campo dentro de una lista se nombra con su posición', async () => {
    const r = await E.pedir('PATCH', `${ruta}/indicadores/F1`, { impulsores: [{ accionId: 'I-11', peso: 50 }, { accionId: 'I-06', peso: 150 }] });
    esError(r, 400, 'validacion');
    assert.equal(r.cuerpo.error.detalles[0].campo, 'impulsores[1].peso');
  });

  it('un PATCH vacío pide al menos un campo', async () => {
    const r = await E.pedir('PATCH', `${ruta}/indicadores/F1`, {});
    esError(r, 400, 'validacion');
    assert.match(r.cuerpo.error.detalles[0].mensaje, /al menos un campo/);
  });

  it('un id que no es UUID se rechaza antes de llegar a la base', async () => {
    esError(await E.pedir('GET', '/api/v1/tableros/123'), 400, 'validacion');
  });

  it('un tablero que no existe es 404', async () => {
    esError(await E.pedir('GET', '/api/v1/tableros/00000000-0000-4000-8000-000000000000/corte'), 404, 'no-encontrado');
    esError(await E.pedir('PATCH', '/api/v1/tableros/00000000-0000-4000-8000-000000000000/indicadores/F1', { meta: 1 }), 404, 'no-encontrado');
  });

  it('una ruta que no existe es 404 y señala la documentación', async () => {
    const r = await E.pedir('GET', '/api/v1/tablerito');
    esError(r, 404, 'no-encontrado');
    assert.match(r.cuerpo.error.mensaje, /\/docs/);
  });

  it('JSON roto, sin Content-Type de JSON o demasiado grande', async () => {
    let r = await E.app.inject({ method: 'PATCH', url: `${ruta}/indicadores/F1`, payload: '{"meta": 3', headers: { 'content-type': 'application/json', ...E.auth } });
    assert.equal(r.statusCode, 400);
    assert.equal(r.json().error.mensaje, 'El cuerpo de la petición no es JSON válido.');
    r = await E.app.inject({ method: 'PATCH', url: `${ruta}/indicadores/F1`, payload: 'meta=3', headers: { 'content-type': 'text/plain', ...E.auth } });
    assert.equal(r.statusCode, 415);
    assert.match(r.json().error.mensaje, /application\/json/);
    r = await E.app.inject({ method: 'POST', url: '/api/v1/tableros/importar', payload: { nombre: 'x', datos: 'x'.repeat(3 * 1024 * 1024) }, headers: E.auth });
    assert.equal(r.statusCode, 413);
  });

  it('un error inesperado sale como 500 sin detalles internos', async () => {
    const app = await construirApp({ db: E.db, documentacion: false });
    app.get('/api/v1/__falla', async () => {
      throw new Error('secreto interno: contraseña 123');
    });
    const r = await cliente(app)('GET', '/api/v1/__falla');
    esError(r, 500, 'interno');
    assert.doesNotMatch(r.texto, /secreto|contraseña/);
    await app.close();
  });
});
