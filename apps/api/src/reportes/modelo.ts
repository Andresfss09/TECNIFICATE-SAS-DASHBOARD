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
import type { InfoTablero } from '../repos/tableros.js';
import { corteDesdeResultado, type Corte } from '../servicios/corte.js';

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
  nota: string;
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
    nota:
      `Los valores de los meses anteriores o iguales al mes actual del plan (mes ${R.mesActual}) usan las mediciones registradas; los posteriores son proyección del motor con el escenario indicado. ` +
      `El semáforo compara el avance de cada indicador con el esperado: normal desde ${t.parametros.umbralNormal} %, moderado desde ${t.parametros.umbralModerado} %. ` +
      `El índice de cumplimiento pondera las perspectivas (finanzas ${t.pesos.F}, clientes ${t.pesos.C}, procesos ${t.pesos.P}, aprendizaje ${t.pesos.A}). ` +
      `Los mismos cálculos se ven en la aplicación web, que usa el mismo motor.`,
  };
}
