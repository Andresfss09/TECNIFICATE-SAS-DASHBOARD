/**
 * Marco unificado de la plataforma: barra lateral oscura corporativa con logotipo oficial,
 * barra superior con breadcrumb y enlace SSE en vivo, riel de tiempo y simulador.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router';
import { descargarConToken, urlInforme } from '../api/archivos';
import { ORIGEN_API } from '../api/cliente';
import { revisionesPropias, useEscenarios, useEventosTablero, useSalud, useTablero, useTableros } from '../api/consultas';
import { useEstadoSgia, useEventosSgia } from '../api/sgia';
import { useAvisos } from '../componentes/Avisos';
import { IconoAuto, IconoLuna, IconoSol } from '../componentes/Iconos';
import { Cargando } from '../componentes/ui';
import { ProveedorCorte, useCorte } from '../estado/corte';
import { useSesion } from '../sesion/Sesion';
import { Riel } from './Riel';
import { Simulador } from './Simulador';
import { aplicarTema, NOMBRE_TEMA, recordarTablero, siguienteTema, temaGuardado, type Tema } from './tema';

export const VISTAS = [
  ['resumen', 'Resumen'],
  ['scorecard', 'Scorecard BSC'],
  ['madurez', 'Madurez'],
  ['portafolio', 'Portafolio'],
  ['riesgos', 'Riesgos y brechas'],
  ['contexto', 'Contexto'],
] as const;

const GRUPOS_NAV = [
  {
    etiqueta: 'Dirección TI y PETI',
    rutas: [
      { id: 'resumen', nombre: 'Resumen', icono: 'M3 13h8V3H3v10zm10 8h8V11h-8v10zM3 21h8v-6H3v6zm10-18v6h8V3h-8z' },
      { id: 'scorecard', nombre: 'Scorecard BSC', icono: 'M4 19h16M7 16V9m5 7V5m5 11v-5' },
      { id: 'madurez', nombre: 'Madurez', icono: 'M12 3l9 4.5-9 4.5-9-4.5L12 3zm0 9l9 4.5-9 4.5-9-4.5 9-4.5z' },
      { id: 'portafolio', nombre: 'Portafolio', icono: 'M3 7h18v12H3V7zm5-3h8v3H8V4z' },
      { id: 'riesgos', nombre: 'Riesgos y brechas', icono: 'M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z' },
    ],
  },
  {
    etiqueta: 'Evaluación IA (OCDE)',
    rutas: [
      { id: 'evaluador-ia', nombre: 'Evaluador IA', icono: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9' },
      { id: 'cumplimiento-ia', nombre: 'Equidad y normas', icono: 'M12 3v18M5 8h14M6 8l-2 5h4l-2-5zm12 0l-2 5h4l-2-5z' },
    ],
  },
  {
    etiqueta: 'Operación SGIA en vivo',
    rutas: [
      { id: 'sistemas-ia', nombre: 'Sistemas y deriva', icono: 'M3 12h4l3-7 4 14 3-7h4' },
      { id: 'datos-sgia', nombre: 'Datos y decisiones', icono: 'M9 3h6v4H9V3zM4 17h6v4H4v-4zm10 0h6v4h-6v-4zM12 7v5m0 0H7v5m5-5h5v5' },
      { id: 'arquitectura', nombre: 'Arquitectura', icono: 'M4 7l8-4 8 4-8 4-8-4zm0 5l8 4 8-4m-8 5l8-4M4 17l8 4 8-4' },
    ],
  },
  {
    etiqueta: 'Configuración y Auditoría',
    rutas: [
      { id: 'contexto', nombre: 'Contexto', icono: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3.6 9h16.8M3.6 15h16.8' },
      { id: 'datos', nombre: 'Datos', icono: 'M4 6c0 1.7 3.6 3 8 3s8-1.3 8-3-3.6-3-8-3-8 1.3-8 3zm0 6c0 1.7 3.6 3 8 3s8-1.3 8-3M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6' },
      { id: 'historial', nombre: 'Historial', icono: 'M7 3h10l3 3v15H4V3h3zm2 7h6m-6 4h6m-6 4h4' },
    ],
  },
] as const;

const TITULO_VISTA: Record<string, string> = {
  resumen: 'Resumen ejecutivo',
  scorecard: 'Scorecard BSC',
  madurez: 'Madurez digital',
  portafolio: 'Portafolio del PETI',
  riesgos: 'Riesgos y brechas',
  'evaluador-ia': 'Evaluador IA (OCDE · USC)',
  'cumplimiento-ia': 'Equidad y normas IA',
  'sistemas-ia': 'Sistemas y deriva en vivo',
  'datos-sgia': 'Decisiones SGIA y datos PII',
  arquitectura: 'Arquitectura unificada',
  contexto: 'Contexto estratégico',
  datos: 'Datos y método',
  historial: 'Historial y bitácora',
};

const RUTAS_SIN_RIEL = new Set(['evaluador-ia', 'cumplimiento-ia', 'sistemas-ia', 'datos-sgia', 'arquitectura']);

function iconoSvg(d: string) {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function LogoTecnificate({
  tamano = 'md',
  tema = 'dark',
  subtitulo = 'Technology for all',
  mostrarTexto = true,
}: {
  tamano?: 'xs' | 'sm' | 'md' | 'lg';
  tema?: 'dark' | 'light';
  subtitulo?: string | null;
  mostrarTexto?: boolean;
}) {
  return (
    <span className={`tf-brand tf-${tamano} tf-${tema}`}>
      <span className="tf-mascot-wrap">
        <img src="/tecnificate-astronaut.png" alt="TECNIFÍCATE" className="tf-mascot" />
      </span>
      {mostrarTexto && (
        <span className="tf-text">
          <span className="tf-word">
            <span className="tf-cap">T</span>ECNIFÍCATE
          </span>
          {subtitulo && <span className="tf-sub">{subtitulo}</span>}
        </span>
      )}
    </span>
  );
}

export function Marca() {
  return (
    <Link className="brand" to="/" aria-label="TECNIFICATE S.A.S., ir al inicio">
      <LogoTecnificate tamano="sm" tema="dark" subtitulo="Technology for all" />
    </Link>
  );
}

function BotonTema() {
  const [tema, setTema] = useState<Tema>(temaGuardado);
  const sig = siguienteTema(tema);
  return (
    <button
      className="btn ico"
      aria-label={`${NOMBRE_TEMA[tema]}. Cambiar a ${NOMBRE_TEMA[sig].toLowerCase()}`}
      title={NOMBRE_TEMA[tema]}
      onClick={() => {
        aplicarTema(sig);
        setTema(sig);
      }}
    >
      {tema === 'dark' ? <IconoLuna /> : tema === 'light' ? <IconoSol /> : <IconoAuto />}
    </button>
  );
}

function MenuUsuario() {
  const { yo, salir, puede } = useSesion();
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navegar = useNavigate();
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setAbierto(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('click', fuera);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('click', fuera);
      document.removeEventListener('keydown', esc);
    };
  }, [abierto]);
  if (!yo) return null;
  const u = yo.usuario;
  return (
    <div className="menu" ref={ref}>
      <button className="quien" aria-expanded={abierto} aria-haspopup="menu" onClick={() => setAbierto((a) => !a)}>
        <b>{u.nombre}</b>
        <span className={`rol ${u.rol}`}>{u.rolNombre}</span>
      </button>
      {abierto && (
        <div role="menu" onClick={() => setAbierto(false)}>
          <p>{u.correo}</p>
          <Link role="menuitem" to="/cuenta">
            Mi cuenta y contraseña
          </Link>
          <Link role="menuitem" to="/historial">
            Historial de la aplicación
          </Link>
          {puede('usuarios:administrar') && (
            <Link role="menuitem" to="/usuarios">
              Usuarios y roles
            </Link>
          )}
          <button
            role="menuitem"
            onClick={async () => {
              await salir();
              navegar('/entrar', { replace: true });
            }}
          >
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  );
}

/** Descarga el informe PDF del corte que se está viendo, con la simulación si la hay. */
function BotonInforme() {
  const c = useCorte();
  const avisar = useAvisos();
  const url = urlInforme(c.datos.info.id, { mes: c.mes, ciclo: c.ciclo, escRef: c.escRef, base: c.base, escenario: c.escenario, exigencia: c.ajustes.exigencia });
  return (
    <a
      className="btn"
      href={url}
      download
      title={`Informe PDF del mes ${c.mes}${c.simulando ? ' con la simulación actual' : ''}`}
      onClick={(e) => {
        if (!ORIGEN_API) return;
        e.preventDefault();
        void descargarConToken(url, `informe-mes-${c.mes}.pdf`).catch((err: Error) => avisar(err.message, 'error'));
      }}
    >
      Informe PDF
    </a>
  );
}

