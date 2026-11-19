/**
 * El motor del lado del servidor: arma la vista de un mes de corte con todo lo que
 * muestra el tablero, lista para un reporte o para un cliente que no calcule.
 */
import {
  alertas,
  cadenaValor,
  calcular,
  cambios,
  cassidy,
  causasCriticas,
  conteo,
  esPlan,
  estadoAccion,
  ETIQUETA_ESTADO,
  exposicion,
  fecha,
  formatoIndicador,
  hitos,
  nivelRiesgo,
  nombreEscenario,
  nombreNivel,
  principiosIso,
  prioridades,
  REFERENCIA,
  textoMeta,
  tipoCorte,
  type Escenario,
  type Resultado,
  type Tablero,
} from '@tecnificate/engine';
import type { InfoTablero } from '../repos/tableros.js';

export interface OpcionesCorte {
  mes?: number;
  ciclo?: number;
  ahora?: Date;
}

/** Calcula con el motor y arma el corte de un mes. Si no se indica el mes, usa el mes actual del plan. */
export function construirCorte(info: InfoTablero, t: Tablero, esc: Escenario, o: OpcionesCorte = {}) {
  const R = calcular(t, esc, { ahora: o.ahora });
  const mes = o.mes ?? R.mesActual;
  return corteDesdeResultado(info, t, R, mes, o.ciclo ?? 1);
}

export function corteDesdeResultado(info: InfoTablero, t: Tablero, R: Resultado, mes: number, ciclo: number) {
  const esc = R.escenario;
  const m = R.madurez[mes]!;
  const b = R.bsc[mes]!;
  const p = R.presupuesto[mes]!;
  return {
    tablero: { id: info.id, nombre: info.nombre, revision: info.revision },
    corte: {
      mes,
      fecha: fecha(t.meta.inicio, mes),
      fechaLarga: fecha(t.meta.inicio, mes, true),
      tipo: tipoCorte(mes, R.mesActual),
      mesActual: R.mesActual,
      horizonte: R.horizonte,
      ciclo,
    },
    escenario: { ...esc, nombreVisible: nombreEscenario(esc), esPlan: esPlan(esc) },
    resumen: {
      madurez: { general: m.general, meta: m.meta, nivel: nombreNivel(m.general) },
      bsc: { total: b.total, porcentaje: b.porcentaje, nivel: b.nivel, elementos: b.elementos, evaluacion: b.evaluacion, real: b.real },
      indiceCumplimiento: R.indice[mes],
      avancePlan: R.avancePlan[mes],
      avancePlanOriginal: R.avancePlanBase[mes],
      presupuesto: p,
      conteo: conteo(t, R, mes),
      mesMedicion: R.mesMedicion,
    },
    indicadores: t.indicadores.map((k) => {
      const o = R.indicadores[k.id]![mes]!;
      return {
        id: k.id,
        perspectiva: k.perspectiva,
        objetivo: k.objetivo,
        indicador: k.indicador,
        responsable: k.responsable,
        valor: o.valor,
        valorTexto: formatoIndicador(k, o.valor),
        lineaBase: o.lineaBase,
        meta: o.meta,
        metaTexto: textoMeta(k, o),
        avance: o.avance,
        esperado: o.esperado,
        estado: o.estado,
        estadoTexto: ETIQUETA_ESTADO[o.estado],
        real: o.real,
        simulado: o.simulado,
      };
    }),
    perspectivas: R.perspectivas[mes],
    alertas: alertas(t, R, mes),
    cambios: cambios(t, R, mes, ciclo),
    hitos: hitos(t, R, mes, ciclo),
    acciones: t.acciones.map((a) => {
      const e = estadoAccion(R, a.id, mes);
      return {
        id: a.id,
        nombre: a.nombre,
        fase: a.fase,
        responsable: a.responsable,
        inicio: a.inicio,
        fin: a.fin,
        avance: R.acciones[a.id]![mes]!,
        avancePlan: R.accionesPlan[a.id]![mes]!,
        estado: e.estado,
        estadoTexto: e.etiqueta,
      };
    }),
    proyectos: t.proyectos.map((pr) => ({
      id: pr.id,
      nombre: pr.nombre,
      costo: pr.costo,
      beneficio: pr.beneficio,
      bc: pr.costo > 0 ? pr.beneficio / pr.costo : null,
      avance: R.proyectos[pr.id]![mes]!,
      avancePlan: R.proyectosPlan[pr.id]![mes]!,
      financiado: esc.proyectos[pr.id] !== false,
    })),
    madurez: {
      dimensiones: R.dimensiones.map((d, i) => ({ nombre: d, nivel: m.dimensiones[i]!, meta: m.dimensionesMeta[i]! })),
      brechas: prioridades(t, R, mes).map((x) => ({
        id: x.criterio.id,
        nombre: x.criterio.nombre,
        dimension: x.criterio.dimension,
        nivel: x.nivel,
        meta: x.criterio.nivelMeta,
        brecha: x.brecha,
        riesgo: x.criterio.riesgo,
        prioridad: x.prioridad,
        prioridadBase: x.prioridadBase,
      })),
      iso: principiosIso(t, R, mes),
      cadenaValor: cadenaValor(t, R, mes).map((e) => ({ nombre: e.nombre, tipo: e.tipo, estado: e.estado, estadoBase: e.estadoBase, mejoro: e.mejoro })),
    },
    causas: causasCriticas(t, R, mes).map((c) => ({ id: c.id, nombre: c.nombre, cobit: c.cobit, avance: c.avance, indicadores: c.estados })),
    cassidy: cassidy(t).map((x) => ({ id: x.proyecto.id, nombre: x.proyecto.corto, puntaje: x.puntaje })),
    riesgos: t.riesgos.map((r) => ({ ...r, exposicion: exposicion(r), nivel: nivelRiesgo(exposicion(r)) })),
  };
}

export type Corte = ReturnType<typeof corteDesdeResultado>;

/** Diferencias de un escenario frente al plan en el mismo mes: lo que muestra el simulador. */
export function compararConPlan(t: Tablero, esc: Escenario, plan: Escenario, mes: number, ahora?: Date) {
  const R = calcular(t, esc, { ahora });
  const P = calcular(t, plan, { ahora });
  const c = conteo(t, R, mes);
  const cp = conteo(t, P, mes);
  return {
    madurez: R.madurez[mes]!.general - P.madurez[mes]!.general,
    bsc: R.bsc[mes]!.total - P.bsc[mes]!.total,
    indicadoresNormales: c.ok - cp.ok,
    avancePlan: R.avancePlan[mes]! - P.avancePlan[mes]!,
    beneficioCosto: R.presupuesto[mes]!.bc - P.presupuesto[mes]!.bc,
    ejecutado: R.presupuesto[mes]!.ejecutado - P.presupuesto[mes]!.ejecutado,
  };
}

/** Contenido fijo del caso, para clientes que no tengan el motor. */
export const referencia = () => REFERENCIA;
