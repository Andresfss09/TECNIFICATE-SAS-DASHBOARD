/**
 * Gráfico de líneas en SVG, sin librerías.
 *
 * - Un solo eje: todas las series comparten escala (las de este tablero van de 0 a 100 %).
 * - Trazo de 2 px, etiqueta directa al final de cada línea y leyenda debajo.
 * - Lo que pasa después del corte se dibuja más tenue: es proyección.
 * - Al pasar el puntero aparece una guía con los valores del mes; un clic mueve el corte.
 * - "Ver tabla" muestra los mismos datos como tabla (lectores de pantalla, impresión).
 */
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

export interface Serie {
  id: string;
  nombre: string;
  /** Un valor por mes, del 0 al horizonte. */
  valores: (number | null | undefined)[];
  color: string;
  discontinua?: boolean;
}

interface Props {
  series: Serie[];
  /** Meses que se dibujan (los del ciclo de seguimiento). */
  xs: number[];
  mes: number;
  yMin?: number;
  yMax: number;
  formatoY: (v: number) => string;
  etiquetaX: (mes: number) => string;
  etiqueta: string;
  alto?: number;
  alElegir?: (mes: number) => void;
}

function useAncho<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [ancho, setAncho] = useState(720);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new ResizeObserver(([e]) => e && setAncho(Math.max(260, Math.round(e.contentRect.width))));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, ancho] as const;
}

const MARGEN = { izq: 46, der: 160, arr: 12, aba: 26 };

/** Paso "redondo" para las marcas del eje: 1, 2, 2,5 o 5 por una potencia de 10. */
function pasoRedondo(v: number): number {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v - 1e-9) return m * p;
  return 10 * p;
}

/** Tope "redondo" para el eje: 88 → 100, 1,4 → 1,5, 23 000 → 25 000. */
export function topeRedondo(v: number): number {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v - 1e-9) return m * p;
  return 10 * p;
}

