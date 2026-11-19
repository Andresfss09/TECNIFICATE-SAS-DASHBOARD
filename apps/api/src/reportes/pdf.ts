/**
 * Dibujo del informe en PDF con pdfkit: texto, tablas, barras y gráficos de líneas
 * vectoriales. Usa la misma tipografía (Instrument Sans) y los mismos colores que la
 * aplicación web, para que el informe se reconozca como parte del tablero.
 */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import PDFDocument from 'pdfkit';
import { ETIQUETA_ESTADO, nf, type Estado } from '@tecnificate/engine';
import type { ModeloInforme } from './modelo.js';

type Doc = InstanceType<typeof PDFDocument>;

const C = {
  tinta: '#14213A',
  suave: '#55617A',
  regla: '#D5DBE6',
  hundido: '#E9EDF4',
  acento: '#1F4FD1',
  acentoSuave: '#E3EAFC',
  crit: '#B42318',
  critFondo: '#FCEBE9',
  mod: '#8F5503',
  modFondo: '#FBF1DE',
  ok: '#0B7A4B',
  okFondo: '#E3F4EB',
  nd: '#6B7689',
  ndFondo: '#E9EDF4',
  proj: '#0E6B78',
  projFondo: '#E0F2F4',
  series: ['#2a78d6', '#eb6834', '#1baf7a', '#eda100'],
};
type Tono = Estado | 'proj' | 'acc' | 'info' | 'reg';
const TONO: Record<Tono, [texto: string, fondo: string]> = {
  ok: [C.ok, C.okFondo],
  mod: [C.mod, C.modFondo],
  reg: [C.mod, C.modFondo],
  crit: [C.crit, C.critFondo],
  nd: [C.nd, C.ndFondo],
  sm: [C.nd, C.ndFondo],
  proj: [C.proj, C.projFondo],
  acc: [C.acento, C.acentoSuave],
  info: [C.acento, C.acentoSuave],
};
const COLOR_ESTADO: Record<Estado, string> = { ok: C.ok, mod: C.mod, crit: C.crit, nd: C.nd, sm: C.nd };

/* Fuentes: las mismas de la interfaz, instaladas con el proyecto */
const raizFuente = dirname(createRequire(import.meta.url).resolve('@fontsource/instrument-sans/package.json'));
const FUENTE = {
  normal: join(raizFuente, 'files/instrument-sans-latin-400-normal.woff'),
  medio: join(raizFuente, 'files/instrument-sans-latin-600-normal.woff'),
  negrita: join(raizFuente, 'files/instrument-sans-latin-700-normal.woff'),
};

const ANCHO_PAGINA = 595.28;
const ALTO_PAGINA = 841.89;
const MARGEN = { izq: 46, der: 46, arr: 58, aba: 52 };
const ANCHO = ANCHO_PAGINA - MARGEN.izq - MARGEN.der;
const FONDO = ALTO_PAGINA - MARGEN.aba;

function pasoRedondo(v: number): number {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v - 1e-9) return m * p;
  return 10 * p;
}

export type Celda = string | { texto: string; sub?: string; tono?: Tono; negrita?: boolean };
export interface Columna {
  titulo: string;
  /** Fracción del ancho disponible. */
  ancho: number;
  alinear?: 'left' | 'right' | 'center';
}

/** Un documento con cursor vertical y las piezas del informe. */
class Lienzo {
  constructor(readonly doc: Doc) {}

  get y(): number {
    return this.doc.y;
  }
  set y(v: number) {
    this.doc.y = v;
  }

  fuente(peso: keyof typeof FUENTE, tam: number, color = C.tinta): Doc {
    return this.doc.font(peso).fontSize(tam).fillColor(color);
  }

  asegurar(h: number): void {
    if (this.y + h > FONDO) this.pagina();
  }

  pagina(): void {
    this.doc.addPage();
    this.y = MARGEN.arr;
  }

  espacio(h: number): void {
    this.y += h;
  }

  /** Título de sección, con una línea de contexto debajo. */
  seccion(titulo: string, pista?: string): void {
    this.asegurar(220);
    this.fuente('negrita', 17).text(titulo, MARGEN.izq, this.y, { width: ANCHO });
    if (pista) {
      this.espacio(2);
      this.fuente('normal', 9, C.suave).text(pista, MARGEN.izq, this.y, { width: ANCHO, lineGap: 1.5 });
    }
    this.espacio(12);
  }

