/** Riesgos y brechas: mapa de riesgos del plan, brechas de madurez priorizadas y causas críticas. */
import { causasCriticas, exposicion, nf, nivelRiesgo, prioridades, type Riesgo } from '@tecnificate/engine';
import { useMemo, useState } from 'react';
import { useEditar } from '../api/consultas';
import { useEstadoSgia } from '../api/sgia';
import { MapaCalorNist } from '../componentes/GraficoSgia';
import { Dialogo } from '../componentes/Dialogo';
import { Campo, cambiados, ErrorFormulario, Pie, useEnvio } from '../componentes/Formulario';
import { Barra, Encabezado, Pill, PillEstado, Tarjeta, Vacio } from '../componentes/ui';
import { useCorte } from '../estado/corte';
import { useSesion } from '../sesion/Sesion';

const ZONA = { crit: 'Alta', mod: 'Media', ok: 'Baja' } as const;
const FONDO = { crit: 'var(--crit-bg)', mod: 'var(--mod-bg)', ok: 'var(--ok-bg)' } as const;

function DialogoRiesgo({ r, id, alCerrar }: { r: Riesgo | null; id: number | null; alCerrar: () => void }) {
  const c = useCorte();
  const editar = useEditar(c.datos.info.id);
  const inicial = r ?? { nombre: '', respuesta: '', probabilidad: 2, impacto: 2 };
  const [f, setF] = useState(inicial);
  const envio = useEnvio();
  const err = (x: string) => envio.error?.delCampo(x);
  const nivel = (campo: 'probabilidad' | 'impacto', etiqueta: string) => (
    <fieldset className="campo sin-borde">
      <legend>{etiqueta}</legend>
      <small>1 baja, 3 alta.</small>
      <span className="seg" role="group" aria-label={etiqueta}>
        {[1, 2, 3].map((v) => (
          <button key={v} type="button" aria-pressed={f[campo] === v} onClick={() => setF({ ...f, [campo]: v })}>
            {v}
          </button>
        ))}
      </span>
      {err(campo) && <em role="alert">{err(campo)}</em>}
    </fieldset>
  );
  return (
    <Dialogo abierto alCerrar={alCerrar} titulo={r ? 'Ajustar riesgo' : 'Agregar riesgo'}>
      <form
        onSubmit={envio.enviar(
          () => (r && id != null ? editar('PATCH', `/riesgos/${id}`, cambiados(inicial, f), { ok: 'Riesgo actualizado' }) : editar('POST', '/riesgos', f, { ok: 'Riesgo agregado' })),
          alCerrar,
        )}
      >
        <div className="campos">
          <Campo etiqueta="Riesgo" ancho error={err('nombre')}>
            <input className="inp" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} required maxLength={2000} />
          </Campo>
          {nivel('probabilidad', 'Probabilidad')}
          {nivel('impacto', 'Impacto')}
          <Campo etiqueta="Respuesta" ancho ayuda="Qué se hace para reducirlo." error={err('respuesta')}>
            <textarea className="inp" value={f.respuesta} onChange={(e) => setF({ ...f, respuesta: e.target.value })} maxLength={2000} />
          </Campo>
        </div>
        <p className="sm">
          Exposición: <b>{f.probabilidad * f.impacto}</b> de 9 · zona <Pill tono={nivelRiesgo(f.probabilidad * f.impacto)}>{ZONA[nivelRiesgo(f.probabilidad * f.impacto)]}</Pill>
        </p>
        <ErrorFormulario error={envio.error} campos={['nombre', 'respuesta', 'probabilidad', 'impacto']} />
        <Pie enviando={envio.enviando} texto={r ? 'Guardar cambios' : 'Agregar riesgo'} alCancelar={alCerrar} />
      </form>
    </Dialogo>
  );
}

