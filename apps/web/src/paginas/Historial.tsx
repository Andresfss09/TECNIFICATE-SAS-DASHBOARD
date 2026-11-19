/** Historial: quién cambió qué, cuándo y con qué valores. Nadie puede borrarlo ni modificarlo. */
import { useState } from 'react';
import { useParams } from 'react-router';
import { useHistorial, type FiltrosHistorial } from '../api/consultas';
import type { CambioHistorial, EntradaHistorial } from '../api/tipos';
import { Cargando, Encabezado, Pill, Tarjeta, Vacio } from '../componentes/ui';
import { useSesion } from '../sesion/Sesion';
import { fechaHora } from './comun';

const ENTIDADES: [string, string][] = [
  ['medicion', 'Mediciones'],
  ['indicador', 'Indicadores'],
  ['accion', 'Acciones'],
  ['criterio', 'Criterios'],
  ['proyecto', 'Proyectos'],
  ['objetivo', 'Objetivos estratégicos'],
  ['riesgo', 'Riesgos'],
  ['evaluacion', 'Evaluaciones'],
  ['escenario', 'Escenarios'],
  ['parametros', 'Parámetros'],
  ['pesos', 'Pesos'],
  ['tablero', 'Datos del tablero'],
];

/** Nombre legible de los campos más comunes; los demás se muestran como los nombra la API. */
const CAMPOS: Record<string, string> = {
  avanceReal: 'avance real',
  lineaBase: 'línea base',
  plazoMeses: 'plazo (meses)',
  nivelActual: 'nivel observado',
  nivelMeta: 'nivel meta',
  accionesIds: 'acciones',
  vinculoSupuesto: 'vínculo supuesto',
  principioIso: 'principio ISO',
  umbralNormal: 'umbral normal',
  umbralModerado: 'umbral moderado',
  efectoCausal: 'efecto causal',
  exigenciaMetas: 'exigencia de las metas',
  mesActual: 'mes actual',
  accionMedicion: 'acción que mide las líneas base',
  indicadorSeguimiento: 'indicador de seguimiento',
};
const nombreCampo = (c: string) => CAMPOS[c] ?? c;

/** Un valor del historial en una línea: textos entre comillas, objetos resumidos. */
export function valorLegible(v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'string') return v === '' ? '(vacío)' : `«${v}»`;
  if (typeof v === 'number') return v.toLocaleString('es-CO', { maximumFractionDigits: 4 });
  if (typeof v === 'boolean') return v ? 'sí' : 'no';
  const t = JSON.stringify(v);
  return t.length > 120 ? `${t.slice(0, 117)}…` : t;
}

