/**
 * Migración de datos: lee el caso y la referencia del HTML original y escribe los
 * módulos `caso-base.ts` y `referencia.ts` del motor, ya con el modelo nuevo.
 *
 *   npm run datos
 */
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { desdeLegacy } from '../packages/engine/src/legacy.js';
import type { Referencia } from '../packages/engine/src/tipos.js';
import { cargarLegacy } from './legacy.js';

const AQUI = dirname(fileURLToPath(import.meta.url));
const DESTINO = resolve(AQUI, '../packages/engine/src/datos');
const { CASE, REF } = cargarLegacy();

const referencia: Referencia = {
  perspectivas: REF.persp,
  relaciones: REF.edges,
  fases: REF.fases,
  niveles: REF.lvl,
  nivelesDescripcion: REF.lvlDesc,
  principiosIso: Object.fromEntries(
    Object.entries(REF.iso as Record<string, [string, string]>).map(([k, v]) => [k, { nombre: v[0], descripcion: v[1] }]),
  ) as Referencia['principiosIso'],
  elementosBsc: REF.bscEl.map((e: any) => ({
    nombre: e.n,
    resumen: e.res,
    enunciados: e.items.map((i: any) => ({ titulo: i.t, justificacion: i.j, accion: i.acc, pregunta: i.q })),
  })),
  impulsoresBsc: REF.bscDrv,
  nivelesBsc: REF.bscNiv.map((n: [number, string]) => ({ desde: n[0], nombre: n[1] })),
  causas: REF.causas.map((c: any) => ({ id: c.id, nombre: c.n, enunciados: c.items, cobit: c.cobit, indicadores: c.kpis })),
  ceipa: {
    dimensiones: REF.ceipaDims.map((d: [string, number]) => ({ nombre: d[0], nivel: d[1] })),
    subdimensiones: REF.ceipaSubs.map((s: [string, string, number]) => ({ dimension: s[0], nombre: s[1], nivel: s[2] })),
    niveles: REF.ceipaLvl,
    acciones: REF.ceipaActs.map((a: [string, string, string, number, string]) => ({
      dimension: a[0], subdimension: a[1], item: a[2], urgencia: a[3], accion: a[4],
    })),
  },
  porter: REF.porter.map((p: [string, number, string]) => ({ fuerza: p[0], nivel: p[1], detalle: p[2] })),
  cadena: REF.cadena.map((e: any[]) => ({ nombre: e[0], tipo: e[1], estadoBase: e[2], criterios: e[3], detalle: e[4] })),
  dofa: Object.fromEntries(
    Object.entries(REF.dofa as Record<string, [string, string, string][]>).map(([g, xs]) => [
      g,
      xs.map((x) => ({ id: x[0], titulo: x[1], detalle: x[2] })),
    ]),
  ) as Referencia['dofa'],
  estrategias: REF.strats.map((s: [string, string, string, string[]]) => ({ id: s[0], tipo: s[1], texto: s[2], factores: s[3] })),
  inversion: REF.inversion.map((i: [string, number]) => ({ rubro: i[0], valor: i[1] })),
  benchmark: REF.bench,
  empresa: REF.empresa,
  fuentes: REF.fuentes.map((f: [string, string, string]) => ({ nombre: f[0], fecha: f[1], detalle: f[2] })),
};

const cabecera = (que: string) =>
  `/**\n * ${que}\n *\n * Archivo generado por tools/generar-datos.ts a partir de legacy/tablero-cio-tecnificate.html.\n * Para cambiar los datos del caso, edítelos aquí y ejecute las pruebas; la migración ya se hizo.\n */\n`;
const json = (x: unknown) => JSON.stringify(x, null, 2);

writeFileSync(
  resolve(DESTINO, 'caso-base.ts'),
  `${cabecera('Datos del caso TECNIFICATE S.A.S. en la línea base (mes 0).')}import type { Tablero } from '../tipos.js';\n\nexport const CASO_BASE: Tablero = ${json(desdeLegacy(CASE))};\n`,
);
writeFileSync(
  resolve(DESTINO, 'referencia.ts'),
  `${cabecera('Contenido fijo del caso: mapa estratégico, enunciados del diagnóstico, DOFA, Porter, cadena de valor y CEIPA.')}import type { Referencia } from '../tipos.js';\n\nexport const REFERENCIA: Referencia = ${json(referencia)};\n`,
);
console.log('Datos generados en', DESTINO);
