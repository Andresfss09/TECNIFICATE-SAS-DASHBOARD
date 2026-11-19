/**
 * Repositorio de tableros: guarda un `Tablero` del motor en las tablas del esquema
 * y lo reconstruye al leerlo. Todo lo que el motor necesita sale de aquí.
 */
import type {
  Accion,
  Criterio,
  Evaluacion,
  Indicador,
  Medicion,
  ObjetivoEstrategico,
  Perspectiva,
  PrincipioIso,
  Proyecto,
  Riesgo,
  Tablero,
} from '@tecnificate/engine';
import type { Consultor, Db } from '../db/cliente.js';
import { ErrorApi, noEncontrado } from '../errores.js';
import { AUTOR_SISTEMA, registrar, type Autor } from '../auditoria/registro.js';

export interface InfoTablero {
  id: string;
  nombre: string;
  descripcion: string;
  revision: number;
  creadoEn: string;
  actualizadoEn: string;
}

/* ---------- Utilidades de SQL ---------- */

/**
 * Inserta varias filas en una sola sentencia y devuelve las columnas pedidas.
 * Arma `values ($1, $2), ($3, $4)…` para no depender de parámetros de tipo arreglo.
 */
export async function insertarFilas<R = Record<string, unknown>>(
  tx: Consultor,
  tabla: string,
  columnas: string[],
  filas: unknown[][],
  devolver = '',
): Promise<R[]> {
  if (!filas.length) return [];
  const params: unknown[] = [];
  const grupos = filas.map((f) => {
    const marcas = f.map((v) => {
      params.push(v);
      return `$${params.length}`;
    });
    return `(${marcas.join(', ')})`;
  });
  const sql = `insert into ${tabla} (${columnas.join(', ')}) values ${grupos.join(', ')}${devolver ? ` returning ${devolver}` : ''}`;
  return (await tx.query<R>(sql, params)).rows;
}

/**
 * `update tabla set …` solo con los campos presentes en `cambios`. `columnas` traduce
 * el nombre del campo en la API (camelCase) al de la columna; los demás se ignoran.
 */
export async function actualizarCampos(
  tx: Consultor,
  tabla: string,
  columnas: Record<string, string>,
  cambios: Record<string, unknown>,
  donde: string,
  paramsDonde: unknown[],
): Promise<number> {
  const sets: string[] = [];
  const params: unknown[] = [...paramsDonde];
  for (const [campo, columna] of Object.entries(columnas)) {
    if (!(campo in cambios) || cambios[campo] === undefined) continue;
    params.push(cambios[campo]);
    sets.push(`${columna} = $${params.length}`);
  }
  if (!sets.length) return 0;
  return (await tx.query(`update ${tabla} set ${sets.join(', ')} where ${donde}`, params)).rowCount;
}

/** Id interno de una entidad a partir de su código dentro del tablero. */
export async function idPorCodigo(tx: Consultor, tabla: string, tableroId: string, codigo: string, que: string): Promise<number> {
  const r = await tx.query<{ id: number }>(`select id from ${tabla} where tablero_id = $1 and codigo = $2`, [tableroId, codigo]);
  if (!r.rows.length) throw noEncontrado(`${que} ${codigo}`);
  return r.rows[0]!.id;
}

/* ---------- Escritura del contenido completo ---------- */

