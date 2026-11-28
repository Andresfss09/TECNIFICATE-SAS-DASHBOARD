/** El esquema de la base: migraciones, restricciones y su traducción a mensajes claros. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Db } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { traducirErrorPostgres } from '../src/errores.js';
import { crearTablero } from '../src/repos/tableros.js';
import { casoFijo, crearDbPrueba } from './ayuda.js';

let db: Db;
let tableroId: string;
before(async () => {
  db = await crearDbPrueba();
  await migrar(db);
  tableroId = await crearTablero(db, { nombre: 'Esquema' }, casoFijo());
});
after(() => db.cerrar());

/** Ejecuta SQL que debe fallar y devuelve el error de PostgreSQL. */
async function falla(sql: string, params: unknown[] = []): Promise<{ code: string; constraint?: string }> {
  try {
    await db.query(sql, params);
  } catch (e) {
    return e as { code: string; constraint?: string };
  }
  assert.fail(`Se esperaba un error con: ${sql}`);
}

describe('Migraciones', () => {
  it('se aplican una sola vez: la segunda corrida no hace nada', async () => {
    assert.deepEqual(await migrar(db), []);
    const r = await db.query<{ version: string }>('select version from esquema_migracion');
    assert.deepEqual(r.rows.map((x) => x.version), ['001', '002', '003']);
  });

  it('crean las 17 tablas del modelo, las 3 de seguridad y la de control de migraciones', async () => {
    const r = await db.query<{ t: string }>("select table_name as t from information_schema.tables where table_schema = 'public' order by 1");
    assert.deepEqual(r.rows.map((x) => x.t), [
      'accion', 'auditoria', 'criterio', 'criterio_accion', 'escenario', 'escenario_proyecto_excluido', 'esquema_migracion', 'evaluacion', 'evaluacion_puntaje',
      'indicador', 'indicador_impulsor', 'medicion', 'objetivo_estrategico', 'parametros', 'perspectiva_peso', 'proyecto', 'proyecto_impacto', 'riesgo', 'sesion', 'tablero',
      'usuario',
    ]);
  });
});

describe('Restricciones de dominio', () => {
  it('una acción no puede terminar antes de empezar', async () => {
    const e = await falla("update accion set inicio = 10, fin = 5 where tablero_id = $1 and codigo = 'I-01'", [tableroId]);
    assert.equal(e.code, '23514');
    assert.equal(e.constraint, 'accion_fechas');
  });

  it('los niveles de madurez van de 0 a 5 y los puntajes del diagnóstico de 0 a 10', async () => {
    assert.equal((await falla("update criterio set nivel_actual = 6 where tablero_id = $1 and codigo = 'C01'", [tableroId])).constraint, 'criterio_nivel_actual_rango');
    assert.equal((await falla('update evaluacion_puntaje set puntaje = 11 where enunciado = 1')).constraint, 'puntaje_rango');
  });

  it('el umbral normal debe superar al moderado en al menos 5 puntos', async () => {
    const e = await falla('update parametros set umbral_moderado = 88 where tablero_id = $1', [tableroId]);
    assert.equal(e.constraint, 'umbral_normal_rango');
  });

  it('una medición por indicador y mes', async () => {
    const id = (await db.query<{ id: number }>("select id from indicador where tablero_id = $1 and codigo = 'F1'", [tableroId])).rows[0]!.id;
    await db.query('insert into medicion (tablero_id, indicador_id, mes, valor) values ($1, $2, 4, 70)', [tableroId, id]);
    const e = await falla('insert into medicion (tablero_id, indicador_id, mes, valor) values ($1, $2, 4, 71)', [tableroId, id]);
    assert.equal(e.code, '23505');
  });

  it('las claves compuestas impiden mezclar datos de dos tableros', async () => {
    const otro = await crearTablero(db, { nombre: 'Otro' }, casoFijo());
    const accionOtro = (await db.query<{ id: number }>("select id from accion where tablero_id = $1 and codigo = 'I-01'", [otro])).rows[0]!.id;
    const indicador = (await db.query<{ id: number }>("select id from indicador where tablero_id = $1 and codigo = 'C3'", [tableroId])).rows[0]!.id;
    const e = await falla('insert into indicador_impulsor (tablero_id, indicador_id, accion_id, peso, orden) values ($1, $2, $3, 50, 0)', [tableroId, indicador, accionOtro]);
    assert.equal(e.code, '23503');
  });

  it('no se puede borrar la acción que mide las líneas base', async () => {
    const e = await falla("delete from accion where tablero_id = $1 and codigo = 'I-04'", [tableroId]);
    assert.equal(e.code, '23503');
    assert.equal(e.constraint, 'parametros_tablero_id_accion_medicion_id_fkey');
  });

  it('borrar un tablero borra todo su contenido en cascada', async () => {
    const id = await crearTablero(db, { nombre: 'Para borrar' }, casoFijo());
    await db.query('delete from tablero where id = $1', [id]);
    for (const t of ['criterio', 'accion', 'indicador', 'indicador_impulsor', 'evaluacion', 'riesgo', 'parametros', 'perspectiva_peso', 'proyecto_impacto']) {
      const n = (await db.query<{ n: number }>(`select count(*)::int as n from ${t} where tablero_id = $1`, [id])).rows[0]!.n;
      assert.equal(n, 0, t);
    }
  });
});

