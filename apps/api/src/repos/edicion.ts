/**
 * Cambios puntuales sobre las entidades de un tablero. Cada función recibe una
 * transacción ya abierta por `modificarTablero`, que se encarga del bloqueo y de
 * la revisión. Aquí viven las reglas de negocio que no caben en una restricción SQL.
 */
import type { Consultor } from '../db/cliente.js';
import { conflicto, invalido, noEncontrado } from '../errores.js';
import { actualizarCampos, idPorCodigo, insertarFilas } from './tableros.js';

type Cambios = Record<string, unknown>;

/* ---------- Cabecera, parámetros y pesos ---------- */

export async function editarCabecera(tx: Consultor, tableroId: string, c: Cambios): Promise<void> {
  await actualizarCampos(tx, 'tablero', { nombre: 'nombre', descripcion: 'descripcion', inicio: 'inicio', mesActual: 'mes_actual' }, c, 'id = $1', [tableroId]);
}

export async function editarParametros(tx: Consultor, tableroId: string, c: Cambios): Promise<void> {
  const cambios = { ...c };
  if ('accionMedicion' in c) {
    cambios.accionMedicion = c.accionMedicion ? await idAccion(tx, tableroId, String(c.accionMedicion), 'accionMedicion') : null;
  }
  await actualizarCampos(
    tx,
    'parametros',
    {
      umbralNormal: 'umbral_normal',
      umbralModerado: 'umbral_moderado',
      efectoCausal: 'efecto_causal',
      objetivoEnunciado: 'objetivo_enunciado',
      simularLineasBase: 'simular_lineas_base',
      lente: 'lente',
      exigenciaMetas: 'exigencia_metas',
      accionMedicion: 'accion_medicion_id',
    },
    cambios,
    'tablero_id = $1',
    [tableroId],
  );
}

export async function editarPesos(tx: Consultor, tableroId: string, c: Record<string, number>): Promise<void> {
  for (const [perspectiva, peso] of Object.entries(c)) {
    await tx.query('update perspectiva_peso set peso = $3 where tablero_id = $1 and perspectiva = $2', [tableroId, perspectiva, peso]);
  }
}

/* ---------- Indicadores ---------- */

/** Id de una acción por su código; si no existe, es un error de validación del campo indicado. */
async function idAccion(tx: Consultor, tableroId: string, codigo: string, campo: string): Promise<number> {
  const r = await tx.query<{ id: number }>('select id from accion where tablero_id = $1 and codigo = $2', [tableroId, codigo]);
  if (!r.rows.length) throw invalido(`La acción ${codigo} no existe en este tablero.`, [{ campo, mensaje: `La acción ${codigo} no existe.` }]);
  return r.rows[0]!.id;
}

export async function editarIndicador(tx: Consultor, tableroId: string, codigo: string, c: Cambios): Promise<void> {
  const r = await tx.query<{ id: number; calculo: string | null; sim_relativa: boolean }>(
    'select id, calculo, sim_relativa from indicador where tablero_id = $1 and codigo = $2',
    [tableroId, codigo],
  );
  if (!r.rows.length) throw noEncontrado(`El indicador ${codigo}`);
  const k = r.rows[0]!;
  if (k.calculo && c.impulsores !== undefined) {
    throw invalido(`${codigo} se calcula con los proyectos del PETI: no lleva acciones que lo muevan.`, [{ campo: 'impulsores', mensaje: 'No admite acciones.' }]);
  }
  if (k.sim_relativa && c.simulacionBase !== undefined) {
    throw invalido(`${codigo} se muestra como variación frente a su línea base: su base simulada es siempre 0.`, [
      { campo: 'simulacionBase', mensaje: 'No se puede cambiar en un indicador relativo.' },
    ]);
  }
  await actualizarCampos(
    tx,
    'indicador',
    {
      objetivo: 'objetivo',
      indicador: 'indicador',
      formula: 'formula',
      frecuencia: 'frecuencia',
      fuente: 'fuente',
      responsable: 'responsable',
      lineaBase: 'linea_base',
      meta: 'meta',
      plazoMeses: 'plazo_meses',
      iniciativa: 'iniciativa',
      causa: 'causa',
      nota: 'nota',
      metaTexto: 'meta_texto',
      simulacionBase: 'sim_base',
    },
    c,
    'id = $1',
    [k.id],
  );
  if (Array.isArray(c.impulsores)) {
    const impulsores = c.impulsores as { accionId: string; peso: number }[];
    const filas: unknown[][] = [];
    for (const [i, d] of impulsores.entries()) {
      filas.push([tableroId, k.id, await idAccion(tx, tableroId, d.accionId, `impulsores[${i}].accionId`), d.peso, i]);
    }
    await tx.query('delete from indicador_impulsor where indicador_id = $1', [k.id]);
    await insertarFilas(tx, 'indicador_impulsor', ['tablero_id', 'indicador_id', 'accion_id', 'peso', 'orden'], filas);
  }
}

