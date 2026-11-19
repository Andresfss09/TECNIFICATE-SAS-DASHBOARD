/** Rutas de tableros: crear, copiar, importar, exportar, configurar y borrar. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { aLegacy, CASO_BASE } from '@tecnificate/engine';
import { legacy } from '../../../packages/engine/test/soporte.js';
import { entorno, type Entorno } from './ayuda.js';

let E: Entorno;
before(async () => (E = await entorno()));
after(() => E.cerrar());

describe('Crear y leer tableros', () => {
  it('crea un tablero con el caso base y lo devuelve con revisión 1', async () => {
    const r = await E.pedir('POST', '/api/v1/tableros', { nombre: 'TECNIFICATE', descripcion: 'Prueba' });
    assert.equal(r.estado, 201);
    assert.equal(r.etag, '"1"');
    assert.match(String(r.cabeceras.location), /^\/api\/v1\/tableros\/[0-9a-f-]{36}$/);
    assert.deepEqual(r.cuerpo.tablero, CASO_BASE);
    assert.equal(r.cuerpo.info.revision, 1);
    assert.equal(r.cuerpo.claves.riesgos.length, 5);
    const g = await E.pedir('GET', String(r.cabeceras.location));
    assert.deepEqual(g.cuerpo, r.cuerpo);
  });

  it('copia otro tablero con sus cambios', async () => {
    const { id, ruta } = await E.nuevoTablero();
    await E.pedir('PATCH', `${ruta}/indicadores/F1`, { meta: 33 });
    const r = await E.pedir('POST', '/api/v1/tableros', { nombre: 'Copia', copiarDe: id });
    assert.equal(r.estado, 201);
    assert.equal(r.cuerpo.tablero.indicadores[0].meta, 33);
    assert.notEqual(r.cuerpo.info.id, id);
  });

  it('copiar de un tablero que no existe responde 404', async () => {
    const r = await E.pedir('POST', '/api/v1/tableros', { nombre: 'X', copiarDe: '00000000-0000-4000-8000-000000000000' });
    assert.equal(r.estado, 404);
    assert.equal(r.cuerpo.error.codigo, 'no-encontrado');
  });

  it('lista los tableros', async () => {
    const r = await E.pedir('GET', '/api/v1/tableros');
    assert.equal(r.estado, 200);
    assert.ok(r.cuerpo.length >= 2);
    assert.deepEqual(Object.keys(r.cuerpo[0]).sort(), ['actualizadoEn', 'creadoEn', 'descripcion', 'id', 'nombre', 'revision']);
  });

  it('cambia nombre, inicio y mes actual; un mes fuera del horizonte se rechaza', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await E.pedir('PATCH', ruta, { nombre: 'Renombrado', inicio: '2027-01', mesActual: 4 });
    assert.equal(r.estado, 200);
    assert.equal(r.cuerpo.nombre, 'Renombrado');
    assert.equal(r.etag, '"2"');
    const t = (await E.pedir('GET', ruta)).cuerpo.tablero;
    assert.deepEqual(t.meta, { inicio: '2027-01', mesActual: 4, horizonte: 36 });
    assert.equal((await E.pedir('PATCH', ruta, { mesActual: 40 })).estado, 400);
    assert.equal((await E.pedir('PATCH', ruta, { inicio: '2027-13' })).estado, 400);
    assert.equal((await E.pedir('PATCH', ruta, { mesActual: null })).estado, 200);
  });

  it('elimina un tablero; después no existe', async () => {
    const { ruta } = await E.nuevoTablero();
    assert.equal((await E.pedir('DELETE', ruta)).estado, 204);
    assert.equal((await E.pedir('GET', ruta)).estado, 404);
    assert.equal((await E.pedir('DELETE', ruta)).estado, 404);
  });
});

describe('Importar y exportar', () => {
  it('importa el JSON que exporta el tablero HTML original', async () => {
    const exportadoHtml = { app: 'tecnificate-cio', v: 2, exportado: '2026-11-13T00:00:00Z', D: legacy().CASE };
    const r = await E.pedir('POST', '/api/v1/tableros/importar', { nombre: 'Desde el HTML', datos: exportadoHtml });
    assert.equal(r.estado, 201);
    assert.deepEqual(r.cuerpo.tablero, CASO_BASE);
  });

  it('exportar e importar devuelve el mismo tablero, en los dos formatos', async () => {
    const { ruta } = await E.nuevoTablero();
    await E.pedir('POST', `${ruta}/mediciones`, { indicadorId: 'C1', mes: 2, valor: 18.5 });
    await E.pedir('PATCH', `${ruta}/acciones/I-09`, { fin: 12 });
    const original = (await E.pedir('GET', ruta)).cuerpo.tablero;
    for (const formato of ['motor', 'html']) {
      const ex = await E.pedir('GET', `${ruta}/exportar?formato=${formato}`);
      assert.equal(ex.estado, 200);
      assert.match(String(ex.cabeceras['content-disposition']), /attachment; filename="prueba\.json"/);
      const datos = formato === 'motor' ? ex.cuerpo.datos : ex.cuerpo;
      if (formato === 'html') assert.deepEqual(ex.cuerpo.D, aLegacy(original));
      const im = await E.pedir('POST', '/api/v1/tableros/importar', { nombre: `Reimportado ${formato}`, datos });
      assert.equal(im.estado, 201, JSON.stringify(im.cuerpo));
      assert.deepEqual(im.cuerpo.tablero, original);
    }
  });

  it('rechaza un archivo inválido y dice dónde está cada problema', async () => {
    const malo = JSON.parse(JSON.stringify(CASO_BASE));
    malo.acciones[0].fin = 40;
    malo.indicadores[2].impulsores.push({ accionId: 'I-99', peso: 50 });
    malo.mediciones.push({ indicadorId: 'F2', mes: 3, valor: 1 });
    malo.evaluaciones[0].puntajes.pop();
    let r = await E.pedir('POST', '/api/v1/tableros/importar', { nombre: 'Malo', datos: malo });
    assert.equal(r.estado, 400);
    assert.deepEqual(r.cuerpo.error.detalles.map((d: { campo: string }) => d.campo).sort(), ['acciones[0].fin', 'evaluaciones[0].puntajes']);
    malo.acciones[0].fin = 3;
    malo.evaluaciones[0].puntajes.push(1);
    r = await E.pedir('POST', '/api/v1/tableros/importar', { nombre: 'Malo', datos: malo });
    assert.equal(r.estado, 400);
    assert.equal(r.cuerpo.error.mensaje, 'El tablero importado tiene referencias que no cuadran.');
    assert.deepEqual(r.cuerpo.error.detalles, [
      { campo: 'indicadores[2].impulsores[1].accionId', mensaje: 'La acción I-99 no existe.' },
      { campo: 'mediciones[0].indicadorId', mensaje: 'F2 se calcula y no admite mediciones.' },
    ]);
  });

  it('rechaza algo que no es un tablero', async () => {
    const r = await E.pedir('POST', '/api/v1/tableros/importar', { nombre: 'Nada', datos: { hola: 'mundo' } });
    assert.equal(r.estado, 400);
    const l = await E.pedir('POST', '/api/v1/tableros/importar', { nombre: 'Nada', datos: { kpis: 'no' } });
    assert.equal(l.estado, 400);
    assert.match(l.cuerpo.error.mensaje, /no es una exportación del tablero/);
  });

  it('reemplaza el contenido de un tablero existente, con control de revisión', async () => {
    const { ruta } = await E.nuevoTablero();
    const nuevo = JSON.parse(JSON.stringify(CASO_BASE));
    nuevo.riesgos.push({ nombre: 'Cambio de gerencia', respuesta: 'Plan de transición', probabilidad: 1, impacto: 3 });
    assert.equal((await E.pedir('PUT', `${ruta}/contenido`, { datos: nuevo }, { 'if-match': '"9"' })).estado, 412);
    const r = await E.pedir('PUT', `${ruta}/contenido`, { datos: nuevo }, { 'if-match': '"1"' });
    assert.equal(r.estado, 200);
    assert.equal(r.cuerpo.tablero.riesgos.length, 6);
    assert.equal(r.etag, '"2"');
  });
});

describe('Parámetros y pesos', () => {
  it('cambia parámetros; los umbrales deben quedar coherentes', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await E.pedir('PATCH', `${ruta}/parametros`, { umbralModerado: 70, lente: 'final', accionMedicion: 'I-07' });
    assert.equal(r.estado, 200);
    assert.equal(r.cuerpo.parametros.umbralModerado, 70);
    assert.equal(r.cuerpo.parametros.accionMedicion, 'I-07');
    const malo = await E.pedir('PATCH', `${ruta}/parametros`, { umbralModerado: 88 });
    assert.equal(malo.estado, 400);
    assert.deepEqual(malo.cuerpo.error.detalles, [{ campo: 'umbralNormal', mensaje: 'El umbral normal debe estar entre el moderado más 5 y 100.' }]);
    const inexistente = await E.pedir('PATCH', `${ruta}/parametros`, { accionMedicion: 'I-77' });
    assert.equal(inexistente.estado, 400);
    assert.equal((await E.pedir('GET', `${ruta}/parametros`)).cuerpo.lente, 'final');
  });

  it('con otra acción de medición, ya se puede quitar I-04', async () => {
    const { ruta } = await E.nuevoTablero();
    assert.equal((await E.pedir('DELETE', `${ruta}/acciones/I-04`)).estado, 409);
    await E.pedir('PATCH', `${ruta}/parametros`, { accionMedicion: 'I-03' });
    assert.equal((await E.pedir('DELETE', `${ruta}/acciones/I-04`)).estado, 200);
  });

  it('cambia los pesos de las perspectivas', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await E.pedir('PATCH', `${ruta}/pesos`, { F: 40, A: 10 });
    assert.equal(r.estado, 200);
    assert.deepEqual(r.cuerpo.pesos, { F: 40, C: 25, P: 25, A: 10 });
    assert.equal((await E.pedir('PATCH', `${ruta}/pesos`, { F: 120 })).estado, 400);
    assert.equal((await E.pedir('PATCH', `${ruta}/pesos`, { X: 10 })).estado, 400);
  });
});
