/**
 * Modelo de dominio del tablero de gobierno de TI.
 *
 * Hay tres grupos de tipos:
 *  1. Tablero: los datos editables de la empresa (lo que irá a la base de datos).
 *  2. Referencia: el contenido fijo del caso (mapa estratégico, enunciados, DOFA, etc.).
 *  3. Resultado: lo que devuelve el motor para cada mes del horizonte.
 */

/* ---------- Vocabulario básico ---------- */

/** Perspectivas del Balanced Scorecard: Finanzas, Clientes, Procesos internos, Aprendizaje. */
export type Perspectiva = 'F' | 'C' | 'P' | 'A';

/** Semáforo de un indicador. `nd`: por medir (sin línea base). `sm`: medido pero sin meta. */
export type Estado = 'ok' | 'mod' | 'crit' | 'nd' | 'sm';

/** Principios de ISO/IEC 38500. */
export type PrincipioIso = 'RES' | 'EST' | 'ADQ' | 'REN' | 'CON' | 'HUM';

/** Contra qué se compara el avance: el esperado a la fecha (`ritmo`) o la meta final (`final`). */
export type Lente = 'ritmo' | 'final';

export type Severidad = 'crit' | 'mod' | 'info' | 'ok';
export type EstadoEslabon = 'crit' | 'reg' | 'ok';
export type Vista = 'resumen' | 'scorecard' | 'madurez' | 'portafolio' | 'riesgos' | 'contexto' | 'datos';

/* ---------- 1. Tablero (datos editables) ---------- */

/** Acción del plan que mueve un indicador, con su peso relativo. */
export interface Impulsor {
  accionId: string;
  peso: number;
}

export interface Indicador {
  id: string;
  perspectiva: Perspectiva;
  objetivo: string;
  indicador: string;
  formula: string;
  frecuencia: string;
  fuente: string;
  responsable: string;
  /** `null` cuando el indicador todavía no se ha medido. */
  lineaBase: number | null;
  /** `null` cuando la meta está por fijar. */
  meta: number | null;
  /** Plazo de la meta, en meses desde el inicio del plan. */
  plazoMeses: number;
  /** Sufijo de unidad tal como se muestra: " %", " h", " de 5" o "" para una razón. */
  unidad: string;
  decimales: number;
  iniciativa: string;
  causa: string;
  impulsores: Impulsor[];
  /** `bc`: el valor no sale de acciones sino del beneficio/costo del portafolio. */
  calculo?: 'bc';
  /**
   * Cómo se comporta un indicador sin línea base una vez termina la acción de medición.
   * `relativa`: se muestra como variación frente a la línea base (parte de 0).
   * Si no es relativa, `base` es un valor de demostración marcado como simulado.
   */
  simulacion?: { base: number; relativa?: boolean };
  metaTexto?: string;
  nota?: string;
  textoRelativo?: string;
}

/** Medición real de un indicador en un mes del plan. */
export interface Medicion {
  indicadorId: string;
  mes: number;
  valor: number;
}

export interface Accion {
  id: string;
  nombre: string;
  /** Fase del plan, de 1 a 4. */
  fase: number;
  /** Criterio de madurez que la acción atiende según el plan del equipo. */
  criterioId: string;
  responsable: string;
  /** Analista del equipo consultor que lidera la acción. */
  lider: string;
  /** Mes de inicio (1 a 36). La acción ocupa desde `inicio` hasta `fin`, ambos incluidos. */
  inicio: number;
  fin: number;
  indicadorSeguimiento: string;
  /** Avance real en porcentaje al mes actual. `null`: se usa el avance del escenario. */
  avanceReal: number | null;
}

export interface Proyecto {
  id: string;
  nombre: string;
  corto: string;
  /** Costo y beneficio en dólares, a 36 meses. */
  costo: number;
  beneficio: number;
  inicio: number;
  fin: number;
  descripcion: string;
  /** Impacto del proyecto en cada objetivo estratégico (método Cassidy), de 0 a 10. */
  impactos: number[];
}

export interface ObjetivoEstrategico {
  nombre: string;
  corto: string;
  /** Peso del objetivo en el método Cassidy, de 1 a 10. */
  peso: number;
}

export interface Criterio {
  id: string;
  dimension: string;
  nombre: string;
  /** Niveles de madurez de 0 a 5. */
  nivelActual: number;
  nivelMeta: number;
  /** Riesgo de no cerrar la brecha, de 1 a 3. */
  riesgo: number;
  principioIso: PrincipioIso;
  /** Acciones que suben el nivel del criterio. */
  accionesIds: string[];
  /** `true` si el vínculo con acciones es un supuesto del tablero y no del plan del equipo. */
  vinculoSupuesto: boolean;
  evidencia: string;
}