/** Inserta todo el contenido de un tablero (sin la fila de `tablero`, que ya debe existir). */
export async function insertarContenido(tx: Consultor, tableroId: string, t: Tablero): Promise<void> {
  /* Criterios antes que acciones: cada acción apunta a un criterio */
  const criterios = await insertarFilas<{ id: number; codigo: string }>(
    tx,
    'criterio',
    ['tablero_id', 'codigo', 'dimension', 'nombre', 'nivel_actual', 'nivel_meta', 'riesgo', 'principio_iso', 'vinculo_supuesto', 'evidencia', 'orden'],
    t.criterios.map((c, i) => [tableroId, c.id, c.dimension, c.nombre, c.nivelActual, c.nivelMeta, c.riesgo, c.principioIso, c.vinculoSupuesto, c.evidencia, i]),
    'id, codigo',
  );
  const idCriterio = new Map(criterios.map((r) => [r.codigo, r.id]));
  const acciones = await insertarFilas<{ id: number; codigo: string }>(
    tx,
    'accion',
    ['tablero_id', 'codigo', 'nombre', 'fase', 'criterio_id', 'responsable', 'lider', 'inicio', 'fin', 'indicador_seguimiento', 'avance_real', 'orden'],
    t.acciones.map((a, i) => [
      tableroId, a.id, a.nombre, a.fase, idCriterio.get(a.criterioId) ?? null, a.responsable, a.lider, a.inicio, a.fin, a.indicadorSeguimiento, a.avanceReal, i,
    ]),
    'id, codigo',
  );
  const idAccion = new Map(acciones.map((r) => [r.codigo, r.id]));
  await insertarFilas(
    tx,
    'criterio_accion',
    ['tablero_id', 'criterio_id', 'accion_id', 'orden'],
    t.criterios.flatMap((c) => c.accionesIds.map((a, i) => [tableroId, idCriterio.get(c.id), idAccion.get(a) ?? null, i])),
  );
  const indicadores = await insertarFilas<{ id: number; codigo: string }>(
    tx,
    'indicador',
    [
      'tablero_id', 'codigo', 'perspectiva', 'objetivo', 'indicador', 'formula', 'frecuencia', 'fuente', 'responsable', 'linea_base', 'meta',
      'plazo_meses', 'unidad', 'decimales', 'iniciativa', 'causa', 'calculo', 'sim_base', 'sim_relativa', 'meta_texto', 'nota', 'texto_relativo', 'orden',
    ],
    t.indicadores.map((k, i) => [
      tableroId, k.id, k.perspectiva, k.objetivo, k.indicador, k.formula, k.frecuencia, k.fuente, k.responsable, k.lineaBase, k.meta,
      k.plazoMeses, k.unidad, k.decimales, k.iniciativa, k.causa, k.calculo ?? null, k.simulacion?.base ?? null, !!k.simulacion?.relativa,
      k.metaTexto ?? null, k.nota ?? null, k.textoRelativo ?? null, i,
    ]),
    'id, codigo',
  );
  const idIndicador = new Map(indicadores.map((r) => [r.codigo, r.id]));
  await insertarFilas(
    tx,
    'indicador_impulsor',
    ['tablero_id', 'indicador_id', 'accion_id', 'peso', 'orden'],
    t.indicadores.flatMap((k) => k.impulsores.map((d, i) => [tableroId, idIndicador.get(k.id), idAccion.get(d.accionId) ?? null, d.peso, i])),
  );
  await insertarFilas(
    tx,
    'medicion',
    ['tablero_id', 'indicador_id', 'mes', 'valor'],
    t.mediciones.map((m) => [tableroId, idIndicador.get(m.indicadorId) ?? null, m.mes, m.valor]),
  );
  const objetivos = await insertarFilas<{ id: number; posicion: number }>(
    tx,
    'objetivo_estrategico',
    ['tablero_id', 'posicion', 'nombre', 'corto', 'peso'],
    t.objetivos.map((o, i) => [tableroId, i, o.nombre, o.corto, o.peso]),
    'id, posicion',
  );
  const idObjetivo = new Map(objetivos.map((r) => [r.posicion, r.id]));
  const proyectos = await insertarFilas<{ id: number; codigo: string }>(
    tx,
    'proyecto',
    ['tablero_id', 'codigo', 'nombre', 'corto', 'costo', 'beneficio', 'inicio', 'fin', 'descripcion', 'orden'],
    t.proyectos.map((p, i) => [tableroId, p.id, p.nombre, p.corto, p.costo, p.beneficio, p.inicio, p.fin, p.descripcion, i]),
    'id, codigo',
  );
  const idProyecto = new Map(proyectos.map((r) => [r.codigo, r.id]));
  await insertarFilas(
    tx,
    'proyecto_impacto',
    ['tablero_id', 'proyecto_id', 'objetivo_id', 'impacto'],
    t.proyectos.flatMap((p) => p.impactos.map((v, j) => [tableroId, idProyecto.get(p.id), idObjetivo.get(j) ?? null, v])),
  );
  for (const e of t.evaluaciones) {
    const [ev] = await insertarFilas<{ id: number }>(tx, 'evaluacion', ['tablero_id', 'nombre', 'fecha', 'mes'], [[tableroId, e.nombre, e.fecha, e.mes]], 'id');
    await insertarFilas(tx, 'evaluacion_puntaje', ['evaluacion_id', 'enunciado', 'puntaje'], e.puntajes.map((p, i) => [ev!.id, i + 1, p]));
  }
  await insertarFilas(
    tx,
    'riesgo',
    ['tablero_id', 'nombre', 'respuesta', 'probabilidad', 'impacto', 'orden'],
    t.riesgos.map((r, i) => [tableroId, r.nombre, r.respuesta, r.probabilidad, r.impacto, i]),
  );
  const P = t.parametros;
  await insertarFilas(
    tx,
    'parametros',
    ['tablero_id', 'umbral_normal', 'umbral_moderado', 'efecto_causal', 'objetivo_enunciado', 'simular_lineas_base', 'lente', 'exigencia_metas', 'accion_medicion_id'],
    [[tableroId, P.umbralNormal, P.umbralModerado, P.efectoCausal, P.objetivoEnunciado, P.simularLineasBase, P.lente, P.exigenciaMetas, idAccion.get(P.accionMedicion) ?? null]],
  );
  await insertarFilas(
    tx,
    'perspectiva_peso',
    ['tablero_id', 'perspectiva', 'peso'],
    (['F', 'C', 'P', 'A'] as const).map((p) => [tableroId, p, t.pesos[p]]),
  );
}