  /** Subtítulo; `reserva` es el espacio que necesita lo que sigue, para no dejar el título solo al pie. */
  subtitulo(texto: string, pista?: string, reserva = 60): void {
    this.asegurar(reserva);
    this.fuente('negrita', 11.5).text(texto, MARGEN.izq, this.y, { width: ANCHO });
    if (pista) this.fuente('normal', 8.5, C.suave).text(pista, MARGEN.izq, this.y + 1, { width: ANCHO });
    this.espacio(7);
  }

  parrafo(texto: string, tam = 9.5, color = C.tinta, peso: keyof typeof FUENTE = 'normal'): void {
    const h = this.fuente(peso, tam, color).heightOfString(texto, { width: ANCHO, lineGap: 2 });
    this.asegurar(h + 4);
    this.fuente(peso, tam, color).text(texto, MARGEN.izq, this.y, { width: ANCHO, lineGap: 2 });
    this.espacio(6);
  }

  pastilla(x: number, y: number, texto: string, tono: Tono, tam = 7.5): number {
    const [color, fondo] = TONO[tono];
    this.doc.font('medio').fontSize(tam);
    const w = this.doc.widthOfString(texto) + 10;
    this.doc.roundedRect(x, y, w, tam + 5.5, (tam + 5.5) / 2).fill(fondo);
    this.doc.fillColor(color).text(texto, x + 5, y + 2.6, { lineBreak: false });
    return w;
  }

  barra(x: number, y: number, w: number, h: number, valor: number, color: string, marca?: number | null): void {
    const v = Math.max(0, Math.min(1, valor));
    this.doc.roundedRect(x, y, w, h, h / 2).fill(C.hundido);
    if (v > 0) this.doc.roundedRect(x, y, Math.max(h, w * v), h, h / 2).fill(color);
    if (marca != null) {
      const mx = x + w * Math.max(0, Math.min(1, marca));
      this.doc.rect(mx - 0.75, y - 2.5, 1.5, h + 5).fill(C.tinta);
    }
  }

  apilada(x: number, y: number, w: number, h: number, conteo: Record<Estado, number>): void {
    const partes: [string, number][] = [
      [C.crit, conteo.crit],
      [C.mod, conteo.mod],
      [C.ok, conteo.ok],
      ['#B8C0CE', conteo.nd + conteo.sm],
    ];
    const n = partes.reduce((a, p) => a + p[1], 0) || 1;
    this.doc.save();
    this.doc.roundedRect(x, y, w, h, h / 2).clip();
    this.doc.rect(x, y, w, h).fill(C.hundido);
    let cx = x;
    for (const [color, k] of partes) {
      if (!k) continue;
      const ancho = (k / n) * w;
      this.doc.rect(cx, y, ancho, h).fill(color);
      cx += ancho;
    }
    this.doc.restore();
  }

  /** Cuadros de datos clave: etiqueta, valor grande, pie y diferencia frente al plan. */
  datos(items: { etiqueta: string; valor: string; pie: string; delta?: string; deltaSigno?: number }[], columnas = 3): void {
    const sep = 8;
    const w = (ANCHO - sep * (columnas - 1)) / columnas;
    const h = items.some((x) => x.delta) ? 66 : 56;
    for (let i = 0; i < items.length; i += columnas) {
      this.asegurar(h + sep);
      const y = this.y;
      items.slice(i, i + columnas).forEach((it, j) => {
        const x = MARGEN.izq + j * (w + sep);
        this.doc.roundedRect(x, y, w, h, 7).lineWidth(0.8).strokeColor(C.regla).stroke();
        this.fuente('medio', 7.5, C.suave).text(it.etiqueta, x + 9, y + 8, { width: w - 18, lineBreak: false });
        this.fuente('negrita', 17).text(it.valor, x + 9, y + 19, { width: w - 18, lineBreak: false });
        this.fuente('normal', 7.5, C.suave).text(it.pie, x + 9, y + 40, { width: w - 18, lineBreak: false, ellipsis: true });
        if (it.delta) this.fuente('medio', 7.5, it.deltaSigno && it.deltaSigno > 0 ? C.ok : C.crit).text(it.delta, x + 9, y + 51, { width: w - 18, lineBreak: false });
      });
      this.y = y + h + sep;
    }
    this.espacio(4);
  }

  /** Filas con nombre, barra y valor (dimensiones, principios, Cassidy). */
  filasBarra(filas: { nombre: string; valor: number; marca?: number | null; texto: string; color?: string }[], anchoNombre = 0.38): void {
    const wn = ANCHO * anchoNombre;
    const wt = 52;
    const wb = ANCHO - wn - wt - 16;
    for (const f of filas) {
      this.asegurar(17);
      const y = this.y;
      this.fuente('normal', 8.8).text(f.nombre, MARGEN.izq, y, { width: wn, lineBreak: false, ellipsis: true });
      this.barra(MARGEN.izq + wn + 8, y + 2.5, wb, 6.5, f.valor, f.color ?? C.acento, f.marca);
      this.fuente('negrita', 8.8).text(f.texto, MARGEN.izq + ANCHO - wt, y, { width: wt, align: 'right', lineBreak: false });
      this.y = y + 16;
    }
    this.espacio(4);
  }

