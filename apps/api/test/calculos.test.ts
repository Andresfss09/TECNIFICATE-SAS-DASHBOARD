/** Los cálculos del servidor deben ser exactamente los del motor. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { alertas, calcular, csvIndicadores, nuevoEscenario, type Tablero } from '@tecnificate/engine';
import { AHORA, entorno, type Entorno } from './ayuda.js';

let E: Entorno;
let ruta: string;
let tablero: Tablero;
before(async () => {
  E = await entorno();
  ruta = (await E.nuevoTablero()).ruta;
  tablero = (await E.pedir('GET', ruta)).cuerpo.tablero;
});
after(() => E.cerrar());

const motor = (t: Tablero, id = 'plan') => JSON.parse(JSON.stringify(calcular(t, nuevoEscenario(id), { ahora: AHORA })));

describe('Resultado completo', () => {
  it('es idéntico al del motor, en los tres escenarios', async () => {
    for (const id of ['plan', 'pes', 'opt']) {
      const r = await E.pedir('GET', `${ruta}/resultado?escenario=${id}`);
      assert.equal(r.estado, 200);
      assert.deepEqual(r.cuerpo, motor(tablero, id), id);
    }
  });
});

describe('Corte de un mes', () => {
  it('por defecto usa el mes actual del plan; en la línea base salen las cifras de los entregables', async () => {
    const r = await E.pedir('GET', `${ruta}/corte`);
    assert.equal(r.estado, 200);
    const c = r.cuerpo;
    assert.deepEqual(c.corte, { mes: 0, fecha: 'nov 2026', fechaLarga: 'noviembre de 2026', tipo: 'Línea base', mesActual: 0, horizonte: 36, ciclo: 1 });
    assert.equal(c.resumen.madurez.nivel, 'En desarrollo');
    assert.equal(c.resumen.bsc.total, 153);
    assert.deepEqual(c.resumen.conteo, { ok: 1, mod: 0, crit: 7, nd: 6, sm: 0 });
    assert.equal(c.indicadores.find((k: { id: string }) => k.id === 'F1').valorTexto, '80 %');
    assert.deepEqual(c.cassidy.map((x: { puntaje: number }) => x.puntaje), [258, 214, 132]);
    assert.equal(c.madurez.brechas[0].prioridad, 9);
    assert.equal(c.riesgos.filter((x: { nivel: string }) => x.nivel === 'crit').length, 4);
  });

  it('en el mes 12 del pesimista coincide con el motor: indicadores, alertas y presupuesto', async () => {
    const c = (await E.pedir('GET', `${ruta}/corte?mes=12&escenario=pes&ciclo=3`)).cuerpo;
    const R = motor(tablero, 'pes');
    for (const k of c.indicadores) {
      assert.equal(k.valor, R.indicadores[k.id][12].valor, k.id);
      assert.equal(k.estado, R.indicadores[k.id][12].estado, k.id);
    }
    assert.deepEqual(c.alertas, JSON.parse(JSON.stringify(alertas(tablero, calcular(tablero, nuevoEscenario('pes'), { ahora: AHORA }), 12))));
    assert.deepEqual(c.resumen.presupuesto, R.presupuesto[12]);
    assert.equal(c.escenario.nombreVisible, 'Pesimista');
    assert.equal(c.corte.tipo, 'Proyección');
  });

  it('usa un escenario guardado por su id', async () => {
    const e = (await E.pedir('POST', `${ruta}/escenarios`, { nombre: 'Lento', ritmo: 60, proyectos: { PY2: false } })).cuerpo.escenario;
    const c = (await E.pedir('GET', `${ruta}/corte?mes=18&escenario=${e.id}`)).cuerpo;
    const esc = { ...nuevoEscenario('plan'), ritmo: 60, proyectos: { PY1: true, PY2: false, PY3: true } };
    const R = calcular(tablero, esc, { ahora: AHORA });
    assert.equal(c.resumen.madurez.general, R.madurez[18]!.general);
    assert.equal(c.proyectos.find((p: { id: string }) => p.id === 'PY2').financiado, false);
    assert.equal(c.escenario.nombreVisible, 'Personalizado');
  });

  it('un escenario o un ciclo que no existen se informan', async () => {
    assert.equal((await E.pedir('GET', `${ruta}/corte?escenario=muy-malo`)).estado, 400);
    assert.equal((await E.pedir('GET', `${ruta}/corte?escenario=00000000-0000-4000-8000-000000000000`)).estado, 404);
    assert.equal((await E.pedir('GET', `${ruta}/corte?ciclo=5`)).estado, 400);
    assert.equal((await E.pedir('GET', `${ruta}/corte?mes=37`)).estado, 400);
  });
});

describe('Lo que se edita cambia lo que se calcula', () => {
  it('una medición real aparece en su mes, marcada como real', async () => {
    const { ruta: r2 } = await E.nuevoTablero();
    await E.pedir('POST', `${r2}/mediciones`, { indicadorId: 'F1', mes: 4, valor: 70 });
    const k = (await E.pedir('GET', `${r2}/corte?mes=4`)).cuerpo.indicadores.find((x: { id: string }) => x.id === 'F1');
    assert.deepEqual([k.valor, k.real, k.valorTexto], [70, true, '70 %']);
  });

  it('bajar la meta de F1 a 30 % se refleja en el mes 36', async () => {
    const { ruta: r2 } = await E.nuevoTablero();
    await E.pedir('PATCH', `${r2}/indicadores/F1`, { meta: 30 });
    const k = (await E.pedir('GET', `${r2}/corte?mes=36`)).cuerpo.indicadores.find((x: { id: string }) => x.id === 'F1');
    assert.deepEqual([k.valor, k.metaTexto, k.estado], [30, '30 %', 'ok']);
  });

  it('fijar el mes actual del tablero cambia el corte por defecto', async () => {
    const { ruta: r2 } = await E.nuevoTablero();
    await E.pedir('PATCH', r2, { mesActual: 8 });
    const c = (await E.pedir('GET', `${r2}/corte`)).cuerpo;
    assert.equal(c.corte.mes, 8);
    assert.equal(c.corte.tipo, 'Seguimiento');
  });
});

describe('Simulación sin guardar', () => {
  it('aplica los cambios sobre el escenario base y compara con el plan', async () => {
    const r = await E.pedir('POST', `${ruta}/simulaciones`, { base: 'plan', mes: 12, retraso: 6, fases: { 3: false } });
    assert.equal(r.estado, 200);
    const esc = { ...nuevoEscenario('plan'), retraso: 6, fases: { 1: true, 2: true, 3: false, 4: true } };
    const R = calcular(tablero, esc, { ahora: AHORA });
    const P = calcular(tablero, nuevoEscenario('plan'), { ahora: AHORA });
    assert.equal(r.cuerpo.resumen.madurez.general, R.madurez[12]!.general);
    assert.equal(r.cuerpo.frenteAlPlan.madurez, R.madurez[12]!.general - P.madurez[12]!.general);
    assert.ok(r.cuerpo.frenteAlPlan.madurez < 0);
    assert.equal(r.cuerpo.escenario.nombreVisible, 'Personalizado');
  });

  it('valida los rangos del escenario', async () => {
    assert.equal((await E.pedir('POST', `${ruta}/simulaciones`, { ritmo: 500 })).estado, 400);
    assert.equal((await E.pedir('POST', `${ruta}/simulaciones`, { fases: { 5: false } })).estado, 400);
  });
});

describe('Alertas y CSV', () => {
  it('las alertas del mes 0 son las del motor', async () => {
    const r = await E.pedir('GET', `${ruta}/alertas?mes=0`);
    assert.equal(r.cuerpo.mes, 0);
    assert.deepEqual(r.cuerpo.alertas.map((a: { codigo: string }) => a.codigo), ['bsc-critico', 'sin-linea-base', 'meta-fuera-de-cronograma', 'sin-accion', 'riesgos-altos', 'brecha-madurez']);
  });

  it('el CSV es el del motor, con BOM para que Excel lea las tildes', async () => {
    const r = await E.pedir('GET', `${ruta}/indicadores.csv?ciclo=6&escenario=opt`);
    assert.equal(r.estado, 200);
    assert.match(String(r.cabeceras['content-type']), /^text\/csv/);
    assert.equal(r.texto, '﻿' + csvIndicadores(tablero, calcular(tablero, nuevoEscenario('opt'), { ahora: AHORA }), 6));
  });
});
