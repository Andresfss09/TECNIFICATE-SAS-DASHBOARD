/**
 * Informe en PDF. El contenido se prueba en el modelo (los números deben ser los del
 * motor); del PDF se prueba que sea un documento válido, con sus páginas y metadatos.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { calcular, conteo, nf, nuevoEscenario } from '@tecnificate/engine';
import { obtenerEstadoCompletoSgia, verificarCadenaBitacora } from '../src/repos/sgia.js';
import { modeloInforme } from '../src/reportes/modelo.js';
import { dibujarInforme } from '../src/reportes/pdf.js';
import { AHORA, casoFijo, entorno, type Entorno } from './ayuda.js';

let E: Entorno;
let ruta: string;
before(async () => {
  E = await entorno();
  ruta = (await E.nuevoTablero(casoFijo(), 'Informe de prueba')).ruta;
  await E.pedirComo('analista')('POST', `${ruta}/mediciones`, { indicadorId: 'F1', mes: 0, valor: 78, nota: 'Registro de horas' });
});
after(() => E.cerrar());

const pdf = (consulta = '', cabeceras: Record<string, string> = E.auth) => E.app.inject({ method: 'GET', url: `${ruta}/informe.pdf${consulta}`, headers: cabeceras });
const paginas = (b: Buffer) => (b.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;
const info = { id: 'x', nombre: 'T', descripcion: '', revision: 4, creadoEn: '', actualizadoEn: '' };

describe('Modelo del informe', () => {
  it('los datos clave son los del motor para el mes y el escenario pedidos', () => {
    const t = casoFijo();
    const esc = nuevoEscenario('pes');
    const m = modeloInforme({ info, tablero: t, escenario: esc, simulado: false, mes: 12, ciclo: 3, ahora: AHORA, autor: { nombre: 'Ana', rol: 'gerente' }, historial: [] });
    const R = calcular(t, esc, { ahora: AHORA });
    assert.equal(m.datos[0]!.valor, `${nf(R.madurez[12]!.general, 2)} / 5`);
    assert.equal(m.datos[1]!.valor, `${R.bsc[12]!.total} / 400`);
    assert.equal(m.datos[2]!.valor, `${conteo(t, R, 12).ok} / 14`);
    assert.equal(m.corte.titulo, 'Mes 12 · noviembre de 2027 · Proyección');
    assert.equal(m.escenario.nombre, 'Pesimista');
    assert.deepEqual(m.series.xs, [0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36]);
    assert.equal(m.generado.rol, 'Gerente');
    assert.match(m.lede, /^En el mes 12 \(noviembre de 2027\) la madurez llegaría a /);
  });

  it('frente al plan muestra la diferencia; con el plan, no', () => {
    const t = casoFijo();
    const pes = modeloInforme({ info, tablero: t, escenario: nuevoEscenario('pes'), simulado: false, mes: 12, ciclo: 1, ahora: AHORA, autor: { nombre: 'A', rol: null }, historial: [] });
    assert.match(pes.datos[0]!.delta, /^−\d,\d\d frente al plan$/);
    assert.equal(pes.datos[0]!.deltaSigno, -1);
    const plan = modeloInforme({ info, tablero: t, escenario: nuevoEscenario('plan'), simulado: false, mes: 12, ciclo: 1, ahora: AHORA, autor: { nombre: 'A', rol: null }, historial: [] });
    assert.ok(plan.datos.every((d) => d.delta === ''));
  });

  it('describe los ajustes del simulador en la portada', () => {
    const t = casoFijo();
    const esc = { ...nuevoEscenario('plan'), retraso: 4, fases: { 1: true, 2: true, 3: true, 4: false }, proyectos: { PY1: true, PY2: true, PY3: false } };
    const m = modeloInforme({ info, tablero: { ...t, parametros: { ...t.parametros, exigenciaMetas: 120 } }, tableroGuardado: t, escenario: esc, nombreEscenario: 'Plan', simulado: true, mes: 10, ciclo: 1, ahora: AHORA, autor: { nombre: 'A', rol: null }, historial: [] });
    assert.equal(m.escenario.nombre, 'Simulación sobre Plan');
    assert.deepEqual(m.escenario.parametros.slice(1), ['retraso 4 meses', 'efectividad 100 %', 'sobrecosto 0 %', 'sin financiar la fase 4', 'sin CRM', 'exigencia de las metas 120 %']);
  });

  it('el PDF del modelo es un documento válido con varias páginas', async () => {
    const m = modeloInforme({ info, tablero: casoFijo(), escenario: nuevoEscenario('plan'), simulado: false, mes: 6, ciclo: 1, ahora: AHORA, autor: { nombre: 'A', rol: 'cio' }, historial: [] });
    const b = await dibujarInforme(m, { comprimir: false });
    assert.equal(b.subarray(0, 5).toString(), '%PDF-');
    assert.match(b.subarray(-8).toString(), /%%EOF/);
    assert.ok(paginas(b) >= 4, `${paginas(b)} páginas`);
    /* Metadatos del documento (título, autor, tema); pdfkit los guarda como objetos aparte */
    assert.match(b.toString('latin1'), /\/Title \d+ 0 R\n\/Author \d+ 0 R\n\/Subject \d+ 0 R/);
  });
});

