/** Historial: quién cambió qué, cuándo y con qué valores. Nadie puede borrarlo ni modificarlo. */
import { useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { useHistorial, type FiltrosHistorial } from '../api/consultas';
import { useEstadoSgia, useMutacionesSgia, type BitacoraSgia } from '../api/sgia';
import type { CambioHistorial, EntradaHistorial } from '../api/tipos';
import { useAvisos } from '../componentes/Avisos';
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

function tonoAmbito(ambito: string) {
  if (ambito === 'DERIVA' || ambito === 'ALERTA') return 'crit' as const;
  if (ambito === 'DECISION' || ambito === 'SIA' || ambito === 'RESPALDO') return 'acc' as const;
  if (ambito === 'PII' || ambito === 'EVALUADOR') return 'ok' as const;
  return 'nd' as const;
}

function BitacoraSgiaPanel() {
  const q = useEstadoSgia();
  const mut = useMutacionesSgia();
  const avisar = useAvisos();
  const [ambitoFiltro, setAmbitoFiltro] = useState<string>('');
  const [busqueda, setBusqueda] = useState('');
  const [verificacion, setVerificacion] = useState<{ valida: boolean; entradas: number; cabeza?: string; rotaEn?: number } | null>(null);
  const [verificando, setVerificando] = useState(false);

  const entradas = q.data?.bitacora ?? [];
  const ambitos = useMemo(() => Array.from(new Set(entradas.map((e) => e.ambito))).sort(), [entradas]);
  const filtradas = useMemo(() => {
    const txt = busqueda.trim().toLowerCase();
    return entradas.filter((e: BitacoraSgia) => {
      if (ambitoFiltro && e.ambito !== ambitoFiltro) return false;
      if (!txt) return true;
      return `${e.accion} ${e.detalle} ${e.actor} ${e.ambito} ${e.hash}`.toLowerCase().includes(txt);
    });
  }, [entradas, ambitoFiltro, busqueda]);

  const verificar = async () => {
    setVerificando(true);
    try {
      const res = await mut.verificarCadena();
      setVerificacion(res);
      if (res.valida) {
        avisar(`Cadena SHA-256 íntegra (${res.entradas} entradas verificadas).`);
      } else {
        avisar(`Se detectó inconsistencia en la entrada #${res.rotaEn ?? '?'}.`, 'error');
      }
    } catch (err) {
      avisar(err instanceof Error ? err.message : 'No fue posible verificar la cadena SHA-256.', 'error');
    } finally {
      setVerificando(false);
    }
  };

  if (q.isPending) return <Cargando texto="Cargando bitácora criptográfica SGIA…" />;
  if (q.error) return <p className="err">{q.error.message}</p>;

  return (
    <div className="grid">
      <Tarjeta
        ancho={12}
        titulo="Bitácora criptográfica SGIA (encadenada SHA-256)"
        pista="Cada evento de deriva PSI, respaldo determinista, escaneo PII, decisión del comité y evaluación OCDE queda enlazado al hash anterior."
        acciones={
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {verificacion && (
              <Pill tono={verificacion.valida ? 'ok' : 'crit'}>
                {verificacion.valida
                  ? `Cadena íntegra · ${verificacion.entradas} reg. · ${verificacion.cabeza?.slice(0, 8) ?? ''}…`
                  : `Ruptura en #${verificacion.rotaEn ?? '?'}`}
              </Pill>
            )}
            <button type="button" className="btn sm" disabled={verificando} onClick={() => void verificar()}>
              {verificando ? 'Verificando…' : 'Verificar cadena SHA-256'}
            </button>
            <button type="button" className="btn sm pri" onClick={() => void mut.descargarBitacoraCsv()}>
              Exportar CSV
            </button>
          </div>
        }
      >
        <div className="filters">
          <select className="inp" style={{ width: 'auto' }} aria-label="Filtrar por ámbito SGIA" value={ambitoFiltro} onChange={(e) => setAmbitoFiltro(e.target.value)}>
            <option value="">Todos los ámbitos</option>
            {ambitos.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <input
            className="inp"
            type="search"
            style={{ flex: '1 1 240px', maxWidth: 380 }}
            aria-label="Buscar evento o huella SHA-256"
            placeholder="Buscar evento, SIA, Ley 1581 o huella SHA…"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>

        {!filtradas.length ? (
          <Vacio>No hay registros criptográficos que coincidan con el filtro.</Vacio>
        ) : (
          <div className="scroll-x">
            <table className="t">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Fecha y hora</th>
                  <th>Ámbito</th>
                  <th>Evento y evidencia</th>
                  <th>Actor</th>
                  <th>Huella SHA-256</th>
                </tr>
              </thead>
              <tbody>
                {filtradas.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <b className="kid">#{b.id}</b>
                    </td>
                    <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                      {fechaHora(b.ts)}
                    </td>
                    <td>
                      <Pill tono={tonoAmbito(b.ambito)}>{b.ambito}</Pill>
                    </td>
                    <td>
                      <strong>{b.accion}</strong>
                      <div className="sub">{b.detalle}</div>
                    </td>
                    <td>{b.actor}</td>
                    <td className="mono" style={{ whiteSpace: 'nowrap' }} title={`Hash: ${b.hash}\nAnterior: ${b.hashAnterior}`}>
                      {b.hash.slice(0, 12)}…
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>
    </div>
  );
}

export function HistorialTablero() {
  const { tableroId } = useParams();
  const [f, setF] = useState<FiltrosHistorial>({ tableroId });
  const [vista, setVista] = useState<'tablero' | 'sgia'>('tablero');
  return (
    <>
      <Encabezado
        titulo="Historial de cambios"
        acciones={
          <div className="seg" role="group" aria-label="Fuente de historial">
            <button type="button" aria-pressed={vista === 'tablero'} onClick={() => setVista('tablero')}>
              Cambios del tablero
            </button>
            <button type="button" aria-pressed={vista === 'sgia'} onClick={() => setVista('sgia')}>
              Bitácora SGIA (SHA-256)
            </button>
          </div>
        }
      >
        Cada cambio de este tablero, con quién lo hizo, con qué rol y el valor de antes y de después, junto con la cadena criptográfica de auditoría IA.
      </Encabezado>
      {vista === 'tablero' ? (
        <div className="grid">
          <Tarjeta ancho={12} titulo="Cambios, del más reciente al más antiguo">
            <Filtros global={false} f={f} alCambiar={(x) => setF({ ...x, tableroId })} />
            <Lista filtros={{ ...f, tableroId }} global={false} />
          </Tarjeta>
        </div>
      ) : (
        <BitacoraSgiaPanel />
      )}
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