/**
 * Crea un tablero nuevo con todo su contenido, en una sola transacción, y lo anota
 * en el historial. `origen` completa el resumen: "como copia de…", "desde un archivo".
 */
export async function crearTablero(
  db: Db,
  datos: { nombre: string; descripcion?: string },
  t: Tablero,
  autor: Autor = AUTOR_SISTEMA,
  origen = '',
): Promise<string> {
  return db.transaccion(async (tx) => {
    const r = await tx.query<{ id: string }>(
      `insert into tablero (nombre, descripcion, inicio, mes_actual, horizonte, version_formato)
       values ($1, $2, $3, $4, $5, $6) returning id`,
      [datos.nombre, datos.descripcion ?? '', t.meta.inicio, t.meta.mesActual, t.meta.horizonte, t.version],
    );
    const id = r.rows[0]!.id;
    await insertarContenido(tx, id, t);
    await registrar(tx, autor, {
      tipo: 'cambio',
      operacion: autor === AUTOR_SISTEMA ? 'crear-tablero' : autor.operacion,
      tableroId: id,
      tableroNombre: datos.nombre,
      resumen: `Creó el tablero «${datos.nombre}»${origen ? ` ${origen}` : ''}`,
      revision: 1,
    });
    return id;
  });
}

/**
 * Reemplaza todo el contenido de un tablero (importación). Conserva el id, el nombre
 * y los escenarios guardados que sigan siendo válidos; aumenta la revisión.
 */