/* ---------- Mediciones ---------- */

export interface MedicionGuardada {
  id: number;
  indicadorId: string;
  mes: number;
  valor: number;
  nota: string;
  registradaEn: string;
}

const medicionDesdeFila = (m: Record<string, unknown>): MedicionGuardada => ({
  id: m.id as number,
  indicadorId: m.codigo as string,
  mes: m.mes as number,
  valor: m.valor as number,
  nota: m.nota as string,
  registradaEn: new Date(m.registrada_en as string).toISOString(),
});

export async function listarMediciones(db: Consultor, tableroId: string, indicador?: string): Promise<MedicionGuardada[]> {
  const r = await db.query(
    `select m.id, i.codigo, m.mes, m.valor, m.nota, m.registrada_en
       from medicion m join indicador i on i.id = m.indicador_id
      where m.tablero_id = $1 and ($2::text is null or i.codigo = $2)
      order by i.orden, m.mes`,
    [tableroId, indicador ?? null],
  );
  return r.rows.map(medicionDesdeFila);
}

async function indicadorMedible(tx: Consultor, tableroId: string, codigo: string): Promise<number> {
  const r = await tx.query<{ id: number; calculo: string | null }>('select id, calculo from indicador where tablero_id = $1 and codigo = $2', [tableroId, codigo]);
  if (!r.rows.length) throw invalido(`El indicador ${codigo} no existe en este tablero.`, [{ campo: 'indicadorId', mensaje: 'No existe.' }]);
  if (r.rows[0]!.calculo) throw invalido(`${codigo} se calcula con los proyectos del PETI y no admite mediciones.`, [{ campo: 'indicadorId', mensaje: 'No admite mediciones.' }]);
  return r.rows[0]!.id;
}

/**
 * Registra una medición. Si ya había una del mismo indicador en el mismo mes, la
 * reemplaza (como en el tablero HTML) y lo informa con `reemplazo: true`.
 */
export async function registrarMedicion(
  tx: Consultor,
  tableroId: string,
  m: { indicadorId: string; mes: number; valor: number; nota?: string },
): Promise<{ id: number; reemplazo: boolean }> {
  const indicadorId = await indicadorMedible(tx, tableroId, m.indicadorId);
  const r = await tx.query<{ id: number; nueva: boolean }>(
    `insert into medicion (tablero_id, indicador_id, mes, valor, nota) values ($1, $2, $3, $4, $5)
     on conflict (indicador_id, mes) do update set valor = excluded.valor, nota = excluded.nota, registrada_en = now()
     returning id, (xmax = 0) as nueva`,
    [tableroId, indicadorId, m.mes, m.valor, m.nota ?? ''],
  );
  return { id: r.rows[0]!.id, reemplazo: !r.rows[0]!.nueva };
}

export async function editarMedicion(tx: Consultor, tableroId: string, id: number, c: Cambios): Promise<void> {
  const n = await actualizarCampos(tx, 'medicion', { mes: 'mes', valor: 'valor', nota: 'nota' }, c, 'id = $1 and tablero_id = $2', [id, tableroId]);
  if (!n) throw noEncontrado(`La medición ${id}`);
}

export async function eliminarMedicion(tx: Consultor, tableroId: string, id: number): Promise<void> {
  const r = await tx.query('delete from medicion where id = $1 and tablero_id = $2', [id, tableroId]);
  if (!r.rowCount) throw noEncontrado(`La medición ${id}`);
}

/* ---------- Acciones ---------- */

