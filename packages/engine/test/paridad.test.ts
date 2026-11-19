/**
 * Paridad con el tablero HTML original.
 *
 * El HTML se carga y se ejecuta tal cual (ver tools/legacy.ts). Para cada caso se
 * calculan los dos motores y se comparan todas las series, mes a mes, y también los
 * textos de alertas, cambios e hitos. Si esta prueba pasa, el motor nuevo da los
 * mismos resultados que el tablero que ya se sustentó.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  alertas, cadenaValor, calcular, cambios, cassidy, conteo, csvIndicadores, desdeLegacy, escenarioDesdeLegacy, esPlan,
  estadoAccion, fecha, formatoIndicador, hitos, nombreEscenario, normalizar, periodos, prioridades, textoMeta, tipoCorte,
} from '../src/index.js';
import { casoAleatorio, iguales, legacy, resultadoDesdeLegacy } from './soporte.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
const MESES = [0, 1, 2, 3, 5, 8, 12, 13, 18, 24, 30, 36];

/** Compara un caso completo: series del motor y todo lo derivado en varios cortes. */
function compararCaso(D: any, sc: any, ciclo: number, nombre: string): void {
  const L = legacy();
  const M = L.usar(D, sc, 0, ciclo);
  const tablero = desdeLegacy(D);
  const esc = escenarioDesdeLegacy(sc);
  const R = calcular(tablero, esc);
  iguales(R, resultadoDesdeLegacy(M), `${nombre}: series del motor`);

  iguales(cassidy(tablero).map((x) => ({ id: x.proyecto.id, s: x.puntaje })), L.casScores().map((x: any) => ({ id: x.p.id, s: x.s })), `${nombre}: Cassidy`);
  assert.equal(csvIndicadores(tablero, R, ciclo), L.csv(), `${nombre}: CSV`);
  iguales(periodos(R.horizonte, ciclo), L.periodos(), `${nombre}: períodos`);

  for (const t of MESES) {
    const en = `${nombre}, mes ${t}`;
    L.mover(t, ciclo);
    iguales(
      alertas(tablero, R, t).map((a) => ({ s: a.severidad, t: a.titulo, d: a.detalle, go: a.vista, fs: a.filtroEstado, kp: a.indicadorId, tab: a.pestana })),
      L.alertas(t),
      `${en}: alertas`,
    );
    iguales(cambios(tablero, R, t, ciclo).map((c) => [c.clase, c.texto, c.etiqueta]), L.cambios(t), `${en}: cambios`);
    iguales(hitos(tablero, R, t, ciclo).map((h) => [h.mes, h.texto, h.responsable]), L.hitos(t), `${en}: hitos`);
    iguales(conteo(tablero, R, t), L.conteo(t), `${en}: conteo`);
    iguales(
      prioridades(tablero, R, t).map((p) => ({ id: p.criterio.id, l: p.nivel, br: p.brecha, pr: p.prioridad, pr0: p.prioridadBase })),
      L.prioridades(t).map((p: any) => ({ id: p.c.id, l: p.l, br: p.br, pr: p.pr, pr0: p.pr0 })),
      `${en}: brechas priorizadas`,
    );
    iguales(cadenaValor(tablero, R, t).map((e) => e.estado), L.eslabones(), `${en}: cadena de valor`);
    for (const a of tablero.acciones) {
      const e = estadoAccion(R, a.id, t);
      iguales([e.estado, e.etiqueta], L.estadoAcc(a.id, t), `${en}: estado de ${a.id}`);
    }
    const tx = L.textos(t);
    for (const k of tablero.indicadores) {
      const o = R.indicadores[k.id]![t]!;
      assert.equal(formatoIndicador(k, o.valor), tx.valor[k.id], `${en}: valor de ${k.id}`);
      assert.equal(textoMeta(k, o), tx.meta[k.id], `${en}: meta de ${k.id}`);
    }
    assert.equal(fecha(tablero.meta.inicio, t), tx.fecha, `${en}: fecha`);
    assert.equal(fecha(tablero.meta.inicio, t, true), tx.fechaLarga, `${en}: fecha larga`);
    assert.equal(tipoCorte(t, R.mesActual), tx.tipo, `${en}: tipo de corte`);
    assert.equal(nombreEscenario(esc), tx.escenario, `${en}: nombre del escenario`);
    assert.equal(esPlan(esc), tx.plan, `${en}: es el plan`);
  }
}

describe('Paridad con el tablero HTML', () => {
  it('caso base con los tres escenarios y los cuatro ciclos', () => {
    const L = legacy();
    for (const id of ['plan', 'pes', 'opt']) {
      for (const ciclo of [1, 3, 4, 6]) {
        const D = L.CASE;
        D.meta.hoy = 0;
        compararCaso(D, L.nuevoEsc(id), ciclo, `escenario ${id}, ciclo ${ciclo}`);
      }
    }
  });

  it('300 casos aleatorios con semilla fija: datos, plan y escenario cambiados', () => {
    for (let semilla = 1; semilla <= 300; semilla++) {
      const { D, sc, ciclo } = casoAleatorio(semilla);
      compararCaso(legacy().sanear(D), sc, ciclo, `caso ${semilla}`);
    }
  });

  it('normalizar hace lo mismo que la limpieza de datos del HTML (200 casos con valores fuera de rango)', () => {
    for (let semilla = 1001; semilla <= 1200; semilla++) {
      const { D } = casoAleatorio(semilla, true);
      iguales(normalizar(desdeLegacy(D)), desdeLegacy(legacy().sanear(D)), `caso ${semilla}`);
    }
  });
});
