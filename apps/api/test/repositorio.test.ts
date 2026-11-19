/**
 * El repositorio guarda un tablero completo en 17 tablas y lo reconstruye. Si algo
 * se pierde o cambia en el camino, el motor calcularía otra cosa: estas pruebas
 * exigen que lo leído sea idéntico a lo guardado.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { calcular, CASO_BASE, desdeLegacy, normalizar, nuevoEscenario, type Tablero } from '@tecnificate/engine';
import { casoAleatorio } from '../../../packages/engine/test/soporte.js';
import type { Db } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { crearEscenario, obtenerEscenario } from '../src/repos/escenarios.js';
import { AUTOR_SISTEMA } from '../src/auditoria/registro.js';
import { modificarTablero } from '../src/repos/cambios.js';
import { crearTablero, leerTablero, reemplazarContenido } from '../src/repos/tableros.js';
import { casoFijo, crearDbPrueba } from './ayuda.js';

let db: Db;
before(async () => {
  db = await crearDbPrueba();
  await migrar(db);
});
after(() => db.cerrar());

/**
 * Los casos aleatorios del motor pueden traer cosas que el motor tolera pero la base
 * no admite (una acción repetida entre los impulsores, una referencia a una acción
 * que no existe). Aquí se quitan, para probar solo la ida y vuelta.
 */
export function aptoParaBd(t: Tablero): Tablero {
  const n = normalizar(t);
  const acciones = new Set(n.acciones.map((a) => a.id));
  const unico = <X>(xs: X[], clave: (x: X) => string) => {
    const vistos = new Set<string>();
    return xs.filter((x) => (vistos.has(clave(x)) ? false : (vistos.add(clave(x)), true)));
  };
  for (const k of n.indicadores) {
    k.impulsores = k.calculo ? [] : unico(k.impulsores.filter((d) => acciones.has(d.accionId)), (d) => d.accionId);
  }
  for (const c of n.criterios) c.accionesIds = unico(c.accionesIds.filter((a) => acciones.has(a)), (a) => a);
  if (!acciones.has(n.parametros.accionMedicion)) n.parametros.accionMedicion = '';
  const medibles = new Set(n.indicadores.filter((k) => !k.calculo).map((k) => k.id));
  n.mediciones = unico(n.mediciones.filter((m) => medibles.has(m.indicadorId)).reverse(), (m) => `${m.indicadorId}@${m.mes}`).reverse();
  n.evaluaciones = unico(n.evaluaciones, (e) => String(e.mes));
  return n;
}

describe('Ida y vuelta Tablero → base de datos → Tablero', () => {
  it('el caso base sale idéntico', async () => {
    const id = await crearTablero(db, { nombre: 'Caso' }, CASO_BASE);
    assert.deepEqual((await leerTablero(db, id)).tablero, CASO_BASE);
  });

  it('40 casos aleatorios salen idénticos y el motor calcula lo mismo con ellos', async () => {
    for (let semilla = 1; semilla <= 40; semilla++) {
      const original = aptoParaBd(desdeLegacy(casoAleatorio(semilla).D));
      const id = await crearTablero(db, { nombre: `Aleatorio ${semilla}` }, original);
      const leido = (await leerTablero(db, id)).tablero;
      assert.deepEqual(leido, original, `caso ${semilla}`);
      const ahora = new Date(2027, 3, 1);
      assert.deepEqual(calcular(leido, nuevoEscenario('pes'), { ahora }), calcular(original, nuevoEscenario('pes'), { ahora }), `cálculo del caso ${semilla}`);
    }
  });

  it('los textos con tildes, comillas y saltos de línea se conservan', async () => {
    const t = casoFijo();
    t.indicadores[0]!.nota = 'Línea "1"\nañadida — con ñ y emojis 📈';
    t.riesgos[0]!.respuesta = "O'Brien; drop table tablero; --";
    const id = await crearTablero(db, { nombre: 'Textos' }, t);
    const leido = (await leerTablero(db, id)).tablero;
    assert.equal(leido.indicadores[0]!.nota, t.indicadores[0]!.nota);
    assert.equal(leido.riesgos[0]!.respuesta, t.riesgos[0]!.respuesta);
  });
});

describe('Transacciones: todo o nada', () => {
  it('si un dato falla a mitad de la creación, no queda nada guardado', async () => {
    const antes = (await db.query<{ n: number }>('select count(*)::int as n from tablero')).rows[0]!.n;
    const t = casoFijo();
    t.riesgos[3]!.probabilidad = 7; /* lo rechaza la restricción, después de insertar casi todo lo demás */
    await assert.rejects(() => crearTablero(db, { nombre: 'Falla' }, t), (e: { constraint?: string }) => e.constraint === 'riesgo_probabilidad_rango');
    const despues = (await db.query<{ n: number }>('select count(*)::int as n from tablero')).rows[0]!.n;
    assert.equal(despues, antes);
    const sueltos = (await db.query<{ n: number }>('select count(*)::int as n from criterio where tablero_id not in (select id from tablero)')).rows[0]!.n;
    assert.equal(sueltos, 0);
  });

  it('un cambio que falla no sube la revisión ni deja cambios a medias', async () => {
    const id = await crearTablero(db, { nombre: 'Revisión' }, casoFijo());
    await assert.rejects(() =>
      modificarTablero(db, id, undefined, AUTOR_SISTEMA, async (tx) => {
        await tx.query("update indicador set meta = 30 where tablero_id = $1 and codigo = 'F1'", [id]);
        await tx.query("update accion set inicio = 9, fin = 2 where tablero_id = $1 and codigo = 'I-01'", [id]);
      }),
    );
    const { info, tablero } = await leerTablero(db, id);
    assert.equal(info.revision, 1);
    assert.equal(tablero.indicadores.find((k) => k.id === 'F1')!.meta, 40);
  });

  it('reemplazar el contenido conserva los escenarios y sus proyectos excluidos', async () => {
    const id = await crearTablero(db, { nombre: 'Reemplazo' }, casoFijo());
    const esc = await db.transaccion((tx) => crearEscenario(tx, id, { nombre: 'Sin CRM', proyectos: { PY3: false } }));
    const nuevo = casoFijo(5);
    nuevo.proyectos[2]!.costo = 1200;
    await modificarTablero(db, id, 1, AUTOR_SISTEMA, (tx) => reemplazarContenido(tx, id, nuevo));
    const { info, tablero } = await leerTablero(db, id);
    assert.deepEqual(tablero, nuevo);
    assert.equal(info.revision, 2);
    assert.deepEqual((await obtenerEscenario(db, id, esc)).proyectos, { PY1: true, PY2: true, PY3: false });
  });
});