const COLUMNAS_ACCION = {
  nombre: 'nombre',
  fase: 'fase',
  criterioId: 'criterio_id',
  responsable: 'responsable',
  lider: 'lider',
  inicio: 'inicio',
  fin: 'fin',
  indicadorSeguimiento: 'indicador_seguimiento',
  avanceReal: 'avance_real',
};

async function idCriterio(tx: Consultor, tableroId: string, codigo: string): Promise<number> {
  const r = await tx.query<{ id: number }>('select id from criterio where tablero_id = $1 and codigo = $2', [tableroId, codigo]);
  if (!r.rows.length) throw invalido(`El criterio ${codigo} no existe en este tablero.`, [{ campo: 'criterioId', mensaje: 'No existe.' }]);
  return r.rows[0]!.id;
}

export async function editarAccion(tx: Consultor, tableroId: string, codigo: string, c: Cambios): Promise<void> {
  const id = await idPorCodigo(tx, 'accion', tableroId, codigo, 'La acción');
  const cambios = { ...c };
  if (typeof c.criterioId === 'string') cambios.criterioId = await idCriterio(tx, tableroId, c.criterioId);
  await actualizarCampos(tx, 'accion', COLUMNAS_ACCION, cambios, 'id = $1', [id]);
}

/** Crea una acción. Sin código, toma el siguiente de la serie I-01, I-02… */
export async function crearAccion(tx: Consultor, tableroId: string, a: Cambios & { codigo?: string; criterioId: string }): Promise<string> {
  let codigo = a.codigo;
  if (!codigo) {
    const r = await tx.query<{ n: number | null }>(
      `select max(substring(codigo from '^I-([0-9]+)$')::int) as n from accion where tablero_id = $1`,
      [tableroId],
    );
    codigo = `I-${String((r.rows[0]?.n ?? 0) + 1).padStart(2, '0')}`;
  }
  const orden = (await tx.query<{ n: number }>('select coalesce(max(orden) + 1, 0) as n from accion where tablero_id = $1', [tableroId])).rows[0]!.n;
  await insertarFilas(
    tx,
    'accion',
    ['tablero_id', 'codigo', 'nombre', 'fase', 'criterio_id', 'responsable', 'lider', 'inicio', 'fin', 'indicador_seguimiento', 'avance_real', 'orden'],
    [[
      tableroId, codigo, a.nombre, a.fase, await idCriterio(tx, tableroId, a.criterioId), a.responsable ?? '', a.lider ?? '',
      a.inicio, a.fin, a.indicadorSeguimiento ?? '', a.avanceReal ?? null, orden,
    ]],
  );
  return codigo;
}

/**
 * Quita una acción. Los vínculos con indicadores y criterios se borran en cascada;
 * se devuelven para que quien la quita sepa qué dejó de moverse.
 */
export async function eliminarAccion(tx: Consultor, tableroId: string, codigo: string): Promise<{ indicadores: string[]; criterios: string[] }> {
  const id = await idPorCodigo(tx, 'accion', tableroId, codigo, 'La acción');
  const indicadores = (
    await tx.query<{ codigo: string }>('select i.codigo from indicador_impulsor ii join indicador i on i.id = ii.indicador_id where ii.accion_id = $1 order by i.orden', [id])
  ).rows.map((r) => r.codigo);
  const criterios = (
    await tx.query<{ codigo: string }>('select c.codigo from criterio_accion ca join criterio c on c.id = ca.criterio_id where ca.accion_id = $1 order by c.orden', [id])
  ).rows.map((r) => r.codigo);
  await tx.query('delete from accion where id = $1', [id]);
  return { indicadores, criterios };
}

/* ---------- Proyectos y objetivos (Cassidy) ---------- */

export async function editarProyecto(tx: Consultor, tableroId: string, codigo: string, c: Cambios): Promise<void> {
  const id = await idPorCodigo(tx, 'proyecto', tableroId, codigo, 'El proyecto');
  await actualizarCampos(
    tx,
    'proyecto',
    { nombre: 'nombre', corto: 'corto', costo: 'costo', beneficio: 'beneficio', inicio: 'inicio', fin: 'fin', descripcion: 'descripcion' },
    c,
    'id = $1',
    [id],
  );
  if (Array.isArray(c.impactos)) {
    const objetivos = (await tx.query<{ id: number }>('select id from objetivo_estrategico where tablero_id = $1 order by posicion', [tableroId])).rows;
    if (c.impactos.length !== objetivos.length) {
      throw invalido(`Envíe un impacto por cada uno de los ${objetivos.length} objetivos estratégicos.`, [{ campo: 'impactos', mensaje: `Se esperaban ${objetivos.length} valores.` }]);
    }
    for (const [j, o] of objetivos.entries()) {
      await tx.query('update proyecto_impacto set impacto = $3 where proyecto_id = $1 and objetivo_id = $2', [id, o.id, c.impactos[j]]);
    }
  }
}

