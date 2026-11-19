/**
 * El marco de la aplicación: marca, tablero, usuario, pestañas, riel de tiempo y
 * simulador. Las vistas se dibujan dentro.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router';
import { revisionesPropias, useEscenarios, useTablero, useTableros } from '../api/consultas';
import { useAvisos } from '../componentes/Avisos';
import { IconoAuto, IconoLuna, IconoSol } from '../componentes/Iconos';
import { Cargando } from '../componentes/ui';
import { ProveedorCorte, useCorte } from '../estado/corte';
import { urlInforme } from '../api/archivos';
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

export function Marca() {
  return (
    <Link className="brand" to="/" aria-label="TECNIFICATE S.A.S., ir al inicio">
      <svg viewBox="0 0 30 34" aria-hidden="true">
        <path d="M15 1 29 9v16L15 33 1 25V9z" style={{ fill: 'var(--ink)' }} />
        <path d="M9 12h12v3.4h-4.2V24h-3.6v-8.6H9z" style={{ fill: 'var(--surface)' }} />
      </svg>
      <span>
        <b>TECNIFICATE S.A.S.</b>
        <small>Tablero de gobierno de TI para el CIO</small>
      </span>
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
  const url = urlInforme(c.datos.info.id, { mes: c.mes, ciclo: c.ciclo, escRef: c.escRef, base: c.base, escenario: c.escenario, exigencia: c.ajustes.exigencia });
  return (
    <a className="btn" href={url} download title={`Informe PDF del mes ${c.mes}${c.simulando ? ' con la simulación actual' : ''}`}>
      Informe PDF
    </a>
  );
}

function SelectorTablero({ actual }: { actual: string }) {
  const q = useTableros();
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
  return (
    <>
      <div className="wrap brandbar">
        <Marca />
        <div className="tools">
          <Link className="btn" to="/">
            Volver al tablero
          </Link>
          <BotonTema />
          <MenuUsuario />
        </div>
      </div>
      <main className="wrap" id="contenido">
        <div className="vh">
          <h1>{titulo}</h1>
        </div>
        {children}
      </main>
    </>
  );
}

/** Marco de un tablero: carga sus datos y escenarios, y calcula el corte. */
export function MarcoTablero() {
  const { tableroId } = useParams();
  const q = useTablero(tableroId);
  const esc = useEscenarios(tableroId);
  const { search } = useLocation();
  const [simAbierto, setSimAbierto] = useState(false);
  const avisar = useAvisos();
  const previa = useRef<number | null>(null);

  useEffect(() => {
    if (tableroId) recordarTablero(tableroId);
    previa.current = null;
  }, [tableroId]);

  /* Cambios de otras personas: el tablero se vuelve a consultar solo y aquí se avisa */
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

  return (
    <ProveedorCorte datos={q.data} escenarios={esc.data}>
      <a className="sr" href="#contenido">
        Ir al contenido
      </a>
      <div className="wrap brandbar">
        <Marca />
        <div className="tools">
          <SelectorTablero actual={tableroId!} />
          <BotonInforme />
          <BotonTema />
          <MenuUsuario />
        </div>
      </div>
      <div className="stick">
        <nav className="tabs wrap" aria-label="Secciones del tablero">
          {VISTAS.map(([v, n]) => (
            <NavLink key={v} to={`/t/${tableroId}/${v}${search}`}>
              {n}
            </NavLink>
          ))}
          <span className="tab-sep" aria-hidden="true" />
          <NavLink to={`/t/${tableroId}/datos${search}`}>Datos</NavLink>
          <NavLink to={`/t/${tableroId}/historial${search}`}>Historial</NavLink>
        </nav>
        <Riel simAbierto={simAbierto} alternarSim={() => setSimAbierto((s) => !s)} />
      </div>
      {simAbierto && <Simulador />}
      <main className="wrap" id="contenido">
        <Outlet />
      </main>
    </ProveedorCorte>
  );
}
