import { REFERENCIA } from './datos/referencia.js';
import type {
  Estado,
  EstadoEslabon,
  Eslabon,
  Prioridad,
  PrincipioIso,
  Proyecto,
  Referencia,
  Resultado,
  Riesgo,
  Tablero,
} from './tipos.js';
import { clamp, EPS, promedio } from './util.js';

/** Cuántos indicadores hay en cada estado en un mes. */
export function conteo(tablero: Tablero, R: Resultado, mes: number): Record<Estado, number> {
  const c: Record<Estado, number> = { ok: 0, mod: 0, crit: 0, nd: 0, sm: 0 };
  for (const k of tablero.indicadores) c[R.indicadores[k.id]![mes]!.estado]++;
  return c;
}

/** Nombre del nivel de madurez (0 a 5) más cercano a `x`. */
export function nombreNivel(x: number, referencia: Referencia = REFERENCIA): string {
  return referencia.niveles[clamp(Math.round(x), 0, 5)]!;
}

/**
 * Brechas de madurez ordenadas por prioridad (brecha al corte × riesgo).
 * Los empates se resuelven con la prioridad de la línea base.
 */
export function prioridades(tablero: Tablero, R: Resultado, mes: number): Prioridad[] {
  return tablero.criterios
    .map((c) => {
      const nivel = R.criterios[c.id]![mes]!;
      const brecha = Math.max(0, c.nivelMeta - nivel);
      return {
        criterio: c,
        nivel,
        brecha,
        prioridad: brecha * c.riesgo,
        prioridadBase: Math.max(0, c.nivelMeta - c.nivelActual) * c.riesgo,
      };
    })
    .sort((a, b) => b.prioridad - a.prioridad || b.prioridadBase - a.prioridadBase);
}

export type EstadoAccion = { estado: 'ok' | 'crit' | 'mod' | 'nd'; etiqueta: 'Completada' | 'Atrasada' | 'En curso' | 'Próxima' };

/** Estado de una acción en un mes: completada, atrasada (más de 10 puntos bajo el plan), en curso o próxima. */
export function estadoAccion(R: Resultado, accionId: string, mes: number): EstadoAccion {
  const p = R.acciones[accionId]![mes]!;
  const plan = R.accionesPlan[accionId]![mes]!;
  if (p >= 1 - EPS) return { estado: 'ok', etiqueta: 'Completada' };
  if (plan - p > 0.1) return { estado: 'crit', etiqueta: 'Atrasada' };
  if (p > 0) return { estado: 'mod', etiqueta: 'En curso' };
  return { estado: 'nd', etiqueta: 'Próxima' };
}

/**
 * Mes en que una serie de avance arranca (último mes en 0) y mes en que llega a 1.
 * Devuelve `null` si nunca arranca o nunca termina dentro del horizonte.
 */
export function extensionAccion(serie: number[]): [inicio: number | null, fin: number | null] {
  let s = 0;
  let e: number | null = null;
  for (let t = 0; t < serie.length; t++) {
    if (serie[t]! <= EPS) s = t;
    if (e == null && serie[t]! >= 1 - EPS) e = t;
  }
  return [serie[serie.length - 1]! <= EPS ? null : s, e];
}

/** Exposición de un riesgo: probabilidad por impacto (1 a 9). */
export const exposicion = (r: Riesgo): number => r.probabilidad * r.impacto;

/** Zona de un riesgo según su exposición: alta desde 6, media desde 3. */
export const nivelRiesgo = (exp: number): 'crit' | 'mod' | 'ok' => (exp >= 6 ? 'crit' : exp >= 3 ? 'mod' : 'ok');

/** Método Cassidy: puntaje de cada proyecto (peso del objetivo × impacto), de mayor a menor. */
export function cassidy(tablero: Tablero): { proyecto: Proyecto; puntaje: number }[] {
  return tablero.proyectos
    .map((p) => ({
      proyecto: p,
      puntaje: tablero.objetivos.reduce((a, o, j) => a + (+o.peso || 0) * (+(p.impactos[j] ?? 0) || 0), 0),
    }))
    .sort((a, b) => b.puntaje - a.puntaje);
}

