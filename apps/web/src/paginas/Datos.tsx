/** Datos y método: datos del tablero, parámetros del modelo, mediciones, exportar e importar, crear y eliminar tableros. */
import { csvIndicadores, formatoIndicador, type Lente, type Parametros } from '@tecnificate/engine';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { descargarConToken } from '../api/archivos';
import { api, BASE, ORIGEN_API } from '../api/cliente';
import { useEditar, useMediciones } from '../api/consultas';
import type { TableroCompleto } from '../api/tipos';
import { useAvisos } from '../componentes/Avisos';
import { Dialogo } from '../componentes/Dialogo';
import { Campo, cambiados, EntradaNumero, ErrorFormulario, Pie, useEnvio } from '../componentes/Formulario';
import { Encabezado, Tarjeta, Vacio } from '../componentes/ui';
import { useCorte } from '../estado/corte';
import { useSesion } from '../sesion/Sesion';
import { fechaHora } from './comun';
import { ImportarExcel } from './ImportarExcel';

function DatosTablero() {
  const c = useCorte();
  const { puede } = useSesion();
  const editar = useEditar(c.datos.info.id);
  const { info, tablero: t } = c.datos;
  const inicial = { nombre: info.nombre, descripcion: info.descripcion, inicio: t.meta.inicio, mesActual: t.meta.mesActual };
  const [f, setF] = useState(inicial);
  const envio = useEnvio();
  const err = (x: string) => envio.error?.delCampo(x);
  const libre = puede('plan:editar');
  return (
    <Tarjeta ancho={6} titulo="Datos del tablero" pista={`Revisión ${info.revision} · última actualización: ${fechaHora(info.actualizadoEn)}`}>
      <form onSubmit={envio.enviar(() => editar('PATCH', '', cambiados(inicial, f), { ok: 'Datos del tablero guardados' }))}>
        <fieldset className="campos sin-borde" disabled={!libre}>
          <Campo etiqueta="Nombre" ancho error={err('nombre')}>
            <input className="inp" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} required maxLength={2000} />
          </Campo>
          <Campo etiqueta="Descripción" ancho error={err('descripcion')}>
            <textarea className="inp" value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} maxLength={2000} />
          </Campo>
          <Campo etiqueta="Inicio del plan" ayuda="Mes 0, en formato AAAA-MM." error={err('inicio')}>
            <input className="inp" type="month" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} required />
          </Campo>
          <Campo etiqueta="Mes actual" ayuda="Vacío: se calcula con la fecha de hoy." error={err('mesActual')}>
            <EntradaNumero valor={f.mesActual} alCambiar={(v) => setF({ ...f, mesActual: v })} min={0} max={t.meta.horizonte} paso={1} vacio />
          </Campo>
        </fieldset>
        <ErrorFormulario error={envio.error} campos={Object.keys(inicial)} />
        {libre ? (
          <button className="btn pri" type="submit" disabled={envio.enviando || JSON.stringify(inicial) === JSON.stringify(f)} style={{ marginTop: 12 }}>
            Guardar datos
          </button>
        ) : (
          <p className="solo-lectura" style={{ marginTop: 12 }}>
            Los cambian el gerente o el CIO.
          </p>
        )}
      </form>
    </Tarjeta>
  );
}