export async function editarObjetivo(tx: Consultor, tableroId: string, posicion: number, c: Cambios): Promise<void> {
  const n = await actualizarCampos(tx, 'objetivo_estrategico', { nombre: 'nombre', corto: 'corto', peso: 'peso' }, c, 'tablero_id = $1 and posicion = $2', [
    tableroId,
    posicion,
  ]);
  if (!n) throw noEncontrado(`El objetivo estratégico ${posicion + 1}`);
}

/* ---------- Criterios de madurez ---------- */

export async function editarCriterio(tx: Consultor, tableroId: string, codigo: string, c: Cambios): Promise<void> {
  const id = await idPorCodigo(tx, 'criterio', tableroId, codigo, 'El criterio');
  const cambios = { ...c };
  /* Cambiar las acciones de un criterio lo vuelve un supuesto del tablero, como en el HTML */
  if (Array.isArray(c.accionesIds) && c.vinculoSupuesto === undefined) cambios.vinculoSupuesto = true;
  await actualizarCampos(
    tx,
    'criterio',
    {
      nombre: 'nombre',
      nivelActual: 'nivel_actual',
      nivelMeta: 'nivel_meta',
      riesgo: 'riesgo',
      principioIso: 'principio_iso',
      vinculoSupuesto: 'vinculo_supuesto',
      evidencia: 'evidencia',
    },
    cambios,
    'id = $1',
    [id],
  );
  if (Array.isArray(c.accionesIds)) {
    const filas: unknown[][] = [];
    for (const [i, a] of (c.accionesIds as string[]).entries()) filas.push([tableroId, id, await idAccion(tx, tableroId, a, `accionesIds[${i}]`), i]);
    await tx.query('delete from criterio_accion where criterio_id = $1', [id]);
    await insertarFilas(tx, 'criterio_accion', ['tablero_id', 'criterio_id', 'accion_id', 'orden'], filas);
  }
}

/* ---------- Evaluaciones del diagnóstico BSC ---------- */

export interface EvaluacionGuardada {
  id: number;
  nombre: string;
  fecha: string;
  mes: number;
  puntajes: number[];
  elementos: number[];
  total: number;
  lineaBase: boolean;
}

export async function listarEvaluaciones(db: Consultor, tableroId: string): Promise<EvaluacionGuardada[]> {
  const evs = (await db.query<{ id: number; nombre: string; fecha: string; mes: number }>('select id, nombre, fecha, mes from evaluacion where tablero_id = $1 order by mes', [tableroId])).rows;
  const pts = (
    await db.query<{ evaluacion_id: number; puntaje: number }>(
      'select ep.evaluacion_id, ep.puntaje from evaluacion_puntaje ep join evaluacion e on e.id = ep.evaluacion_id where e.tablero_id = $1 order by ep.evaluacion_id, ep.enunciado',
      [tableroId],
    )
  ).rows;
  return evs.map((e, i) => {
    const puntajes = pts.filter((p) => p.evaluacion_id === e.id).map((p) => p.puntaje);
    const elementos = [0, 1, 2, 3].map((k) => puntajes.slice(k * 10, k * 10 + 10).reduce((a, b) => a + b, 0));
    return { ...e, puntajes, elementos, total: elementos.reduce((a, b) => a + b, 0), lineaBase: i === 0 };
  });
}

export async function crearEvaluacion(tx: Consultor, tableroId: string, e: { nombre: string; fecha: string; mes: number; puntajes: number[] }): Promise<number> {
  const [ev] = await insertarFilas<{ id: number }>(tx, 'evaluacion', ['tablero_id', 'nombre', 'fecha', 'mes'], [[tableroId, e.nombre, e.fecha, e.mes]], 'id');
  await insertarFilas(tx, 'evaluacion_puntaje', ['evaluacion_id', 'enunciado', 'puntaje'], e.puntajes.map((p, i) => [ev!.id, i + 1, p]));
  return ev!.id;
}

