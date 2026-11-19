import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  cadenaValor, calcular, CASO_BASE, causasCriticas, estadoAccion, exposicion, extensionAccion, indiceEvaluacion,
  nivelRiesgo, nuevoEscenario, principiosIso, prioridades, type Tablero,
} from '../src/index.js';

const caso = (): Tablero => ({ ...structuredClone(CASO_BASE), meta: { ...CASO_BASE.meta, mesActual: 0 } });
const T = caso();
const R = calcular(T, nuevoEscenario('plan'));
const cerca = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} no es ${b}`);

describe('Brechas de madurez', () => {
  it('en la línea base las tres mayores son C04, C05 y C11, con prioridad 9', () => {
    const p = prioridades(T, R, 0);
    assert.deepEqual(p.slice(0, 3).map((x) => x.criterio.id).sort(), ['C04', 'C05', 'C11']);
    assert.deepEqual(p.slice(0, 3).map((x) => x.prioridad), [9, 9, 9]);
    assert.equal(p.length, 17);
  });

  it('la prioridad baja cuando avanza el plan y nunca es negativa', () => {
    const p0 = prioridades(T, R, 0);
    const p36 = prioridades(T, R, 36);
    assert.ok(p36[0]!.prioridad < p0[0]!.prioridad);
    for (const x of p36) assert.ok(x.prioridad >= 0 && x.brecha >= 0);
  });
});

describe('Lectura por principios de ISO/IEC 38500', () => {
  it('en la línea base: responsabilidad 20 %, estrategia 40 %, comportamiento humano 47 %', () => {
    const v = Object.fromEntries(principiosIso(T, R, 0).map((p) => [p.id, p.valor!]));
    cerca(v.RES!, 20);
    cerca(v.EST!, 40);
    cerca(v.ADQ!, (4 / 3 / 5) * 100);
    cerca(v.REN!, 30);
    cerca(v.CON!, 30);
    cerca(v.HUM!, (7 / 3 / 5) * 100);
  });

  it('cada criterio pertenece a un solo principio y los 17 quedan cubiertos', () => {
    const ids = principiosIso(T, R, 0).flatMap((p) => p.criterios.map((c) => c.id));
    assert.equal(ids.length, 17);
    assert.equal(new Set(ids).size, 17);
  });

  it('un principio sin criterios no tiene valor', () => {
    const t = caso();
    for (const c of t.criterios) if (c.principioIso === 'CON') c.principioIso = 'REN';
    const con = principiosIso(t, calcular(t, nuevoEscenario('plan')), 0).find((p) => p.id === 'CON')!;
    assert.equal(con.valor, null);
  });
});

describe('Cadena de valor', () => {
  it('en la línea base cada eslabón tiene el estado que le dio el equipo', () => {
    for (const e of cadenaValor(T, R, 0)) {
      assert.equal(e.estado, e.estadoBase, e.nombre);
      assert.equal(e.mejoro, false);
    }
  });

  it('al mes 12 del plan la infraestructura pasa de crítica a fuerte y compras no cambia', () => {
    const c = cadenaValor(T, R, 12);
    const infra = c.find((e) => e.nombre.startsWith('Infraestructura'))!;
    assert.equal(infra.estadoBase, 'crit');
    assert.equal(infra.estado, 'ok');
    assert.equal(c.find((e) => e.nombre.startsWith('Compras'))!.mejoro, false);
  });
});

describe('Causas críticas del diagnóstico', () => {
  it('en la línea base la causa C1 (sin medición) va en 25 %: solo el beneficio/costo está en meta', () => {
    const c = causasCriticas(T, R, 0);
    assert.equal(c.length, 4);
    cerca(c[0]!.avance, 25);
    assert.deepEqual(c[0]!.estados.find((e) => e.id === 'F2'), { id: 'F2', estado: 'ok' });
  });
});

describe('Acciones y riesgos', () => {
  it('estado de una acción: próxima, en curso y completada', () => {
    assert.equal(estadoAccion(R, 'I-11', 5).etiqueta, 'Próxima');
    assert.equal(estadoAccion(R, 'I-11', 12).etiqueta, 'En curso');
    assert.equal(estadoAccion(R, 'I-11', 18).etiqueta, 'Completada');
  });

  it('una acción más de 10 puntos por debajo del plan está atrasada', () => {
    const pes = calcular(T, nuevoEscenario('pes'));
    assert.equal(estadoAccion(pes, 'I-01', 3).etiqueta, 'Atrasada');
  });

  it('extensión de una serie de avance: dónde arranca y dónde termina', () => {
    assert.deepEqual(extensionAccion([0, 0, 0.5, 1, 1]), [1, 3]);
    assert.deepEqual(extensionAccion([0, 0, 0]), [null, null]);
    assert.deepEqual(extensionAccion([0, 0.2, 0.4]), [0, null]);
  });

  it('zona de riesgo: alta desde 6, media desde 3', () => {
    assert.equal(nivelRiesgo(exposicion({ nombre: '', respuesta: '', probabilidad: 3, impacto: 2 })), 'crit');
    assert.equal(nivelRiesgo(4), 'mod');
    assert.equal(nivelRiesgo(2), 'ok');
  });

  it('la evaluación vigente es la última registrada hasta el mes de corte', () => {
    const t = caso();
    t.evaluaciones.push({ nombre: 'Eval 2', fecha: '2027-05', mes: 6, puntajes: t.evaluaciones[0]!.puntajes.map(() => 6) });
    assert.equal(indiceEvaluacion(t, 5), 0);
    assert.equal(indiceEvaluacion(t, 6), 1);
    const r = calcular(t, nuevoEscenario('plan'));
    assert.equal(r.bsc[5]!.evaluacion, 'Eval 1');
    assert.equal(r.bsc[6]!.total, 240);
    assert.equal(r.bsc[6]!.real, true);
  });
});
