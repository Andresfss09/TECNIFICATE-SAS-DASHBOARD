import { rampa, rampaReal } from './avance.js';
import { REFERENCIA } from './datos/referencia.js';
import { nuevoEscenario } from './escenarios.js';
import type {
  Escenario,
  Estado,
  Indicador,
  Perspectiva,
  PuntoIndicador,
  Referencia,
  Resultado,
  SaludPerspectiva,
  Tablero,
} from './tipos.js';
import { clamp, EPS, promedio, serie as serieDe } from './util.js';

export interface OpcionesCalculo {
  /** Contenido fijo del caso. Por defecto, el de TECNIFICATE. */
  referencia?: Referencia;
  /** Fecha con la que se calcula el mes actual cuando el tablero no lo fija. */
  ahora?: Date;
}

/** Las perspectivas se calculan de abajo hacia arriba en el mapa: las causas antes que los efectos. */
const ORDEN_CAUSAL: Perspectiva[] = ['A', 'P', 'C', 'F'];

/** Mes del plan que corresponde a hoy, entre 0 y el horizonte. */
export function mesActual(tablero: Tablero, ahora: Date = new Date()): number {
  const { mesActual: fijo, horizonte, inicio } = tablero.meta;
  if (fijo != null) return clamp(Math.round(fijo), 0, horizonte);
  const [y, m] = inicio.split('-').map(Number) as [number, number];
  return clamp((ahora.getFullYear() - y) * 12 + (ahora.getMonth() + 1 - m), 0, horizonte);
}

/** Nivel del diagnóstico BSC para un porcentaje: crítico, en desarrollo, adecuado o excelencia. */
export function nivelBsc(porcentaje: number, referencia: Referencia = REFERENCIA): string {
  let n = referencia.nivelesBsc[0]!.nombre;
  for (const x of referencia.nivelesBsc) if (porcentaje >= x.desde) n = x.nombre;
  return n;
}

/** Límites naturales del valor de un indicador según su unidad. */
function limites(k: Indicador): [number, number] {
  if (k.unidad.includes('de ')) return [0, +k.unidad.replace(/\D/g, '')];
  if (k.unidad.trim() === '%' && !k.simulacion?.relativa) return [0, 100];
  return [-1e9, 1e9];
}

/**
 * Calcula el tablero completo, mes a mes, para un escenario.
 *
 * Es una función pura: no lee la hora (salvo `opciones.ahora`), no guarda estado
 * y no modifica sus argumentos. Por eso corre igual en el servidor y en el navegador.
 */