describe('Ruta del informe', () => {
  it('descarga el PDF del corte con un nombre de archivo claro', async () => {
    const r = await pdf('?mes=12&escenario=pes&ciclo=3');
    assert.equal(r.statusCode, 200);
    assert.equal(r.headers['content-type'], 'application/pdf');
    assert.equal(r.headers['content-disposition'], 'attachment; filename="informe-informe-de-prueba-mes-12.pdf"');
    assert.equal(r.rawPayload.subarray(0, 5).toString(), '%PDF-');
    assert.ok(paginas(r.rawPayload) >= 4);
    assert.ok(r.rawPayload.length > 20_000 && r.rawPayload.length < 2_000_000, `${r.rawPayload.length} bytes`);
  });

  it('acepta los ajustes del simulador y un escenario guardado', async () => {
    const esc = await E.pedir('POST', `${ruta}/escenarios`, { nombre: 'Austero', sobrecosto: 10 });
    const r = await pdf(`?escenario=${esc.cuerpo.escenario.id}&retraso=2&sinFases=3,4&sinProyectos=PY3&exigencia=110`);
    assert.equal(r.statusCode, 200);
  });

  it('rechaza ajustes mal escritos o proyectos que no existen', async () => {
    assert.equal((await pdf('?sinFases=5')).statusCode, 400);
    assert.equal((await pdf('?ritmo=900')).statusCode, 400);
    const r = await pdf('?sinProyectos=PY9');
    assert.equal(r.statusCode, 400);
    assert.match(r.json().error.mensaje, /PY9 no existe/);
    assert.equal((await pdf('?escenario=no-existe')).statusCode, 400);
    assert.equal((await pdf('?escenario=1b4e28ba-2fa1-11d2-883f-0016d3cca427')).statusCode, 404);
  });

  it('lo puede descargar cualquier rol con sesión; sin sesión, no', async () => {
    assert.equal((await pdf('', { authorization: `Bearer ${E.usuarios.analista.token}` })).statusCode, 200);
    assert.equal((await pdf('', {})).statusCode, 401);
  });

  it('generar el informe no cambia el tablero ni deja entradas en el historial de cambios', async () => {
    const antes = await E.pedir('GET', `${ruta}/historial`);
    await pdf('?mes=3');
    const despues = await E.pedir('GET', `${ruta}/historial`);
    assert.equal(despues.cuerpo.entradas.length, antes.cuerpo.entradas.length);
  });

  it('incrusta el logotipo oficial PNG y consolida el Evaluador IA OCDE y la operación SGIA', async () => {
    const [sgia, cadenaSgia] = await Promise.all([obtenerEstadoCompletoSgia(E.db), verificarCadenaBitacora(E.db)]);
    const m = modeloInforme({
      info,
      tablero: casoFijo(),
      escenario: nuevoEscenario('plan'),
      simulado: false,
      mes: 0,
      ciclo: 1,
      ahora: AHORA,
      autor: { nombre: 'CIO Demo', rol: 'cio' },
      historial: [],
      sgia,
      cadenaSgia,
    });
    assert.ok(m.sgia);
    assert.equal(m.sgia.sistemas.length, 4);
    assert.equal(m.sgia.cadena.valida, true);
    const buf = await dibujarInforme(m, { comprimir: false });
    assert.match(buf.toString('latin1'), /\/Subtype \/Image/);
    assert.ok(paginas(buf) >= 7, `Esperaba al menos 7 páginas con módulos SGIA y tuvo ${paginas(buf)}`);
  });
});