async function evaluacionDelTablero(tx: Consultor, tableroId: string, id: number): Promise<{ mes: number; primera: boolean }> {
  const r = await tx.query<{ mes: number; minimo: number }>(
    'select mes, (select min(mes) from evaluacion where tablero_id = $2) as minimo from evaluacion where id = $1 and tablero_id = $2',
    [id, tableroId],
  );
  if (!r.rows.length) throw noEncontrado(`La evaluación ${id}`);
  return { mes: r.rows[0]!.mes, primera: r.rows[0]!.mes === r.rows[0]!.minimo };
}

export async function editarEvaluacion(tx: Consultor, tableroId: string, id: number, c: Cambios): Promise<void> {
  const ev = await evaluacionDelTablero(tx, tableroId, id);
  if (ev.primera && c.mes !== undefined && c.mes !== ev.mes) {
    throw conflicto('La evaluación de línea base no se puede mover de mes: es el punto de partida del diagnóstico.');
  }
  await actualizarCampos(tx, 'evaluacion', { nombre: 'nombre', fecha: 'fecha', mes: 'mes' }, c, 'id = $1', [id]);
  if (Array.isArray(c.puntajes)) {
    for (const [i, p] of (c.puntajes as number[]).entries()) {
      await tx.query('update evaluacion_puntaje set puntaje = $3 where evaluacion_id = $1 and enunciado = $2', [id, i + 1, p]);
    }
  }
}

export async function editarPuntaje(tx: Consultor, tableroId: string, id: number, enunciado: number, puntaje: number): Promise<void> {
  await evaluacionDelTablero(tx, tableroId, id);
  await tx.query('update evaluacion_puntaje set puntaje = $3 where evaluacion_id = $1 and enunciado = $2', [id, enunciado, puntaje]);
}

export async function eliminarEvaluacion(tx: Consultor, tableroId: string, id: number): Promise<void> {
  const ev = await evaluacionDelTablero(tx, tableroId, id);
  if (ev.primera) throw conflicto('La evaluación de línea base no se puede quitar: es el punto de partida del diagnóstico.');
  await tx.query('delete from evaluacion where id = $1', [id]);
}

/* ---------- Riesgos ---------- */

export interface RiesgoGuardado {
  id: number;
  nombre: string;
  respuesta: string;
  probabilidad: number;
  impacto: number;
}

export async function listarRiesgos(db: Consultor, tableroId: string): Promise<RiesgoGuardado[]> {
  return (
    await db.query<RiesgoGuardado>('select id, nombre, respuesta, probabilidad, impacto from riesgo where tablero_id = $1 order by orden, id', [tableroId])
  ).rows;
}

export async function crearRiesgo(tx: Consultor, tableroId: string, r: { nombre: string; respuesta?: string; probabilidad: number; impacto: number }): Promise<number> {
  const orden = (await tx.query<{ n: number }>('select coalesce(max(orden) + 1, 0) as n from riesgo where tablero_id = $1', [tableroId])).rows[0]!.n;
  const [fila] = await insertarFilas<{ id: number }>(
    tx,
    'riesgo',
    ['tablero_id', 'nombre', 'respuesta', 'probabilidad', 'impacto', 'orden'],
    [[tableroId, r.nombre, r.respuesta ?? '', r.probabilidad, r.impacto, orden]],
    'id',
  );
  return fila!.id;
}

export async function editarRiesgo(tx: Consultor, tableroId: string, id: number, c: Cambios): Promise<void> {
  const n = await actualizarCampos(tx, 'riesgo', { nombre: 'nombre', respuesta: 'respuesta', probabilidad: 'probabilidad', impacto: 'impacto' }, c, 'id = $1 and tablero_id = $2', [
    id,
    tableroId,
  ]);
  if (!n) throw noEncontrado(`El riesgo ${id}`);
}

export async function eliminarRiesgo(tx: Consultor, tableroId: string, id: number): Promise<void> {
  const r = await tx.query('delete from riesgo where id = $1 and tablero_id = $2', [id, tableroId]);
  if (!r.rowCount) throw noEncontrado(`El riesgo ${id}`);
}
