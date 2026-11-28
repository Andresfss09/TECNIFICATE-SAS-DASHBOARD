/**
 * Centro de decisiones estratégicas SGIA (comité CIO/Gerencia) y catálogo de gobierno de datos (Ley 1581).
 */
import { nf } from '@tecnificate/engine';
import { useMemo, useState } from 'react';
import { useEstadoSgia, useMutacionesSgia, type DecisionSgia } from '../api/sgia';
import { Dialogo } from '../componentes/Dialogo';
import { Campo, Pie } from '../componentes/Formulario';
import { Cargando, Encabezado, Pill, Tarjeta, Vacio } from '../componentes/ui';
import { useSesion } from '../sesion/Sesion';
import { fechaHora } from './comun';

const ORDEN_PRIORIDAD: Record<DecisionSgia['prioridad'], number> = { Alta: 0, Media: 1, Baja: 2 };

export function DatosSgia() {
  const q = useEstadoSgia();
  const mut = useMutacionesSgia();
  const { puede } = useSesion();
  const gestiona = puede('plan:editar');

  const [filtro, setFiltro] = useState<'pendiente' | 'resuelta' | 'todas'>('pendiente');
  const [resolver, setResolver] = useState<{ d: DecisionSgia; aprobar: boolean } | null>(null);
  const [nota, setNota] = useState('');
  const [nuevaAbierta, setNuevaAbierta] = useState(false);
  const [sistemaCodigo, setSistemaCodigo] = useState('SIA-01');
  const [titulo, setTitulo] = useState('');
  const [justificacion, setJustificacion] = useState('');
  const [marco, setMarco] = useState('ISO/IEC 42001 · NIST AI RMF');
  const [prioridad, setPrioridad] = useState<'Alta' | 'Media' | 'Baja'>('Alta');

  const decisiones = q.data?.decisiones ?? [];
  const conjuntos = q.data?.conjuntosDatos ?? [];

  const pendientes = useMemo(() => decisiones.filter((d) => d.estado === 'pendiente'), [decisiones]);
  const visibles = useMemo(() => {
    const base =
      filtro === 'pendiente'
        ? pendientes
        : filtro === 'resuelta'
          ? decisiones.filter((d) => d.estado !== 'pendiente')
          : decisiones;
    return base.slice().sort((a, b) => {
      if (a.estado === 'pendiente' && b.estado !== 'pendiente') return -1;
      if (a.estado !== 'pendiente' && b.estado === 'pendiente') return 1;
      const p = ORDEN_PRIORIDAD[a.prioridad] - ORDEN_PRIORIDAD[b.prioridad];
      return p !== 0 ? p : b.id - a.id;
    });
  }, [decisiones, pendientes, filtro]);

  const statsDatos = useMemo(() => {
    const n = conjuntos.length;
    const comp = n ? conjuntos.reduce((a, d) => a + d.completitud, 0) / n : 0;
    const alta = conjuntos.filter((d) => d.sensibilidad === 'alta').length;
    const hall = conjuntos.reduce((a, d) => a + d.hallazgos, 0);
    return { n, comp, alta, hall };
  }, [conjuntos]);

  if (q.isPending) return <Cargando texto="Cargando decisiones y catálogo de datos…" />;
  if (q.error) return <p className="err">{q.error.message}</p>;

  return (
    <>
      <Encabezado
        titulo="Decisiones ejecutivas y gobierno de datos (PII)"
        acciones={
          gestiona && (
            <>
              <button className="btn sm" disabled={mut.escanearPii.isPending} onClick={() => mut.escanearPii.mutate()}>
                {mut.escanearPii.isPending ? 'Verificando PII…' : 'Ejecutar verificación PII'}
              </button>
              <button className="btn sm pri" onClick={() => setNuevaAbierta(true)}>
                + Nueva decisión
              </button>
            </>
          )
        }
      >
        Autorizaciones trazables del comité sobre sistemas de IA (con recalibración automática tras deriva) y cumplimiento de la Ley 1581 de 2012.
      </Encabezado>

      <div className="tiles-4">
        <div className="tile">
          <span className="lbl">Decisiones pendientes</span>
          <b className="val">{pendientes.length}</b>
          <span className="ft">{pendientes.filter((d) => d.prioridad === 'Alta').length} de prioridad alta</span>
        </div>
        <div className="tile">
          <span className="lbl">Conjuntos catalogados</span>
          <b className="val">{statsDatos.n}</b>
          <span className="ft">ERP Apolo, CRM, Apolo Académico y Wiki</span>
        </div>
        <div className="tile">
          <span className="lbl">Completitud media</span>
          <b className="val">{nf(statsDatos.comp, 1)} %</b>
          <span className="ft">{statsDatos.alta} fuente sensible (menores)</span>
        </div>
        <div className="tile">
          <span className="lbl">Hallazgos PII expuestos</span>
          <b className="val">{statsDatos.hall}</b>
          <span className="ft">Anonimización activa en pasarela n8n</span>
        </div>
      </div>

      <div className="grid" style={{ marginTop: 14 }}>
        <Tarjeta
          ancho={12}
          titulo="Centro de decisiones estratégicas SGIA"
          pista="Cada aprobación o rechazo se firma en la bitácora SHA-256 y se sincroniza al instante por SSE."
          acciones={
            <div className="seg" role="group" aria-label="Filtrar decisiones">
              <button aria-pressed={filtro === 'pendiente'} onClick={() => setFiltro('pendiente')}>
                Pendientes ({pendientes.length})
              </button>
              <button aria-pressed={filtro === 'resuelta'} onClick={() => setFiltro('resuelta')}>
                Resueltas ({decisiones.length - pendientes.length})
              </button>
              <button aria-pressed={filtro === 'todas'} onClick={() => setFiltro('todas')}>
                Todas ({decisiones.length})
              </button>
            </div>
          }
        >
          {!visibles.length ? (
            <Vacio>No hay decisiones registradas con este filtro.</Vacio>
          ) : (
            <div className="scroll-x">
              <table className="t">
                <thead>
                  <tr>
                    <th>ID / Sist.</th>
                    <th>Prioridad</th>
                    <th>Resolución ejecutiva y sustento</th>
                    <th>Estado</th>
                    <th className="n">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((d) => (
                    <tr key={d.codigo}>
                      <td>
                        <b className="kid">{d.codigo}</b>
                        <span className="kind">{d.sistemaCodigo}</span>
                      </td>
                      <td>
                        <Pill tono={d.prioridad === 'Alta' ? 'crit' : d.prioridad === 'Media' ? 'mod' : 'nd'}>{d.prioridad}</Pill>
                      </td>
                      <td>
                        <b>{d.titulo}</b>
                        <span className="kind">
                          {d.marco} — {d.justificacion}
                        </span>
                        {d.nota && (
                          <span className="kind" style={{ color: 'var(--accent)' }}>
                            Nota ({d.decididoPor ?? 'Comité'}): {d.nota}
                          </span>
                        )}
                      </td>
                      <td>
                        <Pill tono={d.estado === 'aprobada' ? 'ok' : d.estado === 'rechazada' ? 'crit' : 'mod'}>
                          {d.estado === 'aprobada' ? 'Aprobada' : d.estado === 'rechazada' ? 'Rechazada' : 'Pendiente'}
                        </Pill>
                      </td>
                      <td className="n">
                        {d.estado === 'pendiente' && gestiona ? (
                          <span style={{ display: 'inline-flex', gap: 6 }}>
                            <button className="btn sm pri" onClick={() => { setResolver({ d, aprobar: true }); setNota(''); }}>
                              Aprobar
                            </button>
                            <button className="btn sm ghost" onClick={() => { setResolver({ d, aprobar: false }); setNota(''); }}>
                              Rechazar
                            </button>
                          </span>
                        ) : (
                          <span className="xs mut">{d.decididoPor ?? 'Solo lectura'}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Tarjeta>

        <Tarjeta ancho={12} titulo="Catálogo y gobierno de datos personales (Ley 1581 de 2012)" pista="Linaje, sensibilidad, anonimización técnica y restricciones de entrenamiento con terceros.">
          <div className="scroll-x">
            <table className="t">
              <thead>
                <tr>
                  <th>Conjunto de datos</th>
                  <th>Clasificación</th>
                  <th>Sensibilidad</th>
                  <th style={{ minWidth: 140 }}>Completitud</th>
                  <th>Control técnico PII</th>
                  <th>Uso autorizado</th>
                  <th>Última revisión</th>
                </tr>
              </thead>
              <tbody>
                {conjuntos.map((c) => (
                  <tr key={c.codigo}>
                    <td>
                      <b className="kid">{c.codigo}</b>
                      <b>{c.nombre}</b>
                      <span className="kind">
                        Origen: {c.origen} · Custodio: {c.custodio}
                      </span>
                    </td>
                    <td>{c.clasificacion}</td>
                    <td>
                      <Pill tono={c.sensibilidad === 'alta' ? 'crit' : c.sensibilidad === 'media' ? 'mod' : 'ok'}>
                        {c.sensibilidad}
                      </Pill>
                    </td>
                    <td>
                      <span className="bar">
                        <i style={{ width: `${c.completitud}%`, background: c.completitud >= 90 ? 'var(--ok)' : 'var(--accent)' }} />
                      </span>
                      <span className="kind">{nf(c.completitud, 1)} %</span>
                    </td>
                    <td>{c.controlPii}</td>
                    <td className="mut">{c.usoAutorizado}</td>
                    <td className="mut xs">{fechaHora(c.ultimaRevision)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Tarjeta>
      </div>

      {resolver && (
        <Dialogo
          abierto
          alCerrar={() => setResolver(null)}
          titulo={`${resolver.aprobar ? 'Aprobar' : 'Rechazar'} ${resolver.d.codigo}`}
          descripcion={resolver.d.titulo}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mut.resolverDecision.mutate(
                { codigo: resolver.d.codigo, aprobar: resolver.aprobar, nota },
                { onSuccess: () => setResolver(null) },
              );
            }}
          >
            <Campo etiqueta="Observación de auditoría (opcional)" ancho>
              <textarea
                className="inp"
                placeholder="Justificación o condición de seguimiento para la bitácora SHA-256…"
                value={nota}
                onChange={(e) => setNota(e.target.value)}
              />
            </Campo>
            <Pie enviando={mut.resolverDecision.isPending} texto={resolver.aprobar ? 'Confirmar aprobación' : 'Confirmar rechazo'} alCancelar={() => setResolver(null)} />
          </form>
        </Dialogo>
      )}

      {nuevaAbierta && (
        <Dialogo
          abierto
          alCerrar={() => setNuevaAbierta(false)}
          titulo="Registrar nueva decisión SGIA"
          descripcion="La resolución se incorporará de inmediato al comité CIO/Gerencia y a la bitácora encadenada."
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mut.crearDecision.mutate(
                { sistemaCodigo, titulo: titulo.trim(), justificacion: justificacion.trim(), marco, prioridad },
                {
                  onSuccess: () => {
                    setNuevaAbierta(false);
                    setTitulo('');
                    setJustificacion('');
                  },
                },
              );
            }}
          >
            <div className="campos">
              <Campo etiqueta="Sistema afectado">
                <select className="inp" value={sistemaCodigo} onChange={(e) => setSistemaCodigo(e.target.value)}>
                  {q.data.sistemas.map((s) => (
                    <option key={s.codigo} value={s.codigo}>
                      {s.codigo} · {s.nombre}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo etiqueta="Prioridad">
                <select className="inp" value={prioridad} onChange={(e) => setPrioridad(e.target.value as 'Alta' | 'Media' | 'Baja')}>
                  <option value="Alta">Alta</option>
                  <option value="Media">Media</option>
                  <option value="Baja">Baja</option>
                </select>
              </Campo>
              <Campo etiqueta="Resolución o acción directiva" ancho>
                <input className="inp" required value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej. Auditar sesgo demográfico tras cierre de cohorte" />
              </Campo>
              <Campo etiqueta="Marco o norma de sustento" ancho>
                <input className="inp" value={marco} onChange={(e) => setMarco(e.target.value)} />
              </Campo>
              <Campo etiqueta="Justificación técnica" ancho>
                <textarea className="inp" value={justificacion} onChange={(e) => setJustificacion(e.target.value)} placeholder="Impacto operativo, cumplimiento y responsable…" />
              </Campo>
            </div>
            <Pie enviando={mut.crearDecision.isPending} texto="Registrar decisión" alCancelar={() => setNuevaAbierta(false)} />
          </form>
        </Dialogo>
      )}
    </>
  );
}
