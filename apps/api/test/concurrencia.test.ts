/**
 * Control de concurrencia. Cada cambio bloquea la fila del tablero y sube su revisión;
 * con If-Match, un cliente que editaba una versión vieja recibe 412 en vez de pisar
 * lo que otra persona guardó.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { entorno, type Entorno } from './ayuda.js';

let E: Entorno;
before(async () => (E = await entorno()));
after(() => E.cerrar());

describe('Revisión y ETag', () => {
  it('cada cambio sube la revisión en uno y la informa en ETag', async () => {
    const { ruta } = await E.nuevoTablero();
    assert.equal((await E.pedir('GET', ruta)).etag, '"1"');
    assert.equal((await E.pedir('PATCH', `${ruta}/indicadores/F1`, { meta: 35 })).etag, '"2"');
    assert.equal((await E.pedir('POST', `${ruta}/riesgos`, { nombre: 'R', probabilidad: 1, impacto: 1 })).etag, '"3"');
    assert.equal((await E.pedir('GET', `${ruta}/riesgos`)).etag, '"3"');
  });

  it('las lecturas y las simulaciones no cambian la revisión', async () => {
    const { ruta } = await E.nuevoTablero();
    await E.pedir('GET', `${ruta}/corte?mes=12`);
    await E.pedir('POST', `${ruta}/simulaciones`, { retraso: 4 });
    await E.pedir('GET', `${ruta}/exportar`);
    assert.equal((await E.pedir('GET', ruta)).etag, '"1"');
  });

  it('un cambio rechazado no sube la revisión', async () => {
    const { ruta } = await E.nuevoTablero();
    assert.equal((await E.pedir('PATCH', `${ruta}/acciones/I-01`, { inicio: 9 })).estado, 400);
    assert.equal((await E.pedir('DELETE', `${ruta}/acciones/I-04`)).estado, 409);
    assert.equal((await E.pedir('GET', ruta)).etag, '"1"');
  });
});

describe('If-Match', () => {
  it('acepta la revisión actual, con o sin comillas, y rechaza una vieja con 412', async () => {
    const { ruta } = await E.nuevoTablero();
    assert.equal((await E.pedir('PATCH', `${ruta}/indicadores/F1`, { meta: 35 }, { 'if-match': '"1"' })).estado, 200);
    assert.equal((await E.pedir('PATCH', `${ruta}/indicadores/F1`, { meta: 34 }, { 'if-match': '2' })).estado, 200);
    const viejo = await E.pedir('PATCH', `${ruta}/indicadores/F1`, { meta: 20 }, { 'if-match': '"1"' });
    assert.equal(viejo.estado, 412);
    assert.equal(viejo.cuerpo.error.codigo, 'revision');
    assert.match(viejo.cuerpo.error.mensaje, /va en la revisión 3 y usted tenía la 1/);
    assert.equal((await E.pedir('GET', `${ruta}/indicadores/F1`)).cuerpo.meta, 34);
  });

  it('una cabecera mal formada es un error de validación', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await E.pedir('PATCH', `${ruta}/indicadores/F1`, { meta: 35 }, { 'if-match': 'revision-uno' });
    assert.equal(r.estado, 400);
    assert.equal(r.cuerpo.error.detalles[0].campo, 'If-Match');
  });
});

describe('Peticiones simultáneas', () => {
  it('20 cambios a la vez sin If-Match: todos se aplican, uno tras otro, sin perder ninguno', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await Promise.all(
      Array.from({ length: 20 }, (_, i) => E.pedir('POST', `${ruta}/riesgos`, { nombre: `Riesgo ${i}`, probabilidad: 1 + (i % 3), impacto: 1 })),
    );
    assert.ok(r.every((x) => x.estado === 201));
    const revisiones = r.map((x) => x.cuerpo.revision).sort((a, b) => a - b);
    assert.deepEqual(revisiones, Array.from({ length: 20 }, (_, i) => i + 2));
    assert.equal((await E.pedir('GET', `${ruta}/riesgos`)).cuerpo.length, 25);
  });

  it('10 personas editan la misma versión a la vez: gana una y las otras 9 reciben 412', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await Promise.all(Array.from({ length: 10 }, (_, i) => E.pedir('PATCH', `${ruta}/indicadores/C1`, { meta: 10 + i }, { 'if-match': '"1"' })));
    const estados = r.map((x) => x.estado).sort();
    assert.deepEqual(estados, [200, ...Array(9).fill(412)]);
    const ganador = r.find((x) => x.estado === 200)!.cuerpo.indicador.meta;
    assert.equal((await E.pedir('GET', `${ruta}/indicadores/C1`)).cuerpo.meta, ganador);
    assert.equal((await E.pedir('GET', ruta)).etag, '"2"');
  });
});
