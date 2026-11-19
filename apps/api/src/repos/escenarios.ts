/**
 * Escenarios: los tres predefinidos del motor (plan, pesimista, optimista) más los
 * que cada tablero guarde con nombre propio.
 */
import { ESCENARIOS, nuevoEscenario, type Escenario } from '@tecnificate/engine';
import type { Consultor } from '../db/cliente.js';
import { invalido, noEncontrado } from '../errores.js';
import { actualizarCampos, insertarFilas } from './tableros.js';

export interface EscenarioGuardado extends Escenario {
  predefinido: boolean;
  creadoEn?: string;
  actualizadoEn?: string;
}

/** El escenario tal como lo espera el motor, sin los datos de la base (fechas, predefinido). */
export function paraMotor(e: EscenarioGuardado): Escenario {
  const { predefinido: _p, creadoEn: _c, actualizadoEn: _a, ...esc } = e;
  return esc;
}

export const PREDEFINIDOS = Object.keys(ESCENARIOS) as (keyof typeof ESCENARIOS)[];

type Fila = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function proyectosDelTablero(db: Consultor, tableroId: string): Promise<{ id: number; codigo: string }[]> {
  return (await db.query<{ id: number; codigo: string }>('select id, codigo from proyecto where tablero_id = $1 order by orden', [tableroId])).rows;
}

function desdeFila(f: Fila, proyectos: { codigo: string }[], excluidos: Set<string>): EscenarioGuardado {
  return {
    id: f.id,
    nombre: f.nombre,
    ritmo: f.ritmo,
    retraso: f.retraso,
    efectividad: f.efectividad,
    sobrecosto: f.sobrecosto,
    fases: { 1: f.financia_fase_1, 2: f.financia_fase_2, 3: f.financia_fase_3, 4: f.financia_fase_4 },
    proyectos: Object.fromEntries(proyectos.map((p) => [p.codigo, !excluidos.has(p.codigo)])),
    predefinido: false,
    creadoEn: new Date(f.creado_en).toISOString(),
    actualizadoEn: new Date(f.actualizado_en).toISOString(),
  };
}

/** Escenario predefinido con todos los proyectos del tablero financiados. */
function predefinido(id: string, proyectos: { codigo: string }[]): EscenarioGuardado {
  const e = nuevoEscenario(id);
  return { ...e, proyectos: Object.fromEntries(proyectos.map((p) => [p.codigo, true])), predefinido: true };
}

export async function listarEscenarios(db: Consultor, tableroId: string): Promise<EscenarioGuardado[]> {
  const proyectos = await proyectosDelTablero(db, tableroId);
  const filas = (await db.query<Fila>('select * from escenario where tablero_id = $1 order by creado_en, nombre', [tableroId])).rows;
  const exc = (
    await db.query<{ escenario_id: string; codigo: string }>(
      'select e.escenario_id, p.codigo from escenario_proyecto_excluido e join proyecto p on p.id = e.proyecto_id where e.tablero_id = $1',
      [tableroId],
    )
  ).rows;
  return [
    ...PREDEFINIDOS.map((id) => predefinido(id, proyectos)),
    ...filas.map((f) => desdeFila(f, proyectos, new Set(exc.filter((x) => x.escenario_id === f.id).map((x) => x.codigo)))),
  ];
}

/** Busca un escenario por referencia: `plan`, `pes`, `opt` o el id de uno guardado. */
export async function obtenerEscenario(db: Consultor, tableroId: string, ref: string): Promise<EscenarioGuardado> {
  const proyectos = await proyectosDelTablero(db, tableroId);
  if ((PREDEFINIDOS as string[]).includes(ref)) return predefinido(ref, proyectos);
  if (!/^[0-9a-f-]{36}$/i.test(ref)) throw invalido(`El escenario "${ref}" no es válido: use plan, pes, opt o el id de un escenario guardado.`, [{ campo: 'escenario', mensaje: 'Valor no reconocido.' }]);
  const f = (await db.query<Fila>('select * from escenario where tablero_id = $1 and id = $2', [tableroId, ref])).rows[0];
  if (!f) throw noEncontrado('El escenario');
  const exc = (
    await db.query<{ codigo: string }>('select p.codigo from escenario_proyecto_excluido e join proyecto p on p.id = e.proyecto_id where e.escenario_id = $1', [ref])
  ).rows.map((x) => x.codigo);
  return desdeFila(f, proyectos, new Set(exc));
}

