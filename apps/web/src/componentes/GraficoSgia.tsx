/**
 * Gráficos y controles interactivos para telemetría operativa SGIA, explicabilidad SHAP,
 * mapas de calor NIST 5x5 y barras comparativas del Evaluador IA.
 */
import { useId, useMemo, useRef, useState } from 'react';

export interface SerieTelemetria {
  etiqueta: string;
  color: string;
  valores: (number | null)[];
  discontinua?: boolean;
}

export interface UmbralLinea {
  valor: number;
  etiqueta: string;
  color?: string;
}

const esNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function GraficoTelemetria({
  series,
  etiquetas,
  alto = 220,
  umbrales = [],
  formato = (n) => String(n),
  yMin,
  yMax,
}: {
  series: SerieTelemetria[];
  etiquetas: string[];
  alto?: number;
  umbrales?: UmbralLinea[];
  formato?: (n: number) => string;
  yMin?: number;
  yMax?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const gradId = useId().replace(/:/g, '');

  const { lo, hi } = useMemo(() => {
    const vals = series.flatMap((s) => s.valores.filter(esNum)).concat(umbrales.map((t) => t.valor));
    let min = yMin ?? Math.min(...vals);
    let max = yMax ?? Math.max(...vals);
    if (!esNum(min) || !esNum(max)) return { lo: 0, hi: 1 };
    if (max === min) max = min + 1;
    const pad = (max - min) * 0.12;
    if (yMin === undefined) min -= pad;
    if (yMax === undefined) max += pad;
    return { lo: min, hi: max };
  }, [series, umbrales, yMin, yMax]);

  const xIndices = useMemo(() => {
    if (etiquetas.length <= 5) return etiquetas.map((_, i) => i);
    const step = Math.max(1, Math.floor((etiquetas.length - 1) / 4));
    const out: number[] = [];
    for (let i = 0; i < etiquetas.length; i += step) out.push(i);
    if (out[out.length - 1] !== etiquetas.length - 1) out.push(etiquetas.length - 1);
    return out;
  }, [etiquetas]);

  if (!etiquetas.length) return <p className="empty">Esperando muestras de telemetría…</p>;

  const W = 1000;
  const H = 280;
  const n = Math.max(etiquetas.length, 2);
  const xPct = (i: number) => (i / (n - 1)) * 100;
  const yPct = (v: number) => Math.max(0, Math.min(100, (1 - (v - lo) / (hi - lo)) * 100));
  const xSvg = (i: number) => (i / (n - 1)) * W;
  const ySvg = (v: number) => Math.max(2, Math.min(H - 2, (1 - (v - lo) / (hi - lo)) * H));
  const ticks = [0, 1, 2, 3].map((i) => lo + (i * (hi - lo)) / 3);

  const pathOf = (valores: (number | null)[]) => {
    let d = '';
    valores.forEach((v, i) => {
      if (!esNum(v)) return;
      d += `${d && esNum(valores[i - 1]) ? 'L' : 'M'}${xSvg(i).toFixed(1)} ${ySvg(v).toFixed(1)} `;
    });
    return d.trim();
  };

  const areaOf = (valores: (number | null)[]) => {
    let start = -1;
    let end = -1;
    let d = '';
    valores.forEach((v, i) => {
      if (!esNum(v)) return;
      if (start === -1) start = i;
      end = i;
      d += `${d ? 'L' : 'M'}${xSvg(i).toFixed(1)} ${ySvg(v).toFixed(1)} `;
    });
    if (start === -1 || end <= start) return '';
    return `${d} L${xSvg(end).toFixed(1)} ${H} L${xSvg(start).toFixed(1)} ${H} Z`;
  };

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const ratio = (e.clientX - rect.left) / rect.width;
    setHover(Math.max(0, Math.min(etiquetas.length - 1, Math.round(ratio * (n - 1)))));
  };

  const hoverLeft = hover !== null ? xPct(hover) : 0;
  let lastIdx = -1;
  if (series[0]) {
    for (let i = series[0].valores.length - 1; i >= 0; i--) {
      if (esNum(series[0].valores[i])) {
        lastIdx = i;
        break;
      }
    }
  }

  return (
    <div className="lc">
      <div className="lc-body">
        <div className="lc-yaxis" style={{ height: alto }}>
          {ticks
            .slice()
            .reverse()
            .map((t, i) => (
              <span key={i}>{formato(t)}</span>
            ))}
        </div>
        <div ref={ref} className="lc-plot" style={{ height: alto }} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
          {ticks.map((t, i) => (
            <div key={i} className="lc-grid" style={{ top: `${yPct(t)}%` }} />
          ))}
          {umbrales.map((u) => {
            const top = yPct(u.valor);
            if (top < 0 || top > 100) return null;
            return (
              <div key={u.etiqueta} className="lc-thresh" style={{ top: `${top}%`, borderColor: u.color ?? 'var(--crit)' }}>
                <span style={{ color: u.color ?? 'var(--crit)' }}>{u.etiqueta}</span>
              </div>
            );
          })}
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={series[0]?.color ?? 'var(--accent)'} stopOpacity="0.18" />
                <stop offset="100%" stopColor={series[0]?.color ?? 'var(--accent)'} stopOpacity="0.01" />
              </linearGradient>
            </defs>
            {series[0] && !series[0].discontinua && areaOf(series[0].valores) && <path d={areaOf(series[0].valores)} fill={`url(#${gradId})`} />}
            {series.map((s) => (
              <path
                key={s.etiqueta}
                d={pathOf(s.valores)}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={s.discontinua ? '5 4' : undefined}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          {hover === null && lastIdx >= 0 && series[0] && (
            <div className="lc-dot" style={{ left: `${xPct(lastIdx)}%`, top: `${yPct(series[0].valores[lastIdx]!)}%`, background: series[0].color }} />
          )}
          {hover !== null && (
            <>
              <div className="lc-cursor" style={{ left: `${hoverLeft}%` }} />
              {series.map((s) => {
                const v = s.valores[hover];
                if (!esNum(v)) return null;
                return <div key={s.etiqueta} className="lc-dot" style={{ left: `${hoverLeft}%`, top: `${yPct(v)}%`, background: s.color }} />;
              })}
              <div className={`tip-graf`} style={{ left: hoverLeft > 68 ? 'auto' : `${hoverLeft}%`, right: hoverLeft > 68 ? '0' : 'auto' }}>
                <b>{etiquetas[hover]}</b>
                {series.map((s) => (
                  <span key={s.etiqueta}>
                    <i style={{ background: s.color }} />
                    {s.etiqueta}: {esNum(s.valores[hover]) ? formato(s.valores[hover]!) : '—'}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      <div className="lc-xaxis">
        {xIndices.map((i) => (
          <span key={i}>{etiquetas[i]}</span>
        ))}
      </div>
      {series.length > 1 && (
        <div className="legend">
          {series.map((s) => (
            <span key={s.etiqueta}>
              <i style={{ background: s.color }} />
              {s.etiqueta}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function MiniSparkline({ valores, color = 'var(--accent)' }: { valores: (number | null)[]; color?: string }) {
  const nums = valores.filter(esNum);
  if (nums.length < 2) return <svg className="spark" viewBox="0 0 120 28" />;
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = max - min || 1;
  const pts: [number, number][] = [];
  valores.forEach((v, i) => {
    if (!esNum(v)) return;
    pts.push([(i / Math.max(1, valores.length - 1)) * 120, 25 - ((v - min) / span) * 21]);
  });
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return (
    <svg className="spark" viewBox="0 0 120 28" aria-hidden="true">
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MapaCalorNist({ celdas }: { celdas: Record<string, string[]> }) {
  const probs = [5, 4, 3, 2, 1];
  const imps = [1, 2, 3, 4, 5];
  const tonoCelda = (p: number, i: number) => {
    const score = p * i;
    if (score >= 15) return 'hm-bad';
    if (score >= 8) return 'hm-warn';
    if (score >= 4) return 'hm-mid';
    return 'hm-ok';
  };
  return (
    <div className="hm-wrap">
      <div className="hm-grid" role="grid" aria-label="Matriz de calor 5 por 5 de exposición al riesgo">
        <div className="hm-ax" />
        {imps.map((i) => (
          <div className="hm-ax" key={`h-${i}`}>
            I{i}
          </div>
        ))}
        {probs.map((p) => (
          <div key={`r-${p}`} style={{ display: 'contents' }}>
            <div className="hm-ax">P{p}</div>
            {imps.map((i) => {
              const lista = celdas[`${p}-${i}`] ?? [];
              return (
                <div className={`hm-cell ${tonoCelda(p, i)}`} key={`${p}-${i}`} title={`P${p} × I${i} = ${p * i}`}>
                  {lista.map((c) => (
                    <span className="hm-code" key={c}>
                      {c}
                    </span>
                  ))}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="legend">
        <span>Probabilidad (P1–P5) × Impacto (I1–I5)</span>
      </div>
    </div>
  );
}
