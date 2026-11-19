import type { Tablero } from './tipos.js';
import { clamp, copiar } from './util.js';

/** Inicio del plan que se usa cuando el del tablero no tiene formato AAAA-MM. */
export const INICIO_POR_DEFECTO = '2026-11';

/**
 * Lleva un tablero a un estado válido sin rechazarlo: recorta cada valor a su rango
 * (meses 1 a 36, niveles 0 a 5, riesgos 1 a 3, puntajes 0 a 10) y ordena inicio y fin.
 * Devuelve una copia; no modifica el argumento.
 */
export function normalizar(tablero: Tablero): Tablero {
  const D: Tablero = copiar(tablero);
  const ent = (v: unknown, defecto: number) => Math.round(+(v as number) || defecto);
  for (const a of D.acciones) {
    a.inicio = clamp(ent(a.inicio, 1), 1, 36);
    a.fin = clamp(ent(a.fin, a.inicio), a.inicio, 36);
    a.fase = clamp(+a.fase || 1, 1, 4);
  }
  for (const p of D.proyectos) {
    p.inicio = clamp(ent(p.inicio, 1), 1, 36);
    p.fin = clamp(ent(p.fin, p.inicio), p.inicio, 36);
    p.costo = Math.max(0, +p.costo || 0);
    p.beneficio = Math.max(0, +p.beneficio || 0);
  }
  for (const c of D.criterios) {
    c.nivelActual = clamp(+c.nivelActual || 0, 0, 5);
    c.nivelMeta = clamp(+c.nivelMeta || 0, 0, 5);
    c.riesgo = clamp(ent(c.riesgo, 1), 1, 3);
  }
  for (const k of D.indicadores) {
    k.plazoMeses = clamp(ent(k.plazoMeses, 12), 1, 36);
    k.impulsores = (k.impulsores || []).filter((d) => d && d.accionId);
  }
  for (const r of D.riesgos) {
    r.probabilidad = clamp(ent(r.probabilidad, 1), 1, 3);
    r.impacto = clamp(ent(r.impacto, 1), 1, 3);
  }
  for (const e of D.evaluaciones) {
    e.mes = clamp(ent(e.mes, 0), 0, 36);
    e.puntajes = e.puntajes.map((v) => clamp(ent(v, 0), 0, 10));
  }
  const P = D.parametros;
  P.umbralModerado = clamp(+P.umbralModerado || 60, 5, 95);
  P.umbralNormal = clamp(+P.umbralNormal || 90, P.umbralModerado + 5, 100);
  if (!/^\d{4}-\d{2}$/.test(D.meta.inicio)) D.meta.inicio = INICIO_POR_DEFECTO;
  return D;
}
