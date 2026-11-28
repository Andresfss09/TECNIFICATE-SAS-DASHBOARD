/**
 * Modelo del informe de gobierno de TI: todo lo que se imprime en el PDF, calculado
 * con el motor y tomado del historial, como datos simples.
 *
 * Separarlo del dibujo permite probar los números sin abrir el PDF: las pruebas
 * comparan este modelo con lo que devuelve el motor, y el dibujo solo lo presenta.
 */
import {
  calcular,
  conteo,
  esPlan,
  fecha,
  nf,
  nombreEscenario,
  nombreNivel,
  REFERENCIA,
  tipoCorte,
  type Escenario,
  type Estado,
  type Perspectiva,
  type Tablero,
} from '@tecnificate/engine';
import type { EntradaHistorial } from '../auditoria/registro.js';
import type { obtenerEstadoCompletoSgia } from '../repos/sgia.js';
import type { InfoTablero } from '../repos/tableros.js';
import { corteDesdeResultado, type Corte } from '../servicios/corte.js';

export type EstadoSgiaCompleto = Awaited<ReturnType<typeof obtenerEstadoCompletoSgia>>;

export interface InformeSgia {
  evaluador: {
    escenarioLabel: string;
    sector: string;
    globalPct: number;
    globalMetaPct: number;
    simplePct: number;
    nivel: string;
    rangoNivel: string;
    actualizadoPor: string;
    actualizadoEn: string;
    categorias: { nombre: string; marco: string; pesoPct: number; actualPct: number; metaPct: number }[];
  };
  consolidado: { framework: string; instrument: string; baseline: number; current: number; target: number; cierrePct: number }[];
  sistemas: {
    codigo: string;
    nombre: string;
    producto: string;
    clasificacionEu: string;
    etapaCiclo: string;
    estado: string;
    estadoLabel: string;
    respaldo: boolean;
    precisionPct: number | null;
    derivaPsi: number | null;
    latenciaMs: number | null;
  }[];
  riesgosIa: {
    codigo: string;
    sistemaCodigo: string;
    funcionNist: string;
    titulo: string;
    inherente: number;
    residual: number;
    control: string;
    estado: string;
  }[];
  equidad: {
    sistemaCodigo: string;
    metrica: string;
    grupos: string;
    lineaBase: number;
    actual: number;
    umbral: number;
    cumple: boolean;
  }[];
  cumplimiento: { marco: string; requisito: string; sistemaCodigo: string; estado: string; evidencia: string }[];
  conjuntosDatos: {
    codigo: string;
    nombre: string;
    origen: string;
    sensibilidad: string;
    completitud: number;
    controlPii: string;
    hallazgos: number;
  }[];
  hojaRutaIa: {
    horizonte: string;
    codigo: string;
    iniciativa: string;
    marcos: string;
    entregable: string;
    usd: number;
    responsable: string;
  }[];
  decisionesPendientes: number;
  decisionesResueltas: number;
  decisionesRecientes: { codigo: string; sistemaCodigo: string; titulo: string; marco: string; prioridad: string; estado: string }[];
  cadena: { valida: boolean; entradas: number; cabeza: string };
  bitacoraReciente: { id: number; cuando: string; actor: string; ambito: string; accion: string; detalle: string; huella: string }[];
}

export interface Dato {
  etiqueta: string;
  valor: string;
  pie: string;
  /** Diferencia frente al plan ya formateada ("+0,12"), o vacío. */
  delta: string;
  deltaSigno: 1 | -1 | 0;
}

