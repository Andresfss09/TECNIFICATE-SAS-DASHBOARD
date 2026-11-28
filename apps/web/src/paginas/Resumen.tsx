/** Resumen para la dirección: el estado del gobierno de TI al corte, con alertas, salud y trayectoria. */
import { alertas, cambios, conteo, ETIQUETA_ESTADO, fecha, formatoIndicador, hitos, nf, nombreEscenario, nombreNivel, REFERENCIA, textoMeta, type Perspectiva } from '@tecnificate/engine';
import { calcularEvaluadorIa, useEstadoSgia } from '../api/sgia';
import { GraficoLineas } from '../componentes/Grafico';
import { MiniSparkline } from '../componentes/GraficoSgia';
import { Apilada, COLOR_ESTADO, COLOR_PERSPECTIVA, DeltaPlan, Encabezado, LeyendaEstados, Pill, Tarjeta, Vacio } from '../componentes/ui';
import { CICLOS, useCorte } from '../estado/corte';
import { plural, useEtiquetaMes, useIr } from './comun';

export function Resumen() {
  const c = useCorte();
  const { tablero: t, R, RP, mes } = c;
  const ir = useIr();
  const etiquetaMes = useEtiquetaMes();
  const mad = R.madurez[mes]!;
  const bs = R.bsc[mes]!;
  const b = R.presupuesto[mes]!;
  const cu = conteo(t, R, mes);
  const cp = conteo(t, RP, mes);
  const nK = t.indicadores.length;
  const futuro = mes > R.mesActual;
  const hechas = t.acciones.filter((a) => (R.acciones[a.id]![mes] ?? 0) >= 1 - 1e-9).length;
  const al = alertas(t, R, mes);
  const ch = cambios(t, R, mes, c.ciclo);
  const hi = hitos(t, R, mes, c.ciclo);
  const sgia = useEstadoSgia();
  const evalResumen = sgia.data
    ? calcularEvaluadorIa(sgia.data.preguntasEvaluador, sgia.data.evaluador.respuestas, sgia.data.evaluador.sector)
    : null;
  const pendientesSgia = sgia.data ? sgia.data.decisiones.filter((d) => d.estado === 'pendiente').length : 0;
  const sia01 = sgia.data?.sistemas.find((s) => s.codigo === 'SIA-01') ?? sgia.data?.sistemas[0];
  const sia01Pts = sgia.data && sia01 ? sgia.data.telemetria[sia01.codigo] ?? [] : [];
  const brechaMaxEq = sgia.data?.equidad.length ? Math.max(...sgia.data.equidad.map((e) => e.actual)) : 0;

  const tiles = [
    { v: 'madurez', l: 'Madurez digital', val: <>{nf(mad.general, 2)}<small> / 5</small></>, pie: <>{nombreNivel(mad.general)}<DeltaPlan valor={mad.general} plan={RP.madurez[mes]!.general} decimales={2} /></> },
    { v: 'madurez', l: 'Diagnóstico BSC', val: <>{bs.total}<small> / 400</small></>, pie: <>{nf(bs.porcentaje, 1)} % · {bs.nivel}<DeltaPlan valor={bs.total} plan={RP.bsc[mes]!.total} /></> },
    { v: 'scorecard', l: 'Indicadores en normal', val: <>{cu.ok}<small> / {nK}</small></>, pie: <>{plural(cu.mod, 'moderado', 'moderados')} · {plural(cu.crit, 'crítico', 'críticos')}<DeltaPlan valor={cu.ok} plan={cp.ok} /></> },
    { v: 'scorecard', l: 'Índice de cumplimiento BSC', val: <>{R.indice[mes] == null ? '—' : nf(R.indice[mes]!)}<small> %</small></>, pie: <>Ponderado por perspectiva<DeltaPlan valor={R.indice[mes]} plan={RP.indice[mes]} /></> },
    { v: 'portafolio', l: 'Avance del plan', val: <>{nf(R.avancePlan[mes]!)}<small> %</small></>, pie: <>{hechas} de {t.acciones.length} acciones completadas<DeltaPlan valor={R.avancePlan[mes]} plan={RP.avancePlan[mes]} /></> },
    { v: 'portafolio', l: 'Beneficio / costo', val: <>{nf(b.bc, 2)}</>, pie: b.bcEstimado ? <>Estimado del PETI</> : <>US$ {nf(b.beneficio)} sobre {nf(b.ejecutado)}</> },
  ];

  const tres = (['F1', 'C1', 'A1'] as const)
    .map((id, i) => ({ k: t.indicadores.find((x) => x.id === id), etiqueta: ['Tiempo en reprocesos', 'Clientes que se van al año', 'Sobrecosto por fuga de conocimiento'][i]! }))
    .filter((x) => x.k);

  return (
    <>
      <Encabezado titulo="Resumen para la dirección">
        Corte del mes {mes} ({fecha(t.meta.inicio, mes, true)}) con el escenario {c.simulando ? 'simulado' : nombreEscenario(c.escenario).toLowerCase()} y ciclo {CICLOS[c.ciclo][0].toLowerCase()}.
      </Encabezado>
      <p className="lede" style={{ marginBottom: 16 }}>
        {mes === 0 ? (
          <>
            TECNIFICATE parte de un nivel <b>{bs.nivel.toLowerCase()}</b>: madurez digital de <b>{nf(mad.general, 2)} sobre 5</b>, diagnóstico BSC de <b>{bs.total} sobre 400</b>, <b>{cu.crit} de {nK}</b> indicadores en rojo y <b>{cu.nd}</b> que todavía no se miden.
          </>
        ) : (
          <>
            {futuro ? 'En el' : 'Al'} mes {mes} ({fecha(t.meta.inicio, mes, true)}) la madurez {futuro ? 'llegaría a' : 'es de'} <b>{nf(mad.general, 2)} sobre 5</b> ({nombreNivel(mad.general).toLowerCase()}), el diagnóstico BSC a <b>{bs.total} sobre 400</b> ({bs.nivel.toLowerCase()}) y <b>{cu.ok} de {nK}</b> indicadores {futuro ? 'estarían' : 'están'} en normal. El plan {futuro ? 'iría' : 'va'} en <b>{nf(R.avancePlan[mes]!)} %</b>, con US$ {nf(b.ejecutado)} ejecutados de {nf(b.total)}.
          </>
        )}
      </p>
      <div className="tiles" style={{ marginBottom: 14 }}>
        {tiles.map((x) => (
          <button key={x.l} className="tile" onClick={() => ir(x.v)}>
            <span className="lbl">{x.l}</span>
            <span className="val">{x.val}</span>
            <span className="ft">{x.pie}</span>
          </button>
        ))}
      </div>
      <div className="grid">
        <Tarjeta
          ancho={7}
          titulo="Alertas para la dirección"
          pista="Se recalculan con cada corte, escenario y dato guardado."
          acciones={<Pill tono={al.some((a) => a.severidad === 'crit') ? 'crit' : 'acc'}>{plural(al.filter((a) => a.severidad === 'crit').length, 'crítica', 'críticas')} · {al.filter((a) => a.severidad === 'mod').length} de atención</Pill>}
        >
          <div className="alerts">
            {al.map((a, i) => (
              <button key={i} className={`al ${a.severidad}`} onClick={() => ir(a.vista, a.indicadorId ? { k: a.indicadorId } : a.filtroEstado ? { estado: a.filtroEstado } : {})}>
                <div>
                  <b>{a.titulo}</b>
                  <span>{a.detalle}</span>
                </div>
                <em>Ver</em>
              </button>
            ))}
          </div>
        </Tarjeta>
        <Tarjeta ancho={5} titulo="Salud por perspectiva" pista="Estado de los indicadores de cada perspectiva y su índice de cumplimiento.">
          <div className="rows">
            {(Object.keys(REFERENCIA.perspectivas) as Perspectiva[]).map((p) => {
              const x = R.perspectivas[mes]![p];
              return (
                <div key={p} className="row3" style={{ gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1.6fr) auto' }}>
                  <span>
                    <i className="pdot" style={{ background: COLOR_PERSPECTIVA[p] }} />
                    {REFERENCIA.perspectivas[p]}
                  </span>
                  <Apilada conteo={x} />
                  <b>{x.indice == null ? '—' : `${nf(x.indice)} %`}</b>
                </div>
              );
            })}
          </div>
          <LeyendaEstados />
          <h3 style={{ fontSize: 15, margin: '16px 0 4px' }}>El problema en tres cifras</h3>
          <div className="kpih">
            {tres.map(({ k, etiqueta }) => {
              const o = R.indicadores[k!.id]![mes]!;
              return (
                <button key={k!.id} className="lnk-bloque" onClick={() => ir('scorecard', { k: k!.id })} aria-label={`${etiqueta}: ${formatoIndicador(k!, o.valor)}, ${ETIQUETA_ESTADO[o.estado]}`}>
                  <small>{etiqueta}</small>
                  <b style={{ color: COLOR_ESTADO[o.estado] }}>{formatoIndicador(k!, o.valor)}</b>
                  <small>meta {textoMeta(k!, o)}</small>
                </button>
              );
            })}
          </div>
        </Tarjeta>
        <Tarjeta titulo="Trayectoria del gobierno de TI" pista="Cuatro índices en la misma escala (0 a 100 %). Lo tenue es proyección. Haga clic en un mes para mover el corte.">
          <GraficoLineas
            etiqueta="Trayectoria de los índices de gobierno de TI"
            xs={c.xs}
            mes={mes}
            yMax={100}
            formatoY={(v) => `${nf(v)} %`}
            etiquetaX={etiquetaMes}
            alElegir={c.irAMes}
            series={[
              { id: 'mad', nombre: 'Madurez digital', valores: R.madurez.map((m) => (m.general / 5) * 100), color: 'var(--s1)' },
              { id: 'bsc', nombre: 'Diagnóstico BSC', valores: R.bsc.map((x) => x.porcentaje), color: 'var(--s2)' },
              { id: 'idx', nombre: 'Índice de cumplimiento', valores: R.indice, color: 'var(--s3)' },
              { id: 'plan', nombre: 'Avance del plan', valores: R.avancePlan, color: 'var(--s4)', discontinua: true },
            ]}
          />
        </Tarjeta>
        <Tarjeta ancho={6} titulo={`Qué cambió frente al ${CICLOS[c.ciclo][1]} anterior`} pista={`Del mes ${c.mesPrevio} al mes ${mes}.`}>
          {ch.length ? (
            <ul className="list">
              {ch.map((x, i) => (
                <li key={i}>
                  <span>{x.texto}</span>
                  <Pill tono={x.clase}>{x.etiqueta}</Pill>
                </li>
              ))}
            </ul>
          ) : (
            <Vacio>{mes === 0 ? 'Este es el punto de partida. Mueva el corte o pulse reproducir para ver cómo evoluciona el plan.' : 'Sin cambios de estado en este período.'}</Vacio>
          )}
        </Tarjeta>
        <Tarjeta ancho={6} titulo="Próximos hitos" pista="Lo que debe pasar después de este corte.">
          {hi.length ? (
            <ul className="list">
              {hi.map((x, i) => (
                <li key={i}>
                  <span>
                    <b className="num">Mes {x.mes}</b> · {x.texto}
                  </span>
                  <span className="mut xs">{x.responsable}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Vacio>No quedan hitos en el horizonte del plan.</Vacio>
          )}
        </Tarjeta>

        {sgia.data && evalResumen && (
          <Tarjeta
            ancho={12}
            titulo="Ecosistema unificado: Evaluador IA (OCDE · USC) y Operación SGIA en tiempo real"
            pista="Puente en vivo hacia los módulos de diagnóstico de IA, telemetría de modelos, autorizaciones ejecutivas y equidad Fairlearn."
          >
            <div className="tiles-4">
              <div className="metric">
                <span className="lbl">Evaluador IA (30 preguntas)</span>
                <b className="val">{nf(evalResumen.global, 2)} %</b>
                <span className="ft">
                  Nivel {evalResumen.indiceNivel} ({evalResumen.nivel[1]}) · Sector {sgia.data.evaluador.sector.toLowerCase()}
                </span>
                <button className="btn sm" style={{ marginTop: 6, alignSelf: 'flex-start' }} onClick={() => ir('evaluador-ia')}>
                  Abrir evaluador IA
                </button>
              </div>
              <div className="metric">
                <span className="lbl">Sistemas de IA en vivo (SSE)</span>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <b className="val">{sgia.data.sistemas.length} activos</b>
                  <MiniSparkline valores={sia01Pts.slice(-18).map((pt) => pt.precisionPct)} />
                </div>
                <span className="ft">
                  {sia01?.codigo ?? 'SIA-01'}: {sia01?.precisionPct != null ? `${nf(sia01.precisionPct, 1)} %` : 'Respaldo'} · PSI {sia01?.derivaPsi != null ? nf(sia01.derivaPsi, 3) : '—'}
                </span>
                <button className="btn sm" style={{ marginTop: 6, alignSelf: 'flex-start' }} onClick={() => ir('sistemas-ia')}>
                  Ver telemetría y SHAP
                </button>
              </div>
              <div className="metric">
                <span className="lbl">Decisiones SGIA y datos PII</span>
                <b className="val">{pendientesSgia} pendientes</b>
                <span className="ft">{sgia.data.conjuntosDatos.length} fuentes Ley 1581 · 0 hallazgos PII</span>
                <button className="btn sm" style={{ marginTop: 6, alignSelf: 'flex-start' }} onClick={() => ir('datos-sgia')}>
                  Revisar decisiones y PII
                </button>
              </div>
              <div className="metric">
                <span className="lbl">Equidad territorial (Fairlearn)</span>
                <b className="val">{nf(brechaMaxEq, 1)} %</b>
                <span className="ft">Brecha rural–urbana (límite máximo: 5,0 %)</span>
                <button className="btn sm" style={{ marginTop: 6, alignSelf: 'flex-start' }} onClick={() => ir('cumplimiento-ia')}>
                  Ver equidad y normas
                </button>
              </div>
            </div>
          </Tarjeta>
        )}
      </div>
    </>
  );
}
