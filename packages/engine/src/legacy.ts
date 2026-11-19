/**
 * Adaptador entre el formato del tablero HTML original (claves cortas: `kpis`, `acc`,
 * `drv`…) y el modelo de este paquete. Sirve para dos cosas: importar el JSON que
 * exporta el HTML y comprobar en las pruebas que ambos motores dan los mismos números.
 */
import type {
  Accion,
  Criterio,
  Escenario,
  Evaluacion,
  Indicador,
  Medicion,
  ObjetivoEstrategico,
  Perspectiva,
  PrincipioIso,
  Proyecto,
  Riesgo,
  Tablero,
} from './tipos.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Suelto = Record<string, any>;

const vacio = (v: unknown): v is null | undefined | '' => v == null || v === '';
const numONulo = (v: unknown): number | null => (vacio(v) || !Number.isFinite(+(v as number)) ? null : +(v as number));
const num = (v: unknown, defecto = 0): number => numONulo(v) ?? defecto;

function indicadorDesdeLegacy(k: Suelto): Indicador {
  const o: Indicador = {
    id: k.id,
    perspectiva: k.p as Perspectiva,
    objetivo: k.obj ?? '',
    indicador: k.ind ?? '',
    formula: k.f ?? '',
    frecuencia: k.fr ?? '',
    fuente: k.src ?? '',
    responsable: k.resp ?? '',
    lineaBase: numONulo(k.base),
    meta: numONulo(k.meta),
    plazoMeses: num(k.h, 12),
    unidad: k.u ?? '',
    decimales: num(k.dec),
    iniciativa: k.ini ?? '',
    causa: k.causa ?? '',
    impulsores: (k.drv ?? []).filter((d: unknown) => Array.isArray(d) && d[0]).map((d: [string, number]) => ({ accionId: d[0], peso: num(d[1]) })),
  };
  if (k.calc === 'bc') o.calculo = 'bc';
  if (k.sim) o.simulacion = k.sim.rel ? { base: num(k.sim.base), relativa: true } : { base: num(k.sim.base) };
  if (k.metaTxt) o.metaTexto = k.metaTxt;
  if (k.note) o.nota = k.note;
  if (k.relTxt) o.textoRelativo = k.relTxt;
  return o;
}

function indicadorALegacy(k: Indicador): Suelto {
  const o: Suelto = {
    id: k.id, p: k.perspectiva, obj: k.objetivo, ind: k.indicador, f: k.formula, fr: k.frecuencia, src: k.fuente,
    resp: k.responsable, base: k.lineaBase, meta: k.meta, h: k.plazoMeses, u: k.unidad, dec: k.decimales,
    ini: k.iniciativa, causa: k.causa, drv: k.impulsores.map((d) => [d.accionId, d.peso]),
  };
  if (k.metaTexto) o.metaTxt = k.metaTexto;
  if (k.nota) o.note = k.nota;
  if (k.simulacion) o.sim = k.simulacion.relativa ? { base: k.simulacion.base, rel: true } : { base: k.simulacion.base };
  if (k.calculo) o.calc = k.calculo;
  if (k.textoRelativo) o.relTxt = k.textoRelativo;
  return o;
}