export interface LecturaIso {
  id: PrincipioIso;
  nombre: string;
  descripcion: string;
  /** Nivel promedio de los criterios del principio, de 0 a 100. `null` si no tiene criterios. */
  valor: number | null;
  valorBase: number | null;
  criterios: { id: string; nombre: string; nivel: number }[];
}

/** Lectura derivada por principio de ISO/IEC 38500 a partir de los criterios de madurez. */
export function principiosIso(
  tablero: Tablero,
  R: Resultado,
  mes: number,
  referencia: Referencia = REFERENCIA,
): LecturaIso[] {
  return (Object.keys(referencia.principiosIso) as PrincipioIso[]).map((id) => {
    const cs = tablero.criterios.filter((c) => c.principioIso === id);
    return {
      id,
      nombre: referencia.principiosIso[id].nombre,
      descripcion: referencia.principiosIso[id].descripcion,
      valor: cs.length ? (promedio(cs.map((c) => R.criterios[c.id]![mes]!)) / 5) * 100 : null,
      valorBase: cs.length ? (promedio(cs.map((c) => +c.nivelActual)) / 5) * 100 : null,
      criterios: cs.map((c) => ({ id: c.id, nombre: c.nombre, nivel: R.criterios[c.id]![mes]! })),
    };
  });
}

/**
 * Estado de un eslabón de la cadena de valor en un mes. Parte del estado que le dio
 * el equipo y sube un paso por cada nivel completo que ganan, en promedio, sus criterios.
 */
export function estadoEslabon(tablero: Tablero, R: Resultado, mes: number, eslabon: Eslabon): EstadoEslabon {
  if (!eslabon.criterios.length) return eslabon.estadoBase;
  const d = promedio(
    eslabon.criterios.map((id) => {
      const c = tablero.criterios.find((x) => x.id === id);
      return c ? R.criterios[id]![mes]! - c.nivelActual : 0;
    }),
  );
  const orden: EstadoEslabon[] = ['crit', 'reg', 'ok'];
  return orden[Math.min(2, orden.indexOf(eslabon.estadoBase) + (d >= 2 ? 2 : d >= 1 ? 1 : 0))]!;
}

/** La cadena de valor completa con el estado de cada eslabón al corte. */
export function cadenaValor(tablero: Tablero, R: Resultado, mes: number, referencia: Referencia = REFERENCIA) {
  return referencia.cadena.map((e) => {
    const estado = estadoEslabon(tablero, R, mes, e);
    return { ...e, estado, mejoro: estado !== e.estadoBase };
  });
}

/** Avance (0 a 100) de cada causa crítica del diagnóstico, según los indicadores que la vigilan. */
export function causasCriticas(tablero: Tablero, R: Resultado, mes: number, referencia: Referencia = REFERENCIA) {
  return referencia.causas.map((c) => {
    const ks = c.indicadores.filter((id) => tablero.indicadores.some((k) => k.id === id));
    const av = ks.map((id) => R.indicadores[id]![mes]!.avance).filter((a): a is number => a != null);
    return {
      ...c,
      avance: av.length ? promedio(av.map((x) => clamp(x, 0, 1))) * 100 : 0,
      estados: ks.map((id) => ({ id, estado: R.indicadores[id]![mes]!.estado })),
    };
  });
}

/** Índice, dentro de `tablero.evaluaciones`, de la evaluación vigente en un mes. */
export function indiceEvaluacion(tablero: Tablero, mes: number): number {
  const evs = tablero.evaluaciones.map((e, i) => [e, i] as const).sort((a, b) => a[0].mes - b[0].mes);
  const p = evs.filter((x) => x[0].mes <= mes);
  return (p.length ? p[p.length - 1]! : evs[0]!)[1];
}