export async function reemplazarContenido(tx: Consultor, id: string, t: Tablero): Promise<void> {
  /* Los escenarios guardados se conservan: se recuerda qué proyectos excluye cada uno, por código */
  const exclusiones = (
    await tx.query<{ escenario_id: string; codigo: string }>(
      'select e.escenario_id, p.codigo from escenario_proyecto_excluido e join proyecto p on p.id = e.proyecto_id where e.tablero_id = $1',
      [id],
    )
  ).rows;
  /* Se borran en orden inverso a las dependencias; las relaciones caen en cascada */
  for (const tabla of ['parametros', 'perspectiva_peso', 'riesgo', 'evaluacion', 'medicion', 'indicador', 'escenario_proyecto_excluido', 'proyecto', 'objetivo_estrategico', 'accion', 'criterio']) {
    await tx.query(`delete from ${tabla} where tablero_id = $1`, [id]);
  }
  await tx.query('update tablero set inicio = $2, mes_actual = $3, horizonte = $4, version_formato = $5 where id = $1', [
    id, t.meta.inicio, t.meta.mesActual, t.meta.horizonte, t.version,
  ]);
  await insertarContenido(tx, id, t);
  if (exclusiones.length) {
    const nuevos = new Map(
      (await tx.query<{ id: number; codigo: string }>('select id, codigo from proyecto where tablero_id = $1', [id])).rows.map((r) => [r.codigo, r.id]),
    );
    await insertarFilas(
      tx,
      'escenario_proyecto_excluido',
      ['tablero_id', 'escenario_id', 'proyecto_id'],
      exclusiones.filter((e) => nuevos.has(e.codigo)).map((e) => [id, e.escenario_id, nuevos.get(e.codigo)]),
    );
  }
}

/* ---------- Lectura ---------- */

const infoDesdeFila = (r: Record<string, unknown>): InfoTablero => ({
  id: r.id as string,
  nombre: r.nombre as string,
  descripcion: r.descripcion as string,
  revision: r.revision as number,
  creadoEn: new Date(r.creado_en as string).toISOString(),
  actualizadoEn: new Date(r.actualizado_en as string).toISOString(),
});

export async function listarTableros(db: Consultor): Promise<InfoTablero[]> {
  const r = await db.query('select id, nombre, descripcion, revision, creado_en, actualizado_en from tablero order by creado_en, nombre');
  return r.rows.map(infoDesdeFila);
}

export async function infoTablero(db: Consultor, id: string): Promise<InfoTablero> {
  const r = await db.query('select id, nombre, descripcion, revision, creado_en, actualizado_en from tablero where id = $1', [id]);
  if (!r.rows.length) throw noEncontrado('El tablero');
  return infoDesdeFila(r.rows[0]!);
}

type Fila = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const agrupar = <K>(filas: Fila[], clave: (f: Fila) => K) => {
  const m = new Map<K, Fila[]>();
  for (const f of filas) {
    const k = clave(f);
    const l = m.get(k);
    if (l) l.push(f);
    else m.set(k, [f]);
  }
  return m;
};

/** Reconstruye el `Tablero` del motor a partir de las tablas. */
/** Ids internos de las entidades que no tienen código, en el mismo orden que en el `Tablero`. */
export interface ClavesTablero {
  mediciones: number[];
  evaluaciones: number[];
  riesgos: number[];
}