function ParametrosModelo() {
  const c = useCorte();
  const { puede } = useSesion();
  const editar = useEditar(c.datos.info.id);
  const inicial = c.datos.tablero.parametros;
  const [f, setF] = useState<Parametros>(inicial);
  const envio = useEnvio();
  const err = (x: string) => envio.error?.delCampo(x);
  const libre = puede('gobierno:editar');
  const num = (campo: keyof Parametros, etiqueta: string, ayuda: string, min: number, max: number, paso = 1) => (
    <Campo etiqueta={etiqueta} ayuda={ayuda} error={err(campo)}>
      <EntradaNumero valor={f[campo] as number} alCambiar={(v) => setF({ ...f, [campo]: v ?? min })} min={min} max={max} paso={paso} />
    </Campo>
  );
  return (
    <Tarjeta ancho={6} titulo="Parámetros del modelo" pista={libre ? 'Cambian cómo se calculan los semáforos y la proyección, para todos.' : 'Los fija el CIO.'}>
      <form onSubmit={envio.enviar(() => editar('PATCH', '/parametros', cambiados(inicial, f), { ok: 'Parámetros guardados' }))}>
        <fieldset className="campos sin-borde" disabled={!libre}>
          {num('umbralNormal', 'Umbral normal (%)', 'Avance desde el que un indicador está en verde.', 10, 100)}
          {num('umbralModerado', 'Umbral moderado (%)', 'Por debajo, el indicador está en rojo.', 5, 95)}
          {num('efectoCausal', 'Efecto causal (%)', 'Cuánto empujan los objetivos del mapa estratégico a sus vecinos.', 0, 100)}
          {num('exigenciaMetas', 'Exigencia de las metas (%)', '100 = las metas del mapa estratégico.', 10, 300, 5)}
          {num('objetivoEnunciado', 'Objetivo por enunciado', 'Puntaje que buscan las acciones en el diagnóstico (0 a 10).', 0, 10)}
          <Campo etiqueta="Lente del semáforo" ayuda="Ritmo: compara con lo esperado al corte. Final: con la meta." error={err('lente')}>
            <select className="inp" value={f.lente} onChange={(e) => setF({ ...f, lente: e.target.value as Lente })}>
              <option value="ritmo">Ritmo</option>
              <option value="final">Meta final</option>
            </select>
          </Campo>
          <Campo etiqueta="Acción que mide las líneas base" error={err('accionMedicion')}>
            <select className="inp" value={f.accionMedicion} onChange={(e) => setF({ ...f, accionMedicion: e.target.value })}>
              <option value="">Ninguna</option>
              {c.tablero.acciones.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.id} · {a.nombre}
                </option>
              ))}
            </select>
          </Campo>
          <label className="campo" style={{ flexDirection: 'row', display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="checkbox" checked={f.simularLineasBase} onChange={(e) => setF({ ...f, simularLineasBase: e.target.checked })} />
            Simular las líneas base que faltan
          </label>
        </fieldset>
        <ErrorFormulario error={envio.error} campos={Object.keys(inicial)} />
        {libre && (
          <button className="btn pri" type="submit" disabled={envio.enviando || JSON.stringify(inicial) === JSON.stringify(f)} style={{ marginTop: 12 }}>
            Guardar parámetros
          </button>
        )}
      </form>
    </Tarjeta>
  );
}