  /** Tabla que se parte entre páginas repitiendo el encabezado. */
  tabla(columnas: Columna[], filas: Celda[][]): void {
    const anchos = columnas.map((c) => c.ancho * ANCHO);
    const xs = anchos.reduce<number[]>((a, w, i) => [...a, (a[i - 1] ?? MARGEN.izq) + (i ? anchos[i - 1]! : 0)], []);
    const pad = 4;
    const encabezado = () => {
      const y = this.y;
      columnas.forEach((c, i) => this.fuente('medio', 7.3, C.suave).text(c.titulo, xs[i]! + pad, y, { width: anchos[i]! - pad * 2, align: c.alinear ?? 'left', lineBreak: false }));
      this.doc.moveTo(MARGEN.izq, y + 12).lineTo(MARGEN.izq + ANCHO, y + 12).lineWidth(0.8).strokeColor(C.regla).stroke();
      this.y = y + 17;
    };
    const alto = (fila: Celda[]) =>
      Math.max(
        ...fila.map((c, i) => {
          const w = anchos[i]! - pad * 2;
          if (typeof c === 'string') return this.fuente('normal', 8.1).heightOfString(c || ' ', { width: w });
          if (c.tono) return 12;
          return this.fuente(c.negrita ? 'medio' : 'normal', 8.1).heightOfString(c.texto || ' ', { width: w }) + (c.sub ? this.fuente('normal', 7).heightOfString(c.sub, { width: w }) : 0);
        }),
      ) + 6.5;
    this.asegurar(17 + alto(filas[0] ?? []));
    encabezado();
    for (const fila of filas) {
      const h = alto(fila);
      if (this.y + h > FONDO) {
        this.pagina();
        encabezado();
      }
      const y = this.y;
      fila.forEach((c, i) => {
        const x = xs[i]! + pad;
        const w = anchos[i]! - pad * 2;
        const alinear = columnas[i]!.alinear ?? 'left';
        if (typeof c === 'string') {
          this.fuente('normal', 8.1).text(c, x, y, { width: w, align: alinear });
        } else if (c.tono) {
          this.pastilla(alinear === 'right' ? x + w - this.doc.font('medio').fontSize(7.5).widthOfString(c.texto) - 10 : x, y - 1, c.texto, c.tono);
        } else {
          this.fuente(c.negrita ? 'medio' : 'normal', 8.1).text(c.texto, x, y, { width: w, align: alinear });
          if (c.sub) this.fuente('normal', 7, C.suave).text(c.sub, x, this.doc.y, { width: w, align: alinear });
        }
      });
      this.doc.moveTo(MARGEN.izq, y + h - 3.5).lineTo(MARGEN.izq + ANCHO, y + h - 4).lineWidth(0.5).strokeColor(C.regla).stroke();
      this.y = y + h;
    }
    this.espacio(8);
  }

