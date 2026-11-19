/** Edición de cada entidad del tablero, con sus reglas de negocio. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { entorno, type Entorno } from './ayuda.js';

let E: Entorno;
before(async () => (E = await entorno()));
after(() => E.cerrar());

describe('Indicadores', () => {
  it('cambia línea base, meta, plazo y responsable', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await E.pedir('PATCH', `${ruta}/indicadores/C1`, { lineaBase: 22, meta: 12, plazoMeses: 18, responsable: 'Soporte' });
    assert.equal(r.estado, 200);
    assert.equal(r.cuerpo.revision, 2);
    assert.deepEqual(
      { b: r.cuerpo.indicador.lineaBase, m: r.cuerpo.indicador.meta, h: r.cuerpo.indicador.plazoMeses, r: r.cuerpo.indicador.responsable },
      { b: 22, m: 12, h: 18, r: 'Soporte' },
    );
    const sinMeta = await E.pedir('PATCH', `${ruta}/indicadores/C1`, { meta: null });
    assert.equal(sinMeta.cuerpo.indicador.meta, null);
  });

  it('reemplaza las acciones que mueven un indicador; una acción repetida o inexistente se rechaza', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await E.pedir('PATCH', `${ruta}/indicadores/C3`, { impulsores: [{ accionId: 'I-13', peso: 60 }, { accionId: 'I-07', peso: 40 }] });
    assert.equal(r.estado, 200);
    assert.deepEqual(r.cuerpo.indicador.impulsores, [{ accionId: 'I-13', peso: 60 }, { accionId: 'I-07', peso: 40 }]);
    const rep = await E.pedir('PATCH', `${ruta}/indicadores/C3`, { impulsores: [{ accionId: 'I-13', peso: 60 }, { accionId: 'I-13', peso: 40 }] });
    assert.equal(rep.estado, 409);
    assert.equal(rep.cuerpo.error.mensaje, 'Una misma acción aparece dos veces entre los impulsores.');
    const inex = await E.pedir('PATCH', `${ruta}/indicadores/C3`, { impulsores: [{ accionId: 'I-55', peso: 60 }] });
    assert.equal(inex.estado, 400);
    assert.deepEqual(inex.cuerpo.error.detalles, [{ campo: 'impulsores[0].accionId', mensaje: 'La acción I-55 no existe.' }]);
    /* Ninguno de los dos intentos fallidos dejó cambios */
    assert.equal((await E.pedir('GET', `${ruta}/indicadores/C3`)).cuerpo.impulsores.length, 2);
  });

  it('F2 se calcula: no admite acciones; los relativos no cambian su base simulada', async () => {
    const { ruta } = await E.nuevoTablero();
    assert.equal((await E.pedir('PATCH', `${ruta}/indicadores/F2`, { impulsores: [{ accionId: 'I-01', peso: 1 }] })).estado, 400);
    assert.equal((await E.pedir('PATCH', `${ruta}/indicadores/F2`, { meta: 1.5 })).estado, 200);
    assert.equal((await E.pedir('PATCH', `${ruta}/indicadores/P1`, { simulacionBase: 5 })).estado, 400);
    const c2 = await E.pedir('PATCH', `${ruta}/indicadores/C2`, { simulacionBase: 4.5 });
    assert.deepEqual(c2.cuerpo.indicador.simulacion, { base: 4.5 });
  });

  it('filtra por perspectiva y responde 404 si el indicador no existe', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await E.pedir('GET', `${ruta}/indicadores?perspectiva=A`);
    assert.deepEqual(r.cuerpo.map((k: { id: string }) => k.id), ['A1', 'A2', 'A3']);
    assert.equal((await E.pedir('GET', `${ruta}/indicadores/Z9`)).estado, 404);
    assert.equal((await E.pedir('PATCH', `${ruta}/indicadores/Z9`, { meta: 1 })).estado, 404);
  });
});