function Mediciones() {
  const c = useCorte();
  const { puede } = useSesion();
  const q = useMediciones(c.datos.info.id);
  const editar = useEditar(c.datos.info.id);
  const [k, setK] = useState('');
  const lista = (q.data ?? []).filter((m) => !k || m.indicadorId === k).sort((a, b) => a.indicadorId.localeCompare(b.indicadorId) || a.mes - b.mes);
  return (
    <Tarjeta ancho={12} titulo="Mediciones registradas" pista="Los valores reales que reemplazan la proyección. Para registrar una nueva, abra el indicador en el Scorecard.">
      <div className="filters">
        <select className="inp" style={{ width: 'auto' }} value={k} onChange={(e) => setK(e.target.value)} aria-label="Indicador">
          <option value="">Todos los indicadores</option>
          {c.tablero.indicadores.map((x) => (
            <option key={x.id} value={x.id}>
              {x.id} · {x.objetivo}
            </option>
          ))}
        </select>
      </div>
      {lista.length ? (
        <div className="scroll-x">
          <table className="t">
            <thead>
              <tr>
                <th>Indicador</th>
                <th className="n">Mes</th>
                <th className="n">Valor</th>
                <th>Nota</th>
                <th className="hs">Registrada</th>
                {puede('seguimiento:registrar') && <th />}
              </tr>
            </thead>
            <tbody>
              {lista.map((m) => {
                const ind = c.tablero.indicadores.find((x) => x.id === m.indicadorId)!;
                return (
                  <tr key={m.id}>
                    <td>
                      <b className="kid">{m.indicadorId}</b>
                      {ind?.indicador}
                    </td>
                    <td className="n">{m.mes}</td>
                    <td className="n">{ind ? formatoIndicador(ind, m.valor) : m.valor}</td>
                    <td>{m.nota}</td>
                    <td className="hs xs mut">{fechaHora(m.registradaEn)}</td>
                    {puede('seguimiento:registrar') && (
                      <td>
                        <button className="btn sm ghost" onClick={() => window.confirm(`¿Borrar la medición de ${m.indicadorId} del mes ${m.mes}?`) && void editar('DELETE', `/mediciones/${m.id}`, undefined, { ok: 'Medición borrada' }).catch(() => {})}>
                          Borrar
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Vacio>No hay mediciones registradas{k ? ' para este indicador' : ''}.</Vacio>
      )}
    </Tarjeta>
  );
}

function descargar(nombre: string, contenido: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
}

function ExportarImportar() {
  const c = useCorte();
  const { puede } = useSesion();
  const navegar = useNavigate();
  const qc = useQueryClient();
  const avisar = useAvisos();
  const editar = useEditar(c.datos.info.id);
  const archivo = useRef<HTMLInputElement>(null);
  const [datos, setDatos] = useState<{ nombre: string; contenido: unknown } | null>(null);
  const [nombre, setNombre] = useState('');
  const envio = useEnvio();
  const id = c.datos.info.id;

  const leer = async (f: File) => {
    try {
      const j = JSON.parse(await f.text()) as { datos?: unknown };
      setDatos({ nombre: f.name, contenido: j.datos && typeof j.datos === 'object' ? j.datos : j });
      setNombre(f.name.replace(/\.json$/i, ''));
      envio.limpiar();
    } catch {
      avisar('El archivo no es un JSON válido.', 'error');
    }
  };

  return (
    <Tarjeta ancho={12} titulo="Respaldo del tablero" pista="El respaldo en JSON se puede volver a importar aquí (como tablero nuevo o reemplazando este) o abrir en el tablero HTML original.">
      <div className="ctl">
        <a
          className="btn"
          href={`${BASE}/tableros/${id}/exportar?formato=motor`}
          download
          onClick={(e) => {
            if (!ORIGEN_API) return;
            e.preventDefault();
            void descargarConToken(`${BASE}/tableros/${id}/exportar?formato=motor`, `respaldo-${id.slice(0, 8)}.json`).catch((err: Error) => avisar(err.message, 'error'));
          }}
        >
          Descargar respaldo (JSON)
        </a>
        <a
          className="btn"
          href={`${BASE}/tableros/${id}/exportar?formato=html`}
          download
          onClick={(e) => {
            if (!ORIGEN_API) return;
            e.preventDefault();
            void descargarConToken(`${BASE}/tableros/${id}/exportar?formato=html`, `respaldo-html-${id.slice(0, 8)}.json`).catch((err: Error) => avisar(err.message, 'error'));
          }}
        >
          Descargar para el tablero HTML
        </a>
        <button className="btn" onClick={() => descargar(`indicadores-${id.slice(0, 8)}.csv`, csvIndicadores(c.tablero, c.R, c.ciclo), 'text/csv;charset=utf-8')}>
          Descargar indicadores (CSV para Excel)
        </button>
        {(puede('tablero:crear') || puede('gobierno:editar')) && (
          <>
            <input ref={archivo} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && void leer(e.target.files[0])} />
            <button className="btn pri" onClick={() => archivo.current?.click()}>
              Importar un archivo…
            </button>
          </>
        )}
      </div>
      <Dialogo abierto={!!datos} alCerrar={() => setDatos(null)} titulo={`Importar «${datos?.nombre ?? ''}»`} descripcion="La API valida todo el archivo antes de guardar: si algo no cuadra, no se guarda nada y dice qué corregir.">
        <form
          onSubmit={envio.enviar(async () => {
            const r = await api.post<TableroCompleto>('/tableros/importar', { nombre, datos: datos!.contenido });
            await qc.invalidateQueries({ queryKey: ['tableros'] });
            avisar(`Se creó el tablero «${nombre}»`);
            setDatos(null);
            navegar(`/t/${r.datos.info.id}/resumen`);
          })}
        >
          {puede('tablero:crear') && (
            <Campo etiqueta="Nombre del tablero nuevo" error={envio.error?.delCampo('nombre')}>
              <input className="inp" value={nombre} onChange={(e) => setNombre(e.target.value)} required maxLength={2000} />
            </Campo>
          )}
          <ErrorFormulario error={envio.error} campos={['nombre']} />
          <div className="dlg-pie">
            {puede('gobierno:editar') && (
              <button
                type="button"
                className="btn peligro"
                disabled={envio.enviando}
                onClick={() =>
                  window.confirm(`¿Reemplazar todo el contenido de «${c.datos.info.nombre}» con el archivo? El historial guarda el detalle de lo que cambie.`) &&
                  void envio.enviar(async () => {
                    await editar('PUT', '/contenido', { datos: datos!.contenido }, { ok: 'Contenido reemplazado' });
                    setDatos(null);
                  })()
                }
              >
                Reemplazar este tablero
              </button>
            )}
            {puede('tablero:crear') && (
              <button type="submit" className="btn pri" disabled={envio.enviando}>
                Crear tablero nuevo
              </button>
            )}
          </div>
        </form>
      </Dialogo>
    </Tarjeta>
  );
}

function Tableros() {
  const c = useCorte();
  const { puede } = useSesion();
  const navegar = useNavigate();
  const qc = useQueryClient();
  const avisar = useAvisos();
  const [nuevo, setNuevo] = useState<null | 'copia' | 'base'>(null);
  const [nombre, setNombre] = useState('');
  const [borrar, setBorrar] = useState(false);
  const [confirmacion, setConfirmacion] = useState('');
  const envio = useEnvio();
  const info = c.datos.info;
  if (!puede('tablero:crear') && !puede('tablero:eliminar')) return null;
  return (
    <Tarjeta ancho={12} titulo="Tableros" pista="Un tablero nuevo puede partir del caso TECNIFICATE o de una copia de este, para ensayar sin tocar el original.">
      <div className="ctl">
        {puede('tablero:crear') && (
          <>
            <button className="btn" onClick={() => (setNuevo('copia'), setNombre(`${info.nombre} (copia)`))}>
              Copiar este tablero
            </button>
            <button className="btn" onClick={() => (setNuevo('base'), setNombre('TECNIFICATE · nuevo'))}>
              Tablero nuevo desde el caso base
            </button>
          </>
        )}
        {puede('tablero:eliminar') && (
          <button className="btn ghost" style={{ color: 'var(--peligro)' }} onClick={() => setBorrar(true)}>
            Eliminar este tablero…
          </button>
        )}
      </div>
      <Dialogo abierto={!!nuevo} alCerrar={() => setNuevo(null)} titulo={nuevo === 'copia' ? 'Copiar este tablero' : 'Tablero nuevo'}>
        <form
          onSubmit={envio.enviar(async () => {
            const r = await api.post<TableroCompleto>('/tableros', { nombre, ...(nuevo === 'copia' ? { copiarDe: info.id } : {}) });
            await qc.invalidateQueries({ queryKey: ['tableros'] });
            avisar(`Se creó «${nombre}»`);
            setNuevo(null);
            navegar(`/t/${r.datos.info.id}/resumen`);
          })}
        >
          <Campo etiqueta="Nombre" error={envio.error?.delCampo('nombre')}>
            <input className="inp" value={nombre} onChange={(e) => setNombre(e.target.value)} required maxLength={2000} autoFocus />
          </Campo>
          <ErrorFormulario error={envio.error} campos={['nombre']} />
          <Pie enviando={envio.enviando} texto="Crear tablero" alCancelar={() => setNuevo(null)} />
        </form>
      </Dialogo>
      <Dialogo abierto={borrar} alCerrar={() => setBorrar(false)} titulo={`Eliminar «${info.nombre}»`} descripcion="Se borran todos sus datos. El historial conserva una copia completa, desde la que se puede recuperar importándola.">
        <form
          onSubmit={envio.enviar(async () => {
            await api.delete(`/tableros/${info.id}`);
            qc.removeQueries({ queryKey: ['tablero', info.id] });
            await qc.invalidateQueries({ queryKey: ['tableros'] });
            avisar(`Se eliminó «${info.nombre}»`);
            navegar('/', { replace: true });
          })}
        >
          <Campo etiqueta={`Escriba el nombre del tablero para confirmar`}>
            <input className="inp" value={confirmacion} onChange={(e) => setConfirmacion(e.target.value)} />
          </Campo>
          <ErrorFormulario error={envio.error} />
          <div className="dlg-pie">
            <button type="button" className="btn ghost" onClick={() => setBorrar(false)}>
              Cancelar
            </button>
            <button type="submit" className="btn peligro" disabled={confirmacion.trim() !== info.nombre || envio.enviando}>
              Eliminar tablero
            </button>
          </div>
        </form>
      </Dialogo>
    </Tarjeta>
  );
}

export function Datos() {
  const c = useCorte();
  const { puede } = useSesion();
  return (
    <>
      <Encabezado titulo="Datos y método">
        Lo que alimenta los cálculos de «{c.datos.info.nombre}». Cada cambio queda en el historial con su autor.
      </Encabezado>
      <div className="grid">
        <DatosTablero key={`d${c.datos.info.revision}`} />
        <ParametrosModelo key={`p${c.datos.info.revision}`} />
        <Mediciones />
        {puede('seguimiento:registrar') && <ImportarExcel />}
        <ExportarImportar />
        <Tableros />
      </div>
    </>
  );
}