/** Una aplicación del diagnóstico BSC: 40 puntajes de 0 a 10. */
export interface Evaluacion {
  nombre: string;
  fecha: string;
  mes: number;
  puntajes: number[];
}

export interface Riesgo {
  nombre: string;
  respuesta: string;
  /** Probabilidad e impacto de 1 a 3. */
  probabilidad: number;
  impacto: number;
}

export interface Parametros {
  /** Avance mínimo (%) frente al esperado para estar en estado normal. */
  umbralNormal: number;
  /** Por debajo de este avance (%) el indicador queda en estado crítico. */
  umbralModerado: number;
  /** Parte (%) del avance de un objetivo que viene de los objetivos que lo alimentan en el mapa. */
  efectoCausal: number;
  /** Puntaje (0 a 10) al que sube cada enunciado del diagnóstico BSC al completar el plan. */
  objetivoEnunciado: number;
  /** Usar líneas base de demostración para los indicadores sin medir. */
  simularLineasBase: boolean;
  lente: Lente;
  /** Exigencia de las metas (%): 100 deja las metas como están. */
  exigenciaMetas: number;
  /** Acción que mide las líneas base pendientes. */
  accionMedicion: string;
}

export interface MetaTablero {
  /** Mes 0 del plan, en formato AAAA-MM. */
  inicio: string;
  /** Mes actual del plan. `null`: se calcula con la fecha del sistema. */
  mesActual: number | null;
  /** Meses del horizonte del plan. */
  horizonte: number;
}

export interface Tablero {
  version: number;
  meta: MetaTablero;
  parametros: Parametros;
  pesos: Record<Perspectiva, number>;
  indicadores: Indicador[];
  mediciones: Medicion[];
  acciones: Accion[];
  proyectos: Proyecto[];
  objetivos: ObjetivoEstrategico[];
  criterios: Criterio[];
  evaluaciones: Evaluacion[];
  riesgos: Riesgo[];
}

/** Supuestos de ejecución con los que se proyecta el plan. */
export interface Escenario {
  id: string;
  nombre: string;
  /** Ritmo de ejecución (%): 100 es el plan; menos, más lento. */
  ritmo: number;
  /** Meses que se corre el inicio de cada acción y proyecto. */
  retraso: number;
  /** Parte (%) del efecto esperado que llega a indicadores, madurez y beneficios. */
  efectividad: number;
  /** Gasto adicional (%) sobre el presupuesto de los proyectos. */
  sobrecosto: number;
  /** Fases financiadas. Una fase en `false` no se ejecuta. */
  fases: Record<number, boolean>;
  /** Proyectos financiados, por id. */
  proyectos: Record<string, boolean>;
}

/* ---------- 2. Referencia (contenido fijo del caso) ---------- */

export interface EnunciadoBsc {
  titulo: string;
  justificacion: string;
  accion: string;
  pregunta: string;
}

export interface ElementoBsc {
  nombre: string;
  resumen: string;
  enunciados: EnunciadoBsc[];
}

export interface CausaCritica {
  id: string;
  nombre: string;
  /** Pares [número de enunciado, puntaje]. */
  enunciados: [number, number][];
  cobit: string;
  indicadores: string[];
}

export interface Eslabon {
  nombre: string;
  tipo: 'apoyo' | 'primaria';
  estadoBase: EstadoEslabon;
  criterios: string[];
  detalle: string;
}

export interface Referencia {
  perspectivas: Record<Perspectiva, string>;
  /** Relaciones causa-efecto del mapa estratégico: [origen, destino]. */
  relaciones: [string, string][];
  /** Nombre de cada fase; el índice 0 queda vacío. */
  fases: string[];
  niveles: string[];
  nivelesDescripcion: string[];
  principiosIso: Record<PrincipioIso, { nombre: string; descripcion: string }>;
  elementosBsc: ElementoBsc[];
  /** Acciones que mejoran cada elemento del diagnóstico BSC. */
  impulsoresBsc: string[][];
  nivelesBsc: { desde: number; nombre: string }[];
  causas: CausaCritica[];
  ceipa: {
    dimensiones: { nombre: string; nivel: number }[];
    subdimensiones: { dimension: string; nombre: string; nivel: number }[];
    niveles: string[];
    acciones: { dimension: string; subdimension: string; item: string; urgencia: number; accion: string }[];
  };
  porter: { fuerza: string; nivel: number; detalle: string }[];
  cadena: Eslabon[];
  dofa: Record<'F' | 'O' | 'D' | 'A', { id: string; titulo: string; detalle: string }[]>;
  estrategias: { id: string; tipo: string; texto: string; factores: string[] }[];
  inversion: { rubro: string; valor: number }[];
  benchmark: string[][];
  empresa: { ficha: [string, string][]; mision: string; vision: string };
  fuentes: { nombre: string; fecha: string; detalle: string }[];
}

