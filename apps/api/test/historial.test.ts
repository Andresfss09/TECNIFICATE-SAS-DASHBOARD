/** Historial de cambios: quién cambió qué, con qué valores, y que nadie lo pueda alterar. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Tablero } from '@tecnificate/engine';
import { diferencias, MAX_CAMBIOS, resumir, type Foto } from '../src/auditoria/diferencias.js';
import { casoAleatorio } from '../../../packages/engine/test/soporte.js';
import { desdeLegacy } from '@tecnificate/engine';
import { casoFijo, entorno, type Entorno } from './ayuda.js';

let E: Entorno;
before(async () => {
  E = await entorno();
});
after(() => E.cerrar());

interface Entrada {
  id: number;
  usuario: { id: string | null; nombre: string; rol: string | null };
  tablero: { id: string; nombre: string } | null;
  tipo: string;
  operacion: string;
  resumen: string;
  cambios: { entidad: string; id: string; etiqueta: string; campo: string; antes: unknown; despues: unknown }[];
  revision: number | null;
  ip: string;
}
const historial = async (ruta: string, consulta = ''): Promise<Entrada[]> => {
  const r = await E.pedir('GET', `${ruta}/historial${consulta}`);
  assert.equal(r.estado, 200, r.texto);
  return r.cuerpo.entradas;
};
const ultima = async (ruta: string) => (await historial(ruta, '?limite=1'))[0]!;

describe('Cada cambio queda registrado con su autor', () => {
  it('crear el tablero es la primera entrada', async () => {
    const r = await E.pedirComo('gerente')('POST', '/api/v1/tableros', { nombre: 'Historial' });
    const ruta = `/api/v1/tableros/${r.cuerpo.info.id}`;
    const [e, ...resto] = await historial(ruta);
    assert.equal(resto.length, 0);
    assert.equal(e!.resumen, 'Creó el tablero «Historial» con el caso TECNIFICATE en su línea base');
    assert.deepEqual(e!.usuario, { id: E.usuarios.gerente.id, nombre: 'Gerente de prueba', rol: 'gerente' });
    assert.equal(e!.operacion, 'POST /tableros');
    assert.equal(e!.revision, 1);
  });

  it('una medición: quién, cuándo, valor de antes y de después, y la revisión que dejó', async () => {
    const { ruta } = await E.nuevoTablero(casoFijo());
    const analista = E.pedirComo('analista');
    const nueva = await analista('POST', `${ruta}/mediciones`, { indicadorId: 'F1', mes: 2, valor: 41.5 });
    let e = await ultima(ruta);
    assert.equal(e.usuario.nombre, 'Analista de prueba');
    assert.equal(e.usuario.rol, 'analista');
    assert.equal(e.revision, nueva.cuerpo.revision);
    assert.equal(e.resumen, 'Nuevo: Medición de F1, mes 2');
    assert.deepEqual(e.cambios, [{ entidad: 'medicion', id: 'F1/2', etiqueta: 'Medición de F1, mes 2', campo: '(creado)', antes: null, despues: { indicadorId: 'F1', mes: 2, valor: 41.5, nota: '' } }]);

    await analista('PATCH', `${ruta}/mediciones/${nueva.cuerpo.medicion.id}`, { valor: 43, nota: 'Corregido con el informe de cartera' });
    e = await ultima(ruta);
    assert.deepEqual(
      e.cambios.map((c) => [c.campo, c.antes, c.despues]),
      [
        ['valor', 41.5, 43],
        ['nota', '', 'Corregido con el informe de cartera'],
      ],
    );
    assert.equal(e.operacion, 'PATCH /tableros/:tableroId/mediciones/:medicionId');

    await analista('DELETE', `${ruta}/mediciones/${nueva.cuerpo.medicion.id}`);
    e = await ultima(ruta);
    assert.equal(e.resumen, 'Eliminado: Medición de F1, mes 2');
    assert.deepEqual(e.cambios[0]!.antes, { indicadorId: 'F1', mes: 2, valor: 43, nota: 'Corregido con el informe de cartera' });
  });

  it('cambios con varias piezas: pesos, impactos de un proyecto y fases de un escenario', async () => {
    const { ruta } = await E.nuevoTablero(casoFijo());
    await E.pedir('PATCH', `${ruta}/pesos`, { F: 30, A: 20 });
    let e = await ultima(ruta);
    assert.deepEqual(e.cambios.map((c) => `${c.entidad}.${c.campo}: ${c.antes} → ${c.despues}`).sort(), ['pesos.A: 25 → 20', 'pesos.F: 25 → 30']);
    assert.equal(e.resumen, 'Cambia el peso de las perspectivas en el índice de cumplimiento: 2 cambios en Pesos de las perspectivas');

    const p = (await E.pedir('GET', `${ruta}/proyectos`)).cuerpo.proyectos[0];
    const impactos = [...p.impactos];
    impactos[1] = impactos[1] === 5 ? 4 : 5;
    await E.pedir('PATCH', `${ruta}/proyectos/${p.id}`, { impactos });
    e = await ultima(ruta);
    assert.deepEqual(e.cambios.map((c) => c.campo), ['impactos[1]'], 'solo el elemento que cambió');

    const esc = await E.pedir('POST', `${ruta}/escenarios`, { nombre: 'Austero', fases: { 1: true, 2: true, 3: false, 4: false } });
    await E.pedir('PATCH', `${ruta}/escenarios/${esc.cuerpo.escenario.id}`, { fases: { 1: true, 2: false, 3: false, 4: false }, proyectos: { PY2: false } });
    e = await ultima(ruta);
    assert.deepEqual(e.cambios.map((c) => c.campo).sort(), ['fases.2', 'proyectos.PY2']);
    assert.equal(e.cambios[0]!.etiqueta, 'Escenario «Austero»');
  });

  it('un cambio rechazado (412, validación o permiso) no deja rastro en el historial', async () => {
    const { ruta } = await E.nuevoTablero(casoFijo());
    const antes = (await historial(ruta)).length;
    assert.equal((await E.pedir('PATCH', `${ruta}/indicadores/F1`, { meta: 35 }, { 'if-match': '"99"' })).estado, 412);
    assert.equal((await E.pedir('PATCH', `${ruta}/acciones/I-01`, { inicio: 9, fin: 2 })).estado, 400);
    assert.equal((await E.pedirComo('analista')('PATCH', `${ruta}/pesos`, { F: 30 })).estado, 403);
    assert.equal((await historial(ruta)).length, antes);
  });

  it('con 10 ediciones simultáneas sobre la misma revisión, entra una y queda una sola entrada', async () => {
    const { ruta } = await E.nuevoTablero(casoFijo());
    const antes = (await historial(ruta)).length;
    const r = await Promise.all(Array.from({ length: 10 }, (_, i) => E.pedir('PATCH', `${ruta}/indicadores/F1`, { meta: 30 + i }, { 'if-match': '"1"' })));
    assert.equal(r.filter((x) => x.estado === 200).length, 1);
    const h = await historial(ruta);
    assert.equal(h.length, antes + 1);
    assert.equal(h[0]!.revision, 2);
  });

  it('el rol queda como era en ese momento, aunque después cambie', async () => {
    const { ruta } = await E.nuevoTablero(casoFijo());
    const u = (await E.pedir('POST', '/api/v1/usuarios', { correo: 'temporal@pruebas.test', nombre: 'Temporal', rol: 'gerente', clave: 'Inicial-2026-m' })).cuerpo.usuario;
    await E.db.query('update usuario set debe_cambiar_clave = false where id = $1', [u.id]);
    const token = (await E.app.inject({ method: 'POST', url: '/api/v1/auth/sesion', payload: { correo: 'temporal@pruebas.test', clave: 'Inicial-2026-m' } })).json().token;
    await E.pedir('GET', '/api/v1/auth/yo', undefined, { authorization: `Bearer ${token}` });
    await E.pedir('PATCH', `${ruta}/riesgos/${(await E.pedir('GET', `${ruta}/riesgos`)).cuerpo[0].id}`, { probabilidad: 1 }, { authorization: `Bearer ${token}` });
    await E.pedir('PATCH', `/api/v1/usuarios/${u.id}`, { rol: 'analista' });
    const e = await ultima(ruta);
    assert.deepEqual([e.usuario.nombre, e.usuario.rol], ['Temporal', 'gerente']);
  });
});

describe('Consultar el historial', () => {
  let ruta: string;
  before(async () => {
    ruta = (await E.nuevoTablero(casoFijo())).ruta;
    for (const [i, rol] of (['analista', 'gerente', 'analista', 'cio', 'analista'] as const).entries()) {
      await E.pedirComo(rol)('POST', `${ruta}/mediciones`, { indicadorId: 'C1', mes: i + 1, valor: 50 + i });
    }
    await E.pedir('PATCH', `${ruta}/indicadores/C1`, { meta: 90 });
  });

  it('pagina de lo más reciente a lo más antiguo con un cursor', async () => {
    const todas = await historial(ruta);
    assert.equal(todas.length, 7);
    const p1 = await E.pedir('GET', `${ruta}/historial?limite=3`);
    assert.deepEqual(p1.cuerpo.entradas.map((e: Entrada) => e.id), todas.slice(0, 3).map((e) => e.id));
    const p2 = await E.pedir('GET', `${ruta}/historial?limite=3&antesDe=${p1.cuerpo.siguiente}`);
    assert.deepEqual(p2.cuerpo.entradas.map((e: Entrada) => e.id), todas.slice(3, 6).map((e) => e.id));
    const p3 = await E.pedir('GET', `${ruta}/historial?limite=3&antesDe=${p2.cuerpo.siguiente}`);
    assert.equal(p3.cuerpo.entradas.length, 1);
    assert.equal(p3.cuerpo.siguiente, null);
  });

  it('filtra por persona y por tipo de dato', async () => {
    const delAnalista = await historial(ruta, `?usuario=${E.usuarios.analista.id}`);
    assert.equal(delAnalista.length, 3);
    assert.ok(delAnalista.every((e) => e.usuario.rol === 'analista'));
    const indicadores = await historial(ruta, '?entidad=indicador');
    assert.equal(indicadores.length, 1);
    assert.match(indicadores[0]!.resumen, /^C1 · .*: meta \d+ → 90$/);
    assert.equal((await E.pedir('GET', `${ruta}/historial?entidad=nada`)).estado, 400);
  });

  it('el analista ve los cambios pero no los eventos de seguridad ni las IP', async () => {
    const analista = E.pedirComo('analista');
    const h = await analista('GET', `${ruta}/historial`);
    assert.equal(h.estado, 200);
    assert.ok(h.cuerpo.entradas.every((e: Entrada) => e.ip === ''));
    assert.equal((await analista('GET', '/api/v1/historial?tipo=seguridad')).estado, 403);
    const global = await analista('GET', '/api/v1/historial?limite=200');
    assert.ok(global.cuerpo.entradas.every((e: Entrada) => e.tipo === 'cambio'));
    const cio = await E.pedir('GET', '/api/v1/historial?tipo=seguridad');
    assert.ok(cio.cuerpo.entradas.length > 0);
    assert.equal((await E.pedir('GET', `${ruta}/historial`)).cuerpo.entradas[0].ip, '127.0.0.1');
  });
});

describe('Tableros eliminados', () => {
  it('la entrada de eliminación guarda todo el contenido y con él se recupera el tablero', async () => {
    const original = casoFijo(4);
    original.indicadores[0]!.meta = 47;
    const { id, ruta } = await E.nuevoTablero(original, 'Para recuperar');
    await E.pedir('POST', `${ruta}/mediciones`, { indicadorId: 'F1', mes: 1, valor: 39 });
    const antes = (await E.pedir('GET', ruta)).cuerpo.tablero as Tablero;
    assert.equal((await E.pedirComo('gerente')('DELETE', ruta)).estado, 403, 'solo el CIO elimina tableros');
    assert.equal((await E.pedir('DELETE', ruta)).estado, 204);
    assert.equal((await E.pedir('GET', `${ruta}/historial`)).estado, 404);

    const h = await E.pedir('GET', `/api/v1/historial?tablero=${id}`);
    const e = h.cuerpo.entradas[0] as Entrada;
    assert.equal(e.resumen, 'Eliminó el tablero «Para recuperar» (iba en la revisión 2)');
    assert.equal(e.usuario.rol, 'cio');
    const copia = e.cambios[0]!.antes as { nombre: string; datos: Tablero };
    const r = await E.pedir('POST', '/api/v1/tableros/importar', { nombre: `${copia.nombre} (recuperado)`, datos: copia.datos });
    assert.equal(r.estado, 201);
    assert.deepEqual(r.cuerpo.tablero, antes);
  });
});

describe('El historial no se puede alterar', () => {
  it('la base rechaza modificar, borrar o vaciar la tabla, incluso con SQL directo', async () => {
    const id = (await E.db.query<{ id: string }>('select max(id) as id from auditoria')).rows[0]!.id;
    for (const sql of [`update auditoria set resumen = 'nada' where id = ${id}`, `delete from auditoria where id = ${id}`, 'truncate auditoria']) {
      await assert.rejects(E.db.query(sql), (err: { code?: string; message?: string }) => err.code === 'P0001' && /no se puede modificar ni borrar/.test(err.message ?? ''), sql);
    }
  });

  it('un usuario con historial no se puede borrar de la base', async () => {
    await assert.rejects(E.db.query('delete from usuario where id = $1', [E.usuarios.gerente.id]), (err: { code?: string }) => err.code === '23503');
  });
});

describe('Cálculo de diferencias', () => {
  const foto = (t: Tablero): Foto => ({
    nombre: 'T',
    descripcion: '',
    tablero: t,
    claves: { mediciones: t.mediciones.map((_, i) => i + 1), evaluaciones: t.evaluaciones.map((_, i) => i + 1), riesgos: t.riesgos.map((_, i) => i + 1) },
    escenarios: [],
    notasMedicion: {},
  });

  it('sin cambios, no hay diferencias', () => {
    assert.deepEqual(diferencias(foto(casoFijo()), foto(casoFijo())), []);
    assert.equal(resumir('Cambia algo', []), 'Cambia algo (sin cambios en los datos)');
  });

  it('entra en listas de valores simples: un puntaje del diagnóstico es un solo cambio', () => {
    const a = casoFijo();
    const b = casoFijo();
    b.evaluaciones[0]!.puntajes[4] = b.evaluaciones[0]!.puntajes[4] === 10 ? 9 : 10;
    const d = diferencias(foto(a), foto(b));
    assert.equal(d.length, 1);
    assert.equal(d[0]!.campo, 'puntajes[4]');
    assert.equal(d[0]!.entidad, 'evaluacion');
  });

  it('un cambio grande (todo el contenido) se recorta y deja constancia de lo omitido', async () => {
    /* Un año de mediciones de todos los indicadores: cientos de entradas nuevas */
    const otro = casoFijo();
    otro.mediciones = otro.indicadores.filter((k) => k.calculo !== 'bc').flatMap((k) => Array.from({ length: 24 }, (_, m) => ({ indicadorId: k.id, mes: m + 1, valor: k.lineaBase ?? 50 })));
    const d = diferencias(foto(casoFijo()), foto(otro));
    assert.ok(d.length > MAX_CAMBIOS, `${d.length} diferencias`);
    const { ruta } = await E.nuevoTablero(casoFijo());
    assert.equal((await E.pedir('PUT', `${ruta}/contenido`, { datos: otro })).estado, 200);
    const e = await ultima(ruta);
    assert.equal(e.cambios.length, MAX_CAMBIOS + 1);
    assert.deepEqual(e.cambios.at(-1), { entidad: 'tablero', id: '', etiqueta: 'Detalle recortado', campo: '(omitidos)', antes: null, despues: d.length - MAX_CAMBIOS });
    assert.equal(e.resumen.startsWith(`Reemplaza todo el contenido con un archivo exportado: ${d.length} cambios en `), true, e.resumen);
  });

  it('reemplazar el contenido por el mismo no muestra riesgos ni evaluaciones "nuevos" aunque cambien sus ids', async () => {
    const { ruta } = await E.nuevoTablero(casoFijo());
    const t = (await E.pedir('GET', ruta)).cuerpo;
    t.tablero.riesgos[1].impacto = t.tablero.riesgos[1].impacto === 3 ? 2 : 3;
    assert.equal((await E.pedir('PUT', `${ruta}/contenido`, { datos: t.tablero })).estado, 200);
    const nuevosIds = (await E.pedir('GET', ruta)).cuerpo.claves;
    assert.notDeepEqual(nuevosIds.riesgos, t.claves.riesgos, 'los ids sí cambiaron');
    const e = await ultima(ruta);
    assert.deepEqual(e.cambios.map((c) => [c.entidad, c.campo]), [['riesgo', 'impacto']]);
  });

  it('un caso aleatorio completo produce diferencias legibles en varias entidades', () => {
    const d = diferencias(foto(casoFijo()), foto(desdeLegacy(casoAleatorio(7).D)));
    const entidades = new Set(d.map((c) => c.entidad));
    assert.ok(entidades.size >= 4, [...entidades].join(', '));
    assert.ok(d.every((c) => c.etiqueta && c.campo));
  });
});
