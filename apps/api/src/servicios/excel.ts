/**
 * Excel: la plantilla para registrar mediciones y avances fuera de la aplicación, y
 * la lectura del libro lleno.
 *
 * Muchas áreas ya llevan sus datos en Excel. En lugar de pedirles que los copien uno
 * por uno, descargan la plantilla (con listas desplegables y los datos actuales), la
 * llenan y la suben. La API revisa cada fila, muestra qué va a cambiar y solo aplica
 * si no hay errores, todo en una transacción que queda en el historial.
 */
import { createRequire } from 'node:module';
import { unzipSync } from 'fflate';
import { fecha, formatoIndicador, REFERENCIA, type Tablero } from '@tecnificate/engine';
import { invalido } from '../errores.js';
import type { MedicionGuardada } from '../repos/edicion.js';
import { cargarLogoAstronauta } from '../reportes/logo.js';

/* exceljs es un módulo CommonJS: se carga con require para conservar sus tipos */
const ExcelJS = createRequire(import.meta.url)('exceljs') as typeof import('exceljs');

export const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Límites contra archivos maliciosos: un .xlsx es un zip y podría inflarse a gigas. */
export const LIMITES = { descomprimido: 40 * 1024 * 1024, archivos: 300, filas: 5000 };

const MARINO = 'FF0B1524';
const AZUL = 'FF2563EB';
const TINTA = 'FF0F172A';
const BLANCO = 'FFFFFFFF';
const CEBRA = 'FFF8FAFC';
const BORDE = 'FFCBD5E1';
const GRIS = 'FF475569';
const BORDE_SUAVE = {
  top: { style: 'thin' as const, color: { argb: BORDE } },
  bottom: { style: 'thin' as const, color: { argb: BORDE } },
  left: { style: 'thin' as const, color: { argb: BORDE } },
  right: { style: 'thin' as const, color: { argb: BORDE } },
};

const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9%]+/g, ' ')
    .trim();

/* ---------- Plantilla ---------- */