export interface ModeloInforme {
  tablero: { id: string; nombre: string; revision: number };
  corte: Corte['corte'] & { titulo: string };
  escenario: { nombre: string; esPlan: boolean; simulado: boolean; parametros: string[] };
  generado: { cuando: string; por: string; rol: string };
  lede: string;
  datos: Dato[];
  corteDatos: Corte;
  perspectivas: { id: Perspectiva; nombre: string; conteo: Record<Estado, number>; indice: number | null }[];
  series: {
    xs: number[];
    trayectoria: { nombre: string; valores: (number | null)[]; discontinua?: boolean }[];
    presupuesto: { nombre: string; valores: (number | null)[]; discontinua?: boolean }[];
    topePresupuesto: number;
  };
  madurez: { general: number; base: number; meta: number; nivel: string };
  bsc: { total: number; porcentaje: number; nivel: string; elementos: { nombre: string; valor: number }[] };
  historial: { cuando: string; persona: string; rol: string; resumen: string; revision: number | null }[];
  sgia?: InformeSgia;
  nota: string;
}

const PESOS_EVALUADOR: Record<'Servicios' | 'Industrial' | 'Comercial', Record<string, number>> = {
  Servicios: { ISO_27090_27091: 0.2, ISO_23894: 0.25, NIS2_AI_Act: 0.35, ISO_42001_42005: 0.15, CONPES_4144: 0.05 },
  Industrial: { ISO_27090_27091: 0.3, ISO_23894: 0.12, NIS2_AI_Act: 0.28, ISO_42001_42005: 0.25, CONPES_4144: 0.05 },
  Comercial: { ISO_27090_27091: 0.22, ISO_23894: 0.18, NIS2_AI_Act: 0.32, ISO_42001_42005: 0.18, CONPES_4144: 0.1 },
};
const CATEGORIAS_EVAL: [string, string, string][] = [
  ['NIS2_AI_Act', 'Regulación y cumplimiento', 'NIS2 · EU AI Act'],
  ['ISO_23894', 'IA explicable y riesgos', 'ISO/IEC 23894'],
  ['ISO_27090_27091', 'Ciberseguridad aplicada a IA', 'ISO/IEC 27090 · 27091'],
  ['ISO_42001_42005', 'Gestión y ciclo de vida', 'ISO/IEC 42001 · 42005'],
  ['CONPES_4144', 'Marco nacional', 'CONPES 4144'],
];
const NIVELES_EVAL: [number, string, string][] = [
  [20, 'Nivel 1 · Inicial', '0–20 %'],
  [40, 'Nivel 2 · Básico', '21–40 %'],
  [60, 'Nivel 3 · Intermedio', '41–60 %'],
  [80, 'Nivel 4 · Avanzado', '61–80 %'],
  [100, 'Nivel 5 · Óptimo', '81–100 %'],
];
const VALOR_OPCION = [0, 0.25, 0.5, 1] as const;
const ESTADOS_SIA: Record<string, string> = {
  operativo: 'Operativo',
  piloto: 'Piloto controlado',
  alerta: 'Alerta de deriva',
  fallback: 'Respaldo determinista',
};

