/** Madurez digital: el modelo de 17 criterios, los principios de ISO/IEC 38500 y el diagnóstico BSC. */
import { indiceEvaluacion, nf, nombreNivel, principiosIso, REFERENCIA, type Criterio, type PrincipioIso } from '@tecnificate/engine';
import { useState } from 'react';
import { useEditar } from '../api/consultas';
import { calcularEvaluadorIa, useEstadoSgia } from '../api/sgia';
import type { ClavePermiso } from '../api/permisos';
import { Dialogo } from '../componentes/Dialogo';
import { Campo, cambiados, EntradaNumero, ErrorFormulario, Pie, useEnvio } from '../componentes/Formulario';
import { Barra, Encabezado, Pill, Tarjeta, Vacio } from '../componentes/ui';
import { useCorte } from '../estado/corte';
import { useSesion } from '../sesion/Sesion';
import { useSeleccion } from './comun';

const tonoNivel = (pct: number) => (pct <= 40 ? 'crit' : pct <= 60 ? 'mod' : pct <= 80 ? 'proj' : 'ok');
const colorPuntaje = (p: number) => (p <= 4 ? 'var(--crit)' : p <= 6 ? 'var(--mod)' : p <= 8 ? 'var(--proj)' : 'var(--ok)');

/** Qué permiso exige cada campo de un criterio (igual que la política de la API). */
const PERMISO_CAMPO: Record<string, ClavePermiso> = {
  nivelActual: 'seguimiento:registrar',
  evidencia: 'seguimiento:registrar',
  accionesIds: 'plan:editar',
  nivelMeta: 'gobierno:editar',
  riesgo: 'gobierno:editar',
  principioIso: 'gobierno:editar',
};

