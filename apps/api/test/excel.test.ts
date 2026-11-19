/** Plantilla e importación desde Excel. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, before, describe, it } from 'node:test';
import { zipSync } from 'fflate';
import { numeroCelda, valorCelda } from '../src/servicios/excel.js';
import { casoFijo, entorno, type Entorno } from './ayuda.js';

const ExcelJS = createRequire(import.meta.url)('exceljs') as typeof import('exceljs');

let E: Entorno;
let ruta: string;
before(async () => {
  E = await entorno();
  ruta = (await E.nuevoTablero(casoFijo(), 'Excel')).ruta;
  await E.pedir('POST', `${ruta}/mediciones`, { indicadorId: 'C1', mes: 1, valor: 19, nota: 'CRM' });
});
after(() => E.cerrar());

async function plantilla(): Promise<import('exceljs').Workbook> {
  const r = await E.app.inject({ method: 'GET', url: `${ruta}/plantilla.xlsx`, headers: E.auth });
  assert.equal(r.statusCode, 200, r.body);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(r.rawPayload as unknown as ArrayBuffer);
  return wb;
}
const base64 = async (wb: import('exceljs').Workbook) => Buffer.from(await wb.xlsx.writeBuffer()).toString('base64');
const importar = (archivo: string, confirmar = false, como = E.pedir, cabeceras?: Record<string, string>) => como('POST', `${ruta}/importar-excel`, { archivo, confirmar }, cabeceras);

describe('Plantilla', () => {
  it('trae instrucciones, mediciones actuales, acciones y la lista de indicadores', async () => {
    const r = await E.app.inject({ method: 'GET', url: `${ruta}/plantilla.xlsx`, headers: E.auth });
    assert.equal(r.headers['content-type'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    assert.equal(r.headers['content-disposition'], 'attachment; filename="plantilla-excel.xlsx"');
    const wb = await plantilla();
    assert.deepEqual(wb.worksheets.map((w) => w.name), ['Instrucciones', 'Mediciones', 'Acciones', 'Indicadores']);
    const med = wb.getWorksheet('Mediciones')!;
    assert.deepEqual((med.getRow(1).values as unknown[]).slice(1), ['Indicador', 'Mes', 'Valor', 'Nota']);
    assert.deepEqual((med.getRow(2).values as unknown[]).slice(1), ['C1', 1, 19, 'CRM']);
    assert.equal(med.getCell('A3').dataValidation.type, 'list', 'el indicador se elige de una lista');
    assert.equal(med.getCell('B3').dataValidation.type, 'whole');
    const acc = wb.getWorksheet('Acciones')!;
    assert.equal(acc.rowCount, 14, '13 acciones más el encabezado');
    const ind = wb.getWorksheet('Indicadores')!;
    const codigos = (ind.getColumn(1).values as unknown[]).slice(2);
    assert.ok(!codigos.includes('F2'), 'F2 se calcula: no aparece en la lista');
    assert.equal(codigos.length, 13);
  });

  it('la puede descargar cualquier rol con sesión', async () => {
    const r = await E.app.inject({ method: 'GET', url: `${ruta}/plantilla.xlsx`, headers: { authorization: `Bearer ${E.usuarios.analista.token}` } });
    assert.equal(r.statusCode, 200);
  });
});

describe('Importar', () => {
  it('la vista previa dice qué es nuevo, qué se actualiza y qué queda igual, sin guardar nada', async () => {
    const wb = await plantilla();
    const med = wb.getWorksheet('Mediciones')!;
    med.addRow(['F1', 1, 76.5, 'Horas de diciembre']);
    med.addRow(['p3', '2', '45,5', '']);
    med.getCell('C2').value = 18;
    wb.getWorksheet('Acciones')!.getCell('F3').value = 40;
    const r = await importar(await base64(wb));
    assert.equal(r.estado, 200, r.texto);
    assert.equal(r.cuerpo.aplicado, false);
    assert.deepEqual(r.cuerpo.resumen, { medicionesNuevas: 2, medicionesActualizadas: 1, accionesActualizadas: 1, sinCambio: 0, errores: 0, avisos: 0 });
    assert.deepEqual(
      r.cuerpo.mediciones.map((m: { indicadorId: string; mes: number; valor: number; tipo: string }) => [m.indicadorId, m.mes, m.valor, m.tipo]),
      [['C1', 1, 18, 'actualiza'], ['F1', 1, 76.5, 'nueva'], ['P3', 2, 45.5, 'nueva']],
    );
    assert.equal((await E.pedir('GET', `${ruta}/mediciones`)).cuerpo.length, 1, 'no guardó nada');
  });

  it('confirmar aplica todo en una sola transacción, con una entrada en el historial', async () => {
    const wb = await plantilla();
    wb.getWorksheet('Mediciones')!.addRow(['A1', 2, 22, 'Encuesta interna']);
    wb.getWorksheet('Acciones')!.getCell('F2').value = 55;
    const antes = (await E.pedir('GET', ruta)).cuerpo.info.revision;
    const r = await importar(await base64(wb), true, E.pedirComo('analista'));
    assert.equal(r.estado, 200, r.texto);
    assert.equal(r.cuerpo.aplicado, true);
    assert.equal(r.cuerpo.revision, antes + 1);
    const t = (await E.pedir('GET', ruta)).cuerpo.tablero;
    assert.ok(t.mediciones.some((m: { indicadorId: string; mes: number; valor: number }) => m.indicadorId === 'A1' && m.mes === 2 && m.valor === 22));
    assert.equal(t.acciones.find((a: { id: string }) => a.id === 'I-01').avanceReal, 55);
    const h = (await E.pedir('GET', `${ruta}/historial?limite=1`)).cuerpo.entradas[0];
    assert.equal(h.usuario.rol, 'analista');
    assert.equal(h.operacion, 'POST /tableros/:tableroId/importar-excel');
    assert.match(h.resumen, /^Importa mediciones y avances desde un libro de Excel: 2 cambios/);
  });

  it('con errores no guarda nada y dice hoja, fila, columna y motivo', async () => {
    const wb = await plantilla();
    const med = wb.getWorksheet('Mediciones')!;
    /* Como las escribiría una persona: justo debajo de las mediciones que ya hay */
    [['Z9', 1, 3], ['F2', 1, 1.2], ['F1', 40, 3], ['F1', 3, 'mucho'], ['F3', 4, 10], ['F3', 4, 11]].forEach((v, i) => {
      med.getRow(3 + i).values = v;
    });
    wb.getWorksheet('Acciones')!.getCell('F4').value = 140;
    const archivo = await base64(wb);
    const previa = await importar(archivo);
    assert.equal(previa.estado, 200);
    const msgs = previa.cuerpo.errores.map((e: { hoja: string; fila: number; columna: string; mensaje: string }) => `${e.hoja}!${e.columna}${e.fila} ${e.mensaje}`);
    assert.deepEqual(msgs, [
      'Mediciones!A3 El indicador Z9 no existe en este tablero.',
      'Mediciones!A4 F2 se calcula con el portafolio: no admite mediciones.',
      'Mediciones!B5 El mes debe ser un número entero de 0 a 36.',
      'Mediciones!C6 «mucho» no es un número.',
      'Mediciones!B8 Repite el indicador F3 en el mes 4 (ya está en la fila 7).',
      'Acciones!F4 El avance real debe ser un número de 0 a 100.',
    ]);
    const antes = (await E.pedir('GET', ruta)).cuerpo.info.revision;
    const r = await importar(archivo, true);
    assert.equal(r.estado, 400);
    assert.match(r.cuerpo.error.mensaje, /6 errores: no se guardó nada/);
    assert.equal(r.cuerpo.error.detalles[0].campo, 'Mediciones!A3');
    assert.equal((await E.pedir('GET', ruta)).cuerpo.info.revision, antes);
  });

  it('avisa e ignora los cambios en las columnas de consulta (fechas de las acciones)', async () => {
    const wb = await plantilla();
    wb.getWorksheet('Acciones')!.getCell('E2').value = 30;
    const r = await importar(await base64(wb));
    assert.deepEqual(r.cuerpo.avisos.map((a: { mensaje: string }) => a.mensaje), ['Se ignora el cambio del fin de I-01: se ajusta en la aplicación (gerente o CIO).']);
    assert.equal(r.cuerpo.errores.length, 0);
  });

  it('si no hay nada que cambiar, no toca el tablero ni el historial', async () => {
    const antes = (await E.pedir('GET', ruta)).cuerpo.info.revision;
    const r = await importar(await base64(await plantilla()), true);
    assert.equal(r.cuerpo.aplicado, false);
    assert.equal(r.cuerpo.revision, antes);
  });

  it('respeta la revisión: con una vieja en If-Match responde 412', async () => {
    const wb = await plantilla();
    wb.getWorksheet('Mediciones')!.addRow(['C2', 3, 4]);
    const r = await importar(await base64(wb), true, E.pedir, { 'if-match': '"1"' });
    assert.equal(r.estado, 412);
  });

  it('rechaza lo que no es un Excel, un libro sin las hojas y las bombas zip', async () => {
    assert.equal((await importar(Buffer.from('hola, esto no es un excel').toString('base64'))).estado, 400);
    const otro = new ExcelJS.Workbook();
    otro.addWorksheet('Ventas').addRow(['x']);
    const sinHojas = await importar(await base64(otro));
    assert.equal(sinHojas.estado, 400);
    assert.match(sinHojas.cuerpo.error.mensaje, /no tiene las hojas Mediciones ni Acciones/);
    /* 60 MB de ceros comprimidos en unos pocos kilobytes */
    const bomba = zipSync({ 'xl/worksheets/sheet1.xml': new Uint8Array(60 * 1024 * 1024) }, { level: 9 });
    assert.ok(bomba.length < 200_000);
    const r = await importar(Buffer.from(bomba).toString('base64'));
    assert.equal(r.estado, 400);
    assert.match(r.cuerpo.error.mensaje, /demasiado grande por dentro/);
  });

  it('sin sesión no se puede importar', async () => {
    const r = await E.sinSesion('POST', `${ruta}/importar-excel`, { archivo: 'AAAAAAAAAAAA', confirmar: false });
    assert.equal(r.estado, 401);
  });
});

describe('Lectura de celdas', () => {
  it('entiende números escritos a la colombiana y celdas con fórmula o formato', () => {
    assert.equal(numeroCelda('70,5'), 70.5);
    assert.equal(numeroCelda('1.234,5'), 1234.5);
    assert.equal(numeroCelda('12 %'), 12);
    assert.equal(numeroCelda('-3'), -3);
    assert.equal(numeroCelda('doce'), null);
    assert.equal(valorCelda({ formula: 'A1*2', result: 8 }), 8);
    assert.equal(valorCelda({ richText: [{ text: 'F' }, { text: '1' }] }), 'F1');
    assert.equal(valorCelda('   '), null);
    assert.equal(valorCelda({ error: '#N/A' }), null);
  });
});
