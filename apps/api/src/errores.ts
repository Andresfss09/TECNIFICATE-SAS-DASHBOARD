/**
 * Errores de la API. Todos salen con la misma forma:
 *
 *   { "error": { "codigo": "conflicto", "mensaje": "…", "detalles": [ … ] } }
 */

export type CodigoError =
  | 'validacion'
  | 'no-autenticado'
  | 'prohibido'
  | 'no-encontrado'
  | 'conflicto'
  | 'revision'
  | 'demasiados-intentos'
  | 'interno';

export interface DetalleError {
  campo: string;
  mensaje: string;
}

const ESTADO: Record<CodigoError, number> = {
  validacion: 400,
  'no-autenticado': 401,
  prohibido: 403,
  'no-encontrado': 404,
  conflicto: 409,
  revision: 412,
  'demasiados-intentos': 429,
  interno: 500,
};

export class ErrorApi extends Error {
  readonly estado: number;
  constructor(
    readonly codigo: CodigoError,
    mensaje: string,
    readonly detalles?: DetalleError[],
    /** Cabeceras que acompañan la respuesta de error, por ejemplo Retry-After. */
    readonly cabeceras?: Record<string, string>,
  ) {
    super(mensaje);
    this.estado = ESTADO[codigo];
  }
}

export const noEncontrado = (que: string) => new ErrorApi('no-encontrado', `${que} no existe.`);
export const invalido = (mensaje: string, detalles?: DetalleError[]) => new ErrorApi('validacion', mensaje, detalles);
export const conflicto = (mensaje: string) => new ErrorApi('conflicto', mensaje);
export const noAutenticado = (mensaje = 'Inicie sesión para continuar.') => new ErrorApi('no-autenticado', mensaje);
export const prohibido = (mensaje: string) => new ErrorApi('prohibido', mensaje);
/** 429 con la cabecera Retry-After en segundos. */
export const demasiadosIntentos = (mensaje: string, segundos: number) =>
  new ErrorApi('demasiados-intentos', mensaje, undefined, { 'retry-after': String(Math.max(1, Math.ceil(segundos))) });

/**
 * Mensaje para cada restricción del esquema. Cuando PostgreSQL rechaza un dato,
 * informa el nombre de la restricción y aquí se traduce a algo que una persona entiende.
 */
