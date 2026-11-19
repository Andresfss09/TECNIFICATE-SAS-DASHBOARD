/**
 * Historial de cambios y de eventos de seguridad (tabla `auditoria`).
 *
 * Solo se agregan filas: la base rechaza modificar o borrar las existentes. Cada
 * fila guarda el nombre y el rol que tenía la persona en ese momento, así el
 * historial sigue diciendo la verdad aunque después le cambien el rol.
 */
import type { Consultor } from '../db/cliente.js';
import type { Rol } from '../seguridad/permisos.js';
import { limitar, type Cambio } from './diferencias.js';

/** Quién hace un cambio y desde dónde. */
export interface Autor {
  id: string | null;
  nombre: string;
  rol: Rol | null;
  ip: string;
  /** Lo que se hizo, por ejemplo "PATCH /tableros/:tableroId/indicadores/:codigo". */
  operacion: string;
  /** Descripción de la operación, para el resumen. */
  descripcion: string;
}

/** Cambios que no vienen de una persona: siembra inicial, tareas de mantenimiento, pruebas. */
export const AUTOR_SISTEMA: Autor = { id: null, nombre: 'Sistema', rol: null, ip: '', operacion: 'sistema', descripcion: 'Cambio del sistema' };

export interface Evento {
  tipo: 'cambio' | 'seguridad';
  operacion?: string;
  resumen: string;
  tableroId?: string | null;
  tableroNombre?: string | null;
  cambios?: Cambio[];
  revision?: number | null;
  /** Para eventos sobre otra persona (por ejemplo, un intento fallido): quién figura como autor. */
  usuario?: { id: string | null; nombre: string; rol: Rol | null };
}

export async function registrar(db: Consultor, autor: Autor, e: Evento): Promise<number> {
  const u = e.usuario ?? autor;
  const r = await db.query<{ id: string }>(
    `insert into auditoria (usuario_id, usuario_nombre, usuario_rol, tablero_id, tablero_nombre, tipo, operacion, resumen, cambios, revision, ip)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11) returning id`,
    [
      u.id,
      u.nombre,
      u.rol,
      e.tableroId ?? null,
      e.tableroNombre ?? null,
      e.tipo,
      e.operacion ?? autor.operacion,
      e.resumen,
      JSON.stringify(limitar(e.cambios ?? [])),
      e.revision ?? null,
      autor.ip,
    ],
  );
  return Number(r.rows[0]!.id);
}

export interface EntradaHistorial {
  id: number;
  ocurridoEn: string;
  usuario: { id: string | null; nombre: string; rol: Rol | null };
  tablero: { id: string; nombre: string } | null;
  tipo: 'cambio' | 'seguridad';
  operacion: string;
  resumen: string;
  cambios: Cambio[];
  revision: number | null;
  ip: string;
}

export interface FiltroHistorial {
  tableroId?: string;
  usuarioId?: string;
  tipo?: 'cambio' | 'seguridad';
  entidad?: string;
  /** Entradas con id menor a este (para pedir la página siguiente). */
  antesDe?: number;
  limite: number;
}

type Fila = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Entradas de la más reciente a la más antigua, con cursor por id. */
export async function listarHistorial(db: Consultor, f: FiltroHistorial): Promise<{ entradas: EntradaHistorial[]; siguiente: number | null }> {
  const donde: string[] = [];
  const params: unknown[] = [];
  const agregar = (sql: string, valor: unknown) => {
    params.push(valor);
    donde.push(sql.replace('?', `$${params.length}`));
  };
  if (f.tableroId) agregar('tablero_id = ?', f.tableroId);
  if (f.usuarioId) agregar('usuario_id = ?', f.usuarioId);
  if (f.tipo) agregar('tipo = ?', f.tipo);
  if (f.entidad) agregar(`cambios @> ?::jsonb`, JSON.stringify([{ entidad: f.entidad }]));
  if (f.antesDe) agregar('id < ?', f.antesDe);
  params.push(f.limite + 1);
  const filas = (
    await db.query<Fila>(
      `select * from auditoria ${donde.length ? `where ${donde.join(' and ')}` : ''} order by id desc limit $${params.length}`,
      params,
    )
  ).rows;
  const hay = filas.length > f.limite;
  const entradas = filas.slice(0, f.limite).map(
    (r): EntradaHistorial => ({
      id: Number(r.id),
      ocurridoEn: new Date(r.ocurrido_en).toISOString(),
      usuario: { id: r.usuario_id, nombre: r.usuario_nombre, rol: r.usuario_rol },
      tablero: r.tablero_id ? { id: r.tablero_id, nombre: r.tablero_nombre ?? '' } : null,
      tipo: r.tipo,
      operacion: r.operacion,
      resumen: r.resumen,
      cambios: typeof r.cambios === 'string' ? JSON.parse(r.cambios) : r.cambios,
      revision: r.revision,
      ip: r.ip,
    }),
  );
  return { entradas, siguiente: hay ? entradas[entradas.length - 1]!.id : null };
}
