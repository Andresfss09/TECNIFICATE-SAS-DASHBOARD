/** Utilidades compartidas por las pruebas: comparación con tolerancia, azar reproducible y puente con el HTML. */
import assert from 'node:assert/strict';
import { cargarLegacy, type Legacy } from '../../../tools/legacy.js';
import { escenarioDesdeLegacy } from '../src/legacy.js';
import type { Resultado } from '../src/tipos.js';

/* eslint-disable @typescript-eslint/no-explicit-any */

let instancia: Legacy | null = null;
/** El HTML original cargado una sola vez para todas las pruebas. */
export function legacy(): Legacy {
  return (instancia ??= cargarLegacy());
}

/**
 * Lista las diferencias entre dos estructuras. Los números se comparan con tolerancia
 * relativa; `undefined` y propiedad ausente cuentan como iguales.
 */
export function diferencias(a: unknown, b: unknown, ruta = '', tol = 1e-9, out: string[] = []): string[] {
  if (out.length > 12) return out;
  if (typeof a === 'number' && typeof b === 'number') {
    if (!(Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))) && !(Number.isNaN(a) && Number.isNaN(b))) {
      out.push(`${ruta}: ${a} ≠ ${b}`);
    }
    return out;
  }
  if (a == null || b == null || typeof a !== 'object' || typeof b !== 'object') {
    if (a !== b && !(a === undefined && b === undefined)) out.push(`${ruta}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
    return out;
  }
  if (Array.isArray(a) !== Array.isArray(b)) {
    out.push(`${ruta}: uno es lista y el otro no`);
    return out;
  }
  if (Array.isArray(a) && Array.isArray(b) && a.length !== b.length) {
    out.push(`${ruta}: longitud ${a.length} ≠ ${b.length}`);
    return out;
  }
  const claves = new Set([...Object.keys(a as object), ...Object.keys(b as object)]);
  for (const k of claves) diferencias((a as any)[k], (b as any)[k], ruta ? `${ruta}.${k}` : k, tol, out);
  return out;
}

/** Falla la prueba si hay diferencias, mostrando las primeras. */
export function iguales(actual: unknown, esperado: unknown, contexto = ''): void {
  const d = diferencias(actual, esperado);
  assert.equal(d.length, 0, `${contexto}\n  ` + d.join('\n  '));
}

/** Traduce el modelo `M` del HTML a la forma de `Resultado`, campo por campo. */
export function resultadoDesdeLegacy(M: any): Resultado {
  const mapa = <X, Y>(o: Record<string, X>, f: (x: X) => Y) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
  return {
    horizonte: M.T,
    mesActual: M.hoy,
    escenario: escenarioDesdeLegacy(M.sc),
    acciones: M.acc,
    accionesPlan: M.accPlan,
    proyectos: M.proy,
    proyectosPlan: M.proyPlan,
    presupuesto: M.bud.map((b: any) => ({
      total: b.total, beneficioTotal: b.benTotal, esperado: b.esp, ejecutado: b.eje, beneficio: b.ben,
      beneficioPlan: b.benPlan, bc: b.bc, bcEstimado: b.bcEst,
    })),
    mesMedicion: M.gateMes,
    progreso: M.g,
    indicadores: mapa(M.kpi, (ser: any[]) =>
      ser.map((o) => ({
        mes: o.t, progreso: o.g, valor: o.v, avance: o.a, esperado: o.e, estado: o.st, real: o.real, simulado: o.sim,
        lineaBase: o.base, meta: o.meta, metaOriginal: o.metaO, ritmo: o.r, estimado: o.est,
      })),
    ),
    perspectivas: M.persp.map((pp: any) =>
      mapa(pp, (c: any) => ({ ok: c.ok, mod: c.mod, crit: c.crit, nd: c.nd, sm: c.sm, n: c.n, indice: c.idx })),
    ),
    indice: M.idx,
    criterios: M.crit,
    dimensiones: M.dims,
    madurez: M.mad.map((m: any) => ({ general: m.gen, meta: m.meta, dimensiones: m.dims, dimensionesMeta: m.dimsMeta })),
    bsc: M.bsc.map((b: any) => ({
      puntajes: b.items, elementos: b.els, total: b.total, porcentaje: b.pct, evaluacion: b.ev, real: b.real, nivel: b.nivel,
    })),
    avancePlan: M.plan,
    avancePlanBase: M.planPlan,
  } as Resultado;
}

/** Generador de números al azar con semilla (mulberry32): las pruebas aleatorias siempre repiten los mismos casos. */
export function azar(semilla: number) {
  let a = semilla >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const ent = (min: number, max: number) => min + Math.floor(r() * (max - min + 1));
  const prob = (p: number) => r() < p;
  const elegir = <X>(xs: X[]): X => xs[Math.floor(r() * xs.length)]!;
  return { r, ent, prob, elegir };
}

const copia = <X>(x: X): X => JSON.parse(JSON.stringify(x));
const lim = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/**
 * Construye un caso aleatorio en el formato del HTML: cambia parámetros, plan, indicadores,
 * mediciones, madurez, evaluaciones y riesgos, y arma un escenario cualquiera.
 * Con `sucio` deja además valores fuera de rango, para probar la normalización.
 */
export function casoAleatorio(semilla: number, sucio = false): { D: any; sc: any; ciclo: number } {
  const { r, ent, prob, elegir } = azar(semilla);
  const L = legacy();
  const D = copia(L.CASE);
  D.meta.hoy = prob(0.5) ? 0 : ent(0, 36);
  const P = D.params;
  if (prob(0.5)) P.lambda = ent(0, 16) * 5;
  if (prob(0.5)) P.amb = 50 + ent(0, 20) * 5;
  if (prob(0.3)) { P.umbMod = 10 + ent(0, 16) * 5; P.umbOk = Math.min(100, P.umbMod + 5 + ent(0, 6) * 5); }
  if (prob(0.3)) P.lente = 'final';
  if (prob(0.4)) P.objItem = ent(5, 10);
  if (prob(0.3)) P.simBases = false;
  if (prob(0.2)) P.gate = elegir<any>(D.acc).id;
  if (prob(0.05)) P.gate = 'I-99';
  if (prob(0.4)) for (const p of ['F', 'C', 'P', 'A']) D.pesos[p] = ent(0, 10) * 5;
  for (const a of D.acc) {
    if (prob(0.3)) { a.s = ent(1, 30); a.e = Math.min(36, a.s + ent(0, 12)); }
    if (prob(0.15)) a.fase = ent(1, 4);
    if (D.meta.hoy > 0 && prob(0.25)) a.real = ent(0, 20) * 5;
  }
  for (const p of D.proy) {
    if (prob(0.3)) { p.s = ent(1, 30); p.e = Math.min(36, p.s + ent(0, 14)); }
    if (prob(0.3)) { p.c = ent(1, 40) * 100; p.b = Math.round(r() * 500000) / 100; }
    if (prob(0.2)) p.imp = p.imp.map(() => ent(0, 10));
  }
  if (prob(0.3)) for (const o of D.objs) o.w = ent(1, 10);
  for (const k of D.kpis) {
    if (k.calc) continue;
    if (prob(0.2)) k.h = ent(1, 36);
    if (prob(0.15) && k.base != null) k.base = Math.round((k.base + (r() - 0.5) * 10) * 10) / 10;
    if (prob(0.15) && k.meta != null) k.meta = Math.round((k.meta + (r() - 0.5) * 10) * 10) / 10;
    if (prob(0.08)) k.meta = null;
    if (prob(0.08)) k.base = null;
    if (prob(0.15)) k.drv = k.drv.slice(0, ent(0, k.drv.length));
    if (prob(0.15)) k.drv.push([elegir<any>(D.acc).id, ent(1, 20) * 5]);
    if (prob(0.05)) k.drv.push(['I-99', 50]);
  }
  const medibles = D.kpis.filter((k: any) => !k.calc);
  for (let i = prob(0.5) ? ent(1, 6) : 0; i > 0; i--) {
    D.med.push({ k: elegir<any>(medibles).id, m: ent(0, 36), v: Math.round(r() * 1000) / 10 });
  }
  for (const c of D.crit) {
    if (prob(0.2)) c.a = ent(0, 5);
    if (prob(0.2)) c.m = ent(0, 5);
    if (prob(0.2)) c.r = ent(1, 3);
    if (prob(0.1)) c.drv = prob(0.5) ? [] : [elegir<any>(D.acc).id, elegir<any>(D.acc).id];
  }
  const s0: number[] = D.evals[0].s;
  if (prob(0.3)) D.evals.push({ n: 'Eval 2', fecha: '', mes: ent(1, 30), s: s0.map((v) => lim(v + ent(-2, 3), 0, 10)) });
  if (prob(0.1)) D.evals.push({ n: 'Eval 3', fecha: '', mes: ent(1, 36), s: s0.map((v) => lim(v + ent(-1, 5), 0, 10)) });
  for (const x of D.riesgos) if (prob(0.3)) { x.p = ent(1, 3); x.i = ent(1, 3); }
  if (sucio) {
    const a = elegir<any>(D.acc); a.s = ent(-3, 40); a.e = ent(-3, 40); a.fase = ent(0, 6);
    const p = elegir<any>(D.proy); p.s = ent(-2, 40); p.e = ent(-2, 40); p.c = ent(-500, 500); p.b = ent(-500, 500);
    const c = elegir<any>(D.crit); c.a = ent(-2, 8); c.m = ent(-2, 8); c.r = ent(-1, 5);
    const k = elegir<any>(D.kpis); k.h = ent(-5, 60); k.drv.push(null, ['', 10]);
    const x = elegir<any>(D.riesgos); x.p = ent(-1, 5); x.i = ent(-1, 5);
    D.evals[0].mes = ent(-3, 40); D.evals[0].s[ent(0, 39)] = ent(-4, 15); D.evals[0].s[ent(0, 39)] = 4.6;
    P.umbMod = ent(0, 120); P.umbOk = ent(0, 120);
    if (prob(0.3)) D.meta.inicio = 'noviembre';
  }
  const sc = L.nuevoEsc(elegir(['plan', 'pes', 'opt']));
  if (prob(0.7)) {
    sc.id = 'custom';
    sc.ritmo = 40 + ent(0, 22) * 5; sc.retraso = ent(0, 12); sc.efect = 50 + ent(0, 14) * 5; sc.sobre = ent(0, 10) * 5;
  }
  for (const f of [1, 2, 3, 4]) if (prob(0.12)) sc.fases[f] = false;
  for (const id of ['PY1', 'PY2', 'PY3']) if (prob(0.12)) sc.proy[id] = false;
  return { D, sc, ciclo: elegir([1, 3, 4, 6]) };
}