const RESTRICCIONES: Record<string, [campo: string, mensaje: string]> = {
  tablero_nombre_no_vacio: ['nombre', 'El tablero necesita un nombre.'],
  tablero_inicio_formato: ['inicio', 'El inicio del plan debe tener el formato AAAA-MM, por ejemplo 2026-11.'],
  tablero_mes_actual_rango: ['mesActual', 'El mes actual debe estar entre 0 y el horizonte del plan.'],
  perspectiva_peso_rango: ['pesos', 'Cada peso de perspectiva debe estar entre 0 y 100.'],
  criterio_nivel_actual_rango: ['nivelActual', 'El nivel actual debe estar entre 0 y 5.'],
  criterio_nivel_meta_rango: ['nivelMeta', 'El nivel meta debe estar entre 0 y 5.'],
  criterio_riesgo_rango: ['riesgo', 'El riesgo debe estar entre 1 y 3.'],
  criterio_principio_iso: ['principioIso', 'El principio debe ser RES, EST, ADQ, REN, CON o HUM.'],
  accion_nombre_no_vacio: ['nombre', 'La acción necesita un nombre.'],
  accion_fase_rango: ['fase', 'La fase debe estar entre 1 y 4.'],
  accion_inicio_rango: ['inicio', 'El mes de inicio debe estar entre 1 y 36.'],
  accion_fin_rango: ['fin', 'El mes de fin debe estar entre 1 y 36.'],
  accion_fechas: ['fin', 'La acción no puede terminar antes de empezar.'],
  accion_avance_real_rango: ['avanceReal', 'El avance real debe estar entre 0 y 100.'],
  indicador_plazo_rango: ['plazoMeses', 'El plazo de la meta debe estar entre 1 y 36 meses.'],
  impulsor_peso_rango: ['impulsores', 'El peso de cada acción debe estar entre 0 y 100.'],
  medicion_mes_rango: ['mes', 'El mes de la medición debe estar entre 0 y 36.'],
  objetivo_peso_rango: ['peso', 'El peso del objetivo debe estar entre 1 y 10.'],
  proyecto_costo_no_negativo: ['costo', 'El costo no puede ser negativo.'],
  proyecto_beneficio_no_negativo: ['beneficio', 'El beneficio no puede ser negativo.'],
  proyecto_inicio_rango: ['inicio', 'El mes de inicio debe estar entre 1 y 36.'],
  proyecto_fin_rango: ['fin', 'El mes de fin debe estar entre 1 y 36.'],
  proyecto_fechas: ['fin', 'El proyecto no puede terminar antes de empezar.'],
  impacto_rango: ['impactos', 'Cada impacto debe estar entre 0 y 10.'],
  evaluacion_mes_rango: ['mes', 'El mes de la evaluación debe estar entre 0 y 36.'],
  evaluacion_fecha_formato: ['fecha', 'La fecha debe tener el formato AAAA-MM o AAAA-MM-DD.'],
  puntaje_rango: ['puntajes', 'Cada puntaje debe estar entre 0 y 10.'],
  riesgo_nombre_no_vacio: ['nombre', 'El riesgo necesita un nombre.'],
  riesgo_probabilidad_rango: ['probabilidad', 'La probabilidad debe estar entre 1 y 3.'],
  riesgo_impacto_rango: ['impacto', 'El impacto debe estar entre 1 y 3.'],
  umbral_moderado_rango: ['umbralModerado', 'El umbral moderado debe estar entre 5 y 95.'],
  umbral_normal_rango: ['umbralNormal', 'El umbral normal debe estar entre el moderado más 5 y 100.'],
  efecto_causal_rango: ['efectoCausal', 'El efecto causal debe estar entre 0 y 100.'],
  objetivo_enunciado_rango: ['objetivoEnunciado', 'El puntaje objetivo debe estar entre 0 y 10.'],
  lente_valida: ['lente', 'La lente debe ser "ritmo" o "final".'],
  exigencia_metas_rango: ['exigenciaMetas', 'La exigencia de metas debe estar entre 10 y 300.'],
  escenario_nombre_no_vacio: ['nombre', 'El escenario necesita un nombre.'],
  escenario_ritmo_rango: ['ritmo', 'El ritmo debe estar entre 10 y 300.'],
  escenario_retraso_rango: ['retraso', 'El retraso debe estar entre 0 y 36 meses.'],
  escenario_efectividad_rango: ['efectividad', 'La efectividad debe estar entre 0 y 200.'],
  escenario_sobrecosto_rango: ['sobrecosto', 'El sobrecosto debe estar entre 0 y 300.'],
  /* Unicidad */
  escenario_tablero_id_nombre_key: ['nombre', 'Ya hay un escenario con ese nombre.'],
  evaluacion_tablero_id_mes_key: ['mes', 'Ya hay una evaluación registrada en ese mes.'],
  usuario_correo_key: ['correo', 'Ya hay un usuario con ese correo.'],
  usuario_correo_formato: ['correo', 'El correo no tiene un formato válido.'],
  usuario_nombre_no_vacio: ['nombre', 'El usuario necesita un nombre.'],
  usuario_rol_valido: ['rol', 'El rol debe ser cio, gerente o analista.'],
  accion_tablero_id_codigo_key: ['codigo', 'Ya hay una acción con ese código.'],
  indicador_impulsor_pkey: ['impulsores', 'Una misma acción aparece dos veces entre los impulsores.'],
  criterio_accion_pkey: ['accionesIds', 'Una misma acción aparece dos veces en el criterio.'],
  /* Claves foráneas */
  parametros_tablero_id_accion_medicion_id_fkey: [
    'accionMedicion',
    'Esa acción mide las líneas base pendientes. Cambie el parámetro «acción de medición» antes de quitarla.',
  ],
};

/** Nombres de las restricciones con mensaje propio; una prueba comprueba que todas existan en la base. */
export const RESTRICCIONES_TRADUCIDAS = Object.keys(RESTRICCIONES);

interface ErrorPostgres {
  code?: string;
  constraint?: string;
  message?: string;
}

/**
 * Convierte un error de PostgreSQL en un `ErrorApi`. Devuelve `null` si no es un
 * error de datos (por ejemplo, la base no responde), para que salga como error interno.
 */
export function traducirErrorPostgres(e: unknown): ErrorApi | null {
  const err = e as ErrorPostgres;
  if (!err || typeof err.code !== 'string') return null;
  const conocida = err.constraint ? RESTRICCIONES[err.constraint] : undefined;
  const detalles = conocida ? [{ campo: conocida[0], mensaje: conocida[1] }] : undefined;
  switch (err.code) {
    case '23514': /* check_violation */
    case '23502': /* not_null_violation */
      return invalido(conocida?.[1] ?? 'Un valor está fuera de su rango permitido.', detalles);
    case '23505': /* unique_violation */
      return conflicto(conocida?.[1] ?? 'Ya existe un registro con esos datos.');
    case '23503': /* foreign_key_violation */
      if (conocida) return conflicto(conocida[1]);
      return invalido('El dato hace referencia a algo que no existe en este tablero.');
    case '22P02': /* invalid_text_representation, p. ej. un uuid mal formado */
      return invalido('Un identificador no tiene el formato esperado.');
    default:
      return null;
  }
}