export interface DatosEscenario {
  nombre?: string;
  ritmo?: number;
  retraso?: number;
  efectividad?: number;
  sobrecosto?: number;
  fases?: Partial<Record<'1' | '2' | '3' | '4', boolean>>;
  proyectos?: Record<string, boolean>;
}

const COLUMNAS = { nombre: 'nombre', ritmo: 'ritmo', retraso: 'retraso', efectividad: 'efectividad', sobrecosto: 'sobrecosto' };

async function guardarExclusiones(tx: Consultor, tableroId: string, escenarioId: string, proyectos: Record<string, boolean>): Promise<void> {
  const existentes = new Map((await proyectosDelTablero(tx, tableroId)).map((p) => [p.codigo, p.id]));
  for (const codigo of Object.keys(proyectos)) {
    if (!existentes.has(codigo)) throw invalido(`El proyecto ${codigo} no existe en este tablero.`, [{ campo: `proyectos.${codigo}`, mensaje: 'No existe.' }]);
  }
  for (const [codigo, financiado] of Object.entries(proyectos)) {
    const pid = existentes.get(codigo);
    if (financiado) await tx.query('delete from escenario_proyecto_excluido where escenario_id = $1 and proyecto_id = $2', [escenarioId, pid]);
    else await tx.query('insert into escenario_proyecto_excluido (tablero_id, escenario_id, proyecto_id) values ($1, $2, $3) on conflict do nothing', [tableroId, escenarioId, pid]);
  }
}

const columnasFases = (f: DatosEscenario['fases']) =>
  Object.fromEntries(Object.entries(f ?? {}).map(([k, v]) => [`fase${k}`, v]));
const COLUMNAS_FASES = { fase1: 'financia_fase_1', fase2: 'financia_fase_2', fase3: 'financia_fase_3', fase4: 'financia_fase_4' };

export async function crearEscenario(tx: Consultor, tableroId: string, d: Required<Pick<DatosEscenario, 'nombre'>> & DatosEscenario): Promise<string> {
  const base = nuevoEscenario('plan');
  const [fila] = await insertarFilas<{ id: string }>(
    tx,
    'escenario',
    ['tablero_id', 'nombre', 'ritmo', 'retraso', 'efectividad', 'sobrecosto'],
    [[tableroId, d.nombre, d.ritmo ?? base.ritmo, d.retraso ?? base.retraso, d.efectividad ?? base.efectividad, d.sobrecosto ?? base.sobrecosto]],
    'id',
  );
  const id = fila!.id;
  await actualizarCampos(tx, 'escenario', COLUMNAS_FASES, columnasFases(d.fases), 'id = $1', [id]);
  if (d.proyectos) await guardarExclusiones(tx, tableroId, id, d.proyectos);
  return id;
}

export async function editarEscenario(tx: Consultor, tableroId: string, id: string, d: DatosEscenario): Promise<void> {
  const existe = await tx.query('select 1 from escenario where id = $1 and tablero_id = $2', [id, tableroId]);
  if (!existe.rows.length) throw noEncontrado('El escenario');
  await actualizarCampos(tx, 'escenario', { ...COLUMNAS, ...COLUMNAS_FASES }, { ...d, ...columnasFases(d.fases) }, 'id = $1', [id]);
  if (d.proyectos) await guardarExclusiones(tx, tableroId, id, d.proyectos);
  await tx.query('update escenario set actualizado_en = now() where id = $1', [id]);
}

export async function eliminarEscenario(tx: Consultor, tableroId: string, id: string): Promise<void> {
  const r = await tx.query('delete from escenario where id = $1 and tablero_id = $2', [id, tableroId]);
  if (!r.rowCount) throw noEncontrado('El escenario');
}