/** Convierte los datos del HTML original (o su exportación JSON) al modelo del motor. */
export function desdeLegacy(entrada: unknown): Tablero {
  const raiz = entrada as Suelto;
  const d: Suelto = raiz && raiz.D && Array.isArray(raiz.D.kpis) ? raiz.D : raiz;
  if (!d || !Array.isArray(d.kpis) || !Array.isArray(d.acc) || !Array.isArray(d.crit)) {
    throw new TypeError('El archivo no es una exportación del tablero: faltan kpis, acc o crit.');
  }
  const P: Suelto = d.params ?? {};
  return {
    version: num(d.v, 2),
    meta: { inicio: String(d.meta?.inicio ?? ''), mesActual: numONulo(d.meta?.hoy), horizonte: num(d.meta?.horizonte, 36) },
    parametros: {
      umbralNormal: num(P.umbOk, 90),
      umbralModerado: num(P.umbMod, 60),
      efectoCausal: num(P.lambda, 30),
      objetivoEnunciado: num(P.objItem, 8),
      simularLineasBase: P.simBases !== false,
      lente: P.lente === 'final' ? 'final' : 'ritmo',
      exigenciaMetas: num(P.amb, 100),
      accionMedicion: String(P.gate ?? 'I-04'),
    },
    pesos: { F: num(d.pesos?.F), C: num(d.pesos?.C), P: num(d.pesos?.P), A: num(d.pesos?.A) },
    indicadores: d.kpis.map(indicadorDesdeLegacy),
    mediciones: (d.med ?? [])
      .filter((m: Suelto) => !vacio(m.v) && Number.isFinite(+m.v))
      .map((m: Suelto): Medicion => ({ indicadorId: m.k, mes: num(m.m), valor: +m.v })),
    acciones: d.acc.map((a: Suelto): Accion => ({
      id: a.id, nombre: a.n ?? '', fase: num(a.fase, 1), criterioId: a.crit ?? '', responsable: a.resp ?? '',
      lider: a.lider ?? '', inicio: num(a.s, 1), fin: num(a.e, 1), indicadorSeguimiento: a.ind ?? '', avanceReal: numONulo(a.real),
    })),
    proyectos: (d.proy ?? []).map((p: Suelto): Proyecto => ({
      id: p.id, nombre: p.n ?? '', corto: p.sh ?? '', costo: num(p.c), beneficio: num(p.b), inicio: num(p.s, 1),
      fin: num(p.e, 1), descripcion: p.d ?? '', impactos: (p.imp ?? []).map((x: unknown) => num(x)),
    })),
    objetivos: (d.objs ?? []).map((o: Suelto): ObjetivoEstrategico => ({ nombre: o.n ?? '', corto: o.sh ?? '', peso: num(o.w) })),
    criterios: d.crit.map((c: Suelto): Criterio => ({
      id: c.id, dimension: c.dim ?? '', nombre: c.n ?? '', nivelActual: num(c.a), nivelMeta: num(c.m), riesgo: num(c.r, 1),
      principioIso: c.iso as PrincipioIso, accionesIds: [...(c.drv ?? [])], vinculoSupuesto: !!c.sup, evidencia: c.ev ?? '',
    })),
    evaluaciones: (d.evals ?? []).map((e: Suelto): Evaluacion => ({
      nombre: e.n ?? '', fecha: e.fecha ?? '', mes: num(e.mes), puntajes: (e.s ?? []).map((x: unknown) => num(x)),
    })),
    riesgos: (d.riesgos ?? []).map((r: Suelto): Riesgo => ({ nombre: r.n ?? '', respuesta: r.acc ?? '', probabilidad: num(r.p, 1), impacto: num(r.i, 1) })),
  };
}

/** Convierte un tablero al formato del HTML original, para abrirlo allí con “Importar”. */
export function aLegacy(t: Tablero): Suelto {
  const P = t.parametros;
  return {
    v: t.version,
    meta: { inicio: t.meta.inicio, hoy: t.meta.mesActual, horizonte: t.meta.horizonte },
    params: {
      umbOk: P.umbralNormal, umbMod: P.umbralModerado, lambda: P.efectoCausal, objItem: P.objetivoEnunciado,
      simBases: P.simularLineasBase, lente: P.lente, amb: P.exigenciaMetas, gate: P.accionMedicion,
    },
    pesos: { ...t.pesos },
    kpis: t.indicadores.map(indicadorALegacy),
    med: t.mediciones.map((m) => ({ k: m.indicadorId, m: m.mes, v: m.valor })),
    acc: t.acciones.map((a) => ({
      id: a.id, n: a.nombre, fase: a.fase, crit: a.criterioId, resp: a.responsable, lider: a.lider, s: a.inicio, e: a.fin,
      ind: a.indicadorSeguimiento, real: a.avanceReal,
    })),
    proy: t.proyectos.map((p) => ({ id: p.id, n: p.nombre, sh: p.corto, c: p.costo, b: p.beneficio, s: p.inicio, e: p.fin, d: p.descripcion, imp: [...p.impactos] })),
    objs: t.objetivos.map((o) => ({ n: o.nombre, sh: o.corto, w: o.peso })),
    crit: t.criterios.map((c) => ({
      id: c.id, dim: c.dimension, n: c.nombre, a: c.nivelActual, m: c.nivelMeta, r: c.riesgo, iso: c.principioIso,
      drv: [...c.accionesIds], sup: c.vinculoSupuesto, ev: c.evidencia,
    })),
    evals: t.evaluaciones.map((e) => ({ n: e.nombre, fecha: e.fecha, mes: e.mes, s: [...e.puntajes] })),
    riesgos: t.riesgos.map((r) => ({ n: r.nombre, acc: r.respuesta, p: r.probabilidad, i: r.impacto })),
  };
}

/** Escenario del HTML original (`efect`, `sobre`, `proy`) al modelo del motor. */
export function escenarioDesdeLegacy(sc: unknown): Escenario {
  const s = sc as Suelto;
  return {
    id: String(s.id ?? 'custom'), nombre: String(s.n ?? 'Personalizado'), ritmo: num(s.ritmo, 100), retraso: num(s.retraso),
    efectividad: num(s.efect, 100), sobrecosto: num(s.sobre), fases: { ...(s.fases ?? {}) }, proyectos: { ...(s.proy ?? {}) },
  };
}

export function escenarioALegacy(e: Escenario): Suelto {
  return { id: e.id, n: e.nombre, ritmo: e.ritmo, retraso: e.retraso, efect: e.efectividad, sobre: e.sobrecosto, fases: { ...e.fases }, proy: { ...e.proyectos } };
}
