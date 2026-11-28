/**
 * Importar mediciones y avances desde Excel: descargar la plantilla, subirla llena,
 * revisar la vista previa (qué cambia, qué filas tienen errores) y aplicar.
 */
import { useRef, useState } from 'react';
import { aBase64, descargarConToken, urlPlantilla } from '../api/archivos';
import { api, ErrorApi, ORIGEN_API } from '../api/cliente';
import { useEditar } from '../api/consultas';
import { useAvisos } from '../componentes/Avisos';
import { Pill, Tarjeta, Vacio } from '../componentes/ui';
import { useCorte } from '../estado/corte';
import { plural } from './comun';

interface FilaError {
  hoja: string;
  fila: number;
  columna: string;
  mensaje: string;
}
interface Vista {
  aplicado: boolean;
  revision: number;
  resumen: { medicionesNuevas: number; medicionesActualizadas: number; accionesActualizadas: number; sinCambio: number; errores: number; avisos: number };
  mediciones: { fila: number; indicadorId: string; mes: number; valor: number; nota: string; tipo: 'nueva' | 'actualiza' | 'igual'; antes: { valor: number; nota: string } | null }[];
  acciones: { fila: number; codigo: string; avanceReal: number; antes: number | null; tipo: 'actualiza' | 'igual' }[];
  errores: FilaError[];
  avisos: FilaError[];
}

const numero = (v: number) => v.toLocaleString('es-CO', { maximumFractionDigits: 4 });