export function calcular(tablero: Tablero, escenario: Escenario, opciones: OpcionesCalculo = {}): Resultado {
  const ref = opciones.referencia ?? REFERENCIA;
  const D = tablero;
  const T = D.meta.horizonte;
  const hoy = mesActual(D, opciones.ahora);
  const ef = escenario.efectividad / 100;
  const lam = D.parametros.efectoCausal / 100;
  const amb = D.parametros.exigenciaMetas / 100;
  const plan = nuevoEscenario('plan');
  const serie = <X>(f: (t: number) => X): X[] => serieDe(T, f);

  /* 1. Avance de acciones y proyectos, con el escenario y con el plan original */
  const acciones: Record<string, number[]> = {};
  const accionesPlan: Record<string, number[]> = {};
  for (const a of D.acciones) {
    acciones[a.id] = serie(rampaReal(a, escenario, hoy));
    accionesPlan[a.id] = serie(rampa(a.inicio, a.fin, plan, true));
  }
  const proyectos: Record<string, number[]> = {};
  const proyectosPlan: Record<string, number[]> = {};
  for (const p of D.proyectos) {
    proyectos[p.id] = serie(rampa(p.inicio, p.fin, escenario, escenario.proyectos[p.id] !== false));
    proyectosPlan[p.id] = serie(rampa(p.inicio, p.fin, plan, true));
  }

  /* 2. Presupuesto y beneficio del PETI */
  const totC = D.proyectos.reduce((s, p) => s + p.costo, 0);
  const totB = D.proyectos.reduce((s, p) => s + p.beneficio, 0);
  const presupuesto = serie((t) => {
    let esp = 0;
    let eje = 0;
    let ben = 0;
    let benPlan = 0;
    for (const p of D.proyectos) {
      esp += p.costo * proyectosPlan[p.id]![t]!;
      eje += p.costo * proyectos[p.id]![t]! * (1 + escenario.sobrecosto / 100);
      ben += p.beneficio * proyectos[p.id]![t]! * ef;
      benPlan += p.beneficio * proyectosPlan[p.id]![t]!;
    }
    return {
      total: totC,
      beneficioTotal: totB,
      esperado: esp,
      ejecutado: eje,
      beneficio: ben,
      beneficioPlan: benPlan,
      bc: eje > 0 ? ben / eje : totB / totC,
      bcEstimado: eje <= 0,
    };
  });

  /* 3. Puerta de medición: los indicadores sin línea base se miden cuando termina la acción de medición */
  const puerta = acciones[D.parametros.accionMedicion] ?? serie(() => 0);
  const mesMedicion = puerta.findIndex((v) => v >= 1 - EPS);

  /* 4. Progreso modelado de cada indicador: acciones propias más efecto causal del mapa */
  const alimentan: Record<string, string[]> = {};
  for (const [origen, destino] of ref.relaciones) (alimentan[destino] ??= []).push(origen);
  const g: Record<string, number[]> = {};
  for (const p of ORDEN_CAUSAL) {
    for (const k of D.indicadores.filter((x) => x.perspectiva === p)) {
      const sw = k.impulsores.reduce((s, d) => s + (+d.peso || 0), 0);
      g[k.id] = serie((t) => {
        const propio =
          sw > 0 ? k.impulsores.reduce((s, d) => s + (acciones[d.accionId]?.[t] ?? 0) * (+d.peso || 0), 0) / sw : null;
        const us = (alimentan[k.id] ?? []).filter((u) => g[u]).map((u) => g[u]![t]!);
        const u = us.length ? promedio(us) : null;
        const v =
          propio == null ? (u == null ? 0 : lam * u) : u == null ? ef * propio : (1 - lam) * ef * propio + lam * u;
        return clamp(v, 0, 1);
      });
    }
  }

  /* 5. Valor, avance y semáforo de cada indicador */
  const medicionesDe = (id: string) =>
    D.mediciones
      .filter((m) => m.indicadorId === id && m.valor != null && Number.isFinite(+m.valor))
      .sort((a, b) => a.mes - b.mes);
  const indicadores: Record<string, PuntoIndicador[]> = {};
  for (const k of D.indicadores) {
    const ms = medicionesDe(k.id);
    const L = limites(k);
    const gk = g[k.id] ?? serie(() => 0);
    indicadores[k.id] = serie((t): PuntoIndicador => {
      const o: PuntoIndicador = {
        mes: t,
        progreso: gk[t]!,
        valor: null,
        avance: null,
        esperado: clamp(t / Math.max(1, k.plazoMeses), 0, 1),
        estado: 'nd',
        real: false,
        simulado: false,
        lineaBase: null,
        meta: null,
      };
      if (k.calculo === 'bc') {
        const b = presupuesto[t]!;
        const meta = k.meta as number;
        o.valor = b.bc;
        o.lineaBase = k.lineaBase;
        o.meta = k.meta;
        o.avance = clamp(o.valor / meta, 0, 1.5);
        o.estimado = b.bcEstimado;
        o.estado = o.valor >= meta - 0.005 ? 'ok' : o.valor >= 1 ? 'mod' : 'crit';
        return o;
      }
      let base: number | null = k.lineaBase;
      let simulado = false;
      let m0 = 0;
      const previas = ms.filter((m) => m.mes <= t);
      const ancla = previas.length ? previas[previas.length - 1]! : null;
      if (base == null) {
        if (ms.length && ms[0]!.mes <= t) {
          base = +ms[0]!.valor;
          m0 = ms[0]!.mes;
        } else if (
          k.simulacion &&
          mesMedicion >= 0 &&
          t >= mesMedicion &&
          (k.simulacion.relativa || D.parametros.simularLineasBase)
        ) {
          base = k.simulacion.base;
          simulado = true;
        }
        if (base == null) return o;
      }
      base = +base;
      o.lineaBase = base;
      o.simulado = simulado;
      const metaO = k.meta == null ? null : +k.meta;
      if (metaO == null) {
        o.valor = ancla ? +ancla.valor : base;
        o.estado = 'sm';
        o.real = !!(ancla && ancla.mes === t);
        return o;
      }
      /* Si la línea base se midió en el mes m0, el avance se cuenta desde ese mes */
      const g0 = gk[m0]!;
      const gr = (x: number) => (m0 > 0 ? (g0 >= 1 ? 0 : clamp((gk[x]! - g0) / (1 - g0), 0, 1)) : gk[x]!);
      const modelo = (x: number) => base! + (metaO - base!) * gr(x);
      let v = modelo(t);
      if (ancla) {
        /* Una medición real ancla la curva: lo que falte o sobre frente al modelo se mantiene */
        v = +ancla.valor + (modelo(t) - modelo(ancla.mes));
        o.real = ancla.mes === t;
      }
      const lo = Math.min(base, metaO);
      const hi = Math.max(base, metaO);
      v = clamp(v, Math.min(L[0], lo), Math.max(L[1], hi));
      v = clamp(v, L[0], L[1]);
      if (ancla && ancla.mes === t) v = +ancla.valor;
      o.valor = v;
      o.meta = base + (metaO - base) * amb;
      o.metaOriginal = metaO;
      o.avance = Math.abs(o.meta - base) < 1e-9 ? 1 : (v - base) / (o.meta - base);
      const { umbralNormal, umbralModerado, lente } = D.parametros;
      const semaforo = (x: number): Estado => (x * 100 >= umbralNormal ? 'ok' : x * 100 >= umbralModerado ? 'mod' : 'crit');
      if (o.avance >= 1 - 1e-6) o.estado = 'ok';
      else if (lente === 'final') o.estado = semaforo(o.avance);
      else if (o.esperado <= 0) o.estado = 'crit';
      else {
        o.ritmo = o.avance / o.esperado;
        o.estado = semaforo(o.ritmo);
      }
      return o;
    });
  }

  /* 6. Salud por perspectiva e índice de cumplimiento del BSC */
  const claves = Object.keys(ref.perspectivas) as Perspectiva[];
  const perspectivas: Record<Perspectiva, SaludPerspectiva>[] = [];
  const indice: (number | null)[] = [];
  for (let t = 0; t <= T; t++) {
    const pp = {} as Record<Perspectiva, SaludPerspectiva>;
    let sw = 0;
    let sv = 0;
    for (const p of claves) {
      const ks = D.indicadores.filter((k) => k.perspectiva === p).map((k) => indicadores[k.id]![t]!);
      const c: SaludPerspectiva = { ok: 0, mod: 0, crit: 0, nd: 0, sm: 0, n: ks.length, indice: null };
      for (const x of ks) c[x.estado]++;
      const medidos = ks.filter((x) => x.avance != null);
      c.indice = medidos.length ? promedio(medidos.map((x) => clamp(x.avance as number, 0, 1))) * 100 : null;
      pp[p] = c;
      if (c.indice != null) {
        sw += +D.pesos[p] || 0;
        sv += (+D.pesos[p] || 0) * c.indice;
      }
    }
    perspectivas.push(pp);
    indice.push(sw > 0 ? sv / sw : null);
  }

  /* 7. Madurez: cada criterio sube de su nivel actual a su meta con el avance de sus acciones */
  const criterios: Record<string, number[]> = {};
  for (const c of D.criterios) {
    criterios[c.id] = serie((t) => {
      const ds = c.accionesIds.filter((d) => acciones[d]);
      const q = ds.length ? clamp(ef * promedio(ds.map((d) => acciones[d]![t]!)), 0, 1) : 0;
      return +c.nivelActual + (c.nivelMeta - c.nivelActual) * q;
    });
  }
  const dimensiones = [...new Set(D.criterios.map((c) => c.dimension))];
  const madurez = serie((t) => ({
    general: promedio(D.criterios.map((c) => criterios[c.id]![t]!)),
    meta: promedio(D.criterios.map((c) => +c.nivelMeta)),
    dimensiones: dimensiones.map((d) =>
      promedio(D.criterios.filter((c) => c.dimension === d).map((c) => criterios[c.id]![t]!)),
    ),
    dimensionesMeta: dimensiones.map((d) =>
      promedio(D.criterios.filter((c) => c.dimension === d).map((c) => +c.nivelMeta)),
    ),
  }));

  /* 8. Diagnóstico BSC: proyección desde la última evaluación registrada */
  const evs = D.evaluaciones.slice().sort((a, b) => a.mes - b.mes);
  if (!evs.length) evs.push({ nombre: 'Sin evaluación', fecha: '', mes: 0, puntajes: new Array(40).fill(0) });
  const q = ref.impulsoresBsc.map((dr) =>
    serie((t) => clamp(ef * promedio(dr.filter((d) => acciones[d]).map((d) => acciones[d]![t]!)), 0, 1)),
  );
  const bsc = serie((t) => {
    const previas = evs.filter((e) => e.mes <= t);
    const ev = previas.length ? previas[previas.length - 1]! : evs[0]!;
    const puntajes = ev.puntajes.map((s, i) => {
      const e = Math.floor(i / 10);
      const qe = q[e] ?? serie(() => 0);
      const q0 = qe[Math.min(ev.mes, T)]!;
      const f = t <= ev.mes || q0 >= 1 ? 0 : clamp((qe[t]! - q0) / (1 - q0), 0, 1);
      return Math.round(+s + Math.max(0, D.parametros.objetivoEnunciado - s) * f);
    });
    const elementos = [0, 1, 2, 3].map((e) => puntajes.slice(e * 10, e * 10 + 10).reduce((a, b) => a + b, 0));
    const total = elementos.reduce((a, b) => a + b, 0);
    return {
      puntajes,
      elementos,
      total,
      porcentaje: total / 4,
      evaluacion: ev.nombre,
      real: t === ev.mes,
      nivel: nivelBsc(total / 4, ref),
    };
  });

  /* 9. Avance global del plan */
  const avancePlan = serie((t) => promedio(D.acciones.map((a) => acciones[a.id]![t]!)) * 100);
  const avancePlanBase = serie((t) => promedio(D.acciones.map((a) => accionesPlan[a.id]![t]!)) * 100);

  return {
    horizonte: T,
    mesActual: hoy,
    escenario,
    acciones,
    accionesPlan,
    proyectos,
    proyectosPlan,
    presupuesto,
    mesMedicion,
    progreso: g,
    indicadores,
    perspectivas,
    indice,
    criterios,
    dimensiones,
    madurez,
    bsc,
    avancePlan,
    avancePlanBase,
  };
}