export function GraficoLineas({ series, xs, mes, yMin = 0, yMax: yPedido, formatoY, etiquetaX, etiqueta, alto = 230, alElegir }: Props) {
  /* Marcas cada paso redondo; el tope sube hasta la siguiente marca */
  const paso = pasoRedondo((yPedido - yMin) / 4);
  const yMax = yMin + Math.max(1, Math.ceil((yPedido - yMin) / paso - 1e-9)) * paso;
  const [ref, ancho] = useAncho<HTMLDivElement>();
  const [foco, setFoco] = useState<number | null>(null);
  const [tabla, setTabla] = useState(false);
  const estrecho = ancho < 520;
  const der = estrecho ? 12 : MARGEN.der;
  const w = ancho - MARGEN.izq - der;
  const h = alto - MARGEN.arr - MARGEN.aba;
  const x0 = xs[0] ?? 0;
  const x1 = xs[xs.length - 1] ?? 1;
  const X = (m: number) => MARGEN.izq + ((m - x0) / Math.max(1, x1 - x0)) * w;
  const Y = (v: number) => MARGEN.arr + h - ((Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * h;
  const marcas = Array.from({ length: Math.round((yMax - yMin) / paso) + 1 }, (_, i) => yMin + paso * i);
  const pasoX = Math.max(1, Math.ceil(xs.length / Math.max(2, Math.floor(w / 70))));

  const tramo = (s: Serie, desde: number, hasta: number) => {
    let d = '';
    let abierto = false;
    for (const m of xs) {
      if (m < desde || m > hasta) continue;
      const v = s.valores[m];
      if (v == null) {
        abierto = false;
        continue;
      }
      d += `${abierto ? 'L' : 'M'}${X(m).toFixed(1)},${Y(v).toFixed(1)}`;
      abierto = true;
    }
    return d;
  };

  /* Etiquetas al final de cada línea, separadas para que no se encimen */
  const finales = series
    .map((s) => {
      const m = [...xs].reverse().find((x) => s.valores[x] != null);
      return m == null ? null : { s, y: Y(s.valores[m]!), v: s.valores[m]! };
    })
    .filter((x): x is { s: Serie; y: number; v: number } => !!x)
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < finales.length; i++) finales[i]!.y = Math.max(finales[i]!.y, finales[i - 1]!.y + 13);

  const cercano = (clientX: number, el: SVGSVGElement) => {
    const r = el.getBoundingClientRect();
    const px = clientX - r.left;
    let mejor = xs[0]!;
    for (const m of xs) if (Math.abs(X(m) - px) < Math.abs(X(mejor) - px)) mejor = m;
    return mejor;
  };
  const mover = (e: PointerEvent<SVGSVGElement>) => setFoco(cercano(e.clientX, e.currentTarget));
  const teclado = (e: KeyboardEvent<SVGSVGElement>) => {
    const i = xs.indexOf(foco ?? mes);
    const j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1;
    if (j >= 0 && j < xs.length) {
      e.preventDefault();
      setFoco(xs[j]!);
    }
    if (e.key === 'Enter' && foco != null) alElegir?.(foco);
  };

  const enFoco = foco ?? null;
  const tipIzq = enFoco != null ? Math.min(ancho - 200, Math.max(0, X(enFoco) + 12)) : 0;

  return (
    <div className="graf" ref={ref}>
      {tabla ? (
        <div className="scroll-x">
          <table className="t">
            <caption className="sr">{etiqueta}</caption>
            <thead>
              <tr>
                <th>Mes</th>
                {series.map((s) => (
                  <th key={s.id} className="n">
                    {s.nombre}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {xs.map((m) => (
                <tr key={m} className={m === mes ? 'sel' : ''}>
                  <td>
                    {m} · {etiquetaX(m)}
                  </td>
                  {series.map((s) => (
                    <td key={s.id} className="n">
                      {s.valores[m] == null ? '—' : formatoY(s.valores[m]!)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <svg
          className="ch"
          width={ancho}
          height={alto}
          viewBox={`0 0 ${ancho} ${alto}`}
          role="img"
          aria-label={`${etiqueta}. Use las flechas para recorrer los meses y Enter para mover el corte.`}
          tabIndex={0}
          onPointerMove={mover}
          onPointerLeave={() => setFoco(null)}
          onBlur={() => setFoco(null)}
          onKeyDown={teclado}
          onClick={(e) => alElegir?.(cercano(e.clientX, e.currentTarget))}
          style={{ cursor: alElegir ? 'pointer' : undefined }}
        >
          {marcas.map((v) => (
            <g key={v}>
              <line x1={MARGEN.izq} x2={MARGEN.izq + w} y1={Y(v)} y2={Y(v)} className="rej" />
              <text x={MARGEN.izq - 6} y={Y(v) + 4} textAnchor="end" className="m eje">
                {formatoY(v)}
              </text>
            </g>
          ))}
          {xs.map((m, i) =>
            (i % pasoX === 0 && X(x1) - X(m) >= 52) || m === x1 ? (
              <text key={m} x={X(m)} y={alto - 8} textAnchor="middle" className="m eje">
                {etiquetaX(m)}
              </text>
            ) : null,
          )}
          {/* Lo que viene después del corte es proyección: se ve más tenue */}
          <rect x={X(mes)} y={MARGEN.arr} width={Math.max(0, MARGEN.izq + w - X(mes))} height={h} className="futuro" />
          <line x1={X(mes)} x2={X(mes)} y1={MARGEN.arr - 4} y2={MARGEN.arr + h} className="corte" />
          {series.map((s) => (
            <g key={s.id} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.discontinua ? '3 4' : undefined}>
              <path d={tramo(s, x0, mes)} />
              <path d={tramo(s, mes, x1)} opacity={0.5} />
            </g>
          ))}
          {!estrecho &&
            finales.map(({ s, y, v }) => (
              <text key={s.id} x={MARGEN.izq + w + 8} y={y + 4} className="lbl-serie">
                <tspan fill={s.color}>●</tspan> {s.nombre.length > 19 ? `${s.nombre.slice(0, 18)}…` : s.nombre} {formatoY(v)}
              </text>
            ))}
          {enFoco != null && (
            <g pointerEvents="none">
              <line x1={X(enFoco)} x2={X(enFoco)} y1={MARGEN.arr} y2={MARGEN.arr + h} className="guia" />
              {series.map((s) =>
                s.valores[enFoco] == null ? null : <circle key={s.id} cx={X(enFoco)} cy={Y(s.valores[enFoco]!)} r={4.5} fill={s.color} className="punto" />,
              )}
            </g>
          )}
        </svg>
      )}
      {enFoco != null && !tabla && (
        <div className="tip-graf" style={{ left: tipIzq }} aria-hidden="true">
          <b>
            Mes {enFoco} · {etiquetaX(enFoco)}
          </b>
          {series.map((s) => (
            <span key={s.id}>
              <i style={{ background: s.color }} />
              {s.nombre}: {s.valores[enFoco] == null ? '—' : formatoY(s.valores[enFoco]!)}
            </span>
          ))}
          {alElegir && <em>Clic para mover el corte aquí</em>}
        </div>
      )}
      <div className="legend graf-pie">
        {series.map((s) => (
          <span key={s.id}>
            <i className={`ln ${s.discontinua ? 'ds' : ''}`} style={{ borderColor: s.color }} />
            {s.nombre}
          </span>
        ))}
        <button className="lnk" onClick={() => setTabla((t) => !t)} aria-pressed={tabla}>
          {tabla ? 'Ver gráfico' : 'Ver tabla'}
        </button>
      </div>
    </div>
  );
}