describe('Mediciones', () => {
  it('registra, reemplaza en el mismo mes, corrige y quita', async () => {
    const { ruta } = await E.nuevoTablero();
    const a = await E.pedir('POST', `${ruta}/mediciones`, { indicadorId: 'F1', mes: 4, valor: 70, nota: 'Registro de horas de octubre' });
    assert.equal(a.estado, 201);
    assert.equal(a.cuerpo.reemplazo, false);
    const b = await E.pedir('POST', `${ruta}/mediciones`, { indicadorId: 'F1', mes: 4, valor: 72 });
    assert.equal(b.estado, 200);
    assert.equal(b.cuerpo.reemplazo, true);
    assert.equal(b.cuerpo.medicion.id, a.cuerpo.medicion.id);
    const id = a.cuerpo.medicion.id;
    const c = await E.pedir('PATCH', `${ruta}/mediciones/${id}`, { valor: 69.5 });
    assert.equal(c.cuerpo.medicion.valor, 69.5);
    await E.pedir('POST', `${ruta}/mediciones`, { indicadorId: 'C1', mes: 6, valor: 17 });
    assert.equal((await E.pedir('GET', `${ruta}/mediciones`)).cuerpo.length, 2);
    assert.equal((await E.pedir('GET', `${ruta}/mediciones?indicador=C1`)).cuerpo.length, 1);
    assert.equal((await E.pedir('DELETE', `${ruta}/mediciones/${id}`)).estado, 200);
    assert.equal((await E.pedir('DELETE', `${ruta}/mediciones/${id}`)).estado, 404);
  });

  it('rechaza indicadores inexistentes o calculados, y meses fuera del horizonte', async () => {
    const { ruta } = await E.nuevoTablero();
    assert.equal((await E.pedir('POST', `${ruta}/mediciones`, { indicadorId: 'X1', mes: 1, valor: 1 })).estado, 400);
    assert.equal((await E.pedir('POST', `${ruta}/mediciones`, { indicadorId: 'F2', mes: 1, valor: 1 })).estado, 400);
    assert.equal((await E.pedir('POST', `${ruta}/mediciones`, { indicadorId: 'F1', mes: 37, valor: 1 })).estado, 400);
  });

  it('una medición de otro tablero no se puede tocar desde este', async () => {
    const a = await E.nuevoTablero();
    const b = await E.nuevoTablero();
    const m = await E.pedir('POST', `${a.ruta}/mediciones`, { indicadorId: 'F1', mes: 1, valor: 78 });
    assert.equal((await E.pedir('PATCH', `${b.ruta}/mediciones/${m.cuerpo.medicion.id}`, { valor: 1 })).estado, 404);
    assert.equal((await E.pedir('DELETE', `${b.ruta}/mediciones/${m.cuerpo.medicion.id}`)).estado, 404);
  });
});

describe('Plan de acción', () => {
  it('agrega una acción con el siguiente código de la serie', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await E.pedir('POST', `${ruta}/acciones`, { nombre: 'Auditoría de licencias', fase: 2, criterioId: 'C13', inicio: 5, fin: 7 });
    assert.equal(r.estado, 201);
    assert.equal(r.cuerpo.accion.id, 'I-14');
    assert.equal(String(r.cabeceras.location).endsWith('/acciones/I-14'), true);
    assert.equal((await E.pedir('GET', `${ruta}/acciones`)).cuerpo.length, 14);
    const dup = await E.pedir('POST', `${ruta}/acciones`, { codigo: 'I-14', nombre: 'Otra', fase: 1, criterioId: 'C01', inicio: 1, fin: 2 });
    assert.equal(dup.estado, 409);
    const malCrit = await E.pedir('POST', `${ruta}/acciones`, { nombre: 'Otra', fase: 1, criterioId: 'C99', inicio: 1, fin: 2 });
    assert.equal(malCrit.estado, 400);
  });

  it('mueve fechas y registra el avance real', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await E.pedir('PATCH', `${ruta}/acciones/I-06`, { inicio: 5, fin: 10, avanceReal: 25 });
    assert.equal(r.estado, 200);
    assert.deepEqual([r.cuerpo.accion.inicio, r.cuerpo.accion.fin, r.cuerpo.accion.avanceReal], [5, 10, 25]);
    assert.equal((await E.pedir('PATCH', `${ruta}/acciones/I-06`, { avanceReal: 120 })).estado, 400);
    assert.equal((await E.pedir('PATCH', `${ruta}/acciones/I-06`, { criterioId: 'C02' })).cuerpo.accion.criterioId, 'C02');
  });

  it('al quitar una acción informa qué indicadores y criterios dejó de mover', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await E.pedir('DELETE', `${ruta}/acciones/I-06`);
    assert.equal(r.estado, 200);
    assert.deepEqual(r.cuerpo.desvinculada, { indicadores: ['F1', 'P4', 'A3'], criterios: ['C07'] });
    const f1 = (await E.pedir('GET', `${ruta}/indicadores/F1`)).cuerpo;
    assert.deepEqual(f1.impulsores, [{ accionId: 'I-11', peso: 70 }]);
  });
});