function SelectorTablero({ actual }: { actual: string }) {
  const { yo } = useSesion();
  const q = useTableros(!!yo);
  const navegar = useNavigate();
  const { pathname, search } = useLocation();
  if (!q.data || q.data.length < 2) return null;
  return (
    <select
      className="inp"
      aria-label="Tablero"
      value={actual}
      onChange={(e) => navegar(pathname.replace(`/t/${actual}`, `/t/${e.target.value}`) + search)}
    >
      {q.data.map((t) => (
        <option key={t.id} value={t.id}>
          {t.nombre}
        </option>
      ))}
    </select>
  );
}

export function PantallaError({ titulo, detalle, inicio }: { titulo: string; detalle?: string; inicio?: boolean }) {
  return (
    <div className="pantalla-error wrap">
      <h1>{titulo}</h1>
      {detalle && <p className="mut">{detalle}</p>}
      <p>
        {inicio ? (
          <Link className="btn pri" to="/">
            Ir al inicio
          </Link>
        ) : (
          <button className="btn pri" onClick={() => window.location.reload()}>
            Reintentar
          </button>
        )}
      </p>
    </div>
  );
}

/** Marco de las páginas que no son de un tablero: cuenta, usuarios, historial global. */
export function MarcoSimple({ titulo, children }: { titulo: string; children: ReactNode }) {
  const salud = useSalud();
  return (
    <div className="shell-app">
      <aside className="aside-nav">
        <div className="aside-head">
          <Marca />
        </div>
        <nav className="aside-links" aria-label="Navegación principal">
          <div className="aside-grp">
            <div className="aside-grp-lbl">Consola institucional</div>
            <NavLink to="/">
              {iconoSvg('M3 13h8V3H3v10zm10 8h8V11h-8v10zM3 21h8v-6H3v6zm10-18v6h8V3h-8z')}
              <span>Volver al tablero</span>
            </NavLink>
            <NavLink to="/cuenta">
              {iconoSvg('M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 9a7 7 0 0 1 14 0')}
              <span>Mi cuenta</span>
            </NavLink>
            <NavLink to="/historial">
              {iconoSvg('M7 3h10l3 3v15H4V3h3zm2 7h6m-6 4h6m-6 4h4')}
              <span>Historial global</span>
            </NavLink>
          </div>
        </nav>
        <footer className="aside-foot">
          <strong>Girardot · NIT 901.345.782-4</strong>
          <div className="aside-db">
            <i />
            <span>{salud.data ? `API v${salud.data.version} · SQL activo` : 'Sincronizando API…'}</span>
          </div>
          <span>ISO/IEC 38500 · Balanced Scorecard</span>
        </footer>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <div className="top-left">
            <div className="crumb">
              <span className="crumb-org">
                <LogoTecnificate tamano="xs" tema="light" mostrarTexto={false} />
                <span>TECNIFÍCATE · Consola CIO</span>
              </span>
              <span className="crumb-sep">/</span>
              <span className="crumb-page">{titulo}</span>
            </div>
          </div>
          <div className="tools">
            <Link className="btn" to="/">
              Volver al tablero
            </Link>
            <BotonTema />
            <MenuUsuario />
          </div>
        </header>
        <main className="wrap" id="contenido">
          <div className="vh">
            <h1>{titulo}</h1>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

const horaReloj = (d: Date | null) =>
  d ? d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) : '';

/** Marco de un tablero: barra lateral corporativa, SSE en vivo, riel de tiempo y simulador. */
export function MarcoTablero() {
  const { tableroId } = useParams();
  const { yo } = useSesion();
  const q = useTablero(yo ? tableroId : undefined);
  const esc = useEscenarios(yo ? tableroId : undefined);
  const sgia = useEstadoSgia(!!yo && !!q.data);
  const salud = useSalud();
  const { estado: sseTablero, ultimoPulso: pulsoTablero } = useEventosTablero(yo ? tableroId : undefined);
  const { estado: sseSgia, ultimoPulso: pulsoSgia } = useEventosSgia(!!yo && !!q.data);
  const sseEstado = sseTablero === 'en_vivo' || sseSgia === 'en_vivo' ? 'en_vivo' : sseTablero;
  const ultimoPulso = pulsoSgia && (!pulsoTablero || pulsoSgia > pulsoTablero) ? pulsoSgia : pulsoTablero;
  const pendientesSgia = sgia.data ? sgia.data.decisiones.filter((d) => d.estado === 'pendiente').length : 0;
  const alertasSgia = sgia.data ? sgia.data.sistemas.filter((s) => s.estado === 'alerta').length : 0;
  const { pathname, search } = useLocation();
  const [simAbierto, setSimAbierto] = useState(false);
  const avisar = useAvisos();
  const previa = useRef<number | null>(null);

  useEffect(() => {
    if (tableroId) recordarTablero(tableroId);
    previa.current = null;
  }, [tableroId]);

  /* Cambios de otras personas: llegan al instante por SSE (y con respaldo de sondeo cada 15 s) */
  const revision = q.data?.info.revision;
  useEffect(() => {
    if (revision == null) return;
    const antes = previa.current;
    previa.current = revision;
    if (antes != null && revision > antes && !revisionesPropias.has(`${tableroId}:${revision}`)) {
      avisar(`Otra persona actualizó el tablero (revisión ${revision}). Los cálculos ya muestran sus cambios.`, 'info');
    }
  }, [revision, tableroId, avisar]);

  if (q.isPending || esc.isPending) return <Cargando texto="Cargando el tablero…" />;
  if (q.error) return <PantallaError titulo="No se pudo abrir el tablero" detalle={q.error.message} inicio />;
  if (esc.error) return <PantallaError titulo="No se pudieron cargar los escenarios" detalle={esc.error.message} />;

  const segmento = pathname.split('/').filter(Boolean).pop() ?? 'resumen';
  const tituloVista = TITULO_VISTA[segmento] ?? 'Tablero CIO';

  return (
    <ProveedorCorte datos={q.data} escenarios={esc.data}>
      <div className="shell-app">
        <a className="sr" href="#contenido">
          Ir al contenido
        </a>

        <aside className="aside-nav">
          <div className="aside-head">
            <Marca />
          </div>

          <nav className="aside-links" aria-label="Secciones del tablero">
            {GRUPOS_NAV.map((g) => (
              <div className="aside-grp" key={g.etiqueta}>
                <div className="aside-grp-lbl">{g.etiqueta}</div>
                {g.rutas.map((r) => {
                  const badge =
                    r.id === 'datos-sgia' && pendientesSgia > 0
                      ? { n: pendientesSgia, alerta: false }
                      : r.id === 'sistemas-ia' && alertasSgia > 0
                        ? { n: alertasSgia, alerta: true }
                        : null;
                  return (
                    <NavLink key={r.id} to={`/t/${tableroId}/${r.id}${search}`}>
                      {iconoSvg(r.icono)}
                      <span>{r.nombre}</span>
                      {badge && (
                        <span className={`aside-badge ${badge.alerta ? 'alert' : ''}`} aria-hidden="true">
                          {badge.n}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </nav>

          <footer className="aside-foot">
            <strong>Girardot · NIT 901.345.782-4</strong>
            <div className="aside-db">
              <i />
              <span>{salud.data ? `API v${salud.data.version} · SQL activo` : 'Sincronizando API…'}</span>
            </div>
            <span>Rev. {q.data.info.revision} · ISO/IEC 38500</span>
          </footer>
        </aside>

        <div className="main-col">
          <header className="topbar">
            <div className="top-left">
              <div className="crumb">
                <span className="crumb-org">
                  <LogoTecnificate tamano="xs" tema="light" mostrarTexto={false} />
                  <span>TECNIFÍCATE · Consola CIO</span>
                </span>
                <span className="crumb-sep">/</span>
                <span className="crumb-page">{tituloVista}</span>
              </div>
            </div>

            <div className="tools">
              <div className="live-pill" title="Sincronización automática por Server-Sent Events">
                <span className={`live-dot ${sseEstado === 'en_vivo' ? 'live' : sseEstado === 'conectando' ? 'conectando' : 'reconnecting'}`} />
                <span className="num">
                  {sseEstado === 'en_vivo'
                    ? `En vivo${ultimoPulso ? ` · ${horaReloj(ultimoPulso)}` : ''}`
                    : sseEstado === 'conectando'
                      ? 'Conectando…'
                      : 'Reconectando…'}
                </span>
              </div>
              <SelectorTablero actual={tableroId!} />
              <BotonInforme />
              <BotonTema />
              <MenuUsuario />
            </div>
          </header>

          {!RUTAS_SIN_RIEL.has(segmento) && (
            <>
              <div className="stick">
                <Riel simAbierto={simAbierto} alternarSim={() => setSimAbierto((s) => !s)} />
              </div>

              {simAbierto && <Simulador />}
            </>
          )}

          <main className="wrap" id="contenido">
            <div className="print-letterhead">
              <LogoTecnificate tamano="md" tema="light" subtitulo="Software y Soluciones Informáticas · NIT 901.345.782-4" />
              <div style={{ textAlign: 'right' }}>
                <strong style={{ display: 'block', fontSize: 13 }}>{q.data.info.nombre}</strong>
                <small className="mut">Revisión {q.data.info.revision} · Gobierno de TI · USC 2026B</small>
              </div>
            </div>
            <Outlet />
          </main>
        </div>
      </div>
    </ProveedorCorte>
  );
}
