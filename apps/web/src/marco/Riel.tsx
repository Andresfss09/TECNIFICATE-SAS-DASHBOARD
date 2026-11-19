/**
 * El riel de tiempo: el corte del plan. Mover el mes, cambiar el ciclo o el
 * escenario recalcula todas las vistas al instante, sin pedir nada al servidor.
 */
import { fecha, nombreEscenario, REFERENCIA, tipoCorte } from '@tecnificate/engine';
import { IconoAnterior, IconoPausa, IconoReproducir, IconoSiguiente } from '../componentes/Iconos';
import { CICLOS, useCorte, type Ciclo } from '../estado/corte';

export function Riel({ simAbierto, alternarSim }: { simAbierto: boolean; alternarSim: () => void }) {
  const c = useCorte();
  const { tablero: t, R, mes, ciclo } = c;
  const H = t.meta.horizonte;
  const pct = (m: number) => `${(m / H) * 100}%`;
  const fases = [1, 2, 3, 4].map((f) => {
    const a = t.acciones.filter((x) => x.fase === f);
    return a.length ? { f, ini: Math.min(...a.map((x) => x.inicio)) - 1, fin: Math.max(...a.map((x) => x.fin)) } : null;
  });
  const guardados = c.escenarios.filter((e) => !e.predefinido);
  const marcas = c.xs.filter((_, i, l) => l.length <= 13 || i % Math.ceil(l.length / 12) === 0 || i === l.length - 1);

  return (
    <div className="rail wrap">
      <div className="rail-now" aria-live="polite">
        <b className="num">Mes {mes}</b>
        <span>
          {fecha(t.meta.inicio, mes, true)} · {tipoCorte(mes, R.mesActual)}
        </span>
      </div>
      <div className="rail-ctl">
        <button className="btn ico" aria-label="Período anterior" onClick={() => c.irAMes(mes - ciclo)} disabled={mes <= 0}>
          <IconoAnterior />
        </button>
        <button className="btn ico pri" aria-label={c.reproduciendo ? 'Pausar' : 'Reproducir el plan'} onClick={c.alternarReproducir}>
          {c.reproduciendo ? <IconoPausa /> : <IconoReproducir />}
        </button>
        <button className="btn ico" aria-label="Período siguiente" onClick={() => c.irAMes(mes + ciclo)} disabled={mes >= H}>
          <IconoSiguiente />
        </button>
      </div>
      <div className="rail-track">
        <div className="rail-ph" aria-hidden="true" style={{ position: 'absolute' }}>
          {fases.map((x) =>
            x ? (
              <span key={x.f} style={{ position: 'absolute', left: pct(Math.max(0, x.ini)), width: pct(x.fin - Math.max(0, x.ini)), top: 0, bottom: 0 }} title={`Fase ${x.f}: ${REFERENCIA.fases[x.f]}`}>
                {(x.fin - Math.max(0, x.ini)) / H > 0.09 ? `Fase ${x.f}` : x.f}
              </span>
            ) : null,
          )}
        </div>
        <div className="rail-veil" style={{ left: `calc(9px + (100% - 18px) * ${mes / H})` }} aria-hidden="true" />
        <div className="rail-ticks" aria-hidden="true">
          {marcas.map((m) => (
            <span key={m}>
              <i style={{ left: pct(m) }} />
              <em style={{ left: pct(m) }}>{m}</em>
            </span>
          ))}
          <span className="hoy" style={{ left: pct(R.mesActual) }} title={`Hoy: mes ${R.mesActual}`} />
        </div>
        <input
          type="range"
          min={0}
          max={H}
          step={1}
          value={mes}
          aria-label="Mes de corte del plan"
          aria-valuetext={`Mes ${mes}, ${fecha(t.meta.inicio, mes, true)}`}
          onChange={(e) => c.irAMes(Number(e.target.value))}
        />
      </div>
      <div className="rail-opt">
        <span className="seg" role="group" aria-label="Ciclo de seguimiento">
          {(Object.keys(CICLOS) as unknown as Ciclo[]).map((k) => (
            <button key={k} aria-pressed={Number(k) === ciclo} onClick={() => c.elegirCiclo(Number(k) as Ciclo)} title={`Ciclo ${CICLOS[k][0].toLowerCase()}`}>
              <span className="hide-s">{CICLOS[k][0]}</span>
              <span className="show-s">{k} m</span>
            </button>
          ))}
        </span>
        <span className="seg" role="group" aria-label="Escenario">
          {(['pes', 'plan', 'opt'] as const).map((e) => (
            <button key={e} aria-pressed={c.escRef === e && !c.simulando} onClick={() => c.elegirEscenario(e)}>
              {e === 'pes' ? 'Pesimista' : e === 'opt' ? 'Optimista' : 'Plan'}
            </button>
          ))}
        </span>
        {guardados.length > 0 && (
          <select className="inp" style={{ width: 'auto' }} aria-label="Escenario guardado" value={guardados.some((g) => g.id === c.escRef) ? c.escRef : ''} onChange={(e) => e.target.value && c.elegirEscenario(e.target.value)}>
            <option value="">Escenarios guardados…</option>
            {guardados.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nombre}
              </option>
            ))}
          </select>
        )}
        <button className="btn" aria-expanded={simAbierto} onClick={alternarSim} data-mod={c.simulando ? 1 : undefined} id="simB">
          {c.simulando ? `Simulando: ${nombreEscenario(c.escenario)}` : 'Simular'}
        </button>
      </div>
    </div>
  );
}
