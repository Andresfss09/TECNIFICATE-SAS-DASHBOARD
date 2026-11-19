import type { Estado, Indicador, PuntoIndicador, Resultado, Tablero } from './tipos.js';

/** Nombre visible de cada estado del semáforo. */
export const ETIQUETA_ESTADO: Record<Estado, string> = {
  ok: 'Normal',
  mod: 'Moderado',
  crit: 'Crítico',
  nd: 'Por medir',
  sm: 'Sin meta',
};

const MES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MES_LARGO = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** Pasa la notación científica de JavaScript ("1.2e-7") a decimal corriente ("0.00000012"). */
function sinExponente(s: string): string {
  if (!s.includes('e')) return s;
  const [mant = '', exp = '0'] = s.split('e');
  const [ent = '', frac = ''] = mant.split('.');
  const digitos = ent + frac;
  const punto = ent.length + +exp;
  if (punto <= 0) return '0.' + '0'.repeat(-punto) + digitos;
  if (punto >= digitos.length) return digitos + '0'.repeat(punto - digitos.length);
  return digitos.slice(0, punto) + '.' + digitos.slice(punto);
}

/**
 * Número con formato colombiano: punto de miles, coma decimal y signo menos tipográfico.
 *
 * Redondea igual que `toLocaleString('es-CO')`: sobre la representación decimal más
 * corta del número y con los empates lejos de cero (1,005 → "1,01"; `toFixed` daría
 * "1.00"). No usa `Intl`, así que el resultado es idéntico en el servidor y en
 * cualquier navegador; una prueba lo compara contra `Intl` con miles de valores.
 */
export function nf(n: number, decimales = 0): string {
  const x = Number(n);
  if (!Number.isFinite(x)) return String(x);
  const d = Math.max(0, Math.trunc(decimales));
  const negativo = x < 0 || Object.is(x, -0);
  let [ent = '0', frac = ''] = sinExponente(String(Math.abs(x))).split('.');
  if (frac.length > d) {
    const sube = frac.charCodeAt(d) >= 53; /* el primer dígito descartado es 5 o más */
    frac = frac.slice(0, d);
    if (sube) {
      const dig = (ent + frac).split('');
      let i = dig.length - 1;
      for (; i >= 0; i--) {
        if (dig[i] === '9') dig[i] = '0';
        else {
          dig[i] = String(+dig[i]! + 1);
          break;
        }
      }
      if (i < 0) dig.unshift('1');
      const todo = dig.join('');
      ent = todo.slice(0, todo.length - d);
      frac = todo.slice(todo.length - d);
    }
  } else frac = frac.padEnd(d, '0');
  const miles = ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (negativo ? '−' : '') + miles + (d ? ',' + frac : '');
}

/** Como `nf`, pero con signo más para los positivos. */
export const sg = (n: number, decimales = 0): string => (n > 0 ? '+' : '') + nf(n, decimales);

/** Fecha de un mes del plan: "nov 2027" o, en largo, "noviembre de 2027". */
export function fecha(inicio: string, mes: number, largo = false): string {
  const [y, m] = inicio.split('-').map(Number) as [number, number];
  const i = m - 1 + mes;
  const anio = y + Math.floor(i / 12);
  const mm = ((i % 12) + 12) % 12;
  return largo ? `${MES_LARGO[mm]} de ${anio}` : `${MES_CORTO[mm]} ${anio}`;
}

/** Tipo de corte: línea base (mes 0), seguimiento (hasta hoy) o proyección (después de hoy). */
export function tipoCorte(mes: number, mesActual: number): 'Línea base' | 'Proyección' | 'Seguimiento' {
  return mes === 0 ? 'Línea base' : mes > mesActual ? 'Proyección' : 'Seguimiento';
}

/** `true` si el indicador se muestra como variación frente a una línea base aún sin medir. */
export const esRelativo = (k: Indicador): boolean => !!(k.simulacion?.relativa && k.lineaBase == null);

/** Valor de un indicador con su unidad: "52 %", "+2,9 %", "2 de 5", "40 h" o "—". */
export function formatoIndicador(k: Indicador, valor: number | null | undefined): string {
  if (valor == null) return '—';
  if (k.unidad.includes('de ')) return Math.round(valor) + k.unidad;
  return (esRelativo(k) && valor > 0 ? '+' : '') + nf(valor, k.decimales || 0) + k.unidad;
}

/** Texto de la meta de un indicador en un punto dado. */
export function textoMeta(k: Indicador, punto?: Pick<PuntoIndicador, 'meta'> | null): string {
  if (punto && punto.meta != null) return formatoIndicador(k, punto.meta);
  if (k.meta != null) return formatoIndicador(k, +k.meta);
  return k.metaTexto || 'Por fijar';
}

/** Meses de corte para un ciclo de seguimiento (1, 3, 4 o 6 meses), siempre con el último mes. */
export function periodos(horizonte: number, ciclo: number): number[] {
  const a: number[] = [];
  for (let t = 0; t <= horizonte; t += ciclo) a.push(t);
  if (a[a.length - 1] !== horizonte) a.push(horizonte);
  return a;
}

/**
 * Series de todos los indicadores en CSV (separador punto y coma, coma decimal),
 * listo para abrir en Excel con configuración regional de Colombia.
 */
export function csvIndicadores(tablero: Tablero, R: Resultado, ciclo = 1): string {
  const q = (v: unknown) => '"' + String(v).replace(/"/g, '""') + '"';
  const num = (v: number) => String(+v.toFixed(2)).replace('.', ',');
  const L = [
    ['KPI', 'Indicador', 'Mes', 'Fecha', 'Valor', 'Meta', 'Avance %', 'Esperado %', 'Estado', 'Tipo'].join(';'),
  ];
  for (const k of tablero.indicadores) {
    for (const t of periodos(R.horizonte, ciclo)) {
      const o = R.indicadores[k.id]![t]!;
      L.push(
        [
          k.id,
          q(k.indicador),
          t,
          fecha(tablero.meta.inicio, t),
          o.valor == null ? '' : num(o.valor),
          o.meta == null ? '' : num(+o.meta),
          o.avance == null ? '' : Math.round(o.avance * 100),
          Math.round(o.esperado * 100),
          ETIQUETA_ESTADO[o.estado],
          o.real ? 'real' : t > R.mesActual ? 'proyección' : 'línea base',
        ].join(';'),
      );
    }
  }
  return L.join('\n');
}
