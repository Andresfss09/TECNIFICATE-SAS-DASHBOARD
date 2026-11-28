/**
 * Política de acceso: quién puede usar cada ruta de la API.
 *
 * Está toda en un solo lugar a propósito, para poder revisarla de un vistazo. La
 * aplicación la aplica así:
 *
 *  - Al arrancar, cada ruta busca aquí su regla. Una ruta que no aparezca hace
 *    fallar el arranque: no existe una ruta abierta por olvido (denegar por defecto).
 *  - En cada petición, antes de validar el cuerpo, se comprueba la sesión y el permiso.
 *  - Algunas rutas piden además un permiso mayor según los campos que se cambien:
 *    un analista puede registrar el avance real de una acción, pero no moverle las fechas.
 */
import { type Permiso } from './permisos.js';

export type Regla =
  /** Sin sesión: salud del servicio, iniciar y cerrar sesión. */
  | 'publica'
  /** Cualquier sesión válida, incluso con la contraseña temporal pendiente de cambiar. */
  | 'sesion'
  | {
      permiso: Permiso;
      /** Permiso que exige cada campo del cuerpo; `*` aplica a los no listados. */
      campos?: Record<string, Permiso>;
    };

const p = (permiso: Permiso, campos?: Record<string, Permiso>): Regla => (campos ? { permiso, campos } : { permiso });
const T = '/tableros/:tableroId';

