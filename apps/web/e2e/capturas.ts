/**
 * Toma las capturas de pantalla de la documentación (docs/capturas) con la
 * aplicación real. Requiere la interfaz compilada.
 *
 *   npm run capturas -w @tecnificate/web
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { apiComo, CLAVE_DEMO, entrarComo, preparar } from './ayuda';

const DESTINO = resolve(dirname(fileURLToPath(import.meta.url)), '../../../docs/capturas');
await mkdir(DESTINO, { recursive: true });
const E = await preparar();
try {
  /* Algo de historia para que se vea vivo: una medición y un avance */
  const analista = await apiComo(E.srv, 'analista@tecnificate.demo', CLAVE_DEMO);
  const [t] = (await analista<{ id: string }[]>('GET', '/tableros')).datos;
  await analista('POST', `/tableros/${t!.id}/mediciones`, { indicadorId: 'F1', mes: 1, valor: 74, nota: 'Registro de horas de diciembre' });
  await analista('PATCH', `/tableros/${t!.id}/acciones/I-02`, { avanceReal: 60 });

  const escritorio = { viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, colorScheme: 'light' as const };
  const p = await E.pagina(escritorio);
  await p.goto('/entrar');
  await p.screenshot({ path: join(DESTINO, '01-entrada.png') });
  await entrarComo(p, 'gerente');
  await p.goto(`/t/${t!.id}/resumen?mes=12&esc=pes`);
  await p.getByText('Mes 12', { exact: true }).waitFor();
  await p.screenshot({ path: join(DESTINO, '02-resumen-pesimista-mes-12.png') });
  await p.goto(`/t/${t!.id}/scorecard?mes=6&k=F1`);
  await p.getByRole('heading', { name: 'Scorecard BSC', level: 1 }).waitFor();
  await p.screenshot({ path: join(DESTINO, '03-scorecard.png') });
  await p.goto(`/t/${t!.id}/portafolio?mes=10`);
  await p.getByRole('button', { name: 'Simular' }).click();
  await p.getByRole('slider', { name: 'Retraso de inicio' }).fill('4');
  await p.screenshot({ path: join(DESTINO, '04-simulador.png') });
  await p.goto(`/t/${t!.id}/historial`);
  await p.locator('.hist article').first().getByRole('button', { name: /Ver detalle/ }).click();
  await p.screenshot({ path: join(DESTINO, '05-historial.png') });

  const oscuro = await E.pagina({ ...escritorio, colorScheme: 'dark' });
  await entrarComo(oscuro, 'cio');
  await oscuro.goto(`/t/${t!.id}/madurez?mes=18`);
  await oscuro.getByRole('heading', { name: 'Madurez digital', level: 1 }).waitFor();
  await oscuro.screenshot({ path: join(DESTINO, '06-madurez-oscuro.png') });

  /* Importación desde Excel: la vista previa con un error y un aviso */
  const ExcelJS = createRequire(join(import.meta.dirname, '../../api/package.json'))('exceljs') as typeof import('exceljs');
  const plantilla = await fetch(`${E.srv.url}/api/v1/tableros/${t!.id}/plantilla.xlsx`, { headers: { cookie: (await p.context().cookies()).map((c) => `${c.name}=${c.value}`).join('; ') } });
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await plantilla.arrayBuffer());
  const med = wb.getWorksheet('Mediciones')!;
  med.getRow(3).values = ['F1', 2, '72,0', 'Registro de horas de enero'];
  med.getRow(4).values = ['C1', 2, 18.5, 'Informe de cartera'];
  med.getRow(5).values = ['P9', 2, 3, ''];
  wb.getWorksheet('Acciones')!.getCell('F4').value = 30;
  wb.getWorksheet('Acciones')!.getCell('E5').value = 12;
  const archivo = join(tmpdir(), 'captura-importacion.xlsx');
  await writeFile(archivo, Buffer.from(await wb.xlsx.writeBuffer()));
  await p.goto(`/t/${t!.id}/datos`);
  await p.getByLabel('Archivo de Excel').setInputFiles(archivo);
  await p.getByText('Corrija estas filas').waitFor();
  await p.locator('.importacion').scrollIntoViewIfNeeded();
  await p.locator('section', { has: p.getByRole('heading', { name: 'Importar mediciones y avances desde Excel' }) }).screenshot({ path: join(DESTINO, '08-importar-excel.png') });

  const movil = await E.pagina({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await entrarComo(movil, 'analista');
  await movil.goto(`/t/${t!.id}/resumen?mes=6`);
  await movil.getByText('Mes 6', { exact: true }).waitFor();
  await movil.screenshot({ path: join(DESTINO, '07-telefono.png') });
  console.log(`Capturas en ${DESTINO}`);
  if (E.errores.length) console.log('Errores en la consola:', E.errores);
} finally {
  await E.cerrar();
}
