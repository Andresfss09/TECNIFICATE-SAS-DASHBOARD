/**
 * Qué cambió en un tablero: compara una foto de antes con una de después.
 *
 * Funciona para cualquier ruta de edición sin que cada una tenga que contar lo que
 * hizo: se fotografía el tablero, se aplica el cambio y se vuelve a fotografiar,
 * todo dentro de la misma transacción. Así el historial no puede olvidar un campo
 * ni registrar un cambio que al final se deshizo.
 */
import type { Escenario, Tablero } from '@tecnificate/engine';
import type { ClavesTablero } from '../repos/tableros.js';

export interface Cambio {
  /** tablero, parametros, pesos, indicador, medicion, accion, proyecto, objetivo, criterio, evaluacion, riesgo o escenario */
  entidad: string;
  /** Código, número o id de la entidad dentro del tablero. */
  id: string;
  /** Nombre legible, por ejemplo "K-03 · Disponibilidad de los sistemas". */
  etiqueta: string;
  /** Campo que cambió; `(creado)` o `(eliminado)` cuando cambia la entidad completa. */
  campo: string;
  antes: unknown;
  despues: unknown;
}

export interface Foto {
  nombre: string;
  descripcion: string;
  tablero: Tablero;
  claves: ClavesTablero;
  escenarios: Escenario[];
  /** Nota de cada medición (no forma parte del tablero del motor), por "indicador/mes". */
  notasMedicion: Record<string, string>;
}

/** Por encima de este número, el detalle se resume para no inflar el historial. */
export const MAX_CAMBIOS = 300;

const esObjeto = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const esPrimitivo = (v: unknown) => v === null || ['string', 'number', 'boolean'].includes(typeof v);
const json = (v: unknown) => JSON.stringify(v ?? null);

/**
 * Compara dos valores y anota las diferencias campo por campo. Entra en los objetos
 * (`fases.2`, `proyectos.P3`) y en las listas de valores simples del mismo largo
 * (`puntajes[4]`, `impactos[1]`); el resto lo compara entero.
 */
function compararValores(campo: string, a: unknown, b: unknown, anotar: (campo: string, antes: unknown, despues: unknown) => void): void {
  if (json(a) === json(b)) return;
  if (esObjeto(a) && esObjeto(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) compararValores(campo ? `${campo}.${k}` : k, a[k], b[k], anotar);
    return;
  }
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every(esPrimitivo) && b.every(esPrimitivo)) {
    a.forEach((x, i) => compararValores(`${campo}[${i}]`, x, b[i], anotar));
    return;
  }
  anotar(campo, a ?? null, b ?? null);
}

/** Lista de pares [id, elemento]: el id es lo que identifica al elemento entre las dos fotos. */
type ConId<T> = [string, T][];
const conId = <T>(l: T[], id: (x: T, i: number) => string): ConId<T> => l.map((x, i) => [id(x, i), x]);

/**
 * Compara dos listas emparejando sus elementos por id. `alterna` es una segunda
 * forma de reconocer un elemento cuyo id cambió: al reemplazar el contenido de un
 * tablero, sus riesgos y evaluaciones se vuelven a insertar con ids nuevos, y sin
 * ella el historial los mostraría como eliminados y creados aunque sean iguales.
 */
function compararListas<T>(
  salida: Cambio[],
  entidad: string,
  antes: ConId<T>,
  despues: ConId<T>,
  etiqueta: (x: T, id: string) => string,
  alterna?: (x: T) => string,
): void {
  const A = new Map(antes);
  const B = new Map(despues);
  const pares: [string, T, T][] = [];
  for (const [id, a] of A) {
    const b = B.get(id);
    if (b !== undefined) pares.push([id, a, b]);
  }
  let soloA = [...A].filter(([id]) => !B.has(id));
  let soloB = [...B].filter(([id]) => !A.has(id));
  if (alterna && soloA.length && soloB.length) {
    const libres = new Map<string, [string, T][]>();
    for (const par of soloB) libres.set(alterna(par[1]), [...(libres.get(alterna(par[1])) ?? []), par]);
    soloA = soloA.filter(([, a]) => {
      const b = libres.get(alterna(a))?.shift();
      if (b) pares.push([b[0], a, b[1]]);
      return !b;
    });
    const usados = new Set(pares.map(([id]) => id));
    soloB = soloB.filter(([id]) => !usados.has(id));
  }
  for (const [id, a] of soloA) salida.push({ entidad, id, etiqueta: etiqueta(a, id), campo: '(eliminado)', antes: a, despues: null });
  for (const [id, a, b] of pares) compararValores('', a, b, (campo, x, y) => salida.push({ entidad, id, etiqueta: etiqueta(b, id), campo, antes: x, despues: y }));
  for (const [id, b] of soloB) salida.push({ entidad, id, etiqueta: etiqueta(b, id), campo: '(creado)', antes: null, despues: b });
}