export const POLITICA: Record<string, Regla> = {
  /* Sistema */
  'GET /salud': 'publica',
  'GET /referencia': p('tablero:leer'),

  /* Sesión */
  'POST /auth/sesion': 'publica',
  'DELETE /auth/sesion': 'publica',
  'GET /auth/yo': 'sesion',
  'PUT /auth/clave': 'sesion',
  'GET /auth/roles': 'sesion',

  /* Usuarios: solo el CIO administra los accesos */
  'GET /usuarios': p('usuarios:administrar'),
  'POST /usuarios': p('usuarios:administrar'),
  'GET /usuarios/:usuarioId': p('usuarios:administrar'),
  'PATCH /usuarios/:usuarioId': p('usuarios:administrar'),
  'POST /usuarios/:usuarioId/clave': p('usuarios:administrar'),

  /* Historial: los eventos de seguridad solo los ve quien tenga seguridad:leer */
  'GET /historial': p('historial:leer'),
  [`GET ${T}/historial`]: p('historial:leer'),

  /* Tableros */
  'GET /tableros': p('tablero:leer'),
  'POST /tableros': p('tablero:crear'),
  'POST /tableros/importar': p('tablero:crear'),
  [`GET ${T}`]: p('tablero:leer'),
  [`PATCH ${T}`]: p('plan:editar'),
  [`DELETE ${T}`]: p('tablero:eliminar'),
  [`PUT ${T}/contenido`]: p('gobierno:editar'),
  [`GET ${T}/exportar`]: p('tablero:leer'),
  [`GET ${T}/parametros`]: p('tablero:leer'),
  [`PATCH ${T}/parametros`]: p('gobierno:editar'),
  [`PATCH ${T}/pesos`]: p('gobierno:editar'),

  /* Balanced Scorecard */
  [`GET ${T}/indicadores`]: p('tablero:leer'),
  [`GET ${T}/indicadores/:codigo`]: p('tablero:leer'),
  [`PATCH ${T}/indicadores/:codigo`]: p('plan:editar'),
  [`GET ${T}/mediciones`]: p('tablero:leer'),
  [`POST ${T}/mediciones`]: p('seguimiento:registrar'),
  [`PATCH ${T}/mediciones/:medicionId`]: p('seguimiento:registrar'),
  [`DELETE ${T}/mediciones/:medicionId`]: p('seguimiento:registrar'),

  /* Plan de acción: el analista reporta el avance; el resto es gestión */
  [`GET ${T}/acciones`]: p('tablero:leer'),
  [`GET ${T}/acciones/:codigo`]: p('tablero:leer'),
  [`POST ${T}/acciones`]: p('plan:editar'),
  [`PATCH ${T}/acciones/:codigo`]: p('seguimiento:registrar', { avanceReal: 'seguimiento:registrar', '*': 'plan:editar' }),
  [`DELETE ${T}/acciones/:codigo`]: p('plan:editar'),

  /* Portafolio del PETI: los pesos de los objetivos estratégicos son una decisión de gobierno */
  [`GET ${T}/proyectos`]: p('tablero:leer'),
  [`PATCH ${T}/proyectos/:codigo`]: p('plan:editar'),
  [`PATCH ${T}/objetivos/:numero`]: p('gobierno:editar'),

  /* Madurez: el CIO fija metas y riesgos; el gerente vincula acciones; el analista registra el nivel observado */
  [`GET ${T}/criterios`]: p('tablero:leer'),
  [`PATCH ${T}/criterios/:codigo`]: p('seguimiento:registrar', {
    nivelActual: 'seguimiento:registrar',
    evidencia: 'seguimiento:registrar',
    accionesIds: 'plan:editar',
    vinculoSupuesto: 'plan:editar',
    '*': 'gobierno:editar',
  }),

  /* Diagnóstico BSC */
  [`GET ${T}/evaluaciones`]: p('tablero:leer'),
  [`POST ${T}/evaluaciones`]: p('seguimiento:registrar'),
  [`PATCH ${T}/evaluaciones/:evaluacionId`]: p('seguimiento:registrar'),
  [`PUT ${T}/evaluaciones/:evaluacionId/enunciados/:numero`]: p('seguimiento:registrar'),
  [`DELETE ${T}/evaluaciones/:evaluacionId`]: p('seguimiento:registrar'),

  /* Riesgos y escenarios */
  [`GET ${T}/riesgos`]: p('tablero:leer'),
  [`POST ${T}/riesgos`]: p('plan:editar'),
  [`PATCH ${T}/riesgos/:riesgoId`]: p('plan:editar'),
  [`DELETE ${T}/riesgos/:riesgoId`]: p('plan:editar'),
  [`GET ${T}/escenarios`]: p('tablero:leer'),
  [`GET ${T}/escenarios/:escenarioId`]: p('tablero:leer'),
  [`POST ${T}/escenarios`]: p('plan:editar'),
  [`PATCH ${T}/escenarios/:escenarioId`]: p('plan:editar'),
  [`DELETE ${T}/escenarios/:escenarioId`]: p('plan:editar'),

  /* Cálculos: simular no guarda nada, así que basta con poder leer */
  [`GET ${T}/corte`]: p('tablero:leer'),
  [`GET ${T}/resultado`]: p('tablero:leer'),
  [`GET ${T}/alertas`]: p('tablero:leer'),
  [`GET ${T}/eventos`]: p('tablero:leer'),
  [`POST ${T}/simulaciones`]: p('tablero:leer'),
  [`GET ${T}/indicadores.csv`]: p('tablero:leer'),

  /* Reportes y Excel: el informe y la plantilla los puede descargar cualquiera que lea;
     importar mediciones y avances es registrar seguimiento */
  [`GET ${T}/informe.pdf`]: p('tablero:leer'),
  [`GET ${T}/plantilla.xlsx`]: p('tablero:leer'),
  [`POST ${T}/importar-excel`]: p('seguimiento:registrar'),

  /* SGIA (Sistemas de IA, telemetría SSE, datos PII, equidad, decisiones SHA-256) y Evaluador IA */
  'GET /sgia/estado': p('tablero:leer'),
  'GET /sgia/eventos': p('tablero:leer'),
  'PATCH /sgia/sistemas/:codigo/respaldo': p('plan:editar'),
  'POST /sgia/simular-deriva': p('plan:editar'),
  'POST /sgia/datos/escanear': p('plan:editar'),
  'POST /sgia/decisiones': p('plan:editar'),
  'POST /sgia/decisiones/:codigo/aprobar': p('plan:editar'),
  'POST /sgia/decisiones/:codigo/rechazar': p('plan:editar'),
  'PUT /sgia/evaluador': p('seguimiento:registrar'),
  'GET /sgia/bitacora/verificar': p('historial:leer'),
  'GET /sgia/bitacora.csv': p('historial:leer'),
};

/** Clave de la política para una ruta: HEAD usa la regla de GET. */
export const claveRuta = (metodo: string, url: string) => `${metodo === 'HEAD' ? 'GET' : metodo} ${url}`;

/** Campos del cuerpo que exigen un permiso que el rol no tiene. */
export function camposSinPermiso(
  regla: Regla,
  cuerpo: unknown,
  puede: (p: Permiso) => boolean,
): { campo: string; permiso: Permiso }[] {
  if (typeof regla !== 'object' || !regla.campos || !cuerpo || typeof cuerpo !== 'object') return [];
  const campos = regla.campos;
  return Object.keys(cuerpo)
    .map((campo) => ({ campo, permiso: (campos[campo] ?? campos['*'] ?? regla.permiso) as Permiso }))
    .filter((x) => !puede(x.permiso));
}
