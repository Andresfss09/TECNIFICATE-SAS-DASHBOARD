/** Scorecard BSC: los indicadores al corte, su trayectoria, su ficha y sus mediciones. */
import { ETIQUETA_ESTADO, formatoIndicador, nf, REFERENCIA, textoMeta, type Estado, type Indicador, type Perspectiva } from '@tecnificate/engine';
import { useMemo, useState } from 'react';
import { useEditar, useMediciones } from '../api/consultas';
import type { MedicionGuardada } from '../api/tipos';
import { Dialogo } from '../componentes/Dialogo';
import { Campo, cambiados, EntradaNumero, ErrorFormulario, Pie, useEnvio } from '../componentes/Formulario';
import { GraficoLineas, topeRedondo } from '../componentes/Grafico';
import { Barra, COLOR_ESTADO, COLOR_PERSPECTIVA, Encabezado, PillEstado, Tarjeta, Vacio } from '../componentes/ui';
import { useCorte } from '../estado/corte';
import { useSesion } from '../sesion/Sesion';
import { useEtiquetaMes, useSeleccion } from './comun';

const PERSPECTIVAS = Object.keys(REFERENCIA.perspectivas) as Perspectiva[];
/** Avance de 0 a 1 como porcentaje, sin "-0 %". */
const porcentaje = (v: number | null | undefined) => (v == null ? '—' : `${nf(Math.round(v * 100) || 0)} %`);

function DialogoMedicion({ k, medicion, alCerrar }: { k: Indicador; medicion: MedicionGuardada | null; alCerrar: () => void }) {
  const c = useCorte();
  const editar = useEditar(c.datos.info.id);
  const [mes, setMes] = useState<number | null>(medicion?.mes ?? Math.max(1, Math.min(c.mes, c.tablero.meta.horizonte)));
  const [valor, setValor] = useState<number | null>(medicion?.valor ?? null);
  const [nota, setNota] = useState(medicion?.nota ?? '');
  const envio = useEnvio();
  return (
    <Dialogo abierto alCerrar={alCerrar} titulo={medicion ? `Corregir la medición de ${k.id}` : `Registrar una medición de ${k.id}`} descripcion={`${k.indicador}${k.unidad ? ` (${k.unidad})` : ''}`}>
      <form
        onSubmit={envio.enviar(
          () =>
            medicion
              ? editar('PATCH', `/mediciones/${medicion.id}`, cambiados({ mes: medicion.mes, valor: medicion.valor, nota: medicion.nota }, { mes: mes!, valor: valor!, nota }), { ok: `Medición de ${k.id} corregida` })
              : editar('POST', '/mediciones', { indicadorId: k.id, mes, valor, nota }, { ok: `Medición de ${k.id} registrada` }),
          alCerrar,
        )}
      >
        <div className="campos">
          <Campo etiqueta="Mes del plan" ayuda="Del 1 al último mes del plan." error={envio.error?.delCampo('mes')}>
            <EntradaNumero valor={mes} alCambiar={setMes} min={0} max={c.tablero.meta.horizonte} paso={1} nombre="mes" />
          </Campo>
          <Campo etiqueta={`Valor${k.unidad ? ` (${k.unidad})` : ''}`} ayuda={`Meta: ${textoMeta(k)}`} error={envio.error?.delCampo('valor')}>
            <EntradaNumero valor={valor} alCambiar={setValor} nombre="valor" />
          </Campo>
          <Campo etiqueta="Nota" ayuda="De dónde sale el dato, para quien lo revise." ancho error={envio.error?.delCampo('nota')}>
            <input className="inp" value={nota} onChange={(e) => setNota(e.target.value)} maxLength={2000} name="nota" />
          </Campo>
        </div>
        <ErrorFormulario error={envio.error} campos={['mes', 'valor', 'nota']} />
        <Pie enviando={envio.enviando} texto={medicion ? 'Guardar corrección' : 'Registrar medición'} alCancelar={alCerrar} />
      </form>
    </Dialogo>
  );
}