/* ---------- 3. Resultado del motor ---------- */

export interface PuntoIndicador {
  mes: number;
  /** Avance modelado hacia la meta (0 a 1), antes de mediciones reales. */
  progreso: number;
  valor: number | null;
  /** Avance logrado hacia la meta ajustada (1 = meta cumplida). */
  avance: number | null;
  /** Avance esperado al mes según el plazo de la meta (0 a 1). */
  esperado: number;
  estado: Estado;
  /** El valor de este mes es una medición real. */
  real: boolean;
  /** La línea base es de demostración. */
  simulado: boolean;
  lineaBase: number | null;
  /** Meta ajustada por la exigencia de metas. */
  meta: number | null;
  metaOriginal?: number;
  /** Avance logrado dividido por avance esperado (lente de ritmo). */
  ritmo?: number;
  /** Solo beneficio/costo: aún no hay ejecución y el valor es el estimado del PETI. */
  estimado?: boolean;
}

export interface PuntoPresupuesto {
  total: number;
  beneficioTotal: number;
  /** Costo que el cronograma original esperaba ejecutar a este mes. */
  esperado: number;
  ejecutado: number;
  beneficio: number;
  beneficioPlan: number;
  bc: number;
  bcEstimado: boolean;
}

export interface SaludPerspectiva {
  ok: number;
  mod: number;
  crit: number;
  nd: number;
  sm: number;
  n: number;
  /** Cumplimiento promedio (0 a 100) de los indicadores medidos; `null` si no hay ninguno. */
  indice: number | null;
}

export interface PuntoMadurez {
  general: number;
  meta: number;
  dimensiones: number[];
  dimensionesMeta: number[];
}

export interface PuntoBsc {
  puntajes: number[];
  elementos: number[];
  total: number;
  porcentaje: number;
  /** Evaluación registrada de la que parte el valor. */
  evaluacion: string;
  /** `true` si el mes coincide con una evaluación registrada. */
  real: boolean;
  nivel: string;
}

/** Series mensuales, del mes 0 al horizonte, para un tablero y un escenario. */
export interface Resultado {
  horizonte: number;
  mesActual: number;
  escenario: Escenario;
  /** Avance (0 a 1) de cada acción con el escenario y con el plan original. */
  acciones: Record<string, number[]>;
  accionesPlan: Record<string, number[]>;
  proyectos: Record<string, number[]>;
  proyectosPlan: Record<string, number[]>;
  presupuesto: PuntoPresupuesto[];
  /** Mes en que termina la acción de medición; −1 si no termina en el horizonte. */
  mesMedicion: number;
  progreso: Record<string, number[]>;
  indicadores: Record<string, PuntoIndicador[]>;
  perspectivas: Record<Perspectiva, SaludPerspectiva>[];
  /** Índice de cumplimiento BSC ponderado por perspectiva (0 a 100). */
  indice: (number | null)[];
  criterios: Record<string, number[]>;
  dimensiones: string[];
  madurez: PuntoMadurez[];
  bsc: PuntoBsc[];
  /** Avance global del plan (0 a 100) con el escenario y con el plan original. */
  avancePlan: number[];
  avancePlanBase: number[];
}

/* ---------- Derivados ---------- */

export interface Alerta {
  severidad: Severidad;
  codigo:
    | 'bsc-critico'
    | 'sin-linea-base'
    | 'indicadores-criticos'
    | 'meta-fuera-de-cronograma'
    | 'sin-accion'
    | 'presupuesto-desviado'
    | 'bc-negativo'
    | 'bc-bajo'
    | 'acciones-atrasadas'
    | 'riesgos-altos'
    | 'brecha-madurez'
    | 'sin-criticas';
  titulo: string;
  detalle: string;
  /** Vista del tablero donde se atiende la alerta. */
  vista: Vista;
  filtroEstado?: Estado;
  indicadorId?: string;
  pestana?: string;
}

export interface Cambio {
  /** Estado al que pasó, o `proj` (medición) / `acc` (inicio de acción). */
  clase: Estado | 'proj' | 'acc';
  texto: string;
  etiqueta: string;
}

export interface Hito {
  mes: number;
  texto: string;
  responsable: string;
}

export interface Prioridad {
  criterio: Criterio;
  nivel: number;
  brecha: number;
  /** Brecha al corte por riesgo. */
  prioridad: number;
  /** Prioridad en la línea base. */
  prioridadBase: number;
}