export function ImportarExcel() {
  const c = useCorte();
  const id = c.datos.info.id;
  const editar = useEditar(id);
  const avisar = useAvisos();
  const entrada = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<{ nombre: string; contenido: string } | null>(null);
  const [vista, setVista] = useState<Vista | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const revisar = async (f: File) => {
    setOcupado(true);
    setError(null);
    setVista(null);
    try {
      const contenido = await aBase64(f);
      setArchivo({ nombre: f.name, contenido });
      setVista((await api.post<Vista>(`/tableros/${id}/importar-excel`, { archivo: contenido, confirmar: false })).datos);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : (e as Error).message);
    } finally {
      setOcupado(false);
      if (entrada.current) entrada.current.value = '';
    }
  };

  const aplicar = async () => {
    if (!archivo || !vista) return;
    setOcupado(true);
    try {
      const r = await editar<Vista>('POST', '/importar-excel', { archivo: archivo.contenido, confirmar: true }, { ok: `Se importaron ${plural(cambios, 'cambio', 'cambios')} desde «${archivo.nombre}»` });
      setVista(r);
      setArchivo(null);
    } catch (e) {
      if (e instanceof ErrorApi && e.codigo === 'revision') setVista(null);
      else if (e instanceof ErrorApi) setError(e.message);
    } finally {
      setOcupado(false);
    }
  };

  const r = vista?.resumen;
  const cambios = r ? r.medicionesNuevas + r.medicionesActualizadas + r.accionesActualizadas : 0;
  const filasCambio = [
    ...(vista?.mediciones ?? []).filter((m) => m.tipo !== 'igual').map((m) => ({
      clave: `m${m.fila}`,
      donde: `Mediciones, fila ${m.fila}`,
      que: `${m.indicadorId}, mes ${m.mes}: ${m.antes ? `${numero(m.antes.valor)} → ` : ''}${numero(m.valor)}${m.nota ? ` · ${m.nota}` : ''}`,
      tipo: m.tipo,
    })),
    ...(vista?.acciones ?? []).filter((a) => a.tipo !== 'igual').map((a) => ({
      clave: `a${a.fila}`,
      donde: `Acciones, fila ${a.fila}`,
      que: `${a.codigo}: avance real ${a.antes == null ? 'sin reportar' : `${numero(a.antes)} %`} → ${numero(a.avanceReal)} %`,
      tipo: 'actualiza' as const,
    })),
  ];

  return (
    <Tarjeta
      ancho={12}
      titulo="Importar mediciones y avances desde Excel"
      pista="Descargue la plantilla (trae las mediciones actuales y una lista de indicadores), llénela y súbala. Antes de guardar verá qué cambia; si una fila tiene errores, no se guarda nada."
    >
      <div className="ctl">
        <a
          className="btn"
          href={urlPlantilla(id)}
          download
          onClick={(e) => {
            if (!ORIGEN_API) return;
            e.preventDefault();
            void descargarConToken(urlPlantilla(id), `plantilla-${id}.xlsx`).catch((err: Error) => avisar(err.message, 'error'));
          }}
        >
          Descargar plantilla (.xlsx)
        </a>
        <input
          ref={entrada}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          hidden
          aria-label="Archivo de Excel"
          onChange={(e) => e.target.files?.[0] && void revisar(e.target.files[0])}
        />
        <button className="btn pri" disabled={ocupado} onClick={() => entrada.current?.click()}>
          {ocupado && !vista ? 'Revisando…' : 'Subir el Excel lleno…'}
        </button>
      </div>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      {vista && r && (
        <div className="importacion" aria-live="polite">
          <div className="ctl" style={{ marginTop: 12 }}>
            {vista.aplicado ? <Pill tono="ok">Aplicado · revisión {vista.revision}</Pill> : <b className="sm">Vista previa de «{archivo?.nombre}»:</b>}
            <Pill tono="ok">{plural(r.medicionesNuevas, 'medición nueva', 'mediciones nuevas')}</Pill>
            <Pill tono="acc">{plural(r.medicionesActualizadas, 'medición actualizada', 'mediciones actualizadas')}</Pill>
            <Pill tono="acc">{plural(r.accionesActualizadas, 'avance actualizado', 'avances actualizados')}</Pill>
            <Pill tono="nd">{r.sinCambio} sin cambio</Pill>
            {r.errores > 0 && <Pill tono="crit">{plural(r.errores, 'error', 'errores')}</Pill>}
            {r.avisos > 0 && <Pill tono="mod">{plural(r.avisos, 'aviso', 'avisos')}</Pill>}
          </div>
          {vista.errores.length > 0 && (
            <>
              <h4 className="imp-h">Corrija estas filas y vuelva a subir el archivo</h4>
              <ul className="list">
                {vista.errores.map((e, i) => (
                  <li key={i}>
                    <span>
                      <b className="num">
                        {e.hoja} {e.columna}
                        {e.fila}
                      </b>{' '}
                      · {e.mensaje}
                    </span>
                    <Pill tono="crit">error</Pill>
                  </li>
                ))}
              </ul>
            </>
          )}
          {vista.avisos.length > 0 && (
            <>
              <h4 className="imp-h">Avisos</h4>
              <ul className="list">
                {vista.avisos.map((e, i) => (
                  <li key={i}>
                    <span>
                      <b className="num">
                        {e.hoja} {e.columna}
                        {e.fila}
                      </b>{' '}
                      · {e.mensaje}
                    </span>
                    <Pill tono="mod">se ignora</Pill>
                  </li>
                ))}
              </ul>
            </>
          )}
          {filasCambio.length > 0 ? (
            <>
              <h4 className="imp-h">{vista.aplicado ? 'Lo que se guardó' : 'Lo que se va a guardar'}</h4>
              <ul className="list">
                {filasCambio.map((f) => (
                  <li key={f.clave}>
                    <span>
                      <span className="mut xs">{f.donde} · </span>
                      {f.que}
                    </span>
                    <Pill tono={f.tipo === 'nueva' ? 'ok' : 'acc'}>{f.tipo === 'nueva' ? 'nueva' : 'actualiza'}</Pill>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            !vista.errores.length && <Vacio>El archivo no trae cambios frente a lo que ya está guardado.</Vacio>
          )}
          {!vista.aplicado && (
            <div className="ctl" style={{ marginTop: 12 }}>
              <button className="btn pri" disabled={ocupado || r.errores > 0 || cambios === 0} onClick={() => void aplicar()}>
                {ocupado ? 'Aplicando…' : `Aplicar ${plural(cambios, 'cambio', 'cambios')}`}
              </button>
              <button
                className="btn ghost"
                onClick={() => {
                  setVista(null);
                  setArchivo(null);
                }}
              >
                Descartar
              </button>
              {r.errores > 0 && <span className="mut sm">Con errores no se puede aplicar: así nunca queda una importación a medias.</span>}
            </div>
          )}
        </div>
      )}
    </Tarjeta>
  );
}
