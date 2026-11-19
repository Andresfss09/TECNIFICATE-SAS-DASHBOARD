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

/* exceljs es un módulo CommonJS: se carga con require para conservar sus tipos */
const ExcelJS = createRequire(import.meta.url)('exceljs') as typeof import('exceljs');

export const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Límites contra archivos maliciosos: un .xlsx es un zip y podría inflarse a gigas. */
export const LIMITES = { descomprimido: 40 * 1024 * 1024, archivos: 300, filas: 5000 };

const TINTA = 'FF14213A';
const FONDO_ENCABEZADO = 'FFE3EAFC';
const GRIS = 'FF55617A';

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
  wb.creator = 'Tablero de gobierno de TI · TECNIFICATE S.A.S.';
  wb.created = new Date();
  const medibles = t.indicadores.filter((k) => k.calculo !== 'bc');

  const encabezado = (ws: import('exceljs').Worksheet) => {
    const fila = ws.getRow(1);
    fila.font = { bold: true, color: { argb: TINTA } };
    fila.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FONDO_ENCABEZADO } };
    fila.alignment = { vertical: 'middle' };
    fila.height = 20;
    ws.views = [{ state: 'frozen', ySplit: 1 }];
  };

  /* Instrucciones */
  const ins = wb.addWorksheet('Instrucciones', { properties: { tabColor: { argb: 'FF1F4FD1' } } });
  ins.getColumn(1).width = 110;
  const lineas: [string, boolean?][] = [
    ['Plantilla de mediciones y avances', true],
    [`Tablero: ${o.nombre} (revisión ${o.revision}). Generada el ${o.generado}.`],
    [''],
    ['Cómo se usa', true],
    ['1. En la hoja Mediciones, agregue una fila por cada valor medido: indicador, mes del plan, valor y, si quiere, una nota que diga de dónde sale el dato.'],
    [`2. El mes va de 0 a ${H}: el mes 0 es ${fecha(t.meta.inicio, 0, true)} y cada mes siguiente suma uno. Los decimales pueden ir con punto o con coma.`],
    ['3. Si ya hay una medición del mismo indicador en el mismo mes, la fila la reemplaza. Las filas que deje igual no cambian nada.'],
    ['4. En la hoja Acciones, escriba el avance real (de 0 a 100) de las acciones que quiera actualizar. Una celda vacía deja el avance como está.'],
    ['5. Guarde el archivo y súbalo en la vista Datos del tablero. Antes de guardar, la aplicación muestra qué va a cambiar y qué filas tienen errores.'],
    [''],
    ['Qué no se hace desde aquí', true],
    ['Borrar mediciones, cambiar metas, fechas o responsables: eso se hace en la aplicación, según el rol de cada persona.'],
    ['Las columnas grises de la hoja Acciones son de consulta: si se cambian, la importación avisa y no las tiene en cuenta.'],
    [''],
    ['Todo lo que se importe queda en el historial del tablero con el nombre de quien subió el archivo.'],
  ];
  lineas.forEach(([texto, titulo], i) => {
    const c = ins.getCell(i + 1, 1);
    c.value = texto;
    c.alignment = { wrapText: true, vertical: 'top' };
    if (titulo) c.font = { bold: true, size: i === 0 ? 16 : 12, color: { argb: TINTA } };
  });

  /* Mediciones */
  const med = wb.addWorksheet('Mediciones', { properties: { tabColor: { argb: 'FF0B7A4B' } } });
  med.columns = [
    { header: 'Indicador', key: 'indicador', width: 12 },
    { header: 'Mes', key: 'mes', width: 8 },
    { header: 'Valor', key: 'valor', width: 12 },
    { header: 'Nota', key: 'nota', width: 60 },
  ];
  encabezado(med);
  for (const m of [...o.mediciones].sort((a, b) => a.indicadorId.localeCompare(b.indicadorId) || a.mes - b.mes)) {
    med.addRow({ indicador: m.indicadorId, mes: m.mes, valor: m.valor, nota: m.nota });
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
  const acc = wb.addWorksheet('Acciones', { properties: { tabColor: { argb: 'FF8F5503' } } });
  acc.columns = [
    { header: 'Código', key: 'codigo', width: 9 },
    { header: 'Acción', key: 'nombre', width: 58 },
    { header: 'Fase', key: 'fase', width: 7 },
    { header: 'Inicio (mes)', key: 'inicio', width: 12 },
    { header: 'Fin (mes)', key: 'fin', width: 10 },
    { header: 'Avance real (%)', key: 'avance', width: 16 },
  ];
  encabezado(acc);
  t.acciones.forEach((a, i) => {
    const fila = acc.addRow({ codigo: a.id, nombre: a.nombre, fase: a.fase, inicio: a.inicio, fin: a.fin, avance: a.avanceReal ?? undefined });
    for (const col of [2, 3, 4, 5]) fila.getCell(col).font = { color: { argb: GRIS } };
    acc.getCell(`F${i + 2}`).dataValidation = { type: 'decimal', operator: 'between', allowBlank: true, formulae: [0, 100], showErrorMessage: true, errorTitle: 'Avance', error: 'El avance va de 0 a 100.' };
  });

  /* Indicadores (referencia para la lista desplegable) */
  const ind = wb.addWorksheet('Indicadores', { properties: { tabColor: { argb: 'FF55617A' } } });
  ind.columns = [
    { header: 'Código', key: 'codigo', width: 9 },
    { header: 'Perspectiva', key: 'perspectiva', width: 24 },
    { header: 'Objetivo', key: 'objetivo', width: 46 },
    { header: 'Indicador', key: 'indicador', width: 46 },
    { header: 'Unidad', key: 'unidad', width: 10 },
    { header: 'Línea base', key: 'base', width: 12 },
    { header: 'Meta', key: 'meta', width: 12 },
  ];
  encabezado(ind);
  for (const k of medibles) {
    ind.addRow({ codigo: k.id, perspectiva: REFERENCIA.perspectivas[k.perspectiva], objetivo: k.objetivo, indicador: k.indicador, unidad: k.unidad, base: formatoIndicador(k, k.lineaBase), meta: formatoIndicador(k, k.meta) });
  }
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