function construirInformeSgia(
  sgia: EstadoSgiaCompleto,
  cadena?: { valida: boolean; entradas: number; cabeza?: string },
): InformeSgia {
  const sector = sgia.evaluador.sector;
  const w = PESOS_EVALUADOR[sector] ?? PESOS_EVALUADOR.Servicios;
  const sumCat: Record<string, number> = {};
  const metaCat: Record<string, number> = {};
  const cntCat: Record<string, number> = {};
  let simpleTotal = 0;

  sgia.preguntasEvaluador.forEach((q, i) => {
    const idx = Math.max(0, Math.min(3, Math.round(sgia.evaluador.respuestas[i] ?? q.asis_idx)));
    const k = q.cat_key;
    sumCat[k] = (sumCat[k] ?? 0) + VALOR_OPCION[idx]!;
    metaCat[k] = (metaCat[k] ?? 0) + (VALOR_OPCION[q.tobe_idx] ?? 1);
    cntCat[k] = (cntCat[k] ?? 0) + 1;
    simpleTotal += VALOR_OPCION[idx]!;
  });

  let globalPct = 0;
  let globalMetaPct = 0;
  const categorias = CATEGORIAS_EVAL.map(([k, nombre, marco]) => {
    const n = cntCat[k] || 1;
    const actualPct = ((sumCat[k] ?? 0) / n) * 100;
    const metaPct = ((metaCat[k] ?? 0) / n) * 100;
    const peso = w[k] ?? 0;
    globalPct += actualPct * peso;
    globalMetaPct += metaPct * peso;
    return { nombre, marco, pesoPct: Math.round(peso * 100), actualPct, metaPct };
  });

  const nivel = NIVELES_EVAL.find(([lim]) => globalPct <= lim) ?? NIVELES_EVAL[4]!;
  const escenarioLabel =
    sgia.evaluador.escenario === 'tobe'
      ? 'Meta a 18 meses (TO-BE)'
      : sgia.evaluador.escenario === 'personalizado'
        ? 'Escenario ajustado en consola'
        : 'Diagnóstico actual (AS-IS)';

  const pendientes = sgia.decisiones.filter((d) => d.estado === 'pendiente').length;
  return {
    evaluador: {
      escenarioLabel,
      sector,
      globalPct,
      globalMetaPct,
      simplePct: sgia.preguntasEvaluador.length ? (simpleTotal / sgia.preguntasEvaluador.length) * 100 : 0,
      nivel: nivel[1],
      rangoNivel: nivel[2],
      actualizadoPor: sgia.evaluador.actualizadoPor,
      actualizadoEn: fechaHora(sgia.evaluador.actualizadoEn),
      categorias,
    },
    consolidado: sgia.consolidado.map((ins) => {
      const current = ins.key === 'aige' ? globalPct : ins.current;
      const cierrePct = Math.max(0, Math.min(100, ((current - ins.baseline) / Math.max(1, ins.target - ins.baseline)) * 100));
      return { framework: ins.framework, instrument: ins.instrument, baseline: ins.baseline, current, target: ins.target, cierrePct };
    }),
    sistemas: sgia.sistemas.map((s) => ({
      codigo: s.codigo,
      nombre: s.nombre,
      producto: s.producto,
      clasificacionEu: s.clasificacionEu,
      etapaCiclo: s.etapaCiclo,
      estado: s.estado,
      estadoLabel: ESTADOS_SIA[s.estado] ?? s.estado,
      respaldo: s.respaldo,
      precisionPct: s.precisionPct,
      derivaPsi: s.derivaPsi,
      latenciaMs: s.latenciaMs,
    })),
    riesgosIa: sgia.riesgosIa.map((r) => ({
      codigo: r.codigo,
      sistemaCodigo: r.sistemaCodigo,
      funcionNist: r.funcionNist,
      titulo: r.titulo,
      inherente: r.probabilidad * r.impacto,
      residual: r.probabilidadRes * r.impactoRes,
      control: r.control,
      estado: r.estado,
    })),
    equidad: sgia.equidad.map((e) => ({
      sistemaCodigo: e.sistemaCodigo,
      metrica: e.metrica,
      grupos: `${e.grupoA} vs ${e.grupoB}`,
      lineaBase: e.lineaBase,
      actual: e.actual,
      umbral: e.umbral,
      cumple: e.actual <= e.umbral,
    })),
    cumplimiento: sgia.cumplimiento.map((c) => ({
      marco: c.marco,
      requisito: c.requisito,
      sistemaCodigo: c.sistemaCodigo,
      estado: c.estado,
      evidencia: c.evidencia,
    })),
    conjuntosDatos: sgia.conjuntosDatos.map((d) => ({
      codigo: d.codigo,
      nombre: d.nombre,
      origen: d.origen,
      sensibilidad: d.sensibilidad,
      completitud: d.completitud,
      controlPii: d.controlPii,
      hallazgos: d.hallazgos,
    })),
    hojaRutaIa: sgia.hojaRutaIa.map((h) => ({ ...h })),
    decisionesPendientes: pendientes,
    decisionesResueltas: sgia.decisiones.length - pendientes,
    decisionesRecientes: sgia.decisiones.slice(0, 6).map((d) => ({
      codigo: d.codigo,
      sistemaCodigo: d.sistemaCodigo,
      titulo: d.titulo,
      marco: d.marco,
      prioridad: d.prioridad,
      estado: d.estado,
    })),
    cadena: {
      valida: cadena?.valida ?? true,
      entradas: cadena?.entradas ?? sgia.bitacora.length,
      cabeza: cadena?.cabeza ?? sgia.bitacora[0]?.hash ?? '',
    },
    bitacoraReciente: sgia.bitacora.slice(0, 8).map((b) => ({
      id: b.id,
      cuando: fechaHora(b.ts),
      actor: b.actor,
      ambito: b.ambito,
      accion: b.accion,
      detalle: b.detalle,
      huella: b.hash.slice(0, 14),
    })),
  };
}

