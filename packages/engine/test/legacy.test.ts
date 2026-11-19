import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  aLegacy, CASO_BASE, desdeLegacy, escenarioALegacy, escenarioDesdeLegacy, nuevoEscenario, REFERENCIA,
} from '../src/index.js';
import { iguales, legacy } from './soporte.js';

describe('Adaptador con el formato del HTML original', () => {
  it('el caso base del motor es exactamente el del HTML', () => {
    assert.deepEqual(CASO_BASE, desdeLegacy(legacy().CASE));
  });

  it('ida y vuelta: convertir al modelo nuevo y regresar no pierde ningún dato', () => {
    iguales(aLegacy(desdeLegacy(legacy().CASE)), legacy().CASE);
    assert.deepEqual(desdeLegacy(aLegacy(CASO_BASE)), CASO_BASE);
  });

  it('acepta la exportación del HTML, que trae los datos dentro de la clave D', () => {
    const exportado = { app: 'tecnificate-cio', v: 2, exportado: '2026-11-13T00:00:00Z', D: legacy().CASE };
    assert.deepEqual(desdeLegacy(exportado), CASO_BASE);
  });

  it('rechaza un archivo que no es del tablero, con un mensaje claro', () => {
    assert.throws(() => desdeLegacy({ hola: 1 }), /no es una exportación del tablero/);
    assert.throws(() => desdeLegacy(null), TypeError);
  });

  it('trata los campos vacíos del HTML como «sin dato»', () => {
    const d = structuredClone(legacy().CASE);
    d.kpis[0].base = '';
    d.kpis[0].meta = '';
    d.acc[0].real = '';
    d.med.push({ k: 'F1', m: 3, v: '' }, { k: 'F1', m: 4, v: '71.5' });
    const t = desdeLegacy(d);
    assert.equal(t.indicadores[0]!.lineaBase, null);
    assert.equal(t.indicadores[0]!.meta, null);
    assert.equal(t.acciones[0]!.avanceReal, null);
    assert.deepEqual(t.mediciones, [{ indicadorId: 'F1', mes: 4, valor: 71.5 }]);
  });

  it('los escenarios también van y vuelven', () => {
    const e = nuevoEscenario('pes');
    e.fases[2] = false;
    assert.deepEqual(escenarioDesdeLegacy(escenarioALegacy(e)), e);
    iguales(escenarioALegacy(escenarioDesdeLegacy(legacy().nuevoEsc('opt'))), legacy().nuevoEsc('opt'));
  });
});

describe('Integridad de los datos del caso', () => {
  const acciones = new Set(CASO_BASE.acciones.map((a) => a.id));
  const indicadores = new Set(CASO_BASE.indicadores.map((k) => k.id));
  const criterios = new Set(CASO_BASE.criterios.map((c) => c.id));

  it('hay 14 indicadores, 13 acciones, 3 proyectos, 17 criterios y 40 enunciados', () => {
    assert.equal(indicadores.size, 14);
    assert.equal(acciones.size, 13);
    assert.equal(CASO_BASE.proyectos.length, 3);
    assert.equal(criterios.size, 17);
    assert.equal(CASO_BASE.evaluaciones[0]!.puntajes.length, 40);
    assert.equal(REFERENCIA.elementosBsc.flatMap((e) => e.enunciados).length, 40);
  });

  it('toda referencia entre tablas apunta a algo que existe', () => {
    for (const k of CASO_BASE.indicadores) for (const d of k.impulsores) assert.ok(acciones.has(d.accionId), `${k.id} → ${d.accionId}`);
    for (const c of CASO_BASE.criterios) for (const a of c.accionesIds) assert.ok(acciones.has(a), `${c.id} → ${a}`);
    for (const a of CASO_BASE.acciones) assert.ok(criterios.has(a.criterioId), `${a.id} → ${a.criterioId}`);
    assert.ok(acciones.has(CASO_BASE.parametros.accionMedicion));
    for (const [a, b] of REFERENCIA.relaciones) assert.ok(indicadores.has(a) && indicadores.has(b), `${a} → ${b}`);
    for (const lista of REFERENCIA.impulsoresBsc) for (const a of lista) assert.ok(acciones.has(a), a);
    for (const e of REFERENCIA.cadena) for (const c of e.criterios) assert.ok(criterios.has(c), `${e.nombre} → ${c}`);
    for (const c of REFERENCIA.causas) for (const k of c.indicadores) assert.ok(indicadores.has(k), `${c.id} → ${k}`);
    for (const c of CASO_BASE.criterios) assert.ok(c.principioIso in REFERENCIA.principiosIso, c.id);
  });

  it('el mapa estratégico va siempre de abajo hacia arriba y no tiene ciclos', () => {
    const nivel = { A: 0, P: 1, C: 2, F: 3 } as const;
    const persp = Object.fromEntries(CASO_BASE.indicadores.map((k) => [k.id, k.perspectiva]));
    for (const [a, b] of REFERENCIA.relaciones) assert.ok(nivel[persp[a]!] < nivel[persp[b]!], `${a} → ${b}`);
  });

  it('cada proyecto tiene un impacto por objetivo estratégico', () => {
    for (const p of CASO_BASE.proyectos) assert.equal(p.impactos.length, CASO_BASE.objetivos.length, p.id);
  });

  it('cada estrategia del DOFA cruza factores que existen', () => {
    const factores = new Set(Object.values(REFERENCIA.dofa).flatMap((g) => g.map((f) => f.id)));
    assert.equal(factores.size, 24);
    for (const s of REFERENCIA.estrategias) for (const f of s.factores) assert.ok(factores.has(f), `${s.id} → ${f}`);
  });
});
