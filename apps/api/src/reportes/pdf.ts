/**
 * Dibujo del informe ejecutivo en PDF con pdfkit: portada corporativa con el logotipo
 * oficial de TECNIFICATE S.A.S., encabezados y pies continuos, tarjetas con acento visual,
 * tablas con cebreado y cabecera corporativa, gráficos vectoriales e integración completa
 * del Evaluador IA (OCDE · USC), Consola SGIA en vivo y bitácora SHA-256.
 */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import PDFDocument from 'pdfkit';
import { ETIQUETA_ESTADO, nf, type Estado } from '@tecnificate/engine';
import { cargarLogoAstronauta } from './logo.js';
import type { ModeloInforme } from './modelo.js';

type Doc = InstanceType<typeof PDFDocument>;

const C = {
  marino: '#0B1524',
  marinoAlto: '#16243A',
  marinoBorde: '#2B3F5E',
  acento: '#2563EB',
  acentoClaro: '#93C5FD',
  acentoSuave: '#E8F0FE',
  tinta: '#0F172A',
  suave: '#475569',
  regla: '#CBD5E1',
  reglaSuave: '#E2E8F0',
  hundido: '#F1F5F9',
  cebra: '#F8FAFC',
  blanco: '#FFFFFF',
  crit: '#B91C1C',
  critFondo: '#FEE2E2',
  mod: '#B45309',
  modFondo: '#FEF3C7',
  ok: '#0F766E',
  okFondo: '#CCFBF1',
  nd: '#475569',
  ndFondo: '#E2E8F0',
  proj: '#0369A1',
  projFondo: '#E0F2FE',
  series: ['#2563EB', '#EA580C', '#0F766E', '#CA8A04'],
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

/* Fuentes oficiales de la interfaz web incrustadas en el PDF */
const raizFuente = dirname(createRequire(import.meta.url).resolve('@fontsource/instrument-sans/package.json'));
const FUENTE = {
  normal: join(raizFuente, 'files/instrument-sans-latin-400-normal.woff'),
  medio: join(raizFuente, 'files/instrument-sans-latin-600-normal.woff'),
  negrita: join(raizFuente, 'files/instrument-sans-latin-700-normal.woff'),
};

const ANCHO_PAGINA = 595.28;
const ALTO_PAGINA = 841.89;
const MARGEN = { izq: 42, der: 42, arr: 62, aba: 54 };
const ANCHO = ANCHO_PAGINA - MARGEN.izq - MARGEN.der;
const FONDO = ALTO_PAGINA - MARGEN.aba;

function limpiarGlifos(s: string): string {
  return s
    .replace(/→/g, ' a ')
    .replace(/←/g, ' <- ')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/  +/g, ' ');
}

function pasoRedondo(v: number): number {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v - 1e-9) return m * p;
  return 10 * p;
}

