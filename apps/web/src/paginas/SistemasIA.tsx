/**
 * Sistemas de IA, ciclo de vida ISO/IEC 5338, explicabilidad SHAP y telemetría operativa en vivo (SSE).
 */
import { nf } from '@tecnificate/engine';
import { useMemo, useState } from 'react';
import { useEstadoSgia, useMutacionesSgia, type EstadoSistemaIa } from '../api/sgia';
import { GraficoTelemetria } from '../componentes/GraficoSgia';
import { Cargando, Encabezado, Pill, Tarjeta, type Tono } from '../componentes/ui';
import { useSesion } from '../sesion/Sesion';

const CICLO_IA = [
  'Concepción',
  'Datos',
  'Desarrollo',
  'Verificación y validación',
  'Despliegue',
  'Operación y monitoreo',
  'Retiro',
] as const;

const ESTADO_LABEL: Record<EstadoSistemaIa, [string, Tono]> = {
  operativo: ['Operativo', 'ok'],
  piloto: ['Piloto', 'acc'],
  alerta: ['Alerta de deriva', 'crit'],
  fallback: ['Respaldo activo', 'mod'],
};

const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

export function SistemasIA() {
  const q = useEstadoSgia();
  const mut = useMutacionesSgia();
  const { puede } = useSesion();
  const gestiona = puede('plan:editar');

  const [codigo, setCodigo] = useState('SIA-01');
  const [modo, setModo] = useState<'precision' | 'psi' | 'latencia' | 'trafico'>('precision');

  const sistemas = q.data?.sistemas ?? [];
  const activo = sistemas.find((s) => s.codigo === codigo) ?? sistemas[0];
  const puntos = useMemo(() => (activo && q.data ? q.data.telemetria[activo.codigo] ?? [] : []), [q.data, activo]);
  const recientes = useMemo(() => puntos.slice(-45), [puntos]);
  const etiquetas = useMemo(() => recientes.map((p) => hora(p.ts)), [recientes]);
  const shapActivo = useMemo(
    () => (activo && q.data ? q.data.shap.filter((x) => x.sistemaCodigo === activo.codigo) : []),
    [q.data, activo],
  );
  const ultimo = recientes[recientes.length - 1];

  const graf = useMemo(() => {
    switch (modo) {
      case 'psi':
        return {
          titulo: 'Índice de estabilidad poblacional (PSI)',
          series: [{ etiqueta: 'Deriva PSI', color: 'var(--accent)', valores: recientes.map((p) => p.derivaPsi) }],
          umbrales: [
            { valor: 0.1, etiqueta: 'Advertencia 0,10', color: 'var(--mod)' },
            { valor: 0.25, etiqueta: 'Alerta 0,25', color: 'var(--crit)' },
          ],
          formato: (n: number) => nf(n, 3),
          yMin: 0,
          yMax: Math.max(0.32, ...recientes.map((p) => p.derivaPsi ?? 0)),
        };
      case 'latencia':
        return {
          titulo: 'Latencia de respuesta en producción (ms)',
          series: [{ etiqueta: 'Latencia (ms)', color: 'var(--accent)', valores: recientes.map((p) => p.latenciaMs) }],
          umbrales: [{ valor: 1800, etiqueta: 'Límite SLA 1.800 ms', color: 'var(--mod)' }],
          formato: (n: number) => `${nf(n, 0)} ms`,
          yMin: 0,
          yMax: undefined,
        };
      case 'trafico':
        return {
          titulo: 'Solicitudes procesadas vs escalamientos humanos',
          series: [
            { etiqueta: 'Solicitudes', color: 'var(--accent)', valores: recientes.map((p) => p.solicitudes) },
            { etiqueta: 'Escalamientos', color: 'var(--mod)', valores: recientes.map((p) => p.escalamientos), discontinua: true },
          ],
          umbrales: [],
          formato: (n: number) => nf(n, 0),
          yMin: 0,
          yMax: undefined,
        };
      default:
        return {
          titulo: 'Precisión operativa observada (%)',
          series: [{ etiqueta: 'Precisión (%)', color: 'var(--accent)', valores: recientes.map((p) => p.precisionPct) }],
          umbrales: [{ valor: 85, etiqueta: 'Umbral mínimo 85 %', color: 'var(--crit)' }],
          formato: (n: number) => `${nf(n, 1)} %`,
          yMin: 60,
          yMax: 100,
        };
    }
  }, [modo, recientes]);

  if (q.isPending) return <Cargando texto="Cargando inventario y telemetría de sistemas de IA…" />;
  if (q.error) return <p className="err">{q.error.message}</p>;
  if (!activo) return null;

  const est = ESTADO_LABEL[activo.estado];

  return (
    <>
      <Encabezado
        titulo="Sistemas de IA, explicabilidad y deriva en vivo"
        acciones={
          <>
            <div className="seg" role="group" aria-label="Elegir sistema de IA">
              {sistemas.map((s) => (
                <button key={s.codigo} aria-pressed={s.codigo === activo.codigo} onClick={() => setCodigo(s.codigo)}>
                  {s.codigo}
                </button>
              ))}
            </div>
            {gestiona && (
              <>
                <button
                  className="btn sm"
                  disabled={mut.simularDeriva.isPending || activo.respaldo}
                  onClick={() => mut.simularDeriva.mutate(activo.codigo)}
                >
                  Simular deriva controlada
                </button>
                <button
                  className={`btn sm ${activo.respaldo ? 'pri' : 'peligro'}`}
                  disabled={mut.respaldo.isPending}
                  onClick={() => mut.respaldo.mutate({ codigo: activo.codigo, activar: !activo.respaldo })}
                >
                  {activo.respaldo ? 'Restaurar IA' : 'Activar respaldo'}
                </button>
              </>
            )}
          </>
        }
      >
        Inventario centralizado bajo ISO/IEC 42001 Anexo A.4.2, ciclo de vida ISO/IEC 5338, variables SHAP y telemetría continua SSE.
      </Encabezado>

      <div className="tiles-4">
        <div className="tile">
          <span className="lbl">Estado operativo · {activo.codigo}</span>
          <div style={{ paddingTop: 4 }}>
            <Pill tono={est[1]}>{est[0]}</Pill>
          </div>
          <span className="ft">{activo.supervision}</span>
        </div>
        <div className="tile">
          <span className="lbl">Precisión vigente</span>
          <b className="val">{activo.respaldo ? 'Respaldo' : activo.precisionPct != null ? `${nf(activo.precisionPct, 1)} %` : '—'}</b>
          <span className="ft">Umbral MLOps recomendado: ≥ 85,0 %</span>
        </div>
        <div className="tile">
          <span className="lbl">Índice de deriva (PSI)</span>
          <b className="val">{activo.derivaPsi != null ? nf(activo.derivaPsi, 3) : '—'}</b>
          <span className="ft">
            {(activo.derivaPsi ?? 0) > 0.25 ? 'Supera umbral crítico (0,25)' : 'Dentro de banda controlada (< 0,25)'}
          </span>
        </div>
        <div className="tile">
          <span className="lbl">Latencia / tráfico</span>
          <b className="val">{activo.latenciaMs != null ? `${nf(activo.latenciaMs, 0)} ms` : '—'}</b>
          <span className="ft">
            {ultimo?.primeraRespS ? `Primera respuesta: ${nf(ultimo.primeraRespS, 1)} s` : `${ultimo?.solicitudes ?? 0} req/ventana`}
          </span>
        </div>
      </div>

      <div className="grid" style={{ marginTop: 14 }}>
        <Tarjeta ancho={12} titulo="Inventario centralizado de sistemas de IA" pista="Haga clic en un sistema para inspeccionar su ciclo de vida, variables SHAP y telemetría.">
          <div className="scroll-x">
            <table className="t">
              <thead>
                <tr>
                  <th>Sistema</th>
                  <th>Producto / arquitectura</th>
                  <th>Clasificación EU AI Act</th>
                  <th>Etapa ISO/IEC 5338</th>
                  <th>Estado</th>
                  <th className="n">Versión</th>
                  <th className="n">Precisión</th>
                </tr>
              </thead>
              <tbody>
                {sistemas.map((s) => {
                  const toneEu: Tono = s.clasificacionEu === 'Alto riesgo' ? 'crit' : s.clasificacionEu === 'Riesgo limitado' ? 'mod' : 'ok';
                  const st = ESTADO_LABEL[s.estado];
                  return (
                    <tr
                      key={s.codigo}
                      data-a="1"
                      className={s.codigo === activo.codigo ? 'sel' : ''}
                      onClick={() => setCodigo(s.codigo)}
                    >
                      <td>
                        <b className="kid">{s.codigo}</b>
                        <b>{s.nombre}</b>
                        <span className="kind">Responsable: {s.propietario}</span>
                      </td>
                      <td>
                        <span>{s.producto}</span>
                        <span className="kind">{s.stack}</span>
                      </td>
                      <td>
                        <Pill tono={toneEu}>{s.clasificacionEu}</Pill>
                        <span className="kind">{s.articuloEu}</span>
                      </td>
                      <td>{s.etapaCiclo}</td>
                      <td>
                        <Pill tono={st[1]}>{st[0]}</Pill>
                      </td>
                      <td className="n">{s.version}</td>
                      <td className="n">{s.respaldo ? 'Respaldo' : s.precisionPct != null ? `${nf(s.precisionPct, 1)} %` : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Tarjeta>

        <Tarjeta ancho={8} titulo={`${activo.codigo} · ${activo.nombre}`} pista={activo.proposito}>
          <div className="ctl" style={{ justifyContent: 'space-between' }}>
            <b>{graf.titulo}</b>
            <div className="seg" role="group" aria-label="Métrica de telemetría">
              <button aria-pressed={modo === 'precision'} onClick={() => setModo('precision')}>
                Precisión
              </button>
              <button aria-pressed={modo === 'psi'} onClick={() => setModo('psi')}>
                Deriva PSI
              </button>
              <button aria-pressed={modo === 'latencia'} onClick={() => setModo('latencia')}>
                Latencia
              </button>
              <button aria-pressed={modo === 'trafico'} onClick={() => setModo('trafico')}>
                Tráfico
              </button>
            </div>
          </div>

          <GraficoTelemetria
            series={graf.series}
            etiquetas={etiquetas}
            umbrales={graf.umbrales}
            formato={graf.formato}
            yMin={graf.yMin}
            yMax={graf.yMax}
          />

          <h4 style={{ margin: '18px 0 8px', fontSize: 13.5 }}>Ciclo de vida del sistema de IA (ISO/IEC 5338)</h4>
          <div className="lifecycle">
            {CICLO_IA.map((etapa, idx) => {
              const cl = idx < activo.indiceCiclo ? 'done' : idx === activo.indiceCiclo ? 'current' : '';
              return (
                <div className={`life-step ${cl}`} key={etapa}>
                  <small>Fase {idx + 1}</small>
                  <span>{etapa}</span>
                </div>
              );
            })}
          </div>
        </Tarjeta>

        <Tarjeta ancho={4} titulo="Explicabilidad global (SHAP)" pista={`Peso de variables en las decisiones de ${activo.codigo}.`}>
          {shapActivo.length ? (
            <div className="rows">
              {shapActivo.map((sh) => (
                <div key={sh.id} style={{ display: 'grid', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span>{sh.caracteristica}</span>
                    <b className="num">{nf(sh.valor * 100, 0)} %</b>
                  </div>
                  <span className="bar">
                    <i style={{ width: `${Math.min(100, sh.valor * 200)}%` }} />
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="empty">Este sistema opera con reglas de contexto o embeddings documentales sin matriz SHAP tabular.</p>
          )}
        </Tarjeta>

        <Tarjeta ancho={12} titulo="Muestras recientes de telemetría" pista="Últimos 10 intervalos almacenados en PostgreSQL / PGlite con actualización automática SSE.">
          <div className="scroll-x">
            <table className="t">
              <thead>
                <tr>
                  <th>Hora</th>
                  <th className="n">Solicitudes</th>
                  <th className="n">Escalamientos</th>
                  <th className="n">Latencia</th>
                  <th className="n">Precisión</th>
                  <th className="n">Deriva PSI</th>
                  <th>Estado PSI</th>
                </tr>
              </thead>
              <tbody>
                {puntos
                  .slice(-10)
                  .reverse()
                  .map((pt) => {
                    const psi = pt.derivaPsi ?? 0;
                    const tone: Tono = psi > 0.25 ? 'crit' : psi > 0.1 ? 'mod' : 'ok';
                    return (
                      <tr key={`${pt.id}-${pt.ts}`}>
                        <td className="num">{hora(pt.ts)}</td>
                        <td className="n">{pt.solicitudes}</td>
                        <td className="n">{pt.escalamientos}</td>
                        <td className="n">{pt.latenciaMs != null ? `${nf(pt.latenciaMs, 0)} ms` : '—'}</td>
                        <td className="n">{pt.precisionPct != null ? `${nf(pt.precisionPct, 1)} %` : 'Respaldo'}</td>
                        <td className="n">{pt.derivaPsi != null ? nf(pt.derivaPsi, 3) : '—'}</td>
                        <td>
                          <Pill tono={tone}>{psi > 0.25 ? 'Alerta deriva' : psi > 0.1 ? 'Vigilar' : 'Estable'}</Pill>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </Tarjeta>
      </div>
    </>
  );
}
