/** Piezas de la interfaz que no necesitan navegador: cliente HTTP, escenarios, formularios, gráfico. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CASO_BASE, nuevoEscenario } from '@tecnificate/engine';
import { errorDesdeRespuesta, ErrorApi, revisionDeEtag } from '../src/api/cliente';
import { cambiados } from '../src/componentes/Formulario';
import { topeRedondo } from '../src/componentes/Grafico';
import { aplicarAjustes, escenarioPredefinido, paraMotor } from '../src/estado/corte';
import { valorLegible } from '../src/paginas/Historial';

describe('Cliente de la API', () => {
  it('convierte el error de la API en ErrorApi, con el detalle de cada campo', () => {
    const e = errorDesdeRespuesta(400, { error: { codigo: 'validacion', mensaje: 'Datos no válidos', detalles: [{ campo: 'impactos[2]', mensaje: 'Máximo 10' }] } });
    assert.ok(e instanceof ErrorApi);
    assert.equal(e.estado, 400);
    assert.equal(e.codigo, 'validacion');
    assert.equal(e.delCampo('impactos'), 'Máximo 10', 'un campo de lista encuentra el error de sus elementos');
    assert.equal(e.delCampo('meta'), undefined);
  });

  it('una respuesta sin el formato de error da un mensaje genérico según el estado', () => {
    assert.equal(errorDesdeRespuesta(502, null).codigo, 'interno');
    assert.match(errorDesdeRespuesta(418, 'texto').message, /418/);
  });

  it('lee la revisión de la cabecera ETag', () => {
    assert.equal(revisionDeEtag('"7"'), 7);
    assert.equal(revisionDeEtag('W/"12"'), 12);
    assert.equal(revisionDeEtag(null), undefined);
    assert.equal(revisionDeEtag('"abc"'), undefined);
  });
});

describe('Escenarios del simulador', () => {
  it('el predefinido financia todos los proyectos del tablero', () => {
    const e = escenarioPredefinido('pes', CASO_BASE);
    assert.equal(e.ritmo, nuevoEscenario('pes').ritmo);
    assert.deepEqual(Object.keys(e.proyectos).sort(), CASO_BASE.proyectos.map((p) => p.id).sort());
    assert.ok(Object.values(e.proyectos).every(Boolean));
  });

  it('los ajustes se suman al escenario sin perder las fases ni los proyectos no tocados', () => {
    const base = escenarioPredefinido('plan', CASO_BASE);
    const e = aplicarAjustes(base, { ritmo: 80, fases: { 3: false }, proyectos: { PY2: false }, exigencia: 120 });
    assert.equal(e.ritmo, 80);
    assert.deepEqual(e.fases, { 1: true, 2: true, 3: false, 4: true });
    assert.equal(e.proyectos.PY1, true);
    assert.equal(e.proyectos.PY2, false);
    assert.equal((e as unknown as Record<string, unknown>).exigencia, undefined, 'la exigencia es del tablero, no del escenario');
  });

  it('un escenario guardado pierde los datos de la base y sus fases vuelven a ser números', () => {
    const e = paraMotor({ ...nuevoEscenario('opt'), id: 'x', fases: { '1': true, '2': false } as never, predefinido: false, creadoEn: 'hoy' });
    assert.deepEqual(Object.keys(e).sort(), ['efectividad', 'fases', 'id', 'nombre', 'proyectos', 'retraso', 'ritmo', 'sobrecosto']);
    assert.equal(e.fases[2], false);
  });
});

describe('Formularios, gráfico e historial', () => {
  it('un PATCH lleva solo los campos que cambiaron', () => {
    assert.deepEqual(cambiados({ a: 1, b: 'x', c: [1, 2] }, { a: 1, b: 'y', c: [1, 2] }), { b: 'y' });
    assert.deepEqual(cambiados({ meta: 40 as number | null }, { meta: null }), { meta: null });
  });

  it('el tope del eje es un número redondo', () => {
    assert.deepEqual([88, 100, 1.4, 23000, 0].map(topeRedondo), [100, 100, 1.5, 25000, 1]);
  });

  it('los valores del historial se leen en una línea', () => {
    assert.equal(valorLegible(null), '—');
    assert.equal(valorLegible(''), '(vacío)');
    assert.equal(valorLegible('Gerencia'), '«Gerencia»');
    assert.equal(valorLegible(true), 'sí');
    assert.equal(valorLegible(1234.5), (1234.5).toLocaleString('es-CO'));
    assert.ok(valorLegible({ largo: 'x'.repeat(300) }).endsWith('…'));
  });
});