export type Celda = string | { texto: string; sub?: string; tono?: Tono; negrita?: boolean };
export interface Columna {
  titulo: string;
  ancho: number;
  alinear?: 'left' | 'right' | 'center';
}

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

  /** Encabezado editorial de sección con barra vertical Cobalt y etiqueta superior. */
  seccion(titulo: string, pista?: string, capitulo?: string): void {
    this.asegurar(150);
    const yInicio = this.y;
    if (capitulo) {
      this.fuente('negrita', 7.2, C.acento).text(limpiarGlifos(capitulo).toUpperCase(), MARGEN.izq + 10, yInicio, { width: ANCHO - 10, characterSpacing: 0.8 });
    }
    const yTit = capitulo ? this.y + 2 : yInicio;
    this.fuente('negrita', 15.5, C.marino).text(limpiarGlifos(titulo), MARGEN.izq + 10, yTit, { width: ANCHO - 10 });
    let yFin = this.y;
    if (pista) {
      this.espacio(2);
      this.fuente('normal', 8.6, C.suave).text(limpiarGlifos(pista), MARGEN.izq + 10, this.y, { width: ANCHO - 10, lineGap: 1.4 });
      yFin = this.y;
    }
    const barH = Math.max(20, yFin - yInicio);
    this.doc.roundedRect(MARGEN.izq, yInicio + 1, 3.2, barH - 2, 1.5).fill(C.acento);
    this.doc.moveTo(MARGEN.izq, yFin + 5).lineTo(MARGEN.izq + ANCHO, yFin + 5).lineWidth(0.6).strokeColor(C.reglaSuave).stroke();
    this.y = yFin + 13;
  }

  subtitulo(texto: string, pista?: string, reserva = 58): void {
    this.asegurar(reserva);
    this.fuente('negrita', 10.8, C.marino).text(limpiarGlifos(texto), MARGEN.izq, this.y, { width: ANCHO });
    if (pista) this.fuente('normal', 8.3, C.suave).text(limpiarGlifos(pista), MARGEN.izq, this.y + 1, { width: ANCHO, lineGap: 1.2 });
    this.espacio(7);
  }

  parrafo(texto: string, tam = 9.3, color = C.tinta, peso: keyof typeof FUENTE = 'normal'): void {
    const t = limpiarGlifos(texto);
    const h = this.fuente(peso, tam, color).heightOfString(t, { width: ANCHO, lineGap: 2 });
    this.asegurar(h + 4);
    this.fuente(peso, tam, color).text(t, MARGEN.izq, this.y, { width: ANCHO, lineGap: 2 });
    this.espacio(6);
  }

  pastilla(x: number, y: number, texto: string, tono: Tono, tam = 7.3): number {
    const t = limpiarGlifos(texto);
    const [color, fondo] = TONO[tono];
    this.doc.font('medio').fontSize(tam);
    const w = this.doc.widthOfString(t) + 10;
    this.doc.roundedRect(x, y, w, tam + 5, (tam + 5) / 2).fill(fondo);
    this.doc.fillColor(color).text(t, x + 5, y + 2.4, { lineBreak: false });
    return w;
  }

  barra(x: number, y: number, w: number, h: number, valor: number, color: string, marca?: number | null): void {
    const v = Math.max(0, Math.min(1, valor));
    this.doc.roundedRect(x, y, w, h, h / 2).fill(C.hundido);
    if (v > 0) this.doc.roundedRect(x, y, Math.max(h, w * v), h, h / 2).fill(color);
    if (marca != null) {
      const mx = x + w * Math.max(0, Math.min(1, marca));
      this.doc.rect(mx - 0.8, y - 2.5, 1.6, h + 5).fill(C.marino);
    }
  }

  apilada(x: number, y: number, w: number, h: number, conteo: Record<Estado, number>): void {
    const partes: [string, number][] = [
      [C.crit, conteo.crit],
      [C.mod, conteo.mod],
      [C.ok, conteo.ok],
      ['#CBD5E1', conteo.nd + conteo.sm],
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

  /** Tarjetas KPI corporativas con filete superior Cobalt Blue. */
  datos(items: { etiqueta: string; valor: string; pie: string; delta?: string; deltaSigno?: number }[], columnas = 3): void {
    const sep = 8;
    const w = (ANCHO - sep * (columnas - 1)) / columnas;
    const h = items.some((x) => x.delta) ? 66 : 56;
    for (let i = 0; i < items.length; i += columnas) {
      this.asegurar(h + sep);
      const y = this.y;
      items.slice(i, i + columnas).forEach((it, j) => {
        const x = MARGEN.izq + j * (w + sep);
        this.doc.save();
        this.doc.roundedRect(x, y, w, h, 6).fill(C.blanco);
        this.doc.roundedRect(x, y, w, h, 6).clip();
        this.doc.rect(x, y, w, 2.2).fill(C.acento);
        this.doc.restore();
        this.doc.roundedRect(x, y, w, h, 6).lineWidth(0.75).strokeColor(C.regla).stroke();

        this.fuente('medio', 7.3, C.suave).text(limpiarGlifos(it.etiqueta), x + 9, y + 8, { width: w - 18, lineBreak: false, ellipsis: true });
        this.fuente('negrita', 16, C.marino).text(limpiarGlifos(it.valor), x + 9, y + 19, { width: w - 18, lineBreak: false, ellipsis: true });
        this.fuente('normal', 7.3, C.suave).text(limpiarGlifos(it.pie), x + 9, y + 39, { width: w - 18, lineBreak: false, ellipsis: true });
        if (it.delta) {
          this.fuente('medio', 7.3, it.deltaSigno && it.deltaSigno > 0 ? C.ok : C.crit).text(limpiarGlifos(it.delta), x + 9, y + 51, {
            width: w - 18,
            lineBreak: false,
            ellipsis: true,
          });
        }
      });
      this.y = y + h + sep;
    }
    this.espacio(4);
  }

  filasBarra(filas: { nombre: string; valor: number; marca?: number | null; texto: string; color?: string }[], anchoNombre = 0.38): void {
    const wn = ANCHO * anchoNombre;
    const wt = 56;
    const wb = ANCHO - wn - wt - 16;
    for (const f of filas) {
      this.asegurar(17);
      const y = this.y;
      this.fuente('normal', 8.6, C.tinta).text(f.nombre, MARGEN.izq, y, { width: wn, lineBreak: false, ellipsis: true });
      this.barra(MARGEN.izq + wn + 8, y + 2.5, wb, 6.5, f.valor, f.color ?? C.acento, f.marca);
      this.fuente('negrita', 8.6, C.marino).text(f.texto, MARGEN.izq + ANCHO - wt, y, { width: wt, align: 'right', lineBreak: false });
      this.y = y + 16;
    }
    this.espacio(4);
  }

  /** Tabla corporativa con cabecera oscura, cebreado y repetición limpia entre páginas. */
  tabla(columnas: Columna[], filas: Celda[][]): void {
    if (!filas.length) return;
    const anchos = columnas.map((c) => c.ancho * ANCHO);
    const xs = anchos.reduce<number[]>((a, _w, i) => [...a, (a[i - 1] ?? MARGEN.izq) + (i ? anchos[i - 1]! : 0)], []);
    const pad = 5;
    const hCab = 19;
    const encabezado = () => {
      const y = this.y;
      this.doc.roundedRect(MARGEN.izq, y, ANCHO, hCab, 4).fill(C.marino);
      columnas.forEach((c, i) =>
        this.fuente('medio', 7.1, C.blanco).text(c.titulo.toUpperCase(), xs[i]! + pad, y + 5.5, {
          width: anchos[i]! - pad * 2,
          align: c.alinear ?? 'left',
          lineBreak: false,
          ellipsis: true,
        }),
      );
      this.y = y + hCab + 2;
    };
    const alto = (fila: Celda[]) =>
      Math.max(
        13,
        ...fila.map((c, i) => {
          const w = anchos[i]! - pad * 2;
          if (typeof c === 'string') return this.fuente('normal', 8).heightOfString(limpiarGlifos(c) || ' ', { width: w });
          if (c.tono) return 13;
          return (
            this.fuente(c.negrita ? 'medio' : 'normal', 8).heightOfString(limpiarGlifos(c.texto) || ' ', { width: w }) +
            (c.sub ? this.fuente('normal', 6.9).heightOfString(limpiarGlifos(c.sub), { width: w }) + 1 : 0)
          );
        }),
      ) + 6.5;

    this.asegurar(hCab + 4 + alto(filas[0]!));
    encabezado();
    filas.forEach((fila, idx) => {
      const h = alto(fila);
      if (this.y + h > FONDO) {
        this.pagina();
        encabezado();
      }
      const y = this.y;
      if (idx % 2 === 1) {
        this.doc.rect(MARGEN.izq, y - 1, ANCHO, h - 1).fill(C.cebra);
      }
      fila.forEach((c, i) => {
        const x = xs[i]! + pad;
        const w = anchos[i]! - pad * 2;
        const alinear = columnas[i]!.alinear ?? 'left';
        if (typeof c === 'string') {
          this.fuente('normal', 8, C.tinta).text(limpiarGlifos(c), x, y + 2, { width: w, align: alinear });
        } else if (c.tono) {
          const t = limpiarGlifos(c.texto);
          const tw = Math.min(w, this.doc.font('medio').fontSize(7.3).widthOfString(t) + 10);
          const px = alinear === 'right' ? x + w - tw : alinear === 'center' ? x + (w - tw) / 2 : x;
          this.pastilla(px, y + 1.2, t, c.tono);
        } else {
          this.fuente(c.negrita ? 'medio' : 'normal', 8, C.tinta).text(limpiarGlifos(c.texto), x, y + 2, { width: w, align: alinear });
          if (c.sub) this.fuente('normal', 6.9, C.suave).text(limpiarGlifos(c.sub), x, this.doc.y, { width: w, align: alinear });
        }
      });
      this.doc.moveTo(MARGEN.izq, y + h - 1).lineTo(MARGEN.izq + ANCHO, y + h - 1).lineWidth(0.45).strokeColor(C.reglaSuave).stroke();
      this.y = y + h;
    });
    this.espacio(8);
  }

  grafico(o: {
    series: { nombre: string; valores: (number | null)[]; discontinua?: boolean }[];
    xs: number[];
    mes: number;
    yMax: number;
    fmtY: (v: number) => string;
    fmtX: (m: number) => string;
    alto?: number;
  }): void {
    const alto = o.alto ?? 160;
    this.asegurar(alto + 30);
    const izq = MARGEN.izq + 36;
    const der = MARGEN.izq + ANCHO - 110;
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
      d.moveTo(izq, Y(v)).lineTo(der, Y(v)).lineWidth(0.5).strokeColor(C.reglaSuave).stroke();
      this.fuente('normal', 7, C.suave).text(o.fmtY(v), MARGEN.izq, Y(v) - 3.5, { width: 32, align: 'right', lineBreak: false });
    }
    const cada = Math.max(1, Math.ceil(o.xs.length / 8));
    o.xs.forEach((m, i) => {
      if ((i % cada === 0 && X(x1) - X(m) > 40) || m === x1) {
        this.fuente('normal', 7, C.suave).text(o.fmtX(m), X(m) - 25, aba + 5, { width: 50, align: 'center', lineBreak: false });
      }
    });
    d.save().fillOpacity(0.45).rect(X(o.mes), arr, der - X(o.mes), aba - arr).fill(C.hundido).restore();
    d.moveTo(X(o.mes), arr - 3).lineTo(X(o.mes), aba).lineWidth(1.2).strokeColor(C.marino).stroke();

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
        d.lineWidth(1.9).strokeColor(color).lineJoin('round').stroke();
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

function tonoEstadoIa(estado: string): Tono {
  if (estado === 'operativo' || estado === 'Mitigado' || estado === 'Cumple' || estado === 'aprobada') return 'ok';
  if (estado === 'alerta' || estado === 'rechazada') return 'crit';
  if (estado === 'fallback' || estado === 'piloto' || estado === 'pendiente') return 'acc';
  return 'mod';
}

function dibujarEmblemaLogo(doc: Doc, logo: Buffer | null, x: number, y: number, caja: number): void {
  doc.roundedRect(x, y, caja, caja, Math.round(caja * 0.22)).fill(C.marinoAlto);
  doc.roundedRect(x, y, caja, caja, Math.round(caja * 0.22)).lineWidth(0.9).strokeColor(C.marinoBorde).stroke();
  if (logo) {
    const pad = Math.max(3, Math.round(caja * 0.14));
    doc.image(logo, x + pad, y + pad, { fit: [caja - pad * 2, caja - pad * 2], align: 'center', valign: 'center' });
  } else {
    doc.font('negrita').fontSize(Math.round(caja * 0.5)).fillColor(C.blanco).text('T', x, y + Math.round(caja * 0.22), { width: caja, align: 'center' });
  }
}

export async function dibujarInforme(m: ModeloInforme, opciones: { comprimir?: boolean } = {}): Promise<Buffer> {
  const logo = cargarLogoAstronauta();
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: MARGEN.arr, bottom: MARGEN.aba, left: MARGEN.izq, right: MARGEN.der },
    bufferPages: true,
    compress: opciones.comprimir ?? true,
    info: {
      Title: `Informe Ejecutivo de Gobierno de TI, Datos e IA · ${m.tablero.nombre} · mes ${m.corte.mes}`,
      Author: `${m.generado.por}${m.generado.rol ? ` (${m.generado.rol})` : ''} · TECNIFICATE S.A.S.`,
      Subject: `Corte del mes ${m.corte.mes}, escenario ${m.escenario.nombre} · ISO/IEC 38500 · ISO/IEC 42001 · CONPES 4144`,
      Creator: 'Consola Ejecutiva CIO · TECNIFICATE S.A.S.',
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

  /* ---------- Portada corporativa superior ---------- */
  doc.rect(0, 0, ANCHO_PAGINA, 86).fill(C.marino);
  doc.rect(0, 86, ANCHO_PAGINA, 3.5).fill(C.acento);
  dibujarEmblemaLogo(doc, logo, MARGEN.izq, 18, 50);

  L.fuente('medio', 7.2, C.acentoClaro).text('SISTEMA INTEGRADO DE GOBIERNO CORPORATIVO', MARGEN.izq + 62, 20, { width: 290, characterSpacing: 0.7 });
  L.fuente('negrita', 15.5, C.blanco).text('TECNIFÍCATE S.A.S.', MARGEN.izq + 62, 31, { width: 290 });
  L.fuente('normal', 8.3, '#94A3B8').text('Technology for all · NIT 901.345.782-4 · Girardot, Colombia', MARGEN.izq + 62, 51, { width: 290 });

  doc.roundedRect(ANCHO_PAGINA - MARGEN.der - 134, 20, 134, 18, 4).fill('#1E3A8A');
  L.fuente('negrita', 7.2, C.blanco).text('DOSSIER EJECUTIVO CIO', ANCHO_PAGINA - MARGEN.der - 134, 25, { width: 134, align: 'center', lineBreak: false });
  L.fuente('normal', 7.2, '#CBD5E1').text('ISO/IEC 38500 · ISO/IEC 42001', ANCHO_PAGINA - MARGEN.der - 170, 44, { width: 170, align: 'right' });
  L.fuente('normal', 7.2, '#94A3B8').text('NIST AI RMF · COBIT 2019 · Ley 1581', ANCHO_PAGINA - MARGEN.der - 170, 56, { width: 170, align: 'right' });

  L.y = 104;
  L.fuente('negrita', 22.5, C.marino).text('Informe ejecutivo de gobierno de TI, Datos e IA', MARGEN.izq, L.y, { width: ANCHO });
  L.fuente('medio', 11.5, C.acento).text(m.corte.titulo, MARGEN.izq, L.y + 2, { width: ANCHO });
  L.espacio(10);

  const meta: [string, string][] = [
    ['Tablero y versión', `${m.tablero.nombre} (revisión ${m.tablero.revision})`],
    ['Escenario analizado', `${m.escenario.nombre}: ${m.escenario.parametros.join(', ')}`],
    ['Ciclo y alcance', `${{ 1: 'Mensual', 3: 'Trimestral', 4: 'Cuatrimestral', 6: 'Semestral' }[c.corte.ciclo] ?? `${c.corte.ciclo} meses`} · ${m.sgia ? 'PETI 36 meses + Evaluador OCDE + Consola SGIA' : 'PETI y Balanced Scorecard 36 meses'}`],
    ['Emitido por', `${m.generado.cuando}${m.generado.por ? ` · ${m.generado.por}${m.generado.rol ? ` (${m.generado.rol})` : ''}` : ''}`],
  ];
  const altoMeta = meta.reduce((a, [, v]) => a + L.fuente('normal', 8.5).heightOfString(v, { width: ANCHO - 140 }) + 5, 12);
  const yMeta = L.y;
  doc.roundedRect(MARGEN.izq, yMeta, ANCHO, altoMeta, 6).fill(C.cebra);
  doc.roundedRect(MARGEN.izq, yMeta, ANCHO, altoMeta, 6).lineWidth(0.75).strokeColor(C.regla).stroke();
  doc.rect(MARGEN.izq, yMeta + 4, 3, altoMeta - 8).fill(C.acento);
  let ym = yMeta + 8;
  for (const [k, v] of meta) {
    L.fuente('medio', 8.4, C.suave).text(k, MARGEN.izq + 13, ym, { width: 112 });
    L.fuente('normal', 8.4, C.tinta).text(v, MARGEN.izq + 128, ym, { width: ANCHO - 140 });
    ym = doc.y + 4.5;
  }
  L.y = yMeta + altoMeta + 13;
  L.parrafo(m.lede, 11.2, C.marino, 'medio');
  L.datos(m.datos);

  L.subtitulo('Alertas estratégicas para la dirección', 'Recalculadas automáticamente según el corte, el escenario activo y los datos reales.');
  for (const a of c.alertas) {
    const h = L.fuente('normal', 8.3).heightOfString(a.detalle, { width: ANCHO - 16 }) + 17;
    L.asegurar(h + 4);
    const y = L.y;
    const color = a.severidad === 'crit' ? C.crit : a.severidad === 'mod' ? C.mod : a.severidad === 'ok' ? C.ok : C.acento;
    doc.roundedRect(MARGEN.izq, y, ANCHO, h - 1, 4).fill(C.cebra);
    doc.rect(MARGEN.izq, y + 3, 3, h - 7).fill(color);
    L.fuente('medio', 9, C.marino).text(a.titulo, MARGEN.izq + 12, y + 4, { width: ANCHO - 18 });
    L.fuente('normal', 8.2, C.suave).text(a.detalle, MARGEN.izq + 12, doc.y + 1, { width: ANCHO - 18 });
    L.y = y + h + 3;
  }
  L.espacio(3);
  L.subtitulo('Nota metodológica', undefined, 65);
  L.parrafo(m.nota, 8, C.suave);

  /* ---------- Capítulo 1: Balanced Scorecard ---------- */
  L.espacio(8);
  L.seccion('Balanced Scorecard (BSC)', `${c.indicadores.length} indicadores distribuidos en las cuatro perspectivas estratégicas.`, '01 · Desempeño estratégico');
  L.subtitulo('Salud por perspectiva');
  for (const p of m.perspectivas) {
    L.asegurar(18);
    const y = L.y;
    L.fuente('normal', 8.8).text(p.nombre, MARGEN.izq, y, { width: 170, lineBreak: false });
    L.apilada(MARGEN.izq + 175, y + 2, ANCHO - 175 - 60, 8, p.conteo);
    L.fuente('negrita', 8.8, C.marino).text(p.indice == null ? '—' : `${nf(p.indice)} %`, MARGEN.izq + ANCHO - 50, y, { width: 50, align: 'right', lineBreak: false });
    L.y = y + 15;
  }
  let lx = MARGEN.izq;
  for (const [color, t] of [
    [C.crit, 'Crítico'],
    [C.mod, 'Moderado'],
    [C.ok, 'Normal'],
    ['#CBD5E1', 'Sin medir o sin meta'],
  ] as const) {
    doc.roundedRect(lx, L.y + 1, 7, 7, 2).fill(color);
    L.fuente('normal', 7.4, C.suave).text(t, lx + 10, L.y, { lineBreak: false });
    lx += 22 + doc.widthOfString(t);
  }
  L.espacio(16);
  L.subtitulo('Indicadores al corte', 'Un asterisco (*) identifica proyecciones calculadas cuando aún no existe medición registrada para el mes.');
  L.tabla(
    [
      { titulo: 'Indicador', ancho: 0.44 },
      { titulo: 'Al corte', ancho: 0.11, alinear: 'right' },
      { titulo: 'Meta', ancho: 0.11, alinear: 'right' },
      { titulo: 'Avance / esp.', ancho: 0.18, alinear: 'right' },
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
  L.subtitulo('Trayectoria del gobierno de TI (36 meses)', 'Evolución comparada sobre escala 0–100 %. La zona sombreada corresponde a la proyección posterior al corte.', 175);
  L.grafico({ series: m.series.trayectoria, xs: m.series.xs, mes: c.corte.mes, yMax: 100, fmtY: (v) => `${nf(v)} %`, fmtX: (x) => `Mes ${x}`, alto: 132 });

  /* ---------- Capítulo 2: Madurez digital ---------- */
  L.espacio(8);
  L.seccion('Madurez digital y diagnóstico BSC', 'Diecisiete criterios bajo ISO/IEC 38500 y resultado por elemento de ejecución.', '02 · Madurez institucional');
  L.datos(
    [
      { etiqueta: 'Nivel general al corte', valor: `${nf(m.madurez.general, 2)} / 5`, pie: m.madurez.nivel },
      { etiqueta: 'Línea base (mes 0)', valor: `${nf(m.madurez.base, 2)} / 5`, pie: 'Punto de partida inicial' },
      { etiqueta: 'Meta institucional', valor: `${nf(m.madurez.meta, 2)} / 5`, pie: 'Promedio objetivo de criterios' },
    ],
    3,
  );
  L.subtitulo('Madurez por dimensión', 'La marca vertical indica la meta esperada por dimensión.');
  L.filasBarra(c.madurez.dimensiones.map((d) => ({ nombre: d.nombre, valor: d.nivel / 5, marca: d.meta / 5, texto: nf(d.nivel, 1) })));
  L.subtitulo('Principios de ISO/IEC 38500', 'Promedio de criterios por principio (base 100). La marca vertical refleja la línea base.');
  L.filasBarra(
    c.madurez.iso.map((p) => ({
      nombre: `${p.nombre} (${p.criterios.map((x) => x.id).join(', ')})`,
      valor: (p.valor ?? 0) / 100,
      marca: p.valorBase == null ? null : p.valorBase / 100,
      texto: p.valor == null ? '—' : `${nf(p.valor)} %`,
    })),
    0.42,
  );
  L.subtitulo('Brechas de madurez priorizadas', 'Prioridad = brecha al corte × riesgo. Top 6 brechas críticas.', 110);
  L.tabla(
    [
      { titulo: 'Criterio', ancho: 0.5 },
      { titulo: 'Nivel', ancho: 0.1, alinear: 'right' },
      { titulo: 'Meta', ancho: 0.1, alinear: 'right' },
      { titulo: 'Riesgo', ancho: 0.1, alinear: 'right' },
      { titulo: 'Prioridad', ancho: 0.1, alinear: 'right' },
      { titulo: 'Base', ancho: 0.1, alinear: 'right' },
    ],
    c.madurez.brechas.slice(0, 6).map((b) => [{ texto: `${b.id} · ${b.nombre}`, negrita: true }, nf(b.nivel, 2), nf(b.meta, 1), String(b.riesgo), nf(b.prioridad, 1), nf(b.prioridadBase, 1)]),
  );
  L.subtitulo('Diagnóstico BSC por elemento', `Puntaje global: ${m.bsc.total} / 400 (${nf(m.bsc.porcentaje, 1)} %) · Nivel ${m.bsc.nivel}.`);
  L.filasBarra(m.bsc.elementos.map((e) => ({ nombre: e.nombre, valor: e.valor / 100, texto: `${nf(e.valor)} / 100`, color: e.valor <= 40 ? C.crit : e.valor <= 60 ? C.mod : e.valor <= 80 ? C.proj : C.ok })));

  /* ---------- Capítulo 3: Portafolio ---------- */
  L.espacio(8);
  const p = c.resumen.presupuesto;
  L.seccion('Portafolio PETI y método Cassidy', `Priorización estratégica de proyectos e inversión acumulada de ${c.acciones.length} iniciativas en 4 fases.`, '03 · Inversiones y valor');
  L.datos(
    [
      { etiqueta: 'Presupuesto ejecutado', valor: `US$ ${nf(p.ejecutado)}`, pie: `Esperado US$ ${nf(p.esperado)} de ${nf(p.total)}` },
      { etiqueta: 'Beneficio estimado', valor: `US$ ${nf(p.beneficio)}`, pie: `Plan base US$ ${nf(p.beneficioPlan)}` },
      { etiqueta: 'Relación beneficio / costo', valor: nf(p.bc, 2), pie: p.bcEstimado ? 'Estimado del PETI' : 'Real al corte' },
    ],
    3,
  );
  L.subtitulo('Curva de inversión y beneficio acumulados (USD)');
  L.grafico({
    series: m.series.presupuesto,
    xs: m.series.xs,
    mes: c.corte.mes,
    yMax: m.series.topePresupuesto,
    fmtY: (v) => (v >= 1000 ? `${nf(v / 1000, v % 1000 ? 1 : 0)} mil` : nf(v)),
    fmtX: (x) => `Mes ${x}`,
    alto: 145,
  });
  L.subtitulo('Priorización con el método Cassidy');
  const maxC = Math.max(1, ...c.cassidy.map((x) => x.puntaje));
  L.filasBarra(c.cassidy.map((x, i) => ({ nombre: `${i + 1}. ${x.nombre}`, valor: x.puntaje / maxC, texto: String(x.puntaje) })), 0.34);
  L.subtitulo('Detalle de proyectos');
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

  /* ---------- Capítulo 4: Plan de acción y riesgos PETI ---------- */
  L.espacio(8);
  L.seccion('Plan de acción, riesgos y causas COBIT', 'Seguimiento a las 13 acciones estratégicas, matriz de riesgos del plan y causas críticas.', '04 · Ejecución y riesgos');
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
  L.subtitulo('Matriz de riesgos del plan', 'Exposición = Probabilidad × Impacto (escala 1 a 9).', 95);
  L.tabla(
    [
      { titulo: 'Riesgo', ancho: 0.34 },
      { titulo: 'P × I', ancho: 0.1, alinear: 'right' },
      { titulo: 'Zona', ancho: 0.12 },
      { titulo: 'Plan de respuesta', ancho: 0.44 },
    ],
    c.riesgos.map((r, i) => [
      { texto: `${i + 1}. ${r.nombre}`, negrita: true },
      `${r.probabilidad} × ${r.impacto} = ${r.exposicion}`,
      { texto: r.nivel === 'crit' ? 'Alta' : r.nivel === 'mod' ? 'Media' : 'Baja', tono: r.nivel },
      r.respuesta || 'Sin respuesta definida',
    ]),
  );
  L.subtitulo('Causas críticas y objetivos COBIT 2019', undefined, 95);
  L.tabla(
    [
      { titulo: 'Causa raíz', ancho: 0.42 },
      { titulo: 'Objetivos COBIT', ancho: 0.25 },
      { titulo: 'Avance', ancho: 0.11, alinear: 'right' },
      { titulo: 'Indicadores', ancho: 0.22 },
    ],
    c.causas.map((x) => [{ texto: x.nombre, negrita: true }, x.cobit, `${nf(x.avance)} %`, x.indicadores.map((k) => `${k.id} ${ETIQUETA_ESTADO[k.estado].toLowerCase()}`).join(', ')]),
  );

  /* ---------- Capítulo 5: Rendición de cuentas ---------- */
  L.espacio(8);
  L.seccion('Rendición de cuentas e historial', 'Cambios del período, próximos hitos del cronograma y trazabilidad de modificaciones.', '05 · Trazabilidad PETI');
  L.subtitulo(`Variaciones del período (mes ${Math.max(0, c.corte.mes - c.corte.ciclo)} a ${c.corte.mes})`);
  if (c.cambios.length) {
    L.tabla(
      [
        { titulo: 'Cambio detectado', ancho: 0.78 },
        { titulo: 'Estado', ancho: 0.22 },
      ],
      c.cambios.map((x) => [x.texto, { texto: x.etiqueta, tono: x.clase }]),
    );
  } else L.parrafo(c.corte.mes === 0 ? 'Corte inicial del plan (mes 0).' : 'Sin cambios de estado en el período.', 8.8, C.suave);
  L.subtitulo('Próximos hitos');
  if (c.hitos.length) {
    L.tabla(
      [
        { titulo: 'Mes', ancho: 0.09, alinear: 'right' },
        { titulo: 'Hito estratégico', ancho: 0.69 },
        { titulo: 'Responsable', ancho: 0.22 },
      ],
      c.hitos.map((h) => [String(h.mes), h.texto, h.responsable]),
    );
  } else L.parrafo('No quedan hitos pendientes dentro del horizonte de 36 meses.', 8.8, C.suave);
  L.subtitulo('Últimos cambios registrados en el tablero');
  if (m.historial.length) {
    L.tabla(
      [
        { titulo: 'Fecha', ancho: 0.22 },
        { titulo: 'Responsable', ancho: 0.22 },
        { titulo: 'Cambio realizado', ancho: 0.48 },
        { titulo: 'Rev.', ancho: 0.08, alinear: 'right' },
      ],
      m.historial.map((h) => [h.cuando, { texto: h.persona, sub: h.rol }, h.resumen, h.revision == null ? '—' : String(h.revision)]),
    );
  } else L.parrafo('El historial del tablero todavía no registra modificaciones.', 8.8, C.suave);

  /* ---------- Capítulos unificados 6 y 7 (cuando hay estado SGIA + Evaluador IA) ---------- */
  if (m.sgia) {
    const sg = m.sgia;
    L.espacio(8);
    L.seccion(
      'Evaluación de Gobernanza de IA (OCDE · USC · CONPES 4144)',
      `Instrumento diagnóstico de 30 preguntas (${sg.evaluador.escenarioLabel} · Sector ${sg.evaluador.sector}) e instrumentos consolidados de madurez.`,
      '06 · Gobernanza de IA',
    );
    L.datos(
      [
        { etiqueta: 'Puntaje ponderado IA', valor: `${nf(sg.evaluador.globalPct, 2)} %`, pie: `Meta 18 meses: ${nf(sg.evaluador.globalMetaPct, 2)} %` },
        { etiqueta: 'Nivel de madurez USC', valor: sg.evaluador.nivel, pie: `Rango ${sg.evaluador.rangoNivel} · Promedio simple ${nf(sg.evaluador.simplePct, 1)} %` },
        { etiqueta: 'Última actualización SQL', valor: sg.evaluador.sector, pie: `${sg.evaluador.actualizadoPor} · ${sg.evaluador.actualizadoEn}` },
      ],
      3,
    );
    L.subtitulo('Cumplimiento por dimensión evaluadora frente a meta TO-BE (18 meses)');
    L.filasBarra(
      sg.evaluador.categorias.map((cat) => ({
        nombre: `${cat.nombre} · ${cat.marco} (${cat.pesoPct} %)`,
        valor: cat.actualPct / 100,
        marca: cat.metaPct / 100,
        texto: `${nf(cat.actualPct, 1)} %`,
      })),
      0.46,
    );
    L.subtitulo('Consolidado de instrumentos de madurez (TI · Datos · IA)');
    L.tabla(
      [
        { titulo: 'Dominio e instrumento', ancho: 0.48 },
        { titulo: 'Línea base', ancho: 0.12, alinear: 'right' },
        { titulo: 'Actual', ancho: 0.12, alinear: 'right' },
        { titulo: 'Meta', ancho: 0.12, alinear: 'right' },
        { titulo: 'Cierre', ancho: 0.16, alinear: 'right' },
      ],
      sg.consolidado.map((ins) => [
        { texto: ins.framework, sub: ins.instrument, negrita: true },
        `${nf(ins.baseline, 1)} %`,
        `${nf(ins.current, 2)} %`,
        `${nf(ins.target, 1)} %`,
        `${Math.round(ins.cierrePct)} %`,
      ]),
    );
    L.subtitulo('Hoja de ruta de cierre de brechas de IA (ACT-01..ACT-07)', undefined, 100);
    L.tabla(
      [
        { titulo: 'Horizonte', ancho: 0.13 },
        { titulo: 'Iniciativa y entregable', ancho: 0.42 },
        { titulo: 'Marcos', ancho: 0.21 },
        { titulo: 'USD', ancho: 0.08, alinear: 'right' },
        { titulo: 'Responsable', ancho: 0.16 },
      ],
      sg.hojaRutaIa.map((item) => [
        `${item.horizonte} (${item.codigo})`,
        { texto: item.iniciativa, sub: item.entregable, negrita: true },
        item.marcos,
        String(item.usd),
        item.responsable,
      ]),
    );

    L.espacio(8);
    L.seccion(
      'Operación SGIA en vivo, riesgos NIST y bitácora SHA-256',
      'Inventario productivo SIA-01..04, auditoría Fairlearn, catálogo PII Ley 1581 y trazabilidad criptográfica inmutable.',
      '07 · Operación SGIA e Integridad',
    );
    const promEq = sg.equidad.length ? sg.equidad.reduce((a, e) => a + e.actual, 0) / sg.equidad.length : 0;
    const hallPii = sg.conjuntosDatos.reduce((a, d) => a + d.hallazgos, 0);
    L.datos(
      [
        { etiqueta: 'Sistemas de IA activos', valor: `${sg.sistemas.length} sistemas`, pie: `${sg.decisionesPendientes} decisiones pendientes en comité` },
        { etiqueta: 'Equidad Fairlearn', valor: `${nf(promEq, 1)} % brecha`, pie: `Umbral máx. <= 5,0 % · ${hallPii} hallazgos PII` },
        { etiqueta: 'Cadena SHA-256', valor: sg.cadena.valida ? 'Íntegra' : 'Revisar', pie: `${sg.cadena.entradas} registros · cabeza ${sg.cadena.cabeza.slice(0, 10)}…` },
      ],
      3,
    );
    L.subtitulo('Inventario de sistemas de IA (ISO/IEC 42001 · EU AI Act)', undefined, 100);
    L.tabla(
      [
        { titulo: 'Sistema y producto', ancho: 0.32 },
        { titulo: 'Clasificación / Etapa', ancho: 0.24 },
        { titulo: 'Estado', ancho: 0.16 },
        { titulo: 'Precisión', ancho: 0.11, alinear: 'right' },
        { titulo: 'PSI', ancho: 0.08, alinear: 'right' },
        { titulo: 'Latencia', ancho: 0.09, alinear: 'right' },
      ],
      sg.sistemas.map((s) => [
        { texto: `${s.codigo} · ${s.nombre}`, sub: s.producto, negrita: true },
        { texto: s.clasificacionEu, sub: s.etapaCiclo },
        { texto: s.estadoLabel, tono: tonoEstadoIa(s.estado) },
        s.precisionPct == null ? '—' : `${nf(s.precisionPct, 1)} %`,
        s.derivaPsi == null ? '—' : nf(s.derivaPsi, 3),
        s.latenciaMs == null ? '—' : `${Math.round(s.latenciaMs)} ms`,
      ]),
    );
    L.subtitulo('Riesgos algorítmicos NIST AI RMF (RSK-01..RSK-06)');
    L.tabla(
      [
        { titulo: 'Riesgo y sistema', ancho: 0.36 },
        { titulo: 'Función', ancho: 0.11 },
        { titulo: 'Inh.', ancho: 0.06, alinear: 'right' },
        { titulo: 'Res.', ancho: 0.06, alinear: 'right' },
        { titulo: 'Control mitigante', ancho: 0.27 },
        { titulo: 'Estado', ancho: 0.14 },
      ],
      sg.riesgosIa.map((r) => [
        { texto: `${r.codigo} · ${r.titulo}`, sub: r.sistemaCodigo, negrita: true },
        r.funcionNist,
        String(r.inherente),
        String(r.residual),
        r.control,
        { texto: r.estado, tono: tonoEstadoIa(r.estado) },
      ]),
    );
    L.subtitulo('Equidad territorial (Fairlearn) y catálogo PII (Ley 1581 de 2012)');
    L.tabla(
      [
        { titulo: 'Fuente / Métrica', ancho: 0.44 },
        { titulo: 'Alcance / Comparación', ancho: 0.26 },
        { titulo: 'Medición', ancho: 0.14, alinear: 'right' },
        { titulo: 'Estado', ancho: 0.16 },
      ],
      [
        ...sg.equidad.map((e) => [
          { texto: `${e.sistemaCodigo} · ${e.metrica}`, negrita: true },
          e.grupos,
          `${nf(e.actual, 1)} % (≤ ${nf(e.umbral, 1)} %)`,
          e.cumple ? { texto: 'Cumple umbral', tono: 'ok' as Tono } : { texto: 'Revisar', tono: 'crit' as Tono },
        ]),
        ...sg.conjuntosDatos.map((d) => [
          { texto: `${d.codigo} · ${d.nombre}`, sub: d.controlPii, negrita: true },
          d.origen,
          `${nf(d.completitud, 1)} % (${d.hallazgos} PII)`,
          d.hallazgos === 0 ? { texto: 'Protegido', tono: 'ok' as Tono } : { texto: `${d.hallazgos} hallazgos`, tono: 'crit' as Tono },
        ]),
      ],
    );
    L.subtitulo('Bitácora criptográfica reciente (SHA-256)', `Verificación íntegra sobre ${sg.cadena.entradas} registros encadenados.`, 120);
    L.tabla(
      [
        { titulo: 'ID', ancho: 0.06 },
        { titulo: 'Fecha / Ámbito', ancho: 0.24 },
        { titulo: 'Evento y evidencia', ancho: 0.44 },
        { titulo: 'Actor', ancho: 0.12 },
        { titulo: 'Hash SHA-256', ancho: 0.14 },
      ],
      sg.bitacoraReciente.map((b) => [
        `#${b.id}`,
        { texto: b.ambito, sub: b.cuando, negrita: true },
        { texto: b.accion, sub: b.detalle },
        b.actor,
        `${b.huella.slice(0, 10)}…`,
      ]),
    );
  }

  /* ---------- Bloque de validación ejecutiva ---------- */
  L.asegurar(76);
  const yFirma = L.y + 6;
  doc.roundedRect(MARGEN.izq, yFirma, ANCHO, 64, 6).fill(C.cebra);
  doc.roundedRect(MARGEN.izq, yFirma, ANCHO, 64, 6).lineWidth(0.75).strokeColor(C.regla).stroke();
  L.fuente('negrita', 8.5, C.marino).text('VALIDACIÓN DE COMITÉ EJECUTIVO DE TI, DATOS E IA · TECNIFICATE S.A.S.', MARGEN.izq + 12, yFirma + 9, { width: ANCHO - 24 });
  const colsFirma = ['Gerencia General / CIO', 'Dirección de Arquitectura y TI', 'Auditoría Interna SGIA'];
  const wCol = (ANCHO - 24) / 3;
  colsFirma.forEach((cargo, i) => {
    const fx = MARGEN.izq + 12 + i * wCol;
    doc.moveTo(fx, yFirma + 42).lineTo(fx + wCol - 18, yFirma + 42).lineWidth(0.7).strokeColor(C.suave).stroke();
    L.fuente('normal', 7.3, C.suave).text(cargo, fx, yFirma + 46, { width: wCol - 18 });
  });

  /* ---------- Encabezados (pág. 2+) y pies continuos en todo el documento ---------- */
  const rango = doc.bufferedPageRange();
  for (let i = rango.start; i < rango.start + rango.count; i++) {
    doc.switchToPage(i);
    const arribaOrig = doc.page.margins.top;
    const abajoOrig = doc.page.margins.bottom;
    doc.page.margins.top = 0;
    doc.page.margins.bottom = 0;

    if (i > 0) {
      dibujarEmblemaLogo(doc, logo, MARGEN.izq, 14, 22);
      L.fuente('negrita', 8.5, C.marino).text('TECNIFÍCATE S.A.S.', MARGEN.izq + 28, 17, { lineBreak: false });
      L.fuente('normal', 7.6, C.suave).text('Informe Ejecutivo de Gobierno de TI, Datos e IA', MARGEN.izq + 28, 28, { lineBreak: false });
      L.fuente('medio', 7.6, C.acento).text(m.corte.titulo, MARGEN.izq + ANCHO - 200, 22, { width: 200, align: 'right', lineBreak: false });
      doc.moveTo(MARGEN.izq, 44).lineTo(MARGEN.izq + ANCHO, 44).lineWidth(0.6).strokeColor(C.regla).stroke();
    }

    doc.moveTo(MARGEN.izq, ALTO_PAGINA - 38).lineTo(MARGEN.izq + ANCHO, ALTO_PAGINA - 38).lineWidth(0.6).strokeColor(C.regla).stroke();
    L.fuente('normal', 7.2, C.suave).text(
      `TECNIFÍCATE S.A.S. · NIT 901.345.782-4 · ${m.tablero.nombre} · ${m.escenario.nombre} · Rev. ${m.tablero.revision}`,
      MARGEN.izq,
      ALTO_PAGINA - 31,
      { width: ANCHO - 75, lineBreak: false, ellipsis: true },
    );
    L.fuente('negrita', 7.4, C.marino).text(`Página ${i + 1} de ${rango.count}`, MARGEN.izq + ANCHO - 75, ALTO_PAGINA - 31, {
      width: 75,
      align: 'right',
      lineBreak: false,
    });

    doc.page.margins.top = arribaOrig;
    doc.page.margins.bottom = abajoOrig;
  }
  doc.end();
  return listo;
}