export function diferencias(a: Foto, b: Foto): Cambio[] {
  const s: Cambio[] = [];
  const una = (entidad: string, etiqueta: string, x: unknown, y: unknown) =>
    compararValores('', x, y, (campo, antes, despues) => s.push({ entidad, id: '', etiqueta, campo, antes, despues }));
  const ta = a.tablero;
  const tb = b.tablero;
  const ambas = <T>(f: (foto: Foto) => T[], id: (x: T, i: number, foto: Foto) => string): [ConId<T>, ConId<T>] => [
    conId(f(a), (x, i) => id(x, i, a)),
    conId(f(b), (x, i) => id(x, i, b)),
  ];

  una('tablero', b.nombre, { nombre: a.nombre, descripcion: a.descripcion, ...ta.meta }, { nombre: b.nombre, descripcion: b.descripcion, ...tb.meta });
  una('parametros', 'Parámetros del modelo', ta.parametros, tb.parametros);
  una('pesos', 'Pesos de las perspectivas', ta.pesos, tb.pesos);
  compararListas(s, 'indicador', ...ambas((f) => f.tablero.indicadores, (x) => x.id), (x) => `${x.id} · ${x.indicador}`);
  const conNota = (f: Foto) => f.tablero.mediciones.map((m) => ({ ...m, nota: f.notasMedicion[`${m.indicadorId}/${m.mes}`] ?? '' }));
  compararListas(s, 'medicion', ...ambas(conNota, (x) => `${x.indicadorId}/${x.mes}`), (x) => `Medición de ${x.indicadorId}, mes ${x.mes}`);
  compararListas(s, 'accion', ...ambas((f) => f.tablero.acciones, (x) => x.id), (x) => `${x.id} · ${x.nombre}`);
  compararListas(s, 'proyecto', ...ambas((f) => f.tablero.proyectos, (x) => x.id), (x) => `${x.id} · ${x.corto || x.nombre}`);
  compararListas(s, 'objetivo', ...ambas((f) => f.tablero.objetivos, (_x, i) => String(i + 1)), (x, id) => `Objetivo ${id} · ${x.corto || x.nombre}`);
  compararListas(s, 'criterio', ...ambas((f) => f.tablero.criterios, (x) => x.id), (x) => `${x.id} · ${x.nombre}`);
  /* Evaluaciones y riesgos no tienen código: se identifican por su id en la base */
  compararListas(s, 'evaluacion', ...ambas((f) => f.tablero.evaluaciones, (_x, i, f) => String(f.claves.evaluaciones[i])), (x) => `Evaluación «${x.nombre}»`, (x) => `mes ${x.mes}`);
  compararListas(s, 'riesgo', ...ambas((f) => f.tablero.riesgos, (_x, i, f) => String(f.claves.riesgos[i])), (x) => `Riesgo «${x.nombre}»`, (x) => x.nombre);
  compararListas(s, 'escenario', ...ambas((f) => f.escenarios, (x) => x.id), (x) => `Escenario «${x.nombre}»`);
  return s;
}

const corto = (v: unknown) => {
  if (v === null || v === undefined || v === '') return '—';
  const t = typeof v === 'string' ? `«${v}»` : typeof v === 'object' ? JSON.stringify(v) : String(v);
  return t.length > 60 ? `${t.slice(0, 57)}…` : t;
};

/** Frase para la lista del historial, por ejemplo "K-03 · Disponibilidad: meta 95 → 97". */
export function resumir(descripcion: string, cambios: Cambio[]): string {
  if (!cambios.length) return `${descripcion} (sin cambios en los datos)`;
  if (cambios.length === 1) {
    const c = cambios[0]!;
    if (c.campo === '(creado)') return `Nuevo: ${c.etiqueta}`;
    if (c.campo === '(eliminado)') return `Eliminado: ${c.etiqueta}`;
    return `${c.etiqueta}: ${c.campo} ${corto(c.antes)} → ${corto(c.despues)}`;
  }
  const elementos = [...new Set(cambios.map((c) => c.etiqueta))];
  const lista = elementos.slice(0, 3).join('; ') + (elementos.length > 3 ? ` y ${elementos.length - 3} más` : '');
  return `${descripcion}: ${cambios.length} cambios en ${lista}`;
}

/** Recorta el detalle a MAX_CAMBIOS entradas y anota cuántas se omitieron. */
export function limitar(cambios: Cambio[]): Cambio[] {
  if (cambios.length <= MAX_CAMBIOS) return cambios;
  return [
    ...cambios.slice(0, MAX_CAMBIOS),
    { entidad: 'tablero', id: '', etiqueta: 'Detalle recortado', campo: '(omitidos)', antes: null, despues: cambios.length - MAX_CAMBIOS },
  ];
}