function DialogoIndicador({ k, alCerrar }: { k: Indicador; alCerrar: () => void }) {
  const c = useCorte();
  const editar = useEditar(c.datos.info.id);
  const inicial = { lineaBase: k.lineaBase, meta: k.meta, plazoMeses: k.plazoMeses, responsable: k.responsable, fuente: k.fuente, frecuencia: k.frecuencia };
  const [f, setF] = useState(inicial);
  const envio = useEnvio();
  const err = (x: string) => envio.error?.delCampo(x);
  return (
    <Dialogo abierto alCerrar={alCerrar} titulo={`Ajustar ${k.id}`} descripcion={k.objetivo}>
      <form onSubmit={envio.enviar(() => editar('PATCH', `/indicadores/${k.id}`, cambiados(inicial, f), { ok: `${k.id} actualizado` }), alCerrar)}>
        <div className="campos">
          <Campo etiqueta="Línea base" ayuda="Vacío si todavía no se ha medido." error={err('lineaBase')}>
            <EntradaNumero valor={f.lineaBase} alCambiar={(v) => setF({ ...f, lineaBase: v })} vacio />
          </Campo>
          <Campo etiqueta="Meta" ayuda="Vacío si está por fijar." error={err('meta')}>
            <EntradaNumero valor={f.meta} alCambiar={(v) => setF({ ...f, meta: v })} vacio />
          </Campo>
          <Campo etiqueta="Plazo (meses)" error={err('plazoMeses')}>
            <EntradaNumero valor={f.plazoMeses} alCambiar={(v) => setF({ ...f, plazoMeses: v ?? 1 })} min={1} max={36} paso={1} />
          </Campo>
          <Campo etiqueta="Responsable" error={err('responsable')}>
            <input className="inp" value={f.responsable} onChange={(e) => setF({ ...f, responsable: e.target.value })} />
          </Campo>
          <Campo etiqueta="Fuente" error={err('fuente')}>
            <input className="inp" value={f.fuente} onChange={(e) => setF({ ...f, fuente: e.target.value })} />
          </Campo>
          <Campo etiqueta="Frecuencia" error={err('frecuencia')}>
            <input className="inp" value={f.frecuencia} onChange={(e) => setF({ ...f, frecuencia: e.target.value })} />
          </Campo>
        </div>
        <ErrorFormulario error={envio.error} campos={Object.keys(inicial)} />
        <Pie enviando={envio.enviando} texto="Guardar cambios" alCancelar={alCerrar} />
      </form>
    </Dialogo>
  );
}

function Pesos() {
  const c = useCorte();
  const { puede } = useSesion();
  const editar = useEditar(c.datos.info.id);
  const [p, setP] = useState(c.tablero.pesos);
  const envio = useEnvio();
  const cambiado = PERSPECTIVAS.some((x) => p[x] !== c.datos.tablero.pesos[x]);
  const total = PERSPECTIVAS.reduce((a, x) => a + p[x], 0) || 1;
  const puedeEditar = puede('gobierno:editar');
  return (
    <Tarjeta ancho={12} titulo="Peso de cada perspectiva" pista={puedeEditar ? 'Cambie los pesos y guarde: el índice de cumplimiento se recalcula para todos.' : 'Los fija el CIO. El índice de cumplimiento pondera cada perspectiva con estos pesos.'}>
      <div className="campos" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
        {PERSPECTIVAS.map((x) => (
          <Campo key={x} etiqueta={REFERENCIA.perspectivas[x]} ayuda={`${nf((p[x] / total) * 100)} % del índice`} error={envio.error?.delCampo(x)}>
            {puedeEditar ? (
              <input type="range" min={0} max={100} step={5} value={p[x]} aria-label={`Peso de ${REFERENCIA.perspectivas[x]}`} onChange={(e) => setP({ ...p, [x]: Number(e.target.value) })} style={{ accentColor: COLOR_PERSPECTIVA[x] }} />
            ) : (
              <Barra valor={(p[x] / total) * 100} color={COLOR_PERSPECTIVA[x]} etiqueta={`${p[x]}`} />
            )}
            <b className="num">{p[x]}</b>
          </Campo>
        ))}
      </div>
      {puedeEditar && (
        <div className="ctl" style={{ marginTop: 10 }}>
          <button className="btn pri" disabled={!cambiado || envio.enviando} onClick={() => void envio.enviar(() => editar('PATCH', '/pesos', cambiados(c.datos.tablero.pesos, p), { ok: 'Pesos guardados' }))()}>
            Guardar pesos
          </button>
          <button className="btn ghost" disabled={!cambiado} onClick={() => setP(c.datos.tablero.pesos)}>
            Descartar
          </button>
          <ErrorFormulario error={envio.error} campos={PERSPECTIVAS} />
        </div>
      )}
    </Tarjeta>
  );
}