const ROLES: Record<string, string> = { cio: 'CIO', gerente: 'Gerente', analista: 'Analista' };
export const ZONA_HORARIA = 'America/Bogota';

export const fechaHora = (d: Date | string) =>
  new Date(d).toLocaleString('es-CO', { timeZone: ZONA_HORARIA, day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });

function delta(valor: number | null | undefined, plan: number | null | undefined, decimales: number, simulado: boolean): Pick<Dato, 'delta' | 'deltaSigno'> {
  if (!simulado || valor == null || plan == null) return { delta: '', deltaSigno: 0 };
  const d = valor - plan;
  if (Math.abs(d) < 0.5 * 10 ** -decimales) return { delta: '', deltaSigno: 0 };
  return { delta: `${d > 0 ? '+' : '−'}${nf(Math.abs(d), decimales)} frente al plan`, deltaSigno: d > 0 ? 1 : -1 };
}

/** Lo que cambia del escenario frente al plan, en frases cortas para la portada. */
function parametros(e: Escenario, exigencia: number, t: Tablero): string[] {
  const p = [`Ritmo ${e.ritmo} %`, `retraso ${e.retraso} ${e.retraso === 1 ? 'mes' : 'meses'}`, `efectividad ${e.efectividad} %`, `sobrecosto ${e.sobrecosto} %`];
  const fases = [1, 2, 3, 4].filter((f) => e.fases[f] === false);
  if (fases.length) p.push(`sin financiar ${fases.length === 1 ? 'la fase' : 'las fases'} ${fases.join(', ')}`);
  const proyectos = t.proyectos.filter((x) => e.proyectos[x.id] === false).map((x) => x.corto || x.id);
  if (proyectos.length) p.push(`sin ${proyectos.join(', ')}`);
  if (exigencia !== 100) p.push(`exigencia de las metas ${exigencia} %`);
  return p;
}

export interface OpcionesInforme {
  info: InfoTablero;
  /** El tablero con el que se calcula (puede llevar la exigencia de metas simulada). */
  tablero: Tablero;
  /** El tablero tal como está guardado, para comparar con el plan. */
  tableroGuardado?: Tablero;
  escenario: Escenario;
  /** Nombre del escenario guardado, si es uno. */
  nombreEscenario?: string;
  /** true si el escenario lleva ajustes del simulador. */
  simulado: boolean;
  mes?: number;
  ciclo: number;
  ahora: Date;
  autor: { nombre: string; rol: string | null };
  historial: EntradaHistorial[];
  sgia?: EstadoSgiaCompleto;
  cadenaSgia?: { valida: boolean; entradas: number; cabeza?: string };
}