export function Riesgos() {
  const c = useCorte();
  const { tablero: t, R, mes } = c;
  const { puede } = useSesion();
  const [capaIa, setCapaIa] = useState<'residual' | 'inherente'>('residual');
  const sgia = useEstadoSgia();
  const celdasNist = useMemo(() => {
    const mapa: Record<string, string[]> = {};
    for (const rk of sgia.data?.riesgosIa ?? []) {
      const p = capaIa === 'residual' ? rk.probabilidadRes : rk.probabilidad;
      const i = capaIa === 'residual' ? rk.impactoRes : rk.impacto;
      (mapa[`${p}-${i}`] ??= []).push(rk.codigo);
    }
    return mapa;
  }, [sgia.data?.riesgosIa, capaIa]);
  const editar = useEditar(c.datos.info.id);
  const [dlg, setDlg] = useState<null | { r: Riesgo | null; i: number | null }>(null);
  const riesgos = t.riesgos.map((r, i) => ({ r, i, id: c.datos.claves.riesgos[i]!, exp: exposicion(r) }));
  const total = riesgos.reduce((a, x) => a + x.exp, 0);
  const promedio = riesgos.length ? total / riesgos.length : 0;
  const pr = prioridades(t, R, mes).slice(0, 8);
  const maxPr = Math.max(1, ...pr.map((x) => Math.max(x.prioridad, x.prioridadBase)));
  const causas = causasCriticas(t, R, mes);
  const gestiona = puede('plan:editar');

  return (
    <>
      <Encabezado titulo="Riesgos y brechas">
        Lo que puede impedir el plan y dónde está la mayor distancia entre el nivel actual y la meta. La prioridad de una brecha es la brecha por su riesgo.
      </Encabezado>
      <div className="grid">
        <Tarjeta ancho={5} titulo="Mapa de riesgos del plan" pista="Probabilidad por impacto, de 1 a 3." acciones={<Pill tono={nivelRiesgo(promedio)}>Exposición {nf(riesgos.length ? (total / (9 * riesgos.length)) * 100 : 0)} %</Pill>}>
          <div className="mtx" role="table" aria-label="Riesgos por probabilidad e impacto">
            {[3, 2, 1].map((p) => (
              <div key={p} role="row" style={{ display: 'contents' }}>
                <span className="ax" role="rowheader">
                  {p === 3 ? 'Probable' : p === 2 ? 'Posible' : 'Remota'}
                </span>
                {[1, 2, 3].map((imp) => {
                  const z = nivelRiesgo(p * imp);
                  const aqui = riesgos.filter((x) => x.r.probabilidad === p && x.r.impacto === imp);
                  return (
                    <div key={imp} className="cell" role="cell" style={{ background: FONDO[z] }} aria-label={`Probabilidad ${p}, impacto ${imp}: ${aqui.length} riesgos`}>
                      {aqui.map((x) => (
                        <span key={x.id} className="rk" title={x.r.nombre}>
                          {x.i + 1}
                        </span>
                      ))}
                    </div>
                  );
                })}
              </div>
            ))}
            <span />
            {['Leve', 'Serio', 'Grave'].map((x) => (
              <span key={x} className="ax">
                {x}
              </span>
            ))}
          </div>
        </Tarjeta>
        <Tarjeta
          ancho={7}
          titulo="Riesgos y respuesta"
          pista={gestiona ? 'Ajuste la probabilidad y el impacto: el mapa y las alertas se actualizan para todos.' : 'Los gestionan el gerente y el CIO.'}
          acciones={
            gestiona && (
              <button className="btn sm pri" onClick={() => setDlg({ r: null, i: null })}>
                Agregar riesgo
              </button>
            )
          }
        >
          {riesgos.length ? (
            <ul className="list">
              {riesgos.map((x) => (
                <li key={x.id}>
                  <span>
                    <b className="num">{x.i + 1}.</b> {x.r.nombre}
                    <span className="kind">{x.r.respuesta || 'Sin respuesta definida'}</span>
                  </span>
                  <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <Pill tono={nivelRiesgo(x.exp)}>
                      {x.r.probabilidad} × {x.r.impacto} = {x.exp}
                    </Pill>
                    {gestiona && (
                      <>
                        <button className="btn sm" onClick={() => setDlg({ r: x.r, i: x.id })}>
                          Ajustar
                        </button>
                        <button
                          className="btn sm ghost"
                          aria-label={`Quitar el riesgo ${x.i + 1}`}
                          onClick={() => window.confirm(`¿Quitar «${x.r.nombre}»?`) && void editar('DELETE', `/riesgos/${x.id}`, undefined, { ok: 'Riesgo quitado' }).catch(() => {})}
                        >
                          Quitar
                        </button>
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Vacio>No hay riesgos registrados.</Vacio>
          )}
        </Tarjeta>
        <Tarjeta ancho={6} titulo="Brechas de madurez priorizadas" pista="Prioridad = brecha al corte por riesgo. La marca es la prioridad en la línea base.">
          <div className="rows">
            {pr.map((x) => (
              <div key={x.criterio.id} className="row3">
                <span title={x.criterio.nombre}>
                  <b className="kid">{x.criterio.id}</b>
                  {x.criterio.nombre}
                </span>
                <Barra valor={(x.prioridad / maxPr) * 100} marca={(x.prioridadBase / maxPr) * 100} color={x.criterio.riesgo === 3 ? 'var(--crit)' : 'var(--mod)'} etiqueta={`Prioridad ${nf(x.prioridad, 1)}, base ${nf(x.prioridadBase, 1)}`} />
                <b>{nf(x.prioridad, 1)}</b>
              </div>
            ))}
          </div>
        </Tarjeta>
        <Tarjeta ancho={6} titulo="Causas críticas y COBIT 2019" pista="Cada causa del diagnóstico, el objetivo de COBIT que la atiende y los indicadores que la vigilan.">
          <ul className="list">
            {causas.map((x) => (
              <li key={x.id} style={{ display: 'grid', gap: 4 }}>
                <span>
                  <b>{x.nombre}</b> <span className="mut xs">{x.cobit}</span>
                </span>
                <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Barra valor={x.avance} etiqueta={`Avance ${nf(x.avance)} %`} />
                  <b className="num" style={{ minWidth: 44, textAlign: 'right' }}>
                    {nf(x.avance)} %
                  </b>
                </span>
                <span style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {x.estados.map((e) => (
                    <span key={e.id} className="xs" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                      {e.id} <PillEstado estado={e.estado} />
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </Tarjeta>

        {sgia.data && (
          <>
            <Tarjeta
              ancho={5}
              titulo="Mapa de calor NIST AI RMF (5 × 5)"
              pista={capaIa === 'residual' ? 'Exposición residual después de controles' : 'Exposición inherente sin mitigación'}
              acciones={
                <span className="seg" role="group" aria-label="Capa del mapa NIST">
                  <button aria-pressed={capaIa === 'residual'} onClick={() => setCapaIa('residual')}>
                    Residual
                  </button>
                  <button aria-pressed={capaIa === 'inherente'} onClick={() => setCapaIa('inherente')}>
                    Inherente
                  </button>
                </span>
              }
            >
              <MapaCalorNist celdas={celdasNist} />
            </Tarjeta>
            <Tarjeta ancho={7} titulo="Registro de riesgos algorítmicos (RSK-01..RSK-06)" pista="Funciones GOVERN, MAP, MEASURE y MANAGE sobre SIA-01, SIA-02 y SIA-03.">
              <div className="scroll-x">
                <table className="t">
                  <thead>
                    <tr>
                      <th>Riesgo y función NIST</th>
                      <th className="n">Inh.</th>
                      <th className="n">Res.</th>
                      <th>Tratamiento e indicador objetivo</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sgia.data.riesgosIa.map((rk) => {
                      const inh = rk.probabilidad * rk.impacto;
                      const res = rk.probabilidadRes * rk.impactoRes;
                      return (
                        <tr key={rk.codigo}>
                          <td>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', marginBottom: 3 }}>
                              <b className="kid">{rk.codigo}</b>
                              <Pill tono="nd">{rk.funcionNist}</Pill>
                            </div>
                            <b>{rk.titulo}</b>
                            <span className="kind">
                              {rk.sistemaCodigo} · {rk.propietario}
                            </span>
                          </td>
                          <td className="n">
                            <Pill tono={inh >= 15 ? 'crit' : 'mod'}>{inh}</Pill>
                          </td>
                          <td className="n">
                            <Pill tono={res >= 15 ? 'crit' : res >= 8 ? 'mod' : 'ok'}>{res}</Pill>
                          </td>
                          <td>
                            <span>{rk.control}</span>
                            {rk.indicadorMeta && <span className="kind">Meta: {rk.indicadorMeta}</span>}
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <Pill tono={rk.estado === 'Mitigado' ? 'ok' : 'mod'}>{rk.estado}</Pill>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Tarjeta>
          </>
        )}
      </div>
      {dlg && <DialogoRiesgo r={dlg.r} id={dlg.i} alCerrar={() => setDlg(null)} />}
    </>
  );
}
