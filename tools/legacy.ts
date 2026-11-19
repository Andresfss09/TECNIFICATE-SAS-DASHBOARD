/**
 * Carga el motor y las reglas del tablero HTML original dentro de un contexto aislado
 * de Node, sin navegador. Es el «oráculo» de las pruebas de paridad: permite ejecutar
 * el código antiguo tal cual y comparar sus resultados con los del motor nuevo.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const AQUI = dirname(fileURLToPath(import.meta.url));
export const RUTA_HTML = resolve(AQUI, '../legacy/tablero-cio-tecnificate.html');

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface Legacy {
  /** Datos del caso y contenido de referencia tal como están en el HTML. */
  CASE: any;
  REF: any;
  nuevoEsc(id: string): any;
  /** Fija datos, escenario, mes y ciclo en el HTML, recalcula y devuelve el modelo `M`. */
  usar(D: any, sc: any, t: number, ciclo: number): any;
  /** Cambia el mes de corte y el ciclo sin recalcular. */
  mover(t: number, ciclo: number): void;
  /** Aplica la limpieza de datos del HTML (`sanear`) y devuelve el resultado. */
  sanear(D: any): any;
  alertas(t: number): any[];
  cambios(t: number): any[];
  hitos(t: number): any[];
  conteo(t: number): any;
  prioridades(t: number): any[];
  casScores(): any[];
  eslabones(): string[];
  csv(): string;
  estadoAcc(id: string, t: number): [string, string];
  textos(t: number): { valor: Record<string, string>; meta: Record<string, string>; fecha: string; fechaLarga: string; tipo: string; escenario: string; plan: boolean };
  periodos(): number[];
}

const copia = <T>(x: T): T => JSON.parse(JSON.stringify(x));

export function cargarLegacy(ruta: string = RUTA_HTML): Legacy {
  const html = readFileSync(ruta, 'utf8');
  const ini = html.indexOf('const CASE=');
  const fin = html.indexOf('/* ===== Aplicación: armazón, eventos e inicio ===== */');
  if (ini < 0 || fin < 0) throw new Error('No se reconoce la estructura del HTML original: ' + ruta);
  const codigo = html.slice(ini, fin);
  const api = `
    return {
      CASE, REF, nuevoEsc,
      usar(d, sc, t, ciclo) { D = d; S.sc = sc; S.ciclo = ciclo; recalc(); S.t = clamp(t, 0, M.T); return M; },
      mover(t, ciclo) { S.ciclo = ciclo; S.t = clamp(t, 0, M.T); },
      sanear(d) { D = d; sanear(); return D; },
      alertas, cambios, hitos, conteo, prioridades, casScores,
      eslabones() { return REF.cadena.map(eslabon); },
      csv: csvKpi,
      estadoAcc(id, t) { return estadoAcc(M, aById(id), t); },
      textos(t) {
        const valor = {}, meta = {};
        D.kpis.forEach(k => { valor[k.id] = fmtK(k, M.kpi[k.id][t].v); meta[k.id] = metaTxt(k, M.kpi[k.id][t]); });
        return { valor, meta, fecha: fecha(t), fechaLarga: fecha(t, true), tipo: tipoCorte(t), escenario: nombreEsc(), plan: esPlan() };
      },
      periodos,
    };`;
  const ctx = vm.createContext({});
  const rt = vm.runInContext(`(function(){ "use strict";\n${codigo}\n${api}\n})()`, ctx, { filename: 'tablero-legacy.js' });
  /* Todo lo que sale del contexto aislado se copia, para compararlo como datos planos */
  return {
    CASE: copia(rt.CASE),
    REF: copia(rt.REF),
    nuevoEsc: (id) => copia(rt.nuevoEsc(id)),
    usar: (D, sc, t, ciclo) => copia(rt.usar(copia(D), copia(sc), t, ciclo)),
    mover: (t, ciclo) => rt.mover(t, ciclo),
    sanear: (D) => copia(rt.sanear(copia(D))),
    alertas: (t) => copia(rt.alertas(t)),
    cambios: (t) => copia(rt.cambios(t)),
    hitos: (t) => copia(rt.hitos(t)),
    conteo: (t) => copia(rt.conteo(t)),
    prioridades: (t) => copia(rt.prioridades(t)),
    casScores: () => copia(rt.casScores()),
    eslabones: () => copia(rt.eslabones()),
    csv: () => rt.csv(),
    estadoAcc: (id, t) => copia(rt.estadoAcc(id, t)),
    textos: (t) => copia(rt.textos(t)),
    periodos: () => copia(rt.periodos()),
  };
}