export function Scorecard() {
  const c = useCorte();
  const { tablero: t, R, mes } = c;
  const { puede } = useSesion();
  const etiquetaMes = useEtiquetaMes();
  const mediciones = useMediciones(c.datos.info.id);
  const editar = useEditar(c.datos.info.id);
  const [sel, elegir] = useSeleccion('k', t.indicadores[0]?.id ?? '');
  const [estado, setEstado] = useSeleccion('estado', '');
  const [buscar, setBuscar] = useState('');
  const [persp, setPersp] = useState('');
  const [dialogo, setDialogo] = useState<null | { tipo: 'medicion'; m: MedicionGuardada | null } | { tipo: 'indicador' }>(null);

  const lista = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    return t.indicadores.filter((k) => {
      const o = R.indicadores[k.id]![mes]!;
      if (persp && k.perspectiva !== persp) return false;
      if (estado && !(estado === 'nd' ? o.estado === 'nd' || o.estado === 'sm' : o.estado === estado)) return false;
      return !q || `${k.id} ${k.objetivo} ${k.indicador} ${k.responsable}`.toLowerCase().includes(q);
    });
  }, [t, R, mes, buscar, persp, estado]);

  const k = t.indicadores.find((x) => x.id === sel) ?? t.indicadores[0]!;
  const o = R.indicadores[k.id]![mes]!;
  const serie = R.indicadores[k.id]!;
  const valores = serie.map((p) => p.valor);
  const metas = serie.map((p) => p.meta);
  const maximo = Math.max(1, ...valores.filter((v): v is number => v != null), ...metas.filter((v): v is number => v != null)) * 1.05;
  const deEste = (mediciones.data ?? []).filter((m) => m.indicadorId === k.id).sort((a, b) => a.mes - b.mes);
  const acciones = k.impulsores.map((i) => ({ ...i, a: t.acciones.find((a) => a.id === i.accionId) }));

  return (
    <>
      <Encabezado titulo="Scorecard BSC">
        {t.indicadores.length} indicadores en cuatro perspectivas, con su estado al mes {mes}. El semáforo compara el avance real con el esperado según el plan.
      </Encabezado>
      <div className="grid">
        <section className="card c5 lista-k" aria-label="Indicadores">
          <div className="filters">
            <input type="search" className="inp" placeholder="Buscar indicador, objetivo o responsable" value={buscar} onChange={(e) => setBuscar(e.target.value)} aria-label="Buscar indicador" />
            <select className="inp" style={{ width: 'auto' }} value={persp} onChange={(e) => setPersp(e.target.value)} aria-label="Perspectiva">
              <option value="">Todas las perspectivas</option>
              {PERSPECTIVAS.map((p) => (
                <option key={p} value={p}>
                  {REFERENCIA.perspectivas[p]}
                </option>
              ))}
            </select>
            <select className="inp" style={{ width: 'auto' }} value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Estado">
              <option value="">Todos los estados</option>
              {(['crit', 'mod', 'ok', 'nd'] as Estado[]).map((s) => (
                <option key={s} value={s}>
                  {s === 'nd' ? 'Por medir o sin meta' : ETIQUETA_ESTADO[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="krows">
            {lista.map((x) => {
              const p = R.indicadores[x.id]![mes]!;
              return (
                <button key={x.id} className={`krow ${x.id === k.id ? 'sel' : ''}`} aria-pressed={x.id === k.id} onClick={() => elegir(x.id)}>
                  <span className="kr1">
                    <span>
                      <span className="kid">
                        <i className="pdot" style={{ background: COLOR_PERSPECTIVA[x.perspectiva] }} />
                        {x.id}
                      </span>
                      <span className="kobj">{x.objetivo}</span>
                      <span className="kind">{x.indicador}</span>
                    </span>
                    <PillEstado estado={p.estado} />
                  </span>
                  <span className="kr2">
                    <b>{formatoIndicador(x, p.valor)}</b>
                    <span className="mut xs">meta {textoMeta(x, p)}</span>
                    <Barra valor={(p.avance ?? 0) * 100} marca={p.esperado * 100} color={COLOR_ESTADO[p.estado]} etiqueta={`Avance ${porcentaje(p.avance)}, esperado ${porcentaje(p.esperado)}`} />
                  </span>
                </button>
              );
            })}
            {!lista.length && <Vacio>Ningún indicador cumple el filtro.</Vacio>}
          </div>
        </section>
        <div className="col c7">

        <Tarjeta
          id="detalle"
          titulo={
            <>
              <i className="pdot" style={{ background: COLOR_PERSPECTIVA[k.perspectiva] }} />
              {k.id} · {k.objetivo}
            </>
          }
          pista={k.indicador}
          acciones={
            <>
              <PillEstado estado={o.estado} />
              {puede('seguimiento:registrar') && k.calculo !== 'bc' && (
                <button className="btn pri sm" onClick={() => setDialogo({ tipo: 'medicion', m: null })}>
                  Registrar medición
                </button>
              )}
              {puede('plan:editar') && (
                <button className="btn sm" onClick={() => setDialogo({ tipo: 'indicador' })}>
                  Ajustar meta
                </button>
              )}
            </>
          }
        >
          <div className="kpih">
            <div>
              <small>Al corte</small>
              <b style={{ color: COLOR_ESTADO[o.estado] }}>{formatoIndicador(k, o.valor)}</b>
              <small>{o.real ? 'medido' : o.simulado ? 'simulado' : o.valor == null ? 'sin dato' : 'proyectado'}</small>
            </div>
            <div>
              <small>Meta</small>
              <b>{textoMeta(k, o)}</b>
              <small>en {k.plazoMeses} meses</small>
            </div>
            <div>
              <small>Línea base</small>
              <b>{formatoIndicador(k, k.lineaBase)}</b>
            </div>
            <div>
              <small>Avance</small>
              <b>{porcentaje(o.avance)}</b>
              <small>esperado {porcentaje(o.esperado)}</small>
            </div>
          </div>
          <GraficoLineas
            etiqueta={`Trayectoria de ${k.id}`}
            xs={c.xs}
            mes={mes}
            yMax={topeRedondo(maximo)}
            formatoY={(v) => nf(v, k.decimales)}
            etiquetaX={etiquetaMes}
            alElegir={c.irAMes}
            alto={200}
            series={[
              { id: 'v', nombre: 'Valor', valores, color: 'var(--s1)' },
              { id: 'm', nombre: 'Meta', valores: metas, color: 'var(--s2)', discontinua: true },
            ]}
          />
          <h4 style={{ margin: '14px 0 4px', fontSize: 14 }}>Mediciones registradas</h4>
          {k.calculo === 'bc' ? (
            <Vacio>Este indicador se calcula con el beneficio y el costo del portafolio: no se mide a mano.</Vacio>
          ) : deEste.length ? (
            <ul className="list">
              {deEste.map((m) => (
                <li key={m.id}>
                  <span>
                    <b className="num">Mes {m.mes}</b> · {formatoIndicador(k, m.valor)} {m.nota && <span className="mut xs">· {m.nota}</span>}
                  </span>
                  {puede('seguimiento:registrar') && (
                    <span>
                      <button className="btn sm ghost" onClick={() => setDialogo({ tipo: 'medicion', m })}>
                        Corregir
                      </button>
                      <button
                        className="btn sm ghost"
                        onClick={() => window.confirm(`¿Borrar la medición del mes ${m.mes}?`) && void editar('DELETE', `/mediciones/${m.id}`, undefined, { ok: 'Medición borrada' }).catch(() => {})}
                      >
                        Borrar
                      </button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <Vacio>Todavía no hay mediciones reales: el valor sale de la proyección del plan.</Vacio>
          )}
        </Tarjeta>

        <Tarjeta titulo="Ficha del indicador" pista="Definición operativa del mapa estratégico.">
          <dl className="ficha">
            <dt>Perspectiva</dt>
            <dd>{REFERENCIA.perspectivas[k.perspectiva]}</dd>
            <dt>Fórmula</dt>
            <dd>{k.formula || '—'}</dd>
            <dt>Frecuencia</dt>
            <dd>{k.frecuencia || '—'}</dd>
            <dt>Fuente</dt>
            <dd>{k.fuente || '—'}</dd>
            <dt>Responsable</dt>
            <dd>{k.responsable || '—'}</dd>
            <dt>Iniciativa</dt>
            <dd>{k.iniciativa || '—'}</dd>
            <dt>Causa</dt>
            <dd>{k.causa || '—'}</dd>
            <dt>Lo mueven</dt>
            <dd>{acciones.length ? acciones.map((x) => `${x.accionId} (${x.peso} %)${x.a ? ` ${x.a.nombre}` : ''}`).join('; ') : 'Ninguna acción'}</dd>
          </dl>
        </Tarjeta>
        </div>
        <Pesos key={JSON.stringify(c.datos.tablero.pesos)} />
      </div>
      {dialogo?.tipo === 'medicion' && <DialogoMedicion k={k} medicion={dialogo.m} alCerrar={() => setDialogo(null)} />}
      {dialogo?.tipo === 'indicador' && <DialogoIndicador k={k} alCerrar={() => setDialogo(null)} />}
    </>
  );
}
