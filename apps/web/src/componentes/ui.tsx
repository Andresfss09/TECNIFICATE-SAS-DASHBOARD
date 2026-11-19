/** Piezas pequeñas que se repiten en todas las vistas. */
import { ETIQUETA_ESTADO, type Estado } from '@tecnificate/engine';
import type { ReactNode } from 'react';

export type Ancho = 3 | 4 | 5 | 6 | 7 | 8 | 9 | 12;

export function Tarjeta(p: { titulo: ReactNode; pista?: ReactNode; ancho?: Ancho; acciones?: ReactNode; children: ReactNode; id?: string; className?: string }) {
  return (
    <section className={`card c${p.ancho ?? 12} ${p.className ?? ''}`} id={p.id} aria-label={typeof p.titulo === 'string' ? p.titulo : undefined}>
      <div className="card-h">
        <div>
          <h3>{p.titulo}</h3>
          {p.pista && <p className="hint">{p.pista}</p>}
        </div>
        {p.acciones && <div className="card-acc">{p.acciones}</div>}
      </div>
      {p.children}
    </section>
  );
}

export type Tono = Estado | 'acc' | 'proj' | 'info' | 'reg';

export const Pill = ({ tono, children }: { tono: Tono; children: ReactNode }) => (
  <span className={`pill s-${tono === 'info' ? 'acc' : tono === 'reg' ? 'mod' : tono}`}>{children}</span>
);

export const PillEstado = ({ estado }: { estado: Estado }) => <Pill tono={estado}>{ETIQUETA_ESTADO[estado]}</Pill>;

export const COLOR_ESTADO: Record<Estado, string> = { ok: 'var(--ok)', mod: 'var(--mod)', crit: 'var(--crit)', nd: 'var(--nd)', sm: 'var(--nd)' };
export const COLOR_PERSPECTIVA = { F: 'var(--pF)', C: 'var(--pC)', P: 'var(--pP)', A: 'var(--pA)' } as const;

export function Encabezado({ titulo, children, acciones }: { titulo: string; children?: ReactNode; acciones?: ReactNode }) {
  return (
    <div className="vh">
      <div>
        <h1>{titulo}</h1>
        {children && <p>{children}</p>}
      </div>
      {acciones && <div className="vh-acc">{acciones}</div>}
    </div>
  );
}

export const Vacio = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>;

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div className="cargando" role="status">
      <span className="giro" aria-hidden="true" />
      {texto}
    </div>
  );
}

/** Barra de 0 a 100 con una marca opcional (meta o línea base). */
export function Barra({ valor, marca, color, etiqueta }: { valor: number; marca?: number | null; color?: string; etiqueta: string }) {
  const v = Math.max(0, Math.min(100, valor));
  return (
    <span className="bar" role="img" aria-label={etiqueta}>
      <i style={{ width: `${v}%`, background: color }} />
      {marca != null && <u style={{ left: `calc(${Math.max(0, Math.min(100, marca))}% - 1px)` }} />}
    </span>
  );
}

/** Barra apilada con el conteo de estados de un grupo de indicadores. */
export function Apilada({ conteo }: { conteo: Record<Estado, number> }) {
  const n = conteo.ok + conteo.mod + conteo.crit + conteo.nd + conteo.sm || 1;
  const partes: [Estado, number][] = [
    ['crit', conteo.crit],
    ['mod', conteo.mod],
    ['ok', conteo.ok],
    ['nd', conteo.nd + conteo.sm],
  ];
  const texto = partes.filter(([, x]) => x).map(([e, x]) => `${x} ${ETIQUETA_ESTADO[e].toLowerCase()}`).join(', ');
  return (
    <span className="stack" role="img" aria-label={texto}>
      {partes.map(([e, x]) => x > 0 && <i key={e} style={{ width: `${(x / n) * 100}%`, background: COLOR_ESTADO[e], opacity: e === 'nd' ? 0.45 : 1 }} title={`${x} ${ETIQUETA_ESTADO[e].toLowerCase()}`} />)}
    </span>
  );
}

export function LeyendaEstados() {
  return (
    <div className="legend">
      <span><i style={{ background: 'var(--crit)' }} />Crítico</span>
      <span><i style={{ background: 'var(--mod)' }} />Moderado</span>
      <span><i style={{ background: 'var(--ok)' }} />Normal</span>
      <span><i style={{ background: 'var(--nd)', opacity: 0.45 }} />Sin medir o sin meta</span>
    </div>
  );
}

/** Diferencia frente al plan, con signo: "+0,12 vs. plan". Vacío si no hay diferencia. */
export function DeltaPlan({ valor, plan, decimales = 0, sufijo = '' }: { valor: number | null | undefined; plan: number | null | undefined; decimales?: number; sufijo?: string }) {
  if (valor == null || plan == null) return null;
  const d = valor - plan;
  if (Math.abs(d) < 0.5 * 10 ** -decimales) return null;
  const s = (d > 0 ? '+' : '−') + Math.abs(d).toFixed(decimales).replace('.', ',');
  return <b className={d > 0 ? 'up' : 'down'}> {s}{sufijo} vs. plan</b>;
}