describe('Portafolio y Cassidy', () => {
  it('cambia costo e impactos de un proyecto', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await E.pedir('PATCH', `${ruta}/proyectos/PY3`, { costo: 1250.5, impactos: [3, 6, 2, 6, 2] });
    assert.equal(r.estado, 200);
    assert.equal(r.cuerpo.proyecto.costo, 1250.5);
    assert.deepEqual(r.cuerpo.proyecto.impactos, [3, 6, 2, 6, 2]);
    assert.equal((await E.pedir('PATCH', `${ruta}/proyectos/PY3`, { impactos: [1, 2] })).estado, 400);
    assert.equal((await E.pedir('PATCH', `${ruta}/proyectos/PY3`, { costo: -1 })).estado, 400);
  });

  it('bajar el peso de la experiencia del cliente cambia la prioridad: el ERP pasa primero', async () => {
    const { ruta } = await E.nuevoTablero();
    const antes = await E.pedir('GET', `${ruta}/proyectos`);
    assert.deepEqual(antes.cuerpo.cassidy.map((x: { puntaje: number }) => x.puntaje), [258, 214, 132]);
    const r = await E.pedir('PATCH', `${ruta}/objetivos/3`, { peso: 1 });
    assert.equal(r.estado, 200);
    assert.equal(r.cuerpo.objetivo.peso, 1);
    assert.deepEqual(r.cuerpo.cassidy.map((x: { id: string; puntaje: number }) => [x.id, x.puntaje]), [['PY2', 178], ['PY1', 168], ['PY3', 114]]);
    assert.equal((await E.pedir('PATCH', `${ruta}/objetivos/9`, { peso: 2 })).estado, 404);
    assert.equal((await E.pedir('PATCH', `${ruta}/objetivos/1`, { peso: 11 })).estado, 400);
  });
});

describe('Criterios de madurez', () => {
  it('cambia nivel y meta; cambiar sus acciones lo marca como supuesto', async () => {
    const { ruta } = await E.nuevoTablero();
    const a = await E.pedir('PATCH', `${ruta}/criterios/C04`, { nivelActual: 2, nivelMeta: 5, riesgo: 2 });
    assert.equal(a.estado, 200);
    assert.equal(a.cuerpo.criterio.vinculoSupuesto, false);
    const b = await E.pedir('PATCH', `${ruta}/criterios/C04`, { accionesIds: ['I-02', 'I-01'] });
    assert.deepEqual(b.cuerpo.criterio.accionesIds, ['I-02', 'I-01']);
    assert.equal(b.cuerpo.criterio.vinculoSupuesto, true);
    assert.equal((await E.pedir('PATCH', `${ruta}/criterios/C04`, { nivelActual: 6 })).estado, 400);
    assert.equal((await E.pedir('PATCH', `${ruta}/criterios/C04`, { principioIso: 'XYZ' })).estado, 400);
  });
});