function Detalle({ cambios }: { cambios: CambioHistorial[] }) {
  return (
    <div className="scroll-x">
      <table className="t">
        <thead>
          <tr>
            <th>Elemento</th>
            <th>Campo</th>
            <th>Antes</th>
            <th>Después</th>
          </tr>
        </thead>
        <tbody>
          {cambios.map((c, i) => (
            <tr key={i}>
              <td>{c.etiqueta}</td>
              <td>{c.campo === '(creado)' ? <Pill tono="ok">nuevo</Pill> : c.campo === '(eliminado)' ? <Pill tono="crit">eliminado</Pill> : nombreCampo(c.campo)}</td>
              <td className="v antes" title={JSON.stringify(c.antes)}>
                {valorLegible(c.antes)}
              </td>
              <td className="v" title={JSON.stringify(c.despues)}>
                {valorLegible(c.despues)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Entrada({ e, global }: { e: EntradaHistorial; global: boolean }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <article>
      <div className="hist-h">
        <b>{e.resumen}</b>
        {e.revision != null && <span className="xs mut">revisión {e.revision}</span>}
      </div>
      <div className="hist-m">
        {e.usuario.rol ? <span className={`rol ${e.usuario.rol}`}>{{ cio: 'CIO', gerente: 'Gerente', analista: 'Analista' }[e.usuario.rol]}</span> : <span className="rol analista">Sistema</span>}
        <span>{e.usuario.nombre || 'Sin sesión'}</span>
        <span>· {fechaHora(e.ocurridoEn)}</span>
        {global && e.tablero && <span>· {e.tablero.nombre}</span>}
        {e.tipo === 'seguridad' && <Pill tono="mod">seguridad</Pill>}
        {e.ip && <span>· IP {e.ip}</span>}
        {e.cambios.length > 0 && (
          <button className="lnk" aria-expanded={abierta} onClick={() => setAbierta((a) => !a)}>
            {abierta ? 'Ocultar detalle' : `Ver detalle (${e.cambios.length} ${e.cambios.length === 1 ? 'cambio' : 'cambios'})`}
          </button>
        )}
      </div>
      {abierta && <Detalle cambios={e.cambios} />}
    </article>
  );
}

function Lista({ filtros, global }: { filtros: FiltrosHistorial; global: boolean }) {
  const q = useHistorial(filtros);
  if (q.isPending) return <Cargando texto="Cargando el historial…" />;
  if (q.error) return <p className="err">{q.error.message}</p>;
  const entradas = q.data.pages.flatMap((p) => p.entradas);
  if (!entradas.length) return <Vacio>No hay entradas con este filtro.</Vacio>;
  return (
    <>
      <div className="hist">
        {entradas.map((e) => (
          <Entrada key={e.id} e={e} global={global} />
        ))}
      </div>
      {q.hasNextPage && (
        <button className="btn" style={{ marginTop: 12 }} disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>
          {q.isFetchingNextPage ? 'Cargando…' : 'Cargar más'}
        </button>
      )}
    </>
  );
}

function Filtros({ global, alCambiar, f }: { global: boolean; f: FiltrosHistorial; alCambiar: (f: FiltrosHistorial) => void }) {
  const { yo, puede } = useSesion();
  return (
    <div className="filters">
      {(!global || f.tipo !== 'seguridad') && (
        <select className="inp" style={{ width: 'auto' }} aria-label="Tipo de dato" value={f.entidad ?? ''} onChange={(e) => alCambiar({ ...f, entidad: e.target.value || undefined })}>
          <option value="">Todos los datos</option>
          {ENTIDADES.map(([k, n]) => (
            <option key={k} value={k}>
              {n}
            </option>
          ))}
        </select>
      )}
      {global && puede('seguridad:leer') && (
        <span className="seg" role="group" aria-label="Tipo de evento">
          <button aria-pressed={f.tipo !== 'seguridad'} onClick={() => alCambiar({ ...f, tipo: undefined })}>
            Cambios
          </button>
          <button aria-pressed={f.tipo === 'seguridad'} onClick={() => alCambiar({ ...f, tipo: 'seguridad', entidad: undefined })}>
            Seguridad
          </button>
        </span>
      )}
      <label className="tog" style={{ textDecoration: 'none' }}>
        <input type="checkbox" checked={!!f.usuario} onChange={(e) => alCambiar({ ...f, usuario: e.target.checked ? yo?.usuario.id : undefined })} /> Solo mis cambios
      </label>
    </div>
  );
}

export function HistorialTablero() {
  const { tableroId } = useParams();
  const [f, setF] = useState<FiltrosHistorial>({ tableroId });
  return (
    <>
      <Encabezado titulo="Historial de cambios">
        Cada cambio de este tablero, con quién lo hizo, con qué rol y el valor de antes y de después. La base de datos impide modificar o borrar estas entradas.
      </Encabezado>
      <div className="grid">
        <Tarjeta ancho={12} titulo="Cambios, del más reciente al más antiguo">
          <Filtros global={false} f={f} alCambiar={(x) => setF({ ...x, tableroId })} />
          <Lista filtros={{ ...f, tableroId }} global={false} />
        </Tarjeta>
      </div>
    </>
  );
}

export function HistorialGlobal() {
  const { puede } = useSesion();
  const [f, setF] = useState<FiltrosHistorial>({});
  return (
    <div className="grid">
      <Tarjeta
        ancho={12}
        titulo={f.tipo === 'seguridad' ? 'Eventos de seguridad' : 'Cambios en todos los tableros'}
        pista={
          f.tipo === 'seguridad'
            ? 'Inicios de sesión, intentos fallidos, bloqueos y cambios de usuarios.'
            : `Incluye los tableros eliminados: su contenido queda guardado en la entrada de eliminación.${puede('seguridad:leer') ? '' : ' Los eventos de seguridad solo los ve el CIO.'}`
        }
      >
        <Filtros global f={f} alCambiar={setF} />
        <Lista filtros={f} global />
      </Tarjeta>
    </div>
  );
}