  /**
   * Gráfico de líneas: un solo eje, lo posterior al corte más tenue, etiqueta al
   * final de cada línea y leyenda debajo.
   */
  grafico(o: {
    series: { nombre: string; valores: (number | null)[]; discontinua?: boolean }[];
    xs: number[];
    mes: number;
    yMax: number;
    fmtY: (v: number) => string;
    fmtX: (m: number) => string;
    alto?: number;
  }): void {
    const alto = o.alto ?? 170;
    this.asegurar(alto + 30);
    const izq = MARGEN.izq + 34;
    const der = MARGEN.izq + ANCHO - 108;
    const arr = this.y + 4;
    const aba = this.y + alto - 18;
    const paso = pasoRedondo(o.yMax / 4);
    const tope = Math.max(1, Math.ceil(o.yMax / paso - 1e-9)) * paso;
    const x0 = o.xs[0] ?? 0;
    const x1 = o.xs[o.xs.length - 1] ?? 1;
    const X = (m: number) => izq + ((m - x0) / Math.max(1, x1 - x0)) * (der - izq);
    const Y = (v: number) => aba - (Math.max(0, Math.min(tope, v)) / tope) * (aba - arr);
    const d = this.doc;

    for (let v = 0; v <= tope + 1e-9; v += paso) {
      d.moveTo(izq, Y(v)).lineTo(der, Y(v)).lineWidth(0.5).strokeColor(C.regla).stroke();
      this.fuente('normal', 7, C.suave).text(o.fmtY(v), MARGEN.izq, Y(v) - 3.5, { width: 30, align: 'right', lineBreak: false });
    }
    const cada = Math.max(1, Math.ceil(o.xs.length / 8));
    o.xs.forEach((m, i) => {
      if ((i % cada === 0 && X(x1) - X(m) > 40) || m === x1) this.fuente('normal', 7, C.suave).text(o.fmtX(m), X(m) - 25, aba + 5, { width: 50, align: 'center', lineBreak: false });
    });
    /* Lo posterior al corte es proyección */
    d.save().fillOpacity(0.45).rect(X(o.mes), arr, der - X(o.mes), aba - arr).fill(C.hundido).restore();
    d.moveTo(X(o.mes), arr - 3).lineTo(X(o.mes), aba).lineWidth(1.2).strokeColor(C.tinta).stroke();

    const finales: { y: number; texto: string; color: string }[] = [];
    o.series.forEach((s, i) => {
      const color = C.series[i % C.series.length]!;
      const tramo = (desde: number, hasta: number, opacidad: number) => {
        const pts = o.xs.filter((m) => m >= desde && m <= hasta && s.valores[m] != null);
        if (pts.length < 2) return;
        d.save().strokeOpacity(opacidad);
        if (s.discontinua) d.dash(3, { space: 3 });
        d.moveTo(X(pts[0]!), Y(s.valores[pts[0]!]!));
        for (const m of pts.slice(1)) d.lineTo(X(m), Y(s.valores[m]!));
        d.lineWidth(1.8).strokeColor(color).lineJoin('round').stroke();
        d.undash().restore();
      };
      tramo(x0, o.mes, 1);
      tramo(o.mes, x1, 0.5);
      const ultimo = [...o.xs].reverse().find((m) => s.valores[m] != null);
      if (ultimo != null) finales.push({ y: Y(s.valores[ultimo]!), texto: `${s.nombre} ${o.fmtY(s.valores[ultimo]!)}`, color });
    });
    finales.sort((a, b) => a.y - b.y);
    for (let i = 1; i < finales.length; i++) finales[i]!.y = Math.max(finales[i]!.y, finales[i - 1]!.y + 10);
    for (const f of finales) {
      d.circle(der + 8, f.y, 2.6).fill(f.color);
      this.fuente('medio', 7, C.tinta).text(f.texto, der + 14, f.y - 3.6, { width: 96, lineBreak: false, ellipsis: true });
    }
    this.y = aba + 18;
    /* Leyenda */
    let lx = MARGEN.izq;
    o.series.forEach((s, i) => {
      const color = C.series[i % C.series.length]!;
      d.save();
      if (s.discontinua) d.dash(2, { space: 2 });
      d.moveTo(lx, this.y + 4).lineTo(lx + 14, this.y + 4).lineWidth(1.8).strokeColor(color).stroke();
      d.undash().restore();
      this.fuente('normal', 7.5, C.suave).text(s.nombre, lx + 18, this.y, { lineBreak: false });
      lx += 26 + d.widthOfString(s.nombre);
    });
    this.espacio(18);
  }
}

const PESTANA_ESTADO = (e: Estado): Celda => ({ texto: ETIQUETA_ESTADO[e], tono: e });

