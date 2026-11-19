/**
 * Permisos, tal como los nombra la API. La interfaz los usa para mostrar u ocultar
 * controles; quien decide de verdad es el servidor, que revisa cada petición.
 */
export type ClavePermiso =
  | 'tablero:leer'
  | 'seguimiento:registrar'
  | 'historial:leer'
  | 'plan:editar'
  | 'tablero:crear'
  | 'gobierno:editar'
  | 'tablero:eliminar'
  | 'seguridad:leer'
  | 'usuarios:administrar';

/** Campos que cada permiso deja cambiar en una acción y en un criterio (igual que la política de la API). */
export const CAMPOS_ACCION_SEGUIMIENTO = ['avanceReal'] as const;
export const CAMPOS_CRITERIO = {
  seguimiento: ['nivelActual', 'evidencia'],
  plan: ['accionesIds', 'vinculoSupuesto'],
  gobierno: ['nombre', 'nivelMeta', 'riesgo', 'principioIso'],
} as const;

export const NOMBRE_ROL = { cio: 'CIO', gerente: 'Gerente', analista: 'Analista' } as const;
