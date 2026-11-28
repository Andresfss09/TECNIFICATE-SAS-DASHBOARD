/**
 * Equidad territorial (Fairlearn) y matriz de cumplimiento normativo internacional y nacional.
 */
import { nf } from '@tecnificate/engine';
import { useMemo, useState } from 'react';
import { useEstadoSgia } from '../api/sgia';
import { Cargando, Encabezado, Pill, Tarjeta } from '../componentes/ui';

export function EquidadNormas() {
  const q = useEstadoSgia();
  const [filtro, setFiltro] = useState<'todos' | 'Cumple' | 'En progreso'>('todos');

  const equidad = q.data?.equidad ?? [];
  const cumplimiento = q.data?.cumplimiento ?? [];

  const stats = useMemo(() => {
    const n = equidad.length || 1;
    const base = equidad.reduce((a, x) => a + x.lineaBase, 0) / n;
    const actual = equidad.reduce((a, x) => a + x.actual, 0) / n;
    const okEq = equidad.filter((x) => x.actual <= x.umbral).length;
    const okNorm = cumplimiento.filter((c) => c.estado === 'Cumple').length;
    return { base, actual, okEq, totalEq: equidad.length, okNorm, totalNorm: cumplimiento.length };
  }, [equidad, cumplimiento]);

  const filtrados = useMemo(
    () => (filtro === 'todos' ? cumplimiento : cumplimiento.filter((c) => c.estado === filtro)),
    [cumplimiento, filtro],
  );

  if (q.isPending) return <Cargando texto="Cargando equidad territorial y matriz normativa…" />;
  if (q.error) return <p className="err">{q.error.message}</p>;

  return (
    <>
      <Encabezado titulo="Equidad territorial y cumplimiento normativo">
        Auditoría algorítmica Fairlearn entre sedes rurales y urbanas (umbral máximo 5,0 %) y seguimiento a EU AI Act, Ley 1581, CONPES 4144 e ISO/IEC 42001.
      </Encabezado>

      <div className="tiles-4">
        <div className="tile">
          <span className="lbl">Brecha promedio inicial</span>
          <b className="val">{nf(stats.base, 1)} %</b>
          <span className="ft">Línea base previa a mitigación territorial</span>
        </div>
        <div className="tile">
          <span className="lbl">Brecha promedio vigente</span>
          <b className="val">{nf(stats.actual, 1)} %</b>
          <span className="ft">Reducción observada con controles Fairlearn</span>
        </div>
        <div className="tile">
          <span className="lbl">Métricas dentro del umbral</span>
          <b className="val">
            {stats.okEq} / {stats.totalEq}
          </b>
          <span className="ft">Límite máximo tolerable: ≤ 5,0 %</span>
        </div>
        <div className="tile">
          <span className="lbl">Controles cumplidos</span>
          <b className="val">
            {stats.okNorm} / {stats.totalNorm}
          </b>
          <span className="ft">Estándares nacionales e internacionales</span>
        </div>
      </div>

      <div className="grid" style={{ marginTop: 14 }}>
        <Tarjeta ancho={12} titulo="Evaluación de equidad y no discriminación (Fairlearn)" pista="La marca vertical sobre la pista indica el umbral máximo permitido del 5,0 %.">
          <div className="scroll-x">
            <table className="t">
              <thead>
                <tr>
                  <th>Sistema</th>
                  <th>Métrica de equidad</th>
                  <th>Grupos comparados</th>
                  <th className="n">Base</th>
                  <th className="n">Actual</th>
                  <th style={{ minWidth: 180 }}>Comparación vs umbral (5 %)</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {equidad.map((e) => {
                  const ok = e.actual <= e.umbral;
                  return (
                    <tr key={e.id}>
                      <td>
                        <Pill tono="nd">{e.sistemaCodigo}</Pill>
                      </td>
                      <td>
                        <b>{e.metrica}</b>
                      </td>
                      <td>
                        <span>{e.grupoA}</span>
                        <span className="kind">vs {e.grupoB}</span>
                      </td>
                      <td className="n">{nf(e.lineaBase, 1)} %</td>
                      <td className="n">
                        <b>{nf(e.actual, 1)} %</b>
                      </td>
                      <td>
                        <div className="sgia-track">
                          <i style={{ width: `${Math.min(100, (e.actual / 18) * 100)}%`, background: ok ? 'var(--ok)' : 'var(--crit)' }} />
                          <u style={{ left: `${(e.umbral / 18) * 100}%` }} />
                        </div>
                      </td>
                      <td>
                        <Pill tono={ok ? 'ok' : 'crit'}>{ok ? 'Dentro de umbral' : 'Excede umbral'}</Pill>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Tarjeta>

        <Tarjeta
          ancho={12}
          titulo="Matriz de cumplimiento normativo"
          pista="Trazabilidad regulatoria exigida para los productos y modelos de TECNIFICATE S.A.S."
          acciones={
            <div className="seg" role="group" aria-label="Filtrar estado normativo">
              <button aria-pressed={filtro === 'todos'} onClick={() => setFiltro('todos')}>
                Todos ({cumplimiento.length})
              </button>
              <button aria-pressed={filtro === 'Cumple'} onClick={() => setFiltro('Cumple')}>
                Cumple ({stats.okNorm})
              </button>
              <button aria-pressed={filtro === 'En progreso'} onClick={() => setFiltro('En progreso')}>
                En progreso ({cumplimiento.length - stats.okNorm})
              </button>
            </div>
          }
        >
          <div className="scroll-x">
            <table className="t">
              <thead>
                <tr>
                  <th>Marco o norma</th>
                  <th>Requisito clave</th>
                  <th>Alcance</th>
                  <th>Evidencia verificable</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <b>{c.marco}</b>
                    </td>
                    <td>{c.requisito}</td>
                    <td>
                      <Pill tono="nd">{c.sistemaCodigo}</Pill>
                    </td>
                    <td className="mut">{c.evidencia}</td>
                    <td>
                      <Pill tono={c.estado === 'Cumple' ? 'ok' : 'mod'}>{c.estado}</Pill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Tarjeta>
      </div>
    </>
  );
}