export function modeloInforme(o: OpcionesInforme): ModeloInforme {
  const t = o.tablero;
  const R = calcular(t, o.escenario, { ahora: o.ahora });
  const plan: Escenario = { ...o.escenario, id: 'plan', nombre: 'Plan', ritmo: 100, retraso: 0, efectividad: 100, sobrecosto: 0, fases: { 1: true, 2: true, 3: true, 4: true }, proyectos: Object.fromEntries(t.proyectos.map((p) => [p.id, true])) };
  /* El plan se calcula con el tablero guardado: sin la exigencia simulada */
  const RP = calcular(o.tableroGuardado ?? t, plan, { ahora: o.ahora });
  const mes = Math.min(t.meta.horizonte, Math.max(0, o.mes ?? R.mesActual));
  const c = corteDesdeResultado(o.info, t, R, mes, o.ciclo);
  const comparar = !esPlan(o.escenario) || o.simulado;
  const m = R.madurez[mes]!;
  const bs = R.bsc[mes]!;
  const b = R.presupuesto[mes]!;
  const cu = conteo(t, R, mes);
  const cp = conteo(t, RP, mes);
  const nK = t.indicadores.length;
  const futuro = mes > R.mesActual;
  const hechas = t.acciones.filter((a) => (R.acciones[a.id]![mes] ?? 0) >= 1 - 1e-9).length;

  const lede =
    mes === 0
      ? `TECNIFICATE parte de un nivel ${bs.nivel.toLowerCase()}: madurez digital de ${nf(m.general, 2)} sobre 5, diagnóstico BSC de ${bs.total} sobre 400, ${cu.crit} de ${nK} indicadores en rojo y ${cu.nd} que todavía no se miden.`
      : `${futuro ? 'En el' : 'Al'} mes ${mes} (${fecha(t.meta.inicio, mes, true)}) la madurez ${futuro ? 'llegaría a' : 'es de'} ${nf(m.general, 2)} sobre 5 (${nombreNivel(m.general).toLowerCase()}), el diagnóstico BSC a ${bs.total} sobre 400 (${bs.nivel.toLowerCase()}) y ${cu.ok} de ${nK} indicadores ${futuro ? 'estarían' : 'están'} en normal. El plan ${futuro ? 'iría' : 'va'} en ${nf(R.avancePlan[mes]!)} %, con US$ ${nf(b.ejecutado)} ejecutados de ${nf(b.total)}.`;

  const datos: Dato[] = [
    { etiqueta: 'Madurez digital', valor: `${nf(m.general, 2)} / 5`, pie: nombreNivel(m.general), ...delta(m.general, RP.madurez[mes]!.general, 2, comparar) },
    { etiqueta: 'Diagnóstico BSC', valor: `${bs.total} / 400`, pie: `${nf(bs.porcentaje, 1)} % · ${bs.nivel}`, ...delta(bs.total, RP.bsc[mes]!.total, 0, comparar) },
    { etiqueta: 'Indicadores en normal', valor: `${cu.ok} / ${nK}`, pie: `${cu.mod} moderados · ${cu.crit} críticos`, ...delta(cu.ok, cp.ok, 0, comparar) },
    { etiqueta: 'Índice de cumplimiento', valor: R.indice[mes] == null ? '—' : `${nf(R.indice[mes]!)} %`, pie: 'Ponderado por perspectiva', ...delta(R.indice[mes], RP.indice[mes], 0, comparar) },
    { etiqueta: 'Avance del plan', valor: `${nf(R.avancePlan[mes]!)} %`, pie: `${hechas} de ${t.acciones.length} acciones completas`, ...delta(R.avancePlan[mes], RP.avancePlan[mes], 0, comparar) },
    { etiqueta: 'Beneficio / costo', valor: nf(b.bc, 2), pie: b.bcEstimado ? 'Estimado del PETI' : `US$ ${nf(b.beneficio)} sobre ${nf(b.ejecutado)}`, ...delta(b.bc, RP.presupuesto[mes]!.bc, 2, comparar) },
  ];

  const xs: number[] = [];
  for (let x = 0; x <= t.meta.horizonte; x += o.ciclo) xs.push(x);
  if (xs[xs.length - 1] !== t.meta.horizonte) xs.push(t.meta.horizonte);
  const nombreEsc = o.simulado ? `Simulación sobre ${o.nombreEscenario ?? nombreEscenario(o.escenario)}` : (o.nombreEscenario ?? nombreEscenario(o.escenario));

  return {
    tablero: { id: o.info.id, nombre: o.info.nombre, revision: o.info.revision },
    corte: { ...c.corte, titulo: `Mes ${mes} · ${fecha(t.meta.inicio, mes, true)} · ${tipoCorte(mes, R.mesActual)}` },
    escenario: { nombre: nombreEsc, esPlan: !comparar, simulado: o.simulado, parametros: parametros(o.escenario, t.parametros.exigenciaMetas, t) },
    generado: { cuando: fechaHora(o.ahora), por: o.autor.nombre, rol: o.autor.rol ? (ROLES[o.autor.rol] ?? o.autor.rol) : '' },
    lede,
    datos,
    corteDatos: c,
    perspectivas: (Object.keys(REFERENCIA.perspectivas) as Perspectiva[]).map((p) => {
      const x = R.perspectivas[mes]![p];
      return { id: p, nombre: REFERENCIA.perspectivas[p], conteo: { ok: x.ok, mod: x.mod, crit: x.crit, nd: x.nd, sm: x.sm }, indice: x.indice };
    }),
    series: {
      xs,
      trayectoria: [
        { nombre: 'Madurez digital', valores: R.madurez.map((x) => (x.general / 5) * 100) },
        { nombre: 'Diagnóstico BSC', valores: R.bsc.map((x) => x.porcentaje) },
        { nombre: 'Índice de cumplimiento', valores: R.indice },
        { nombre: 'Avance del plan', valores: R.avancePlan, discontinua: true },
      ],
      presupuesto: [
        { nombre: 'Ejecutado', valores: R.presupuesto.map((x) => x.ejecutado) },
        { nombre: 'Esperado', valores: R.presupuesto.map((x) => x.esperado), discontinua: true },
        { nombre: 'Beneficio', valores: R.presupuesto.map((x) => x.beneficio) },
      ],
      topePresupuesto: Math.max(1, ...R.presupuesto.map((x) => Math.max(x.ejecutado, x.esperado, x.beneficio))),
    },
    madurez: { general: m.general, base: R.madurez[0]!.general, meta: m.meta, nivel: nombreNivel(m.general) },
    bsc: { total: bs.total, porcentaje: bs.porcentaje, nivel: bs.nivel, elementos: REFERENCIA.elementosBsc.map((e, i) => ({ nombre: e.nombre, valor: bs.elementos[i]! })) },
    historial: o.historial.map((e) => ({
      cuando: fechaHora(e.ocurridoEn),
      persona: e.usuario.nombre || 'Sistema',
      rol: e.usuario.rol ? (ROLES[e.usuario.rol] ?? e.usuario.rol) : 'Sistema',
      resumen: e.resumen,
      revision: e.revision,
    })),
    ...(o.sgia ? { sgia: construirInformeSgia(o.sgia, o.cadenaSgia) } : {}),
    nota:
      `Los valores de los meses anteriores o iguales al mes actual del plan (mes ${R.mesActual}) usan las mediciones registradas; los posteriores son proyección del motor con el escenario indicado. ` +
      `El semáforo compara el avance de cada indicador con el esperado: normal desde ${t.parametros.umbralNormal} %, moderado desde ${t.parametros.umbralModerado} %. ` +
      `El índice de cumplimiento pondera las perspectivas (finanzas ${t.pesos.F}, clientes ${t.pesos.C}, procesos ${t.pesos.P}, aprendizaje ${t.pesos.A}). ` +
      `Los mismos cálculos se ven en la aplicación web, que usa el mismo motor.`,
  };
}