export async function dibujarInforme(m: ModeloInforme, opciones: { comprimir?: boolean } = {}): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: MARGEN.arr, bottom: MARGEN.aba, left: MARGEN.izq, right: MARGEN.der },
    bufferPages: true,
    compress: opciones.comprimir ?? true,
    info: {
      Title: `Informe de gobierno de TI · ${m.tablero.nombre} · mes ${m.corte.mes}`,
      Author: `${m.generado.por}${m.generado.rol ? ` (${m.generado.rol})` : ''}`,
      Subject: `Corte del mes ${m.corte.mes}, escenario ${m.escenario.nombre}`,
      Creator: 'Tablero de gobierno de TI · TECNIFICATE S.A.S.',
      Producer: 'pdfkit',
    },
    lang: 'es-CO',
  } as PDFKit.PDFDocumentOptions);
  const partes: Buffer[] = [];
  doc.on('data', (b: Buffer) => partes.push(b));
  const listo = new Promise<Buffer>((ok, mal) => {
    doc.on('end', () => ok(Buffer.concat(partes)));
    doc.on('error', mal);
  });
  doc.registerFont('normal', FUENTE.normal);
  doc.registerFont('medio', FUENTE.medio);
  doc.registerFont('negrita', FUENTE.negrita);
  const L = new Lienzo(doc);
  const c = m.corteDatos;

  /* ---------- Portada y resumen ---------- */
  doc.save();
  doc.translate(MARGEN.izq, MARGEN.arr - 18).scale(0.9);
  doc.polygon([15, 1], [29, 9], [29, 25], [15, 33], [1, 25], [1, 9]).fill(C.tinta);
  doc.path('M9 12h12v3.4h-4.2V24h-3.6v-8.6H9z').fill('#FFFFFF');
  doc.restore();
  L.fuente('negrita', 11.5).text('TECNIFICATE S.A.S.', MARGEN.izq + 36, MARGEN.arr - 16);
  L.fuente('normal', 8.5, C.suave).text('Tablero de gobierno de TI para el CIO', MARGEN.izq + 36, MARGEN.arr - 2);
  L.y = MARGEN.arr + 34;
  L.fuente('negrita', 26).text('Informe de gobierno de TI', MARGEN.izq, L.y, { width: ANCHO });
  L.fuente('medio', 13, C.acento).text(m.corte.titulo, MARGEN.izq, L.y + 2, { width: ANCHO });
  L.espacio(12);

  const meta: [string, string][] = [
    ['Tablero', `${m.tablero.nombre} (revisión ${m.tablero.revision})`],
    ['Escenario', `${m.escenario.nombre}: ${m.escenario.parametros.join(', ')}`],
    ['Ciclo de seguimiento', { 1: 'Mensual', 3: 'Trimestral', 4: 'Cuatrimestral', 6: 'Semestral' }[c.corte.ciclo] ?? `${c.corte.ciclo} meses`],
    ['Generado', `${m.generado.cuando}${m.generado.por ? `, por ${m.generado.por}${m.generado.rol ? ` (${m.generado.rol})` : ''}` : ''}`],
  ];
  const altoMeta = meta.reduce((a, [, v]) => a + L.fuente('normal', 8.8).heightOfString(v, { width: ANCHO - 136 }) + 5, 11);
  const yMeta = L.y;
  doc.roundedRect(MARGEN.izq, yMeta, ANCHO, altoMeta, 8).fill(C.hundido);
  let ym = yMeta + 8;
  for (const [k, v] of meta) {
    L.fuente('medio', 8.8, C.suave).text(k, MARGEN.izq + 12, ym, { width: 110 });
    L.fuente('normal', 8.8).text(v, MARGEN.izq + 124, ym, { width: ANCHO - 136 });
    ym = doc.y + 5;
  }
  L.y = yMeta + altoMeta + 14;
  L.parrafo(m.lede, 12, C.tinta, 'medio');
  L.datos(m.datos);
  L.subtitulo('Alertas para la dirección', 'Se recalculan con el corte, el escenario y los datos registrados.');
  for (const a of c.alertas) {
    const h = L.fuente('normal', 8.5).heightOfString(a.detalle, { width: ANCHO - 14 }) + 16;
    L.asegurar(h + 4);
    const y = L.y;
    const color = a.severidad === 'crit' ? C.crit : a.severidad === 'mod' ? C.mod : a.severidad === 'ok' ? C.ok : C.acento;
    doc.rect(MARGEN.izq, y, 3, h - 2).fill(color);
    L.fuente('medio', 9.5).text(a.titulo, MARGEN.izq + 11, y, { width: ANCHO - 14 });
    L.fuente('normal', 8.5, C.suave).text(a.detalle, MARGEN.izq + 11, doc.y + 1, { width: ANCHO - 14 });
    L.y = y + h + 2;
  }

  L.espacio(4);
  L.subtitulo('Cómo leer este informe', undefined, 70);
  L.parrafo(m.nota, 8, C.suave);

  /* ---------- Balanced Scorecard ---------- */
  L.espacio(10);
  L.seccion('Balanced Scorecard', `${c.indicadores.length} indicadores en cuatro perspectivas. El semáforo compara el avance de cada uno con el esperado según el plan.`);
  L.subtitulo('Salud por perspectiva');
  for (const p of m.perspectivas) {
    L.asegurar(18);
    const y = L.y;
    L.fuente('normal', 9).text(p.nombre, MARGEN.izq, y, { width: 170, lineBreak: false });
    L.apilada(MARGEN.izq + 175, y + 2, ANCHO - 175 - 60, 8, p.conteo);
    L.fuente('negrita', 9).text(p.indice == null ? '—' : `${nf(p.indice)} %`, MARGEN.izq + ANCHO - 50, y, { width: 50, align: 'right', lineBreak: false });
    L.y = y + 15;
  }
  let lx = MARGEN.izq;
  for (const [color, t] of [
    [C.crit, 'Crítico'],
    [C.mod, 'Moderado'],
    [C.ok, 'Normal'],
    ['#B8C0CE', 'Sin medir o sin meta'],
  ] as const) {
    doc.roundedRect(lx, L.y + 1, 7, 7, 2).fill(color);
    L.fuente('normal', 7.5, C.suave).text(t, lx + 10, L.y, { lineBreak: false });
    lx += 22 + doc.widthOfString(t);
  }
  L.espacio(18);
  L.subtitulo('Indicadores al corte', 'Un asterisco indica un valor proyectado o simulado: todavía no hay una medición real para ese mes.');
  L.tabla(
    [
      { titulo: 'Indicador', ancho: 0.44 },
      { titulo: 'Al corte', ancho: 0.11, alinear: 'right' },
      { titulo: 'Meta', ancho: 0.11, alinear: 'right' },
      { titulo: 'Avance / esperado', ancho: 0.18, alinear: 'right' },
      { titulo: 'Estado', ancho: 0.16 },
    ],
    c.indicadores.map((k) => [
      { texto: `${k.id} · ${k.objetivo}`, sub: k.indicador, negrita: true },
      `${k.valorTexto}${k.real ? '' : k.valor == null ? '' : ' *'}`,
      k.metaTexto,
      k.avance == null ? '—' : `${nf(Math.round(k.avance * 100) || 0)} % / ${nf(Math.round(k.esperado * 100) || 0)} %`,
      PESTANA_ESTADO(k.estado),
    ]),
  );
  L.subtitulo('Trayectoria del gobierno de TI', 'Cuatro índices en la misma escala, de 0 a 100 %. Lo sombreado es proyección; la línea vertical, el corte.', 180);
  L.grafico({ series: m.series.trayectoria, xs: m.series.xs, mes: c.corte.mes, yMax: 100, fmtY: (v) => `${nf(v)} %`, fmtX: (x) => `Mes ${x}`, alto: 135 });

  /* ---------- Madurez ---------- */
  L.espacio(10);
  L.seccion('Madurez digital y diagnóstico BSC', 'Diecisiete criterios de 0 a 5, leídos según los seis principios de ISO/IEC 38500, y los 40 enunciados del diagnóstico.');
  L.datos(
    [
      { etiqueta: 'Nivel general al corte', valor: `${nf(m.madurez.general, 2)} / 5`, pie: m.madurez.nivel },
      { etiqueta: 'Línea base', valor: `${nf(m.madurez.base, 2)} / 5`, pie: 'Mes 0' },
      { etiqueta: 'Meta', valor: `${nf(m.madurez.meta, 2)} / 5`, pie: 'Promedio de las metas de los criterios' },
    ],
    3,
  );
  L.subtitulo('Por dimensión', 'La barra es el nivel al corte; la marca, la meta.');
  L.filasBarra(c.madurez.dimensiones.map((d) => ({ nombre: d.nombre, valor: d.nivel / 5, marca: d.meta / 5, texto: nf(d.nivel, 1) })));
  L.subtitulo('Principios de ISO/IEC 38500', 'Nivel promedio de los criterios de cada principio, sobre 100. La marca es la línea base.');
  L.filasBarra(c.madurez.iso.map((p) => ({ nombre: `${p.nombre} (${p.criterios.map((x) => x.id).join(', ')})`, valor: (p.valor ?? 0) / 100, marca: p.valorBase == null ? null : p.valorBase / 100, texto: p.valor == null ? '—' : `${nf(p.valor)} %` })), 0.42);
  L.subtitulo('Brechas de madurez priorizadas', 'Prioridad = brecha al corte por riesgo. Las seis mayores.', 120);
  L.tabla(
    [
      { titulo: 'Criterio', ancho: 0.5 },
      { titulo: 'Nivel', ancho: 0.1, alinear: 'right' },
      { titulo: 'Meta', ancho: 0.1, alinear: 'right' },
      { titulo: 'Riesgo', ancho: 0.1, alinear: 'right' },
      { titulo: 'Prioridad', ancho: 0.1, alinear: 'right' },
      { titulo: 'En la base', ancho: 0.1, alinear: 'right' },
    ],
    c.madurez.brechas.slice(0, 6).map((b) => [{ texto: `${b.id} · ${b.nombre}`, negrita: true }, nf(b.nivel, 2), nf(b.meta, 1), String(b.riesgo), nf(b.prioridad, 1), nf(b.prioridadBase, 1)]),
  );
  L.subtitulo('Diagnóstico BSC por elemento', `Total ${m.bsc.total} de 400 (${nf(m.bsc.porcentaje, 1)} %), nivel ${m.bsc.nivel.toLowerCase()}. Crítico hasta 40, en desarrollo hasta 60, adecuado hasta 80.`);
  L.filasBarra(m.bsc.elementos.map((e) => ({ nombre: e.nombre, valor: e.valor / 100, texto: `${nf(e.valor)} / 100`, color: e.valor <= 40 ? C.crit : e.valor <= 60 ? C.mod : e.valor <= 80 ? C.proj : C.ok })));

  /* ---------- Portafolio ---------- */
  L.espacio(10);
  const p = c.resumen.presupuesto;
  L.seccion('Portafolio del PETI', `Proyectos priorizados con el método Cassidy y ${c.acciones.length} acciones en cuatro fases.`);
  L.datos(
    [
      { etiqueta: 'Ejecutado', valor: `US$ ${nf(p.ejecutado)}`, pie: `esperado US$ ${nf(p.esperado)} de ${nf(p.total)}` },
      { etiqueta: 'Beneficio', valor: `US$ ${nf(p.beneficio)}`, pie: `plan US$ ${nf(p.beneficioPlan)}` },
      { etiqueta: 'Beneficio / costo', valor: nf(p.bc, 2), pie: p.bcEstimado ? 'estimado del PETI' : 'real al corte' },
    ],
    3,
  );
  L.subtitulo('Inversión y beneficio acumulados', 'En dólares. El esperado es el presupuesto del plan original.');
  L.grafico({
    series: m.series.presupuesto,
    xs: m.series.xs,
    mes: c.corte.mes,
    yMax: m.series.topePresupuesto,
    fmtY: (v) => (v >= 1000 ? `${nf(v / 1000, v % 1000 ? 1 : 0)} mil` : nf(v)),
    fmtX: (x) => `Mes ${x}`,
    alto: 150,
  });
  L.subtitulo('Priorización Cassidy', 'Peso del objetivo estratégico por impacto del proyecto.');
  const maxC = Math.max(1, ...c.cassidy.map((x) => x.puntaje));
  L.filasBarra(c.cassidy.map((x, i) => ({ nombre: `${i + 1}. ${x.nombre}`, valor: x.puntaje / maxC, texto: String(x.puntaje) })), 0.3);
  L.subtitulo('Proyectos');
  L.tabla(
    [
      { titulo: 'Proyecto', ancho: 0.4 },
      { titulo: 'Costo', ancho: 0.12, alinear: 'right' },
      { titulo: 'Beneficio', ancho: 0.12, alinear: 'right' },
      { titulo: 'B/C', ancho: 0.08, alinear: 'right' },
      { titulo: 'Avance', ancho: 0.12, alinear: 'right' },
      { titulo: 'Financiado', ancho: 0.16 },
    ],
    c.proyectos.map((x) => [
      { texto: `${x.id} · ${x.nombre}`, negrita: true },
      `US$ ${nf(x.costo)}`,
      `US$ ${nf(x.beneficio)}`,
      x.bc == null ? '—' : nf(x.bc, 2),
      `${nf(x.avance * 100)} %`,
      x.financiado ? { texto: 'Sí', tono: 'ok' } : { texto: 'No', tono: 'crit' },
    ]),
  );
  /* ---------- Plan de acción y riesgos ---------- */
  L.espacio(10);
  L.seccion('Plan de acción y riesgos', 'Avance de cada acción al corte con el escenario, frente al plan original; riesgos del plan y causas críticas del diagnóstico.');
  L.tabla(
    [
      { titulo: 'Acción', ancho: 0.46 },
      { titulo: 'Fase', ancho: 0.07, alinear: 'right' },
      { titulo: 'Meses', ancho: 0.11, alinear: 'right' },
      { titulo: 'Avance / plan', ancho: 0.17, alinear: 'right' },
      { titulo: 'Estado', ancho: 0.19 },
    ],
    c.acciones.map((a) => [
      { texto: `${a.id} · ${a.nombre}`, sub: a.responsable, negrita: true },
      String(a.fase),
      `${a.inicio} a ${a.fin}`,
      `${nf(a.avance * 100)} % / ${nf(a.avancePlan * 100)} %`,
      { texto: a.estadoTexto, tono: a.estado },
    ]),
  );

  L.subtitulo('Riesgos del plan', 'Exposición = probabilidad por impacto, de 1 a 9: alta desde 6, media desde 3.', 100);
  L.tabla(
    [
      { titulo: 'Riesgo', ancho: 0.34 },
      { titulo: 'P × I', ancho: 0.1, alinear: 'right' },
      { titulo: 'Zona', ancho: 0.12 },
      { titulo: 'Respuesta', ancho: 0.44 },
    ],
    c.riesgos.map((r, i) => [
      { texto: `${i + 1}. ${r.nombre}`, negrita: true },
      `${r.probabilidad} × ${r.impacto} = ${r.exposicion}`,
      { texto: r.nivel === 'crit' ? 'Alta' : r.nivel === 'mod' ? 'Media' : 'Baja', tono: r.nivel },
      r.respuesta || 'Sin respuesta definida',
    ]),
  );
  L.subtitulo('Causas críticas y COBIT 2019', 'Avance de cada causa del diagnóstico según los indicadores que la vigilan.', 100);
  L.tabla(
    [
      { titulo: 'Causa', ancho: 0.44 },
      { titulo: 'Objetivo COBIT', ancho: 0.26 },
      { titulo: 'Avance', ancho: 0.1, alinear: 'right' },
      { titulo: 'Indicadores', ancho: 0.2 },
    ],
    c.causas.map((x) => [{ texto: x.nombre, negrita: true }, x.cobit, `${nf(x.avance)} %`, x.indicadores.map((k) => `${k.id} ${ETIQUETA_ESTADO[k.estado].toLowerCase()}`).join(', ')]),
  );

  /* ---------- Rendición de cuentas ---------- */
  L.espacio(6);
  L.seccion('Rendición de cuentas', 'Qué cambió en el período, qué viene y quién modificó los datos. Responsabilidad es el principio de ISO/IEC 38500 más bajo del caso.');
  L.subtitulo(`Qué cambió frente al período anterior (mes ${Math.max(0, c.corte.mes - c.corte.ciclo)} a ${c.corte.mes})`);
  if (c.cambios.length) {
    L.tabla(
      [
        { titulo: 'Cambio', ancho: 0.78 },
        { titulo: 'Estado', ancho: 0.22 },
      ],
      c.cambios.map((x) => [x.texto, { texto: x.etiqueta, tono: x.clase }]),
    );
  } else L.parrafo(c.corte.mes === 0 ? 'Es el punto de partida del plan.' : 'Sin cambios de estado en el período.', 9, C.suave);
  L.subtitulo('Próximos hitos');
  if (c.hitos.length) {
    L.tabla(
      [
        { titulo: 'Mes', ancho: 0.1, alinear: 'right' },
        { titulo: 'Hito', ancho: 0.68 },
        { titulo: 'Responsable', ancho: 0.22 },
      ],
      c.hitos.map((h) => [String(h.mes), h.texto, h.responsable]),
    );
  } else L.parrafo('No quedan hitos en el horizonte del plan.', 9, C.suave);
  L.subtitulo('Últimos cambios registrados', 'Del historial del tablero, que nadie puede modificar ni borrar.');
  if (m.historial.length) {
    L.tabla(
      [
        { titulo: 'Cuándo', ancho: 0.22 },
        { titulo: 'Quién', ancho: 0.22 },
        { titulo: 'Qué', ancho: 0.48 },
        { titulo: 'Revisión', ancho: 0.08, alinear: 'right' },
      ],
      m.historial.map((h) => [h.cuando, { texto: h.persona, sub: h.rol }, h.resumen, h.revision == null ? '—' : String(h.revision)]),
    );
  } else L.parrafo('El historial todavía no tiene cambios.', 9, C.suave);

  /* ---------- Pie de página en todas las hojas ---------- */
  const rango = doc.bufferedPageRange();
  for (let i = rango.start; i < rango.start + rango.count; i++) {
    doc.switchToPage(i);
    const abajo = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.moveTo(MARGEN.izq, ALTO_PAGINA - 38).lineTo(MARGEN.izq + ANCHO, ALTO_PAGINA - 38).lineWidth(0.5).strokeColor(C.regla).stroke();
    L.fuente('normal', 7.3, C.suave).text(`${m.tablero.nombre} · ${m.corte.titulo} · ${m.escenario.nombre} · revisión ${m.tablero.revision}`, MARGEN.izq, ALTO_PAGINA - 32, {
      width: ANCHO - 70,
      lineBreak: false,
      ellipsis: true,
    });
    L.fuente('medio', 7.3, C.suave).text(`Página ${i + 1} de ${rango.count}`, MARGEN.izq + ANCHO - 70, ALTO_PAGINA - 32, { width: 70, align: 'right', lineBreak: false });
    doc.page.margins.bottom = abajo;
  }
  doc.end();
  return listo;
}