export async function leerTablero(db: Consultor, id: string): Promise<{ info: InfoTablero; tablero: Tablero; claves: ClavesTablero }> {
  const cab = await db.query<Fila>('select * from tablero where id = $1', [id]);
  if (!cab.rows.length) throw noEncontrado('El tablero');
  const t0 = cab.rows[0]!;
  /* Consultas una tras otra: dentro de una transacción comparten una sola conexión */
  const consultas = [
    'select * from criterio where tablero_id = $1 order by orden, id',
    'select ca.criterio_id, a.codigo from criterio_accion ca join accion a on a.id = ca.accion_id where ca.tablero_id = $1 order by ca.criterio_id, ca.orden',
    'select a.*, c.codigo as criterio_codigo from accion a join criterio c on c.id = a.criterio_id where a.tablero_id = $1 order by a.orden, a.id',
    'select * from indicador where tablero_id = $1 order by orden, id',
    'select ii.indicador_id, a.codigo, ii.peso from indicador_impulsor ii join accion a on a.id = ii.accion_id where ii.tablero_id = $1 order by ii.indicador_id, ii.orden',
    'select m.*, i.codigo as indicador_codigo from medicion m join indicador i on i.id = m.indicador_id where m.tablero_id = $1 order by m.id',
    'select * from objetivo_estrategico where tablero_id = $1 order by posicion',
    'select * from proyecto where tablero_id = $1 order by orden, id',
    'select pi.proyecto_id, o.posicion, pi.impacto from proyecto_impacto pi join objetivo_estrategico o on o.id = pi.objetivo_id where pi.tablero_id = $1 order by pi.proyecto_id, o.posicion',
    'select * from evaluacion where tablero_id = $1 order by id',
    'select ep.* from evaluacion_puntaje ep join evaluacion e on e.id = ep.evaluacion_id where e.tablero_id = $1 order by ep.evaluacion_id, ep.enunciado',
    'select * from riesgo where tablero_id = $1 order by orden, id',
    'select p.*, a.codigo as accion_medicion from parametros p left join accion a on a.id = p.accion_medicion_id where p.tablero_id = $1',
    'select * from perspectiva_peso where tablero_id = $1',
  ];
  const filas: Fila[][] = [];
  for (const sql of consultas) filas.push((await db.query<Fila>(sql, [id])).rows);
  const [criterios, critAcc, acciones, indicadores, impulsores, mediciones, objetivos, proyectos, impactos, evaluaciones, puntajes, riesgos, params, pesos] =
    filas as [Fila[], Fila[], Fila[], Fila[], Fila[], Fila[], Fila[], Fila[], Fila[], Fila[], Fila[], Fila[], Fila[], Fila[]];
  const accionesDeCriterio = agrupar(critAcc, (f) => f.criterio_id as number);
  const impulsoresDe = agrupar(impulsores, (f) => f.indicador_id as number);
  const impactosDe = agrupar(impactos, (f) => f.proyecto_id as number);
  const puntajesDe = agrupar(puntajes, (f) => f.evaluacion_id as number);
  const P = params[0];
  if (!P) throw new ErrorApi('interno', 'El tablero no tiene parámetros: los datos están incompletos.');

  const tablero: Tablero = {
    version: t0.version_formato,
    meta: { inicio: String(t0.inicio).trim(), mesActual: t0.mes_actual, horizonte: t0.horizonte },
    parametros: {
      umbralNormal: P.umbral_normal,
      umbralModerado: P.umbral_moderado,
      efectoCausal: P.efecto_causal,
      objetivoEnunciado: P.objetivo_enunciado,
      simularLineasBase: P.simular_lineas_base,
      lente: P.lente,
      exigenciaMetas: P.exigencia_metas,
      accionMedicion: P.accion_medicion ?? '',
    },
    pesos: Object.fromEntries(pesos.map((p) => [p.perspectiva, p.peso])) as Record<Perspectiva, number>,
    indicadores: indicadores.map((f): Indicador => {
      const k: Indicador = {
        id: f.codigo,
        perspectiva: f.perspectiva,
        objetivo: f.objetivo,
        indicador: f.indicador,
        formula: f.formula,
        frecuencia: f.frecuencia,
        fuente: f.fuente,
        responsable: f.responsable,
        lineaBase: f.linea_base,
        meta: f.meta,
        plazoMeses: f.plazo_meses,
        unidad: f.unidad,
        decimales: f.decimales,
        iniciativa: f.iniciativa,
        causa: f.causa,
        impulsores: (impulsoresDe.get(f.id) ?? []).map((d) => ({ accionId: d.codigo, peso: d.peso })),
      };
      if (f.calculo === 'bc') k.calculo = 'bc';
      if (f.sim_base != null) k.simulacion = f.sim_relativa ? { base: f.sim_base, relativa: true } : { base: f.sim_base };
      if (f.meta_texto) k.metaTexto = f.meta_texto;
      if (f.nota) k.nota = f.nota;
      if (f.texto_relativo) k.textoRelativo = f.texto_relativo;
      return k;
    }),
    mediciones: mediciones.map((m): Medicion => ({ indicadorId: m.indicador_codigo, mes: m.mes, valor: m.valor })),
    acciones: acciones.map(
      (a): Accion => ({
        id: a.codigo,
        nombre: a.nombre,
        fase: a.fase,
        criterioId: a.criterio_codigo,
        responsable: a.responsable,
        lider: a.lider,
        inicio: a.inicio,
        fin: a.fin,
        indicadorSeguimiento: a.indicador_seguimiento,
        avanceReal: a.avance_real,
      }),
    ),
    proyectos: proyectos.map(
      (p): Proyecto => ({
        id: p.codigo,
        nombre: p.nombre,
        corto: p.corto,
        costo: Number(p.costo),
        beneficio: Number(p.beneficio),
        inicio: p.inicio,
        fin: p.fin,
        descripcion: p.descripcion,
        impactos: (impactosDe.get(p.id) ?? []).map((x) => x.impacto),
      }),
    ),
    objetivos: objetivos.map((o): ObjetivoEstrategico => ({ nombre: o.nombre, corto: o.corto, peso: o.peso })),
    criterios: criterios.map(
      (c): Criterio => ({
        id: c.codigo,
        dimension: c.dimension,
        nombre: c.nombre,
        nivelActual: c.nivel_actual,
        nivelMeta: c.nivel_meta,
        riesgo: c.riesgo,
        principioIso: c.principio_iso as PrincipioIso,
        accionesIds: (accionesDeCriterio.get(c.id) ?? []).map((x) => x.codigo),
        vinculoSupuesto: c.vinculo_supuesto,
        evidencia: c.evidencia,
      }),
    ),
    evaluaciones: evaluaciones.map(
      (e): Evaluacion => ({ nombre: e.nombre, fecha: e.fecha, mes: e.mes, puntajes: (puntajesDe.get(e.id) ?? []).map((p) => p.puntaje) }),
    ),
    riesgos: riesgos.map((r): Riesgo => ({ nombre: r.nombre, respuesta: r.respuesta, probabilidad: r.probabilidad, impacto: r.impacto })),
  };
  const claves: ClavesTablero = {
    mediciones: mediciones.map((m) => m.id as number),
    evaluaciones: evaluaciones.map((e) => e.id as number),
    riesgos: riesgos.map((r) => r.id as number),
  };
  return { info: infoDesdeFila(t0), tablero, claves };
}

/**
 * Elimina un tablero. El historial guarda una copia completa de su contenido: se
 * puede recuperar importándola con POST /tableros/importar.
 */
export async function eliminarTablero(db: Db, id: string, autor: Autor = AUTOR_SISTEMA): Promise<void> {
  await db.transaccion(async (tx) => {
    const r = await tx.query<{ revision: number }>('select revision from tablero where id = $1 for update', [id]);
    if (!r.rows.length) throw noEncontrado('El tablero');
    const { info, tablero } = await leerTablero(tx, id);
    await tx.query('delete from tablero where id = $1', [id]);
    await registrar(tx, autor, {
      tipo: 'cambio',
      operacion: autor === AUTOR_SISTEMA ? 'eliminar-tablero' : autor.operacion,
      tableroId: id,
      tableroNombre: info.nombre,
      resumen: `Eliminó el tablero «${info.nombre}» (iba en la revisión ${info.revision})`,
      cambios: [{ entidad: 'tablero', id: '', etiqueta: info.nombre, campo: '(eliminado)', antes: { nombre: info.nombre, descripcion: info.descripcion, datos: tablero }, despues: null }],
      revision: info.revision,
    });
  });
}