describe('Traducción de errores de PostgreSQL', () => {
  it('cada restricción con nombre propio del esquema tiene su mensaje en español', async () => {
    const r = await db.query<{ conname: string; contype: string }>(
      "select conname, contype from pg_constraint c join pg_namespace n on n.oid = c.connamespace where n.nspname = 'public' and contype = 'c'",
    );
    const sinMensaje = r.rows.filter((x) => !traducirErrorPostgres({ code: '23514', constraint: x.conname })?.detalles).map((x) => x.conname);
    /* Las que no tienen mensaje propio no se pueden violar desde la API: la validación las ataja antes */
    assert.deepEqual(sinMensaje.sort(), [
      'auditoria_cambios_lista', 'auditoria_tipo_valido', 'enunciado_rango', 'indicador_calculo', 'indicador_decimales_rango', 'indicador_perspectiva',
      'indicador_simulacion', 'perspectiva_valida', 'sesion_fechas', 'tablero_horizonte_rango', 'usuario_clave_formato', 'usuario_intentos_rango',
    ]);
  });

  it('cada restricción que el código traduce existe de verdad en la base', async () => {
    const { RESTRICCIONES_TRADUCIDAS } = await import('../src/errores.js');
    const r = await db.query<{ conname: string }>("select conname from pg_constraint c join pg_namespace n on n.oid = c.connamespace where n.nspname = 'public'");
    const existentes = new Set(r.rows.map((x) => x.conname));
    const huerfanas = RESTRICCIONES_TRADUCIDAS.filter((c) => !existentes.has(c));
    assert.deepEqual(huerfanas, [], 'Hay mensajes para restricciones que ya no existen; revise los nombres');
  });

  it('una violación de rango sale como 400 con el campo; una de unicidad, como 409', () => {
    const a = traducirErrorPostgres({ code: '23514', constraint: 'accion_fechas' })!;
    assert.equal(a.estado, 400);
    assert.deepEqual(a.detalles, [{ campo: 'fin', mensaje: 'La acción no puede terminar antes de empezar.' }]);
    assert.equal(traducirErrorPostgres({ code: '23505', constraint: 'escenario_tablero_id_nombre_key' })!.estado, 409);
    assert.equal(traducirErrorPostgres({ code: '23503', constraint: 'parametros_tablero_id_accion_medicion_id_fkey' })!.estado, 409);
    assert.equal(traducirErrorPostgres(new Error('sin código')), null);
    assert.equal(traducirErrorPostgres({ code: '08006' }), null);
  });
});
