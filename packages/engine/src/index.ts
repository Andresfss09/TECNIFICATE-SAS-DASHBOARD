/**
 * @tecnificate/engine — motor de cálculo del tablero de gobierno de TI.
 *
 * Uso mínimo:
 *
 *   import { CASO_BASE, nuevoEscenario, calcular, alertas } from '@tecnificate/engine';
 *   const R = calcular(CASO_BASE, nuevoEscenario('pes'));
 *   console.log(R.madurez[12].general, alertas(CASO_BASE, R, 12));
 */
export * from './tipos.js';
export { clamp, promedio } from './util.js';
export { ESCENARIOS, nuevoEscenario, esPlan, nombreEscenario } from './escenarios.js';
export { rampa, rampaReal } from './avance.js';
export { calcular, mesActual, nivelBsc, type OpcionesCalculo } from './calcular.js';
export {
  conteo, nombreNivel, prioridades, estadoAccion, extensionAccion, exposicion, nivelRiesgo, cassidy,
  principiosIso, estadoEslabon, cadenaValor, causasCriticas, indiceEvaluacion,
  type EstadoAccion, type LecturaIso,
} from './derivados.js';
export { alertas, cambios, hitos } from './alertas.js';
export {
  ETIQUETA_ESTADO, nf, sg, fecha, tipoCorte, esRelativo, formatoIndicador, textoMeta, periodos, csvIndicadores,
} from './formato.js';
export { normalizar, INICIO_POR_DEFECTO } from './normalizar.js';
export { desdeLegacy, aLegacy, escenarioDesdeLegacy, escenarioALegacy } from './legacy.js';
export { CASO_BASE } from './datos/caso-base.js';
export { REFERENCIA } from './datos/referencia.js';
