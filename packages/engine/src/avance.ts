import type { Accion, Escenario } from './tipos.js';
import { clamp } from './util.js';

type Ritmo = Pick<Escenario, 'ritmo' | 'retraso'>;

/**
 * Avance de una acción o proyecto: rampa lineal de 0 a 1 entre su inicio y su fin.
 *
 * Una acción planeada del mes `inicio` al mes `fin` (ambos incluidos) empieza a
 * avanzar al cierre del mes `inicio − 1` y termina al cierre del mes `fin`.
 * El escenario corre el inicio (`retraso`) y estira o encoge la duración (`ritmo`).
 */
export function rampa(inicio: number, fin: number, esc: Ritmo, activa: boolean): (mes: number) => number {
  if (!activa) return () => 0;
  const ini = inicio - 1 + esc.retraso;
  const dur = Math.max(0.5, (fin - inicio + 1) / (esc.ritmo / 100));
  return (t) => clamp((t - ini) / dur, 0, 1);
}

/**
 * Igual que `rampa`, pero si la acción tiene avance real registrado la curva pasa
 * por ese punto en el mes actual: antes se interpola desde el inicio planeado y
 * después continúa al ritmo del escenario.
 */
export function rampaReal(a: Accion, esc: Escenario, mesActual: number): (mes: number) => number {
  const financiada = esc.fases[a.fase] !== false;
  const f = rampa(a.inicio, a.fin, esc, financiada);
  if (a.avanceReal == null) return f;
  const r = clamp(a.avanceReal / 100, 0, 1);
  const dur = Math.max(0.5, (a.fin - a.inicio + 1) / (esc.ritmo / 100));
  const s0 = Math.min(a.inicio - 1, mesActual);
  const iniResto = r > 0 ? mesActual : Math.max(mesActual, a.inicio - 1 + esc.retraso);
  return (t) => {
    if (t <= mesActual) return mesActual > s0 ? r * clamp((t - s0) / (mesActual - s0), 0, 1) : t >= mesActual ? r : 0;
    if (!financiada) return r;
    return clamp(r + Math.max(0, t - iniResto) / dur, 0, 1);
  };
}