describe('Diagnóstico BSC', () => {
  it('registra una evaluación partiendo de la proyección y ajusta enunciados', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await E.pedir('POST', `${ruta}/evaluaciones`, { mes: 6 });
    assert.equal(r.estado, 201);
    const ev = r.cuerpo.evaluacion;
    assert.equal(ev.nombre, 'Eval 2');
    assert.equal(ev.fecha, '2027-05');
    assert.equal(ev.total, 248); /* lo que proyecta el motor para el mes 6 con el plan */
    const p = await E.pedir('PUT', `${ruta}/evaluaciones/${ev.id}/enunciados/17`, { puntaje: 9 });
    assert.equal(p.cuerpo.evaluacion.puntajes[16], 9);
    assert.equal((await E.pedir('PUT', `${ruta}/evaluaciones/${ev.id}/enunciados/41`, { puntaje: 9 })).estado, 400);
    const l = await E.pedir('GET', `${ruta}/evaluaciones`);
    assert.deepEqual(l.cuerpo.map((e: { mes: number; lineaBase: boolean }) => [e.mes, e.lineaBase]), [[0, true], [6, false]]);
  });

  it('no permite dos evaluaciones en el mismo mes ni tocar la línea base', async () => {
    const { ruta } = await E.nuevoTablero();
    const ev = (await E.pedir('POST', `${ruta}/evaluaciones`, { mes: 12, puntajes: Array(40).fill(6) })).cuerpo.evaluacion;
    assert.equal(ev.total, 240);
    assert.equal((await E.pedir('POST', `${ruta}/evaluaciones`, { mes: 12 })).estado, 409);
    const base = (await E.pedir('GET', `${ruta}/evaluaciones`)).cuerpo[0];
    const borrar = await E.pedir('DELETE', `${ruta}/evaluaciones/${base.id}`);
    assert.equal(borrar.estado, 409);
    assert.match(borrar.cuerpo.error.mensaje, /línea base no se puede quitar/);
    assert.equal((await E.pedir('PATCH', `${ruta}/evaluaciones/${base.id}`, { mes: 3 })).estado, 409);
    assert.equal((await E.pedir('PATCH', `${ruta}/evaluaciones/${base.id}`, { nombre: 'Línea base' })).estado, 200);
    assert.equal((await E.pedir('DELETE', `${ruta}/evaluaciones/${ev.id}`)).estado, 200);
    assert.equal((await E.pedir('POST', `${ruta}/evaluaciones`, { mes: 2, puntajes: [1, 2] })).estado, 400);
  });
});

describe('Riesgos', () => {
  it('agrega, cambia y quita riesgos, con su exposición calculada', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await E.pedir('POST', `${ruta}/riesgos`, { nombre: 'Ciberataque', respuesta: 'Respaldos diarios', probabilidad: 2, impacto: 3 });
    assert.equal(r.estado, 201);
    assert.deepEqual([r.cuerpo.riesgo.exposicion, r.cuerpo.riesgo.nivel], [6, 'crit']);
    const id = r.cuerpo.riesgo.id;
    const p = await E.pedir('PATCH', `${ruta}/riesgos/${id}`, { probabilidad: 1 });
    assert.deepEqual([p.cuerpo.riesgo.exposicion, p.cuerpo.riesgo.nivel], [3, 'mod']);
    assert.equal((await E.pedir('PATCH', `${ruta}/riesgos/${id}`, { impacto: 4 })).estado, 400);
    assert.equal((await E.pedir('GET', `${ruta}/riesgos`)).cuerpo.length, 6);
    assert.equal((await E.pedir('DELETE', `${ruta}/riesgos/${id}`)).estado, 200);
    assert.equal((await E.pedir('GET', `${ruta}/riesgos`)).cuerpo.length, 5);
  });
});

describe('Escenarios guardados', () => {
  it('lista primero los predefinidos y luego los guardados', async () => {
    const { ruta } = await E.nuevoTablero();
    const c = await E.pedir('POST', `${ruta}/escenarios`, { nombre: 'Sin CRM y lento', ritmo: 80, fases: { 4: false }, proyectos: { PY3: false } });
    assert.equal(c.estado, 201);
    const e = c.cuerpo.escenario;
    assert.deepEqual([e.ritmo, e.retraso, e.fases['4'], e.fases['1'], e.proyectos.PY3, e.proyectos.PY1, e.predefinido], [80, 0, false, true, false, true, false]);
    const l = await E.pedir('GET', `${ruta}/escenarios`);
    assert.deepEqual(l.cuerpo.map((x: { id: string; nombre: string }) => x.nombre), ['Plan', 'Pesimista', 'Optimista', 'Sin CRM y lento']);
    const p = await E.pedir('PATCH', `${ruta}/escenarios/${e.id}`, { proyectos: { PY3: true }, retraso: 2 });
    assert.deepEqual([p.cuerpo.escenario.proyectos.PY3, p.cuerpo.escenario.retraso], [true, 2]);
    assert.equal((await E.pedir('PATCH', `${ruta}/escenarios/${e.id}`, { proyectos: { PY9: false } })).estado, 400);
    assert.equal((await E.pedir('DELETE', `${ruta}/escenarios/${e.id}`)).estado, 200);
    assert.equal((await E.pedir('GET', `${ruta}/escenarios/${e.id}`)).estado, 404);
  });
});