export async function crearPlantilla(o: { nombre: string; revision: number; tablero: Tablero; mediciones: MedicionGuardada[]; generado: string }): Promise<Buffer> {
  const t = o.tablero;
  const H = t.meta.horizonte;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'TECNIFICATE S.A.S. · Consola Ejecutiva CIO';
  wb.company = 'TECNIFICATE S.A.S. (NIT 901.345.782-4)';
  wb.created = new Date();
  const medibles = t.indicadores.filter((k) => k.calculo !== 'bc');
  const logo = cargarLogoAstronauta();

  const encabezado = (ws: import('exceljs').Worksheet) => {
    const fila = ws.getRow(1);
    fila.font = { bold: true, size: 10, color: { argb: BLANCO } };
    fila.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MARINO } };
    fila.alignment = { vertical: 'middle' };
    fila.height = 24;
    fila.eachCell((cell) => {
      cell.border = { bottom: { style: 'medium', color: { argb: AZUL } } };
    });
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  };

  /* Instrucciones (portada corporativa con logotipo oficial) */
  const ins = wb.addWorksheet('Instrucciones', { properties: { tabColor: { argb: MARINO } } });
  ins.views = [{ showGridLines: false }];
  ins.pageSetup = { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 1 };
  ins.getColumn(1).width = 11;
  ins.getColumn(2).width = 28;
  ins.getColumn(3).width = 66;
  ins.getColumn(4).width = 18;

  for (const r of [1, 2, 3]) {
    ins.getRow(r).height = r === 2 ? 22 : 20;
    for (let c = 1; c <= 4; c++) {
      const cell = ins.getCell(r, c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MARINO } };
      if (r === 3) cell.border = { bottom: { style: 'thick', color: { argb: AZUL } } };
    }
  }
  ins.mergeCells('B1:D1');
  ins.getCell('B1').value = 'TECNIFÍCATE S.A.S. · GOBIERNO DE TI, DATOS E IA';
  ins.getCell('B1').font = { bold: true, size: 9, color: { argb: 'FF93C5FD' } };
  ins.getCell('B1').alignment = { vertical: 'bottom' };

  ins.mergeCells('B2:D2');
  ins.getCell('B2').value = 'Plantilla oficial de mediciones BSC y avances del plan de acción';
  ins.getCell('B2').font = { bold: true, size: 15, color: { argb: BLANCO } };
  ins.getCell('B2').alignment = { vertical: 'middle' };

  ins.mergeCells('B3:D3');
  ins.getCell('B3').value = 'Technology for all · NIT 901.345.782-4 · ISO/IEC 38500 · Balanced Scorecard';
  ins.getCell('B3').font = { size: 9, color: { argb: 'FF94A3B8' } };
  ins.getCell('B3').alignment = { vertical: 'top' };

  if (logo) {
    const imgId = wb.addImage({ buffer: logo as never, extension: 'png' });
    ins.addImage(imgId, {
      tl: { col: 0.2, row: 0.2 },
      ext: { width: 52, height: 52 },
    });
  }

  const metaFilas: [string, string][] = [
    ['Tablero de referencia', `${o.nombre} (revisión ${o.revision})`],
    ['Fecha de generación', o.generado],
    ['Horizonte configurado', `Mes 0 (${fecha(t.meta.inicio, 0, true)}) a Mes ${H}`],
    ['Trazabilidad', 'Cada importación validada se registra en el historial inmutable con su autor y rol.'],
  ];
  ins.getRow(4).height = 10;
  metaFilas.forEach(([clave, valor], idx) => {
    const filaIdx = 5 + idx;
    ins.getRow(filaIdx).height = 20;
    const cClave = ins.getCell(filaIdx, 1);
    ins.mergeCells(filaIdx, 1, filaIdx, 2);
    cClave.value = clave;
    cClave.font = { bold: true, size: 9.5, color: { argb: GRIS } };
    cClave.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CEBRA } };
    cClave.border = BORDE_SUAVE;
    cClave.alignment = { vertical: 'middle' };

    ins.mergeCells(filaIdx, 3, filaIdx, 4);
    const cVal = ins.getCell(filaIdx, 3);
    cVal.value = valor;
    cVal.font = { size: 9.5, color: { argb: TINTA } };
    cVal.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BLANCO } };
    cVal.border = BORDE_SUAVE;
    cVal.alignment = { vertical: 'middle' };
    ins.getCell(filaIdx, 2).border = BORDE_SUAVE;
    ins.getCell(filaIdx, 4).border = BORDE_SUAVE;
  });

  ins.getRow(9).height = 12;
  ins.mergeCells('A10:D10');
  ins.getCell('A10').value = 'INSTRUCCIONES DE DILIGENCIAMIENTO';
  ins.getCell('A10').font = { bold: true, size: 11, color: { argb: MARINO } };
  ins.getRow(10).height = 22;

  const pasos: [string, string][] = [
    ['Paso 1', 'En la hoja «Mediciones», agregue o actualice una fila por medición: seleccione el indicador en la columna A, escriba el mes en B, el valor numérico en C y una nota de sustento en D.'],
    ['Paso 2', `El mes válido va de 0 a ${H} (mes 0 = ${fecha(t.meta.inicio, 0, true)}). Los valores decimales aceptan punto o coma.`],
    ['Paso 3', 'Si ya existe una medición para el mismo indicador y mes, el sistema la actualiza; las filas sin cambios se conservan intactas.'],
    ['Paso 4', 'En la hoja «Acciones», diligencie únicamente la columna «Avance real (%)» (de 0 a 100). Las celdas vacías mantienen el avance actual.'],
    ['Paso 5', 'Guarde el libro (.xlsx) y súbalo en Datos y método → «Subir el Excel lleno…». Verá una vista previa exacta antes de confirmar en PostgreSQL.'],
  ];
  pasos.forEach(([etiqueta, detalle], idx) => {
    const filaIdx = 11 + idx;
    ins.getRow(filaIdx).height = 28;
    const c1 = ins.getCell(filaIdx, 1);
    c1.value = etiqueta;
    c1.font = { bold: true, size: 9.5, color: { argb: AZUL } };
    c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? CEBRA : BLANCO } };
    c1.border = BORDE_SUAVE;
    c1.alignment = { vertical: 'middle', horizontal: 'center' };

    ins.mergeCells(filaIdx, 2, filaIdx, 4);
    const c2 = ins.getCell(filaIdx, 2);
    c2.value = detalle;
    c2.font = { size: 9.5, color: { argb: TINTA } };
    c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? CEBRA : BLANCO } };
    c2.alignment = { wrapText: true, vertical: 'middle' };
    for (let c = 2; c <= 4; c++) ins.getCell(filaIdx, c).border = BORDE_SUAVE;
  });

  ins.getRow(16).height = 10;
  ins.mergeCells('A17:D17');
  ins.getRow(17).height = 34;
  ins.getCell('A17').value =
    'Control de integridad: las columnas grises de la hoja «Acciones» son informativas (fechas y fase se gobiernan desde la plataforma por rol). Cualquier fila con error bloquea la carga completa para proteger la consistencia del tablero.';
  ins.getCell('A17').font = { bold: true, size: 9, color: { argb: 'FF92400E' } };
  for (let c = 1; c <= 4; c++) {
    const cell = ins.getCell(17, c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
    cell.border = BORDE_SUAVE;
  }
  ins.getCell('A17').alignment = { wrapText: true, vertical: 'middle' };

  /* Mediciones */
  const med = wb.addWorksheet('Mediciones', { properties: { tabColor: { argb: 'FF0F766E' } } });
  med.columns = [
    { header: 'Indicador', key: 'indicador', width: 14 },
    { header: 'Mes', key: 'mes', width: 10 },
    { header: 'Valor', key: 'valor', width: 14 },
    { header: 'Nota', key: 'nota', width: 64 },
  ];
  encabezado(med);
  for (const m of [...o.mediciones].sort((a, b) => a.indicadorId.localeCompare(b.indicadorId) || a.mes - b.mes)) {
    const row = med.addRow({ indicador: m.indicadorId, mes: m.mes, valor: m.valor, nota: m.nota });
    row.eachCell((cell) => {
      cell.border = BORDE_SUAVE;
      if (row.number % 2 === 0) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CEBRA } };
    });
  }
  const ultimaFila = Math.max(500, med.rowCount + 300);
  for (let f = 2; f <= ultimaFila; f++) {
    med.getCell(`A${f}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: [`Indicadores!$A$2:$A$${medibles.length + 1}`],
      showErrorMessage: true,
      errorTitle: 'Indicador',
      error: 'Elija un indicador de la lista (los que se calculan solos no admiten mediciones).',
    };
    med.getCell(`B${f}`).dataValidation = { type: 'whole', operator: 'between', allowBlank: true, formulae: [0, H], showErrorMessage: true, errorTitle: 'Mes', error: `El mes va de 0 a ${H}.` };
    med.getCell(`C${f}`).dataValidation = { type: 'decimal', operator: 'between', allowBlank: true, formulae: [-1e12, 1e12], showErrorMessage: true, errorTitle: 'Valor', error: 'Escriba un número.' };
  }

  /* Acciones */
  const acc = wb.addWorksheet('Acciones', { properties: { tabColor: { argb: 'FFB45309' } } });
  acc.columns = [
    { header: 'Código', key: 'codigo', width: 11 },
    { header: 'Acción', key: 'nombre', width: 60 },
    { header: 'Fase', key: 'fase', width: 8 },
    { header: 'Inicio (mes)', key: 'inicio', width: 14 },
    { header: 'Fin (mes)', key: 'fin', width: 12 },
    { header: 'Avance real (%)', key: 'avance', width: 18 },
  ];
  encabezado(acc);
  t.acciones.forEach((a, i) => {
    const fila = acc.addRow({ codigo: a.id, nombre: a.nombre, fase: a.fase, inicio: a.inicio, fin: a.fin, avance: a.avanceReal ?? undefined });
    for (const col of [2, 3, 4, 5]) fila.getCell(col).font = { color: { argb: GRIS } };
    fila.getCell(1).font = { bold: true, color: { argb: MARINO } };
    fila.getCell(6).font = { bold: true, color: { argb: AZUL } };
    fila.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      if (colNumber <= 6) {
        cell.border = BORDE_SUAVE;
        if (i % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CEBRA } };
      }
    });
    acc.getCell(`F${i + 2}`).dataValidation = { type: 'decimal', operator: 'between', allowBlank: true, formulae: [0, 100], showErrorMessage: true, errorTitle: 'Avance', error: 'El avance va de 0 a 100.' };
  });

  /* Indicadores (referencia para la lista desplegable) */
  const ind = wb.addWorksheet('Indicadores', { properties: { tabColor: { argb: GRIS } } });
  ind.columns = [
    { header: 'Código', key: 'codigo', width: 11 },
    { header: 'Perspectiva', key: 'perspectiva', width: 24 },
    { header: 'Objetivo', key: 'objetivo', width: 46 },
    { header: 'Indicador', key: 'indicador', width: 46 },
    { header: 'Unidad', key: 'unidad', width: 11 },
    { header: 'Línea base', key: 'base', width: 14 },
    { header: 'Meta', key: 'meta', width: 14 },
  ];
  encabezado(ind);
  medibles.forEach((k, i) => {
    const row = ind.addRow({ codigo: k.id, perspectiva: REFERENCIA.perspectivas[k.perspectiva], objetivo: k.objetivo, indicador: k.indicador, unidad: k.unidad, base: formatoIndicador(k, k.lineaBase), meta: formatoIndicador(k, k.meta) });
    row.getCell(1).font = { bold: true, color: { argb: MARINO } };
    row.eachCell((cell) => {
      cell.border = BORDE_SUAVE;
      if (i % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CEBRA } };
    });
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/* ---------- Lectura ---------- */

export interface ErrorFila {
  hoja: string;
  fila: number;
  columna: string;
  mensaje: string;
}

export interface FilaMedicion {
  fila: number;
  indicadorId: string;
  mes: number;
  valor: number;
  nota: string;
  tipo: 'nueva' | 'actualiza' | 'igual';
  antes: { valor: number; nota: string } | null;
}

export interface FilaAccion {
  fila: number;
  codigo: string;
  avanceReal: number;
  antes: number | null;
  tipo: 'actualiza' | 'igual';
}

export interface LecturaLibro {
  mediciones: FilaMedicion[];
  acciones: FilaAccion[];
  errores: ErrorFila[];
  avisos: ErrorFila[];
}

/** Revisa el zip sin descomprimirlo: tamaño total declarado y cantidad de archivos. */
export function revisarZip(datos: Uint8Array): void {
  let total = 0;
  let archivos = 0;
  try {
    unzipSync(datos, {
      filter: (f) => {
        archivos += 1;
        total += f.originalSize;
        return false;
      },
    });
  } catch {
    throw invalido('El archivo no es un libro de Excel (.xlsx). Descargue la plantilla y súbala con el mismo formato.', [{ campo: 'archivo', mensaje: 'Formato no reconocido.' }]);
  }
  if (archivos === 0) throw invalido('El archivo está vacío o no es un libro de Excel (.xlsx).', [{ campo: 'archivo', mensaje: 'Formato no reconocido.' }]);
  if (total > LIMITES.descomprimido || archivos > LIMITES.archivos) {
    throw invalido('El archivo es demasiado grande por dentro para una plantilla de mediciones. Use la plantilla del tablero.', [{ campo: 'archivo', mensaje: 'Contenido descomprimido demasiado grande.' }]);
  }
}

type Valor = string | number | boolean | Date | null;

/** Valor de una celda de exceljs, venga escrito, de una fórmula, con formato o como enlace. */
export function valorCelda(v: unknown): Valor {
  if (v == null) return null;
  if (typeof v === 'string') return v.trim() === '' ? null : v.trim();
  if (typeof v === 'number' || typeof v === 'boolean' || v instanceof Date) return v;
  if (typeof v === 'object') {
    const o = v as { result?: unknown; richText?: { text: string }[]; text?: string; error?: string };
    if (o.error) return null;
    if ('result' in o) return valorCelda(o.result);
    if (o.richText) return valorCelda(o.richText.map((x) => x.text).join(''));
    if (o.text != null) return valorCelda(o.text);
  }
  return null;
}

/** Número de una celda: acepta 70,5 o 70.5 y "1.234,5" con separador de miles. */
export function numeroCelda(v: Valor): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  let s = v.replace(/\s|%/g, '');
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}

const letra = (n: number) => String.fromCharCode(64 + n);

export async function leerLibro(datos: Buffer, t: Tablero, existentes: MedicionGuardada[]): Promise<LecturaLibro> {
  revisarZip(datos);
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(datos as unknown as ArrayBuffer);
  } catch {
    throw invalido('No se pudo leer el libro de Excel. Ábralo, guárdelo de nuevo como .xlsx y vuelva a intentar.', [{ campo: 'archivo', mensaje: 'Libro dañado.' }]);
  }
  const hoja = (nombre: string) => wb.worksheets.find((w) => normalizar(w.name) === nombre);
  const med = hoja('mediciones');
  const acc = hoja('acciones');
  if (!med && !acc) throw invalido('El libro no tiene las hojas Mediciones ni Acciones. Use la plantilla del tablero.', [{ campo: 'archivo', mensaje: 'Faltan las hojas.' }]);

  const r: LecturaLibro = { mediciones: [], acciones: [], errores: [], avisos: [] };
  const H = t.meta.horizonte;
  const previas = new Map(existentes.map((m) => [`${m.indicadorId}/${m.mes}`, m]));

  /** Columnas por su título; devuelve el número de columna o undefined. */
  const columnas = (ws: import('exceljs').Worksheet, buscar: Record<string, (s: string) => boolean>) => {
    const res: Record<string, number | undefined> = {};
    ws.getRow(1).eachCell((c, n) => {
      const titulo = normalizar(String(valorCelda(c.value) ?? ''));
      for (const [k, f] of Object.entries(buscar)) if (res[k] === undefined && f(titulo)) res[k] = n;
    });
    return res;
  };

  if (med) {
    const col = columnas(med, {
      indicador: (s) => s.startsWith('indicador') || s === 'codigo',
      mes: (s) => s.startsWith('mes'),
      valor: (s) => s.startsWith('valor'),
      nota: (s) => s.startsWith('nota'),
    });
    const faltan = (['indicador', 'mes', 'valor'] as const).filter((k) => col[k] === undefined);
    if (faltan.length) {
      r.errores.push({ hoja: 'Mediciones', fila: 1, columna: '', mensaje: `Faltan las columnas: ${faltan.join(', ')}. Use la plantilla.` });
    } else {
      if (med.rowCount - 1 > LIMITES.filas) throw invalido(`La hoja Mediciones tiene más de ${LIMITES.filas} filas.`, [{ campo: 'archivo', mensaje: 'Demasiadas filas.' }]);
      const vistas = new Map<string, number>();
      for (let f = 2; f <= med.rowCount; f++) {
        const fila = med.getRow(f);
        const celda = (k: string) => (col[k] ? valorCelda(fila.getCell(col[k]!).value) : null);
        const [vInd, vMes, vVal, vNota] = [celda('indicador'), celda('mes'), celda('valor'), celda('nota')];
        if (vInd == null && vMes == null && vVal == null && vNota == null) continue;
        const errorEn = (k: string, mensaje: string) => r.errores.push({ hoja: 'Mediciones', fila: f, columna: letra(col[k]!), mensaje });
        const antesErrores = r.errores.length;
        const codigo = vInd == null ? '' : String(vInd).trim().toUpperCase();
        const k = t.indicadores.find((x) => x.id.toUpperCase() === codigo);
        if (!codigo) errorEn('indicador', 'Falta el indicador.');
        else if (!k) errorEn('indicador', `El indicador ${codigo} no existe en este tablero.`);
        else if (k.calculo === 'bc') errorEn('indicador', `${k.id} se calcula con el portafolio: no admite mediciones.`);
        const mes = numeroCelda(vMes);
        if (mes == null || !Number.isInteger(mes) || mes < 0 || mes > H) errorEn('mes', `El mes debe ser un número entero de 0 a ${H}.`);
        const valor = numeroCelda(vVal);
        if (valor == null) errorEn('valor', vVal == null ? 'Falta el valor.' : `«${String(vVal).slice(0, 30)}» no es un número.`);
        const nota = vNota == null ? '' : String(vNota instanceof Date ? vNota.toISOString().slice(0, 10) : vNota);
        if (nota.length > 2000) errorEn('nota', 'La nota pasa de 2000 caracteres.');
        if (r.errores.length > antesErrores) continue;
        const clave = `${k!.id}/${mes}`;
        if (vistas.has(clave)) {
          errorEn('mes', `Repite el indicador ${k!.id} en el mes ${mes} (ya está en la fila ${vistas.get(clave)}).`);
          continue;
        }
        vistas.set(clave, f);
        const previa = previas.get(clave);
        const tipo = !previa ? 'nueva' : previa.valor === valor && previa.nota === nota ? 'igual' : 'actualiza';
        r.mediciones.push({ fila: f, indicadorId: k!.id, mes: mes!, valor: valor!, nota, tipo, antes: previa ? { valor: previa.valor, nota: previa.nota } : null });
      }
    }
  }

  if (acc) {
    const col = columnas(acc, {
      codigo: (s) => s.startsWith('codigo') || s === 'id',
      avance: (s) => s.startsWith('avance'),
      fase: (s) => s === 'fase',
      inicio: (s) => s.startsWith('inicio'),
      fin: (s) => s.startsWith('fin'),
    });
    if (col.codigo === undefined || col.avance === undefined) {
      r.errores.push({ hoja: 'Acciones', fila: 1, columna: '', mensaje: 'Faltan las columnas Código y Avance real (%). Use la plantilla.' });
    } else {
      for (let f = 2; f <= Math.min(acc.rowCount, LIMITES.filas + 1); f++) {
        const fila = acc.getRow(f);
        const celda = (k: string) => (col[k] ? valorCelda(fila.getCell(col[k]!).value) : null);
        const codigo = celda('codigo') == null ? '' : String(celda('codigo')).trim().toUpperCase();
        const vAv = celda('avance');
        if (!codigo && vAv == null) continue;
        const a = t.acciones.find((x) => x.id.toUpperCase() === codigo);
        if (!a) {
          r.errores.push({ hoja: 'Acciones', fila: f, columna: letra(col.codigo), mensaje: codigo ? `La acción ${codigo} no existe en este tablero.` : 'Falta el código de la acción.' });
          continue;
        }
        /* Columnas de consulta que alguien cambió: se avisa y no se tienen en cuenta */
        for (const [k, actual, nombre] of [
          ['fase', a.fase, 'de la fase'],
          ['inicio', a.inicio, 'del inicio'],
          ['fin', a.fin, 'del fin'],
        ] as const) {
          const v = numeroCelda(celda(k));
          if (col[k] && v != null && v !== actual) {
            r.avisos.push({ hoja: 'Acciones', fila: f, columna: letra(col[k]!), mensaje: `Se ignora el cambio ${nombre} de ${a.id}: se ajusta en la aplicación (gerente o CIO).` });
          }
        }
        if (vAv == null) continue;
        const av = numeroCelda(vAv);
        if (av == null || av < 0 || av > 100) {
          r.errores.push({ hoja: 'Acciones', fila: f, columna: letra(col.avance), mensaje: 'El avance real debe ser un número de 0 a 100.' });
          continue;
        }
        r.acciones.push({ fila: f, codigo: a.id, avanceReal: av, antes: a.avanceReal, tipo: a.avanceReal === av ? 'igual' : 'actualiza' });
      }
    }
  }
  return r;
}
