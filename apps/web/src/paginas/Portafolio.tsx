/** Portafolio del PETI: inversión y beneficio, priorización Cassidy, proyectos y plan de acción. */
import { cassidy, estadoAccion, extensionAccion, nf, REFERENCIA, type Accion, type Proyecto } from '@tecnificate/engine';
import { useState } from 'react';
import { useEditar } from '../api/consultas';
import { useEstadoSgia } from '../api/sgia';
import { Dialogo } from '../componentes/Dialogo';
import { Campo, cambiados, EntradaNumero, ErrorFormulario, Pie, useEnvio } from '../componentes/Formulario';
import { GraficoLineas, topeRedondo } from '../componentes/Grafico';
import { Encabezado, Pill, Tarjeta } from '../componentes/ui';
import { useCorte } from '../estado/corte';
import { useSesion } from '../sesion/Sesion';
import { plural, useEtiquetaMes } from './comun';

const usd = (v: number) => `US$ ${nf(v)}`;

function DialogoAccion({ a, alCerrar }: { a: Accion; alCerrar: () => void }) {
  const c = useCorte();
  const { puede } = useSesion();
  const editar = useEditar(c.datos.info.id);
  const plan = puede('plan:editar');
  const inicial = { fase: a.fase, responsable: a.responsable, lider: a.lider, inicio: a.inicio, fin: a.fin, avanceReal: a.avanceReal };
  const [f, setF] = useState(inicial);
  const envio = useEnvio();
  const err = (x: string) => envio.error?.delCampo(x);
  const H = c.tablero.meta.horizonte;
  return (
    <Dialogo abierto alCerrar={alCerrar} titulo={`${a.id} · ${a.nombre}`} descripcion={`Fase ${a.fase}: ${REFERENCIA.fases[a.fase] ?? ''}. Atiende ${a.criterioId}.`}>
      <form onSubmit={envio.enviar(() => editar('PATCH', `/acciones/${a.id}`, cambiados(inicial, f), { ok: `${a.id} actualizada` }), alCerrar)}>
        <div className="campos">
          <Campo etiqueta="Avance real (%)" ayuda="Lo reportado al mes actual. Vacío: se usa el del escenario." error={err('avanceReal')} ancho>
            <EntradaNumero valor={f.avanceReal} alCambiar={(v) => setF({ ...f, avanceReal: v })} min={0} max={100} paso={1} vacio />
          </Campo>
          <fieldset className="campos ancho sin-borde" disabled={!plan}>
            <Campo etiqueta="Inicio (mes)" error={err('inicio')}>
              <EntradaNumero valor={f.inicio} alCambiar={(v) => setF({ ...f, inicio: v ?? 1 })} min={1} max={H} paso={1} />
            </Campo>
            <Campo etiqueta="Fin (mes)" error={err('fin')}>
              <EntradaNumero valor={f.fin} alCambiar={(v) => setF({ ...f, fin: v ?? 1 })} min={1} max={H} paso={1} />
            </Campo>
            <Campo etiqueta="Fase" error={err('fase')}>
              <select className="inp" value={f.fase} onChange={(e) => setF({ ...f, fase: Number(e.target.value) })}>
                {[1, 2, 3, 4].map((x) => (
                  <option key={x} value={x}>
                    Fase {x}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo etiqueta="Responsable" error={err('responsable')}>
              <input className="inp" value={f.responsable} onChange={(e) => setF({ ...f, responsable: e.target.value })} />
            </Campo>
            <Campo etiqueta="Líder" error={err('lider')}>
              <input className="inp" value={f.lider} onChange={(e) => setF({ ...f, lider: e.target.value })} />
            </Campo>
          </fieldset>
        </div>
        {!plan && <p className="solo-lectura">Su rol registra el avance real. Las fechas, la fase y los responsables los ajustan el gerente o el CIO.</p>}
        <ErrorFormulario error={envio.error} campos={Object.keys(inicial)} />
        <Pie enviando={envio.enviando} texto={plan ? 'Guardar cambios' : 'Guardar avance'} alCancelar={alCerrar} />
      </form>
    </Dialogo>
  );
}

function DialogoProyecto({ p, alCerrar }: { p: Proyecto; alCerrar: () => void }) {
  const c = useCorte();
  const editar = useEditar(c.datos.info.id);
  const inicial = { costo: p.costo, beneficio: p.beneficio, inicio: p.inicio, fin: p.fin, impactos: p.impactos };
  const [f, setF] = useState(inicial);
  const envio = useEnvio();
  const err = (x: string) => envio.error?.delCampo(x);
  return (
    <Dialogo abierto alCerrar={alCerrar} titulo={`${p.id} · ${p.nombre}`} descripcion={p.descripcion}>
      <form onSubmit={envio.enviar(() => editar('PATCH', `/proyectos/${p.id}`, cambiados(inicial, f), { ok: `${p.id} actualizado` }), alCerrar)}>
        <div className="campos">
          <Campo etiqueta="Costo (US$)" error={err('costo')}>
            <EntradaNumero valor={f.costo} alCambiar={(v) => setF({ ...f, costo: v ?? 0 })} min={0} paso={100} />
          </Campo>
          <Campo etiqueta="Beneficio (US$)" error={err('beneficio')}>
            <EntradaNumero valor={f.beneficio} alCambiar={(v) => setF({ ...f, beneficio: v ?? 0 })} min={0} paso={100} />
          </Campo>
          <Campo etiqueta="Inicio (mes)" error={err('inicio')}>
            <EntradaNumero valor={f.inicio} alCambiar={(v) => setF({ ...f, inicio: v ?? 1 })} min={1} max={36} paso={1} />
          </Campo>
          <Campo etiqueta="Fin (mes)" error={err('fin')}>
            <EntradaNumero valor={f.fin} alCambiar={(v) => setF({ ...f, fin: v ?? 1 })} min={1} max={36} paso={1} />
          </Campo>
          {c.tablero.objetivos.map((o, j) => (
            <Campo key={j} etiqueta={`Impacto en «${o.corto || o.nombre}»`} ayuda="De 0 a 10." error={err(`impactos[${j}]`)}>
              <EntradaNumero valor={f.impactos[j] ?? 0} alCambiar={(v) => setF({ ...f, impactos: f.impactos.map((x, i) => (i === j ? (v ?? 0) : x)) })} min={0} max={10} paso={1} />
            </Campo>
          ))}
        </div>
        <ErrorFormulario error={envio.error} campos={Object.keys(inicial)} />
        <Pie enviando={envio.enviando} texto="Guardar cambios" alCancelar={alCerrar} />
      </form>
    </Dialogo>
  );
}

function DialogoObjetivos({ alCerrar }: { alCerrar: () => void }) {
  const c = useCorte();
  const editar = useEditar(c.datos.info.id);
  const [pesos, setPesos] = useState(c.tablero.objetivos.map((o) => o.peso));
  const envio = useEnvio();
  return (
    <Dialogo abierto alCerrar={alCerrar} titulo="Pesos de los objetivos estratégicos" descripcion="El método Cassidy multiplica el peso de cada objetivo por el impacto de cada proyecto. Cambiar los pesos puede cambiar el orden del portafolio.">
      <form
        onSubmit={envio.enviar(async () => {
          /* Un PATCH por objetivo que cambió; cada uno queda en el historial */
          for (const [i, o] of c.tablero.objetivos.entries()) {
            if (o.peso !== pesos[i]) await editar('PATCH', `/objetivos/${i + 1}`, { peso: pesos[i] }, { ok: `Peso de «${o.corto || o.nombre}» guardado` });
          }
        }, alCerrar)}
      >
        <div className="campos">
          {c.tablero.objetivos.map((o, i) => (
            <Campo key={i} etiqueta={o.nombre} ayuda="De 1 a 10." ancho>
              <EntradaNumero valor={pesos[i] ?? 1} alCambiar={(v) => setPesos(pesos.map((x, j) => (j === i ? (v ?? 1) : x)))} min={1} max={10} paso={1} />
            </Campo>
          ))}
        </div>
        <ErrorFormulario error={envio.error} />
        <Pie enviando={envio.enviando} texto="Guardar pesos" alCancelar={alCerrar} />
      </form>
    </Dialogo>
  );
}

export function Portafolio() {
  const c = useCorte();
  const sgia = useEstadoSgia();
  const { tablero: t, R, mes } = c;
  const { puede } = useSesion();
  const etiquetaMes = useEtiquetaMes();
  const [dlg, setDlg] = useState<null | { tipo: 'accion'; a: Accion } | { tipo: 'proyecto'; p: Proyecto } | { tipo: 'objetivos' }>(null);
  const p = R.presupuesto[mes]!;
  const ranking = cassidy(t);
  const maxPuntaje = Math.max(1, ...ranking.map((x) => x.puntaje));
  const H = t.meta.horizonte;
  const pct = (m: number) => `${(Math.max(0, Math.min(H, m)) / H) * 100}%`;
  const estados = t.acciones.map((a) => estadoAccion(R, a.id, mes));
  const n = (e: string) => estados.filter((x) => x.estado === e).length;

  return (
    <>
      <Encabezado titulo="Portafolio del PETI">
        Tres proyectos priorizados con el método Cassidy y {t.acciones.length} acciones en cuatro fases. Al mes {mes} se han ejecutado {usd(p.ejecutado)} de {usd(p.total)}.
      </Encabezado>
      <div className="grid">
        <Tarjeta ancho={7} titulo="Inversión y beneficio acumulados" pista="En dólares. El presupuesto esperado es el del plan original; lo ejecutado y el beneficio siguen el escenario.">
          <div className="kpih">
            <div>
              <small>Ejecutado</small>
              <b>{usd(p.ejecutado)}</b>
              <small>esperado {usd(p.esperado)}</small>
            </div>
            <div>
              <small>Beneficio</small>
              <b>{usd(p.beneficio)}</b>
              <small>plan {usd(p.beneficioPlan)}</small>
            </div>
            <div>
              <small>Beneficio / costo</small>
              <b>{nf(p.bc, 2)}</b>
              <small>{p.bcEstimado ? 'estimado del PETI' : 'real al corte'}</small>
            </div>
          </div>
          <GraficoLineas
            etiqueta="Inversión y beneficio acumulados"
            xs={c.xs}
            mes={mes}
            yMax={topeRedondo(Math.max(p.total * 1.5, ...R.presupuesto.map((x) => Math.max(x.beneficio, x.ejecutado, x.esperado))))}
            formatoY={(v) => (v >= 1000 ? `${nf(v / 1000, v % 1000 ? 1 : 0)} mil` : nf(v))}
            etiquetaX={etiquetaMes}
            alElegir={c.irAMes}
            alto={210}
            series={[
              { id: 'eje', nombre: 'Ejecutado', valores: R.presupuesto.map((x) => x.ejecutado), color: 'var(--s1)' },
              { id: 'esp', nombre: 'Esperado', valores: R.presupuesto.map((x) => x.esperado), color: 'var(--s2)', discontinua: true },
              { id: 'ben', nombre: 'Beneficio', valores: R.presupuesto.map((x) => x.beneficio), color: 'var(--s3)' },
            ]}
          />
        </Tarjeta>
        <Tarjeta
          ancho={5}
          titulo="Priorización con el método Cassidy"
          pista="Peso del objetivo por impacto del proyecto."
          acciones={
            puede('gobierno:editar') && (
              <button className="btn sm" onClick={() => setDlg({ tipo: 'objetivos' })}>
                Cambiar pesos
              </button>
            )
          }
        >
          <div className="rows">
            {ranking.map((x, i) => (
              <div key={x.proyecto.id} className="row3">
                <span>
                  <b className="kid">{i + 1}.</b>
                  {x.proyecto.corto || x.proyecto.nombre}
                </span>
                <span className="bar">
                  <i style={{ width: `${(x.puntaje / maxPuntaje) * 100}%` }} />
                </span>
                <b>{x.puntaje}</b>
              </div>
            ))}
          </div>
          <h4 style={{ margin: '16px 0 4px', fontSize: 14 }}>Objetivos estratégicos</h4>
          <ul className="list">
            {t.objetivos.map((o, i) => (
              <li key={i}>
                <span>{o.nombre}</span>
                <b className="num">peso {o.peso}</b>
              </li>
            ))}
          </ul>
        </Tarjeta>
        <Tarjeta ancho={12} titulo="Proyectos" pista="Costo y beneficio estimados en el PETI; el avance sigue al escenario.">
          <div className="scroll-x">
            <table className="t">
              <thead>
                <tr>
                  <th>Proyecto</th>
                  <th className="n">Costo</th>
                  <th className="n">Beneficio</th>
                  <th className="n">B/C</th>
                  <th className="n">Meses</th>
                  <th style={{ minWidth: 130 }}>Avance al corte</th>
                  <th>Financiado</th>
                  {puede('plan:editar') && <th />}
                </tr>
              </thead>
              <tbody>
                {t.proyectos.map((x) => {
                  const av = (R.proyectos[x.id]?.[mes] ?? 0) * 100;
                  const fin = c.escenario.proyectos[x.id] !== false;
                  return (
                    <tr key={x.id}>
                      <td>
                        <span className="kobj">
                          {x.id} · {x.nombre}
                        </span>
                        <span className="kind">{x.descripcion}</span>
                      </td>
                      <td className="n">{usd(x.costo)}</td>
                      <td className="n">{usd(x.beneficio)}</td>
                      <td className="n">{nf(x.costo ? x.beneficio / x.costo : 0, 2)}</td>
                      <td className="n">
                        {x.inicio} a {x.fin}
                      </td>
                      <td>
                        <span className="bar" role="img" aria-label={`Avance ${nf(av)} %`}>
                          <i style={{ width: `${av}%` }} />
                        </span>{' '}
                        <span className="xs mut">{nf(av)} %</span>
                      </td>
                      <td>{fin ? <Pill tono="ok">Sí</Pill> : <Pill tono="crit">No, en este escenario</Pill>}</td>
                      {puede('plan:editar') && (
                        <td>
                          <button className="btn sm" onClick={() => setDlg({ tipo: 'proyecto', p: x })}>
                            Editar
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Tarjeta>
        <Tarjeta
          ancho={12}
          titulo={`Plan de acción: ${t.acciones.length} acciones en 4 fases`}
          pista={`El contorno punteado es el plan original; la barra, el escenario con su avance al corte. ${puede('seguimiento:registrar') ? 'Haga clic en una acción para reportar su avance.' : ''}`}
          acciones={
            <>
              <Pill tono="ok">{plural(n('ok'), 'completada', 'completadas')}</Pill>
              <Pill tono="crit">{plural(n('crit'), 'atrasada', 'atrasadas')}</Pill>
              <Pill tono="mod">{n('mod')} en curso</Pill>
            </>
          }
        >
          <div className="scroll-x">
            <div className="gantt">
              {[1, 2, 3, 4].map((f) => (
                <div key={f} style={{ display: 'contents' }}>
                  <div className="g-f">
                    Fase {f}: {REFERENCIA.fases[f]}
                  </div>
                  {t.acciones
                    .filter((a) => a.fase === f)
                    .map((a) => {
                      const serie = R.acciones[a.id]!;
                      const [ini, fin] = extensionAccion(serie);
                      const av = serie[mes]! * 100;
                      const e = estadoAccion(R, a.id, mes);
                      const contenido = (
                        <>
                          <span>
                            <b className="kid">{a.id}</b>
                            {a.nombre}
                          </span>
                          <span className="g-pista" role="img" aria-label={`Plan del mes ${a.inicio} al ${a.fin}; avance ${nf(av)} %`}>
                            <span className="g-plan" style={{ left: pct(a.inicio - 1), width: `calc(${pct(a.fin - a.inicio + 1)})` }} />
                            {ini != null && (
                              <span className="g-esc" style={{ left: pct(ini), width: pct((fin ?? H) - ini) }}>
                                <i style={{ width: `${av}%` }} />
                              </span>
                            )}
                            <span className="g-hoy" style={{ left: pct(mes) }} />
                          </span>
                          <Pill tono={e.estado}>{e.etiqueta}</Pill>
                        </>
                      );
                      return puede('seguimiento:registrar') ? (
                        <button key={a.id} className="g-fila" onClick={() => setDlg({ tipo: 'accion', a })}>
                          {contenido}
                        </button>
                      ) : (
                        <div key={a.id} className="g-fila">
                          {contenido}
                        </div>
                      );
                    })}
                </div>
              ))}
            </div>
          </div>
        </Tarjeta>
        {sgia.data && (
          <Tarjeta ancho={12} titulo="Hoja de ruta de cierre de brechas de gobernanza de IA a 18 meses" pista="Iniciativas ACT-01 a ACT-07 articuladas al presupuesto PETI (USD 3.300) y a las 30 preguntas del Evaluador OCDE.">
            <div className="scroll-x">
              <table className="t">
                <thead>
                  <tr>
                    <th>Horizonte</th>
                    <th>Código</th>
                    <th>Iniciativa estratégica</th>
                    <th>Marcos</th>
                    <th>Preguntas</th>
                    <th>Entregable</th>
                    <th className="n">USD</th>
                    <th>Responsable</th>
                  </tr>
                </thead>
                <tbody>
                  {sgia.data.hojaRutaIa.map((item) => (
                    <tr key={item.codigo}>
                      <td style={{ whiteSpace: 'nowrap' }}>{item.horizonte}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <b className="kid">{item.codigo}</b>
                      </td>
                      <td>
                        <b>{item.iniciativa}</b>
                      </td>
                      <td className="mut">{item.marcos}</td>
                      <td className="mut">{item.preguntas}</td>
                      <td className="mut">{item.entregable}</td>
                      <td className="n">
                        <b>{item.usd}</b>
                      </td>
                      <td className="mut">{item.responsable}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Tarjeta>
        )}
      </div>
      {dlg?.tipo === 'accion' && <DialogoAccion a={dlg.a} alCerrar={() => setDlg(null)} />}
      {dlg?.tipo === 'proyecto' && <DialogoProyecto p={dlg.p} alCerrar={() => setDlg(null)} />}
      {dlg?.tipo === 'objetivos' && <DialogoObjetivos alCerrar={() => setDlg(null)} />}
    </>
  );
}
