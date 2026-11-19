/**
 * Roles y permisos.
 *
 * Los tres roles siguen la separación que hace ISO/IEC 38500 entre gobernar y
 * gestionar, más quien produce los datos de seguimiento:
 *
 *  - CIO: gobierna. Fija con qué criterios se evalúa (umbrales del semáforo,
 *    pesos del BSC), decide sobre tableros y administra quién tiene acceso.
 *  - Gerente: gestiona. Ajusta el plan, las metas, el portafolio y los riesgos.
 *  - Analista: monitorea. Registra mediciones, avances y evaluaciones.
 *
 * Todos pueden leer el tablero y su historial: la transparencia es parte del
 * principio de Responsabilidad. Nadie edita lo que no le corresponde.
 */

export type Rol = 'cio' | 'gerente' | 'analista';

export const ROLES: Record<Rol, { nombre: string; descripcion: string }> = {
  cio: {
    nombre: 'CIO',
    descripcion: 'Gobierna: fija los criterios de evaluación, decide sobre los tableros y administra los accesos.',
  },
  gerente: {
    nombre: 'Gerente',
    descripcion: 'Gestiona: ajusta el plan de acción, las metas, el portafolio, los riesgos y los escenarios.',
  },
  analista: {
    nombre: 'Analista',
    descripcion: 'Monitorea: registra mediciones, avances reales, niveles observados y evaluaciones del diagnóstico.',
  },
};

export type Permiso =
  | 'tablero:leer'
  | 'seguimiento:registrar'
  | 'plan:editar'
  | 'tablero:crear'
  | 'gobierno:editar'
  | 'tablero:eliminar'
  | 'historial:leer'
  | 'seguridad:leer'
  | 'usuarios:administrar';

export const PERMISOS: Record<Permiso, { descripcion: string; roles: Rol[] }> = {
  'tablero:leer': { descripcion: 'Ver tableros, cálculos, alertas y simulaciones', roles: ['cio', 'gerente', 'analista'] },
  'seguimiento:registrar': {
    descripcion: 'Registrar mediciones, el avance real de las acciones, el nivel observado de los criterios y las evaluaciones del diagnóstico',
    roles: ['cio', 'gerente', 'analista'],
  },
  'historial:leer': { descripcion: 'Ver el historial de cambios de un tablero', roles: ['cio', 'gerente', 'analista'] },
  'plan:editar': {
    descripcion: 'Cambiar el plan de acción, las metas de los indicadores, los proyectos, los riesgos, los escenarios, qué acciones atienden cada criterio y los datos generales del tablero',
    roles: ['cio', 'gerente'],
  },
  'tablero:crear': { descripcion: 'Crear, copiar e importar tableros', roles: ['cio', 'gerente'] },
  'gobierno:editar': {
    descripcion: 'Cambiar los parámetros del modelo, los pesos de las perspectivas y de los objetivos estratégicos, las metas y riesgos de los criterios de madurez, y reemplazar el contenido de un tablero',
    roles: ['cio'],
  },
  'tablero:eliminar': { descripcion: 'Eliminar tableros', roles: ['cio'] },
  'seguridad:leer': { descripcion: 'Ver los eventos de seguridad: accesos, bloqueos y cambios de usuarios', roles: ['cio'] },
  'usuarios:administrar': { descripcion: 'Crear usuarios, cambiar roles, desactivar y restablecer contraseñas', roles: ['cio'] },
};

export const tienePermiso = (rol: Rol, permiso: Permiso): boolean => PERMISOS[permiso].roles.includes(rol);

export const permisosDe = (rol: Rol): Permiso[] => (Object.keys(PERMISOS) as Permiso[]).filter((p) => tienePermiso(rol, p));

/** "CIO y Gerente" */
export function quienesPueden(permiso: Permiso): string {
  const n = PERMISOS[permiso].roles.map((r) => ROLES[r].nombre);
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}` : n[0]!;
}