function DialogoCriterio({ c, alCerrar }: { c: Criterio; alCerrar: () => void }) {
  const corte = useCorte();
  const { puede } = useSesion();
  const editar = useEditar(corte.datos.info.id);
  const inicial = { nivelActual: c.nivelActual, evidencia: c.evidencia, accionesIds: c.accionesIds, nivelMeta: c.nivelMeta, riesgo: c.riesgo, principioIso: c.principioIso };
  const [f, setF] = useState(inicial);
  const envio = useEnvio();
  const libre = (campo: keyof typeof inicial) => puede(PERMISO_CAMPO[campo]!);
  const err = (x: string) => envio.error?.delCampo(x);
  const bloqueados = (Object.keys(inicial) as (keyof typeof inicial)[]).filter((x) => !libre(x));
  return (
    <Dialogo abierto alCerrar={alCerrar} titulo={`${c.id} · ${c.nombre}`} descripcion={`${c.dimension} · principio ${REFERENCIA.principiosIso[c.principioIso].nombre}`} ancho="ancho">
      <form onSubmit={envio.enviar(() => editar('PATCH', `/criterios/${c.id}`, cambiados(inicial, f), { ok: `${c.id} actualizado` }), alCerrar)}>
        <div className="campos">
          <Campo etiqueta="Nivel observado (línea base)" ayuda="De 0 a 5. Lo registra quien hace el diagnóstico." error={err('nivelActual')}>
            <EntradaNumero valor={f.nivelActual} alCambiar={(v) => setF({ ...f, nivelActual: v ?? 0 })} min={0} max={5} paso={0.5} />
          </Campo>
          <Campo etiqueta="Nivel meta" ayuda="Lo fija el CIO." error={err('nivelMeta')}>
            <EntradaNumero valor={f.nivelMeta} alCambiar={(v) => setF({ ...f, nivelMeta: v ?? 0 })} min={0} max={5} paso={0.5} deshabilitado={!libre('nivelMeta')} />
          </Campo>
          <Campo etiqueta="Riesgo" ayuda="1 bajo, 3 alto. Multiplica la brecha en la prioridad." error={err('riesgo')}>
            <select className="inp" value={f.riesgo} disabled={!libre('riesgo')} onChange={(e) => setF({ ...f, riesgo: Number(e.target.value) })}>
              {[1, 2, 3].map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Principio de ISO/IEC 38500" error={err('principioIso')}>
            <select className="inp" value={f.principioIso} disabled={!libre('principioIso')} onChange={(e) => setF({ ...f, principioIso: e.target.value as PrincipioIso })}>
              {(Object.keys(REFERENCIA.principiosIso) as PrincipioIso[]).map((p) => (
                <option key={p} value={p}>
                  {REFERENCIA.principiosIso[p].nombre}
                </option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Evidencia" ancho error={err('evidencia')}>
            <textarea className="inp" value={f.evidencia} disabled={!libre('evidencia')} onChange={(e) => setF({ ...f, evidencia: e.target.value })} maxLength={2000} />
          </Campo>
          <fieldset className="campo ancho sin-borde" disabled={!libre('accionesIds')}>
            <legend>Acciones del plan que lo atienden</legend>
            <div className="checks">
              {corte.tablero.acciones.map((a) => (
                <label key={a.id}>
                  <input
                    type="checkbox"
                    checked={f.accionesIds.includes(a.id)}
                    onChange={(e) => setF({ ...f, accionesIds: e.target.checked ? [...f.accionesIds, a.id] : f.accionesIds.filter((x) => x !== a.id) })}
                  />
                  {a.id} · {a.nombre}
                </label>
              ))}
            </div>
            {err('accionesIds') && <em role="alert">{err('accionesIds')}</em>}
          </fieldset>
        </div>
        {bloqueados.length > 0 && (
          <p className="solo-lectura">
            Su rol puede ver pero no cambiar: {bloqueados.map((b) => ({ nivelActual: 'nivel observado', evidencia: 'evidencia', accionesIds: 'acciones', nivelMeta: 'meta', riesgo: 'riesgo', principioIso: 'principio' })[b]).join(', ')}.
          </p>
        )}
        <ErrorFormulario error={envio.error} campos={Object.keys(inicial)} />
        <Pie enviando={envio.enviando} texto="Guardar cambios" alCancelar={alCerrar} />
      </form>
    </Dialogo>
  );
}

function Diagnostico() {
  const c = useCorte();
  const { tablero: t, R, mes } = c;
  const { puede } = useSesion();
  const editar = useEditar(c.datos.info.id);
  const bs = R.bsc[mes]!;
  const [celda, setCelda] = useState<number | null>(null);
  const [puntaje, setPuntaje] = useState<number | null>(null);
  const envio = useEnvio();
  const iEv = indiceEvaluacion(t, mes);
  const ev = t.evaluaciones[iEv]!;
  const evId = c.datos.claves.evaluaciones[iEv]!;
  const enMes = ev.mes === mes;
  const enunciado = celda == null ? null : REFERENCIA.elementosBsc[Math.floor(celda / 10)]!.enunciados[celda % 10]!;
  const puedeRegistrar = puede('seguimiento:registrar');

  return (
    <>
    <Tarjeta
      ancho={8}
      titulo="Los 40 enunciados del diagnóstico BSC"
      pista={bs.real ? `${ev.nombre}, registrada en el mes ${ev.mes}. Haga clic en una celda para ver el enunciado.` : `Proyección al mes ${mes} a partir de «${bs.evaluacion}». Haga clic en una celda para ver el enunciado.`}
      acciones={
        <>
          <Pill tono={tonoNivel(bs.porcentaje)}>
            {bs.total} / 400 · {bs.nivel}
          </Pill>
          {puedeRegistrar && !enMes && mes > 0 && (
            <button
              className="btn sm pri"
              onClick={() =>
                void editar('POST', '/evaluaciones', { mes, nombre: `Evaluación del mes ${mes}`, puntajes: bs.puntajes.map((p) => Math.max(0, Math.min(10, Math.round(p)))) }, { ok: `Evaluación del mes ${mes} registrada` }).catch(() => {})
              }
            >
              Registrar evaluación del mes {mes}
            </button>
          )}
        </>
      }
    >
      <div className="scroll-x">
        <div className="heat" role="grid" aria-label="Puntajes de los 40 enunciados">
          <span />
          {Array.from({ length: 10 }, (_, i) => (
            <span key={i} className="hn">
              {i + 1}
            </span>
          ))}
          <span className="hn">Total</span>
          {REFERENCIA.elementosBsc.map((el, e) => (
            <div key={el.nombre} role="row" style={{ display: 'contents' }}>
              <span className="hl">{el.nombre}</span>
              {Array.from({ length: 10 }, (_, j) => {
                const n = e * 10 + j;
                const p = bs.puntajes[n]!;
                return (
                  <button
                    key={j}
                    role="gridcell"
                    className={celda === n ? 'sel' : ''}
                    style={{ background: colorPuntaje(p) }}
                    aria-label={`Enunciado ${n + 1}: ${nf(p, 1)} de 10`}
                    onClick={() => {
                      setCelda(n);
                      setPuntaje(Math.round(p));
                      envio.limpiar();
                    }}
                  >
                    {nf(p, p % 1 ? 1 : 0)}
                  </button>
                );
              })}
              <span className="ht">{nf(bs.elementos[e]!)}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="legend">
        <span><i style={{ background: 'var(--crit)' }} />0 a 4</span>
        <span><i style={{ background: 'var(--mod)' }} />5 y 6</span>
        <span><i style={{ background: 'var(--proj)' }} />7 y 8</span>
        <span><i style={{ background: 'var(--ok)' }} />9 y 10</span>
      </div>
      <Dialogo abierto={celda != null} alCerrar={() => setCelda(null)} titulo={enunciado ? `Enunciado ${celda! + 1}: ${enunciado.titulo}` : ''} descripcion={enunciado?.pregunta}>
        {enunciado && (
          <>
            <dl className="ficha">
              <dt>Por qué importa</dt>
              <dd>{enunciado.justificacion}</dd>
              <dt>Qué hacer</dt>
              <dd>{enunciado.accion}</dd>
              <dt>Puntaje al corte</dt>
              <dd>{nf(bs.puntajes[celda!]!, 1)} de 10</dd>
            </dl>
            {puedeRegistrar && enMes ? (
              <form
                onSubmit={envio.enviar(
                  () => editar('PUT', `/evaluaciones/${evId}/enunciados/${celda! + 1}`, { puntaje }, { ok: `Enunciado ${celda! + 1} actualizado` }),
                  () => setCelda(null),
                )}
              >
                <Campo etiqueta={`Puntaje en «${ev.nombre}»`} ayuda="De 0 a 10." error={envio.error?.delCampo('puntaje')}>
                  <EntradaNumero valor={puntaje} alCambiar={setPuntaje} min={0} max={10} paso={1} />
                </Campo>
                <ErrorFormulario error={envio.error} campos={['puntaje']} />
                <Pie enviando={envio.enviando} texto="Guardar puntaje" alCancelar={() => setCelda(null)} />
              </form>
            ) : (
              <p className="solo-lectura">
                {puedeRegistrar
                  ? `Este corte es una proyección. Para calificar este enunciado, registre primero la evaluación del mes ${mes}.`
                  : 'Las evaluaciones las registran el analista, el gerente o el CIO.'}
              </p>
            )}
          </>
        )}
      </Dialogo>
    </Tarjeta>
    <Tarjeta ancho={4} titulo="Resultado por elemento" pista="Sobre 100. Crítico hasta 40, en desarrollo hasta 60, adecuado hasta 80, excelencia desde 81.">
      <div className="rows">
        {REFERENCIA.elementosBsc.map((el, e) => {
          const v = bs.elementos[e]!;
          return (
            <div key={el.nombre} className="row3 stk">
              <span>{el.nombre}</span>
              <Barra valor={v} color={`var(--${tonoNivel(v) === 'proj' ? 'proj' : tonoNivel(v)})`} etiqueta={`${el.nombre}: ${nf(v)} de 100`} />
              <b>{nf(v)}</b>
            </div>
          );
        })}
      </div>
      <p className="hint" style={{ marginTop: 12 }}>
        Total: <b>{bs.total} de 400</b> ({nf(bs.porcentaje, 1)} %), nivel {bs.nivel.toLowerCase()}. Cultura de ejecución es el elemento más débil del caso.
      </p>
    </Tarjeta>
    </>
  );
}

export function Madurez() {
  const c = useCorte();
  const { tablero: t, R, mes } = c;
  const { puede } = useSesion();
  const [sel, elegir] = useSeleccion('c', 'C04');
  const [editando, setEditando] = useState(false);
  const m = R.madurez[mes]!;
  const m0 = R.madurez[0]!;
  const crit = t.criterios.find((x) => x.id === sel) ?? t.criterios[0]!;
  const lc = R.criterios[crit.id]![mes]!;
  const iso = principiosIso(t, R, mes);
  const puedeAlgo = puede('seguimiento:registrar') || puede('plan:editar') || puede('gobierno:editar');
  const pos = (v: number) => `${(v / 5) * 100}%`;
  const sgia = useEstadoSgia();
  const aigeScore = sgia.data
    ? calcularEvaluadorIa(sgia.data.preguntasEvaluador, sgia.data.evaluador.respuestas, sgia.data.evaluador.sector).global
    : null;

  return (
    <>
      <Encabezado titulo="Madurez digital">
        Diecisiete criterios de 0 a 5, agrupados en {R.dimensiones.length} dimensiones y leídos según los seis principios de ISO/IEC 38500. Las acciones del plan los suben a medida que avanzan.
      </Encabezado>
      <div className="grid">
        <div className="col c5">
          <Tarjeta titulo="Nivel general de madurez" pista="Promedio de los 17 criterios, escala de 0 a 5." acciones={<Pill tono="acc">{nombreNivel(m.general)}</Pill>}>
            <div className="kpih">
              <div>
                <small>Al corte</small>
                <b>{nf(m.general, 2)}</b>
              </div>
              <div>
                <small>Línea base</small>
                <b>{nf(m0.general, 2)}</b>
              </div>
              <div>
                <small>Meta</small>
                <b>{nf(m.meta, 2)}</b>
              </div>
            </div>
            <div className="ruler" role="img" aria-label={`Madurez ${nf(m.general, 2)}; línea base ${nf(m0.general, 2)}; meta ${nf(m.meta, 2)}`}>
              <div className="rl" />
              {[0, 1, 2, 3, 4, 5].map((x) => (
                <span key={x} className="tk" style={{ left: pos(x) }}>
                  {x}
                </span>
              ))}
              <div className="mk g" style={{ left: pos(m0.general) }}>
                <span>Base</span>
              </div>
              <div className="mk" style={{ left: pos(m.general) }}>
                <span>Corte</span>
              </div>
              <div className="mk g" style={{ left: pos(m.meta) }}>
                <span>Meta</span>
              </div>
            </div>
            <h4 style={{ margin: '28px 0 8px', fontSize: 14 }}>Por dimensión</h4>
            <div className="rows">
              {R.dimensiones.map((d, i) => (
                <div key={d} className="row3">
                  <span title={d}>{d}</span>
                  <Barra valor={(m.dimensiones[i]! / 5) * 100} marca={(m.dimensionesMeta[i]! / 5) * 100} etiqueta={`${d}: ${nf(m.dimensiones[i]!, 2)} de 5, meta ${nf(m.dimensionesMeta[i]!, 2)}`} />
                  <b>{nf(m.dimensiones[i]!, 1)}</b>
                </div>
              ))}
            </div>
          </Tarjeta>
          <Tarjeta
            titulo={`${crit.id} · ${crit.nombre}`}
            pista={`${crit.dimension} · principio ${REFERENCIA.principiosIso[crit.principioIso].nombre}`}
            acciones={
              puedeAlgo && (
                <button className="btn sm pri" onClick={() => setEditando(true)}>
                  Editar criterio
                </button>
              )
            }
          >
            <div className="kpih">
              <div>
                <small>Línea base</small>
                <b>{nf(crit.nivelActual, 1)}</b>
              </div>
              <div>
                <small>Al corte</small>
                <b>{nf(lc, 2)}</b>
              </div>
              <div>
                <small>Meta</small>
                <b>{nf(crit.nivelMeta, 1)}</b>
              </div>
              <div>
                <small>Riesgo</small>
                <b>{crit.riesgo}</b>
              </div>
            </div>
            <dl className="ficha">
              <dt>Evidencia</dt>
              <dd>{crit.evidencia || '—'}</dd>
              <dt>Acciones</dt>
              <dd>
                {crit.accionesIds.length ? crit.accionesIds.map((id) => `${id} ${t.acciones.find((a) => a.id === id)?.nombre ?? ''}`).join('; ') : 'Ninguna'}
                {crit.vinculoSupuesto && <span className="tag" style={{ marginLeft: 6 }}>supuesto</span>}
              </dd>
            </dl>
          </Tarjeta>
        </div>
        <Tarjeta ancho={7} titulo="Los 17 criterios" pista="La barra llega al nivel del corte; la marca es la meta. Haga clic en un criterio para ver su detalle.">
          <div className="rows">
            {t.criterios.map((x) => {
              const v = R.criterios[x.id]![mes]!;
              return (
                <button key={x.id} className={`row3 fila-btn ${x.id === crit.id ? 'sel' : ''}`} aria-pressed={x.id === crit.id} onClick={() => elegir(x.id)}>
                  <span>
                    <b className="kid">{x.id}</b>
                    {x.nombre}
                  </span>
                  <Barra valor={(v / 5) * 100} marca={(x.nivelMeta / 5) * 100} color={x.riesgo === 3 ? 'var(--crit)' : x.riesgo === 2 ? 'var(--mod)' : 'var(--accent)'} etiqueta={`${x.id}: ${nf(v, 2)} de 5, meta ${x.nivelMeta}`} />
                  <b>{nf(v, 1)}</b>
                </button>
              );
            })}
          </div>
          <div className="legend">
            <span><i style={{ background: 'var(--crit)' }} />Riesgo alto</span>
            <span><i style={{ background: 'var(--mod)' }} />Riesgo medio</span>
            <span><i style={{ background: 'var(--accent)' }} />Riesgo bajo</span>
            <span><i style={{ background: 'var(--ink)', width: 2 }} />Meta</span>
          </div>
        </Tarjeta>
        <Tarjeta ancho={12} titulo="Lectura por principio de ISO/IEC 38500" pista="Nivel promedio de los criterios de cada principio, sobre 100. Responsabilidad es el más bajo del caso: por eso el historial registra quién cambia qué.">
          <div className="prin">
            {iso.map((p) => (
              <div key={p.id}>
                <b>{p.nombre}</b>
                <b className="num">{p.valor == null ? '—' : `${nf(p.valor)} %`}</b>
                <Barra valor={p.valor ?? 0} marca={p.valorBase} etiqueta={`${p.nombre}: ${nf(p.valor ?? 0)} %, base ${nf(p.valorBase ?? 0)} %`} />
                <small className="mut xs" style={{ display: 'block', marginTop: 6 }}>
                  {p.criterios.map((x) => x.id).join(', ') || 'Sin criterios'} · base {p.valorBase == null ? '—' : `${nf(p.valorBase)} %`}
                </small>
              </div>
            ))}
          </div>
          {!iso.length && <Vacio>Sin datos.</Vacio>}
        </Tarjeta>
        <Diagnostico />
        {sgia.data && (
          <Tarjeta ancho={12} titulo="Consolidado de instrumentos de madurez (TI · Datos · IA)" pista="Articulación entre EIS 38500, Balanced Scorecard, Evaluador IA OCDE, Readia, Oxford Insights e ISO/IEC 42001.">
            <div className="scroll-x">
              <table className="t">
                <thead>
                  <tr>
                    <th>Dominio e instrumento</th>
                    <th className="n">Línea base</th>
                    <th className="n">Actual</th>
                    <th className="n">Meta</th>
                    <th style={{ minWidth: 160 }}>Cierre de brecha</th>
                  </tr>
                </thead>
                <tbody>
                  {sgia.data.consolidado.map((ins) => {
                    const actual = ins.key === 'aige' && aigeScore != null ? aigeScore : ins.current;
                    const cierre = Math.max(0, Math.min(100, ((actual - ins.baseline) / Math.max(1, ins.target - ins.baseline)) * 100));
                    return (
                      <tr key={ins.key}>
                        <td>
                          <b>{ins.framework}</b>
                          <span className="kind">{ins.instrument}</span>
                        </td>
                        <td className="n">{nf(ins.baseline, 1)} %</td>
                        <td className="n">
                          <b>{nf(actual, 2)} %</b>
                        </td>
                        <td className="n">{nf(ins.target, 1)} %</td>
                        <td>
                          <Barra valor={cierre} etiqueta={`${ins.framework}: ${nf(cierre, 0)} % de cierre hacia la meta`} />
                          <span className="kind">{Math.round(cierre)} % hacia la meta</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Tarjeta>
        )}
      </div>
      {editando && <DialogoCriterio key={crit.id} c={crit} alCerrar={() => setEditando(false)} />}
    </>
  );
}
