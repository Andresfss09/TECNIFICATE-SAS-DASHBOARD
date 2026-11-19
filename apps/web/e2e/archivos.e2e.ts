/**
 * Informe PDF e importación desde Excel, como los usaría una persona: descargar la
 * plantilla, llenarla en Excel, subirla, revisar la vista previa y aplicar.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { abrir, aviso, entrarComo, preparar, type Escenario } from './ayuda';

/* exceljs está instalado para la API; aquí hace de "Excel" para llenar la plantilla */
const ExcelJS = createRequire(join(import.meta.dirname, '../../api/package.json'))('exceljs') as typeof import('exceljs');

let E: Escenario;
before(async () => {
  E = await preparar();
});
after(() => E.cerrar());

describe('Informe PDF', () => {
  it('descarga el informe del corte que se está viendo, con la simulación', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'gerente');
    await p.getByRole('slider', { name: 'Mes de corte del plan' }).fill('9');
    await p.getByRole('button', { name: 'Simular' }).click();
    await p.getByRole('slider', { name: 'Retraso de inicio' }).fill('3');
    const enlace = p.getByRole('link', { name: 'Informe PDF' });
    assert.match((await enlace.getAttribute('href'))!, /informe\.pdf\?mes=9&retraso=3$/);
    const [descarga] = await Promise.all([p.waitForEvent('download'), enlace.click()]);
    assert.match(descarga.suggestedFilename(), /^informe-.*-mes-9\.pdf$/);
    const ruta = join(tmpdir(), `informe-${Date.now()}.pdf`);
    await descarga.saveAs(ruta);
    const b = await readFile(ruta);
    assert.equal(b.subarray(0, 5).toString(), '%PDF-');
    assert.ok(b.length > 20_000);
  });
});

describe('Importar desde Excel', () => {
  it('el analista llena la plantilla, ve la vista previa con errores, corrige y aplica', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'analista');
    await abrir(p, 'Datos', 'Datos y método');
    const [descarga] = await Promise.all([p.waitForEvent('download'), p.getByRole('link', { name: 'Descargar plantilla (.xlsx)' }).click()]);
    const plantilla = join(tmpdir(), `plantilla-${Date.now()}.xlsx`);
    await descarga.saveAs(plantilla);

    /* "En Excel": dos mediciones, una con un error, y el avance de una acción */
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(plantilla);
    const med = wb.getWorksheet('Mediciones')!;
    med.getRow(2).values = ['F1', 2, '73,5', 'Registro de horas de enero'];
    med.getRow(3).values = ['C9', 2, 15, ''];
    wb.getWorksheet('Acciones')!.getCell('F3').value = 45;
    const conError = join(tmpdir(), `con-error-${Date.now()}.xlsx`);
    await wb.xlsx.writeFile(conError);

    await p.getByLabel('Archivo de Excel').setInputFiles(conError);
    await p.getByText('El indicador C9 no existe en este tablero.').waitFor();
    assert.equal(await p.getByRole('button', { name: /^Aplicar/ }).isDisabled(), true, 'con errores no se puede aplicar');

    med.getRow(3).values = ['C2', 2, 15, ''];
    const corregido = join(tmpdir(), `corregido-${Date.now()}.xlsx`);
    await wb.xlsx.writeFile(corregido);
    await p.getByLabel('Archivo de Excel').setInputFiles(corregido);
    await p.getByText('Lo que se va a guardar').waitFor();
    assert.match(await p.locator('.importacion').innerText(), /F1, mes 2: 73,5 · Registro de horas de enero[\s\S]*C2, mes 2: 15[\s\S]*I-02: avance real sin reportar → 45 %/);
    await p.getByRole('button', { name: 'Aplicar 3 cambios' }).click();
    await aviso(p, /Se importaron 3 cambios/);
    await p.getByText(/Aplicado · revisión \d+/).waitFor();
    /* Las mediciones ya están en la tabla del tablero y el cambio quedó en el historial */
    await p.getByRole('cell', { name: 'Registro de horas de enero' }).waitFor();
    await abrir(p, 'Historial', 'Historial de cambios');
    assert.match(await p.locator('.hist article').first().innerText(), /Importa mediciones y avances desde un libro de Excel: 3 cambios[\s\S]*Analista de demostración/);
  });

  it('no hay errores en la consola del navegador', () => {
    assert.deepEqual(E.errores, []);
  });
});
