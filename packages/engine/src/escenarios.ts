import type { Escenario } from './tipos.js';

type Base = Pick<Escenario, 'id' | 'nombre' | 'ritmo' | 'retraso' | 'efectividad' | 'sobrecosto'>;

/**
 * Escenarios predefinidos. El sobrecosto del 25 % del pesimista es el de la fuga
 * de conocimiento del caso; el resto son supuestos del tablero.
 */
export const ESCENARIOS: Record<'plan' | 'pes' | 'opt', Base> = {
  plan: { id: 'plan', nombre: 'Plan', ritmo: 100, retraso: 0, efectividad: 100, sobrecosto: 0 },
  pes: { id: 'pes', nombre: 'Pesimista', ritmo: 70, retraso: 3, efectividad: 80, sobrecosto: 25 },
  opt: { id: 'opt', nombre: 'Optimista', ritmo: 125, retraso: 0, efectividad: 110, sobrecosto: 0 },
};

/** Crea un escenario a partir de uno predefinido, con todas las fases y proyectos financiados. */
export function nuevoEscenario(id: keyof typeof ESCENARIOS | string = 'plan'): Escenario {
  const b = ESCENARIOS[id as keyof typeof ESCENARIOS] ?? ESCENARIOS.plan;
  return { ...b, fases: { 1: true, 2: true, 3: true, 4: true }, proyectos: { PY1: true, PY2: true, PY3: true } };
}

function igualA(a: Escenario, b: Base): boolean {
  return (
    a.ritmo === b.ritmo &&
    a.retraso === b.retraso &&
    a.efectividad === b.efectividad &&
    a.sobrecosto === b.sobrecosto &&
    [1, 2, 3, 4].every((f) => a.fases[f] !== false) &&
    ['PY1', 'PY2', 'PY3'].every((p) => a.proyectos[p] !== false)
  );
}

/** `true` si el escenario equivale al plan tal como lo entregó el equipo. */
export const esPlan = (e: Escenario): boolean => igualA(e, ESCENARIOS.plan);

/** Nombre del escenario predefinido al que equivale, o "Personalizado". */
export function nombreEscenario(e: Escenario): string {
  for (const b of Object.values(ESCENARIOS)) if (igualA(e, b)) return b.nombre;
  return 'Personalizado';
}
