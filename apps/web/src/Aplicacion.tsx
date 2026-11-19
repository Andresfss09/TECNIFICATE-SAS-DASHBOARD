/**
 * Rutas de la aplicación.
 *
 *   /entrar                      iniciar sesión
 *   /t/:tableroId/:vista         una vista de un tablero (?mes=12&ciclo=3&esc=pes)
 *   /cuenta                      mi cuenta y contraseña
 *   /usuarios                    administración de usuarios (CIO)
 *   /historial                   historial de toda la aplicación
 */
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router';
import { useTableros } from './api/consultas';
import { Cargando } from './componentes/ui';
import { MarcoSimple, MarcoTablero, PantallaError } from './marco/Marco';
import { ultimoTablero } from './marco/tema';
import { CambiarClave } from './paginas/Cuenta';
import { Contexto } from './paginas/Contexto';
import { Cuenta } from './paginas/Cuenta';
import { Datos } from './paginas/Datos';
import { Entrar } from './paginas/Entrar';
import { HistorialGlobal, HistorialTablero } from './paginas/Historial';
import { Madurez } from './paginas/Madurez';
import { Portafolio } from './paginas/Portafolio';
import { Resumen } from './paginas/Resumen';
import { Riesgos } from './paginas/Riesgos';
import { Scorecard } from './paginas/Scorecard';
import { Usuarios } from './paginas/Usuarios';
import { useSesion } from './sesion/Sesion';

function RequiereSesion() {
  const { yo, cargando, error } = useSesion();
  const donde = useLocation();
  if (cargando) return <Cargando texto="Revisando la sesión…" />;
  if (error && !yo) return <PantallaError titulo="No se pudo conectar con la API" detalle={error.message} />;
  if (!yo) return <Navigate to="/entrar" replace state={{ volver: donde.pathname + donde.search }} />;
  if (yo.usuario.debeCambiarClave) return <CambiarClave forzado />;
  return <Outlet />;
}

function Inicio() {
  const { puede } = useSesion();
  const q = useTableros();
  if (q.isPending) return <Cargando />;
  if (q.error) return <PantallaError titulo="No se pudieron cargar los tableros" detalle={q.error.message} />;
  const ultimo = ultimoTablero();
  const id = q.data.find((t) => t.id === ultimo)?.id ?? q.data[0]?.id;
  if (!id)
    return (
      <MarcoSimple titulo="Todavía no hay tableros">
        <p>{puede('tablero:crear') ? 'Cree el primero desde Datos.' : 'Pida a un gerente o al CIO que cree el primero.'}</p>
      </MarcoSimple>
    );
  return <Navigate to={`/t/${id}/resumen`} replace />;
}

export function Aplicacion() {
  return (
    <Routes>
      <Route path="/entrar" element={<Entrar />} />
      <Route element={<RequiereSesion />}>
        <Route index element={<Inicio />} />
        <Route path="cuenta" element={<MarcoSimple titulo="Mi cuenta"><Cuenta /></MarcoSimple>} />
        <Route path="usuarios" element={<MarcoSimple titulo="Usuarios"><Usuarios /></MarcoSimple>} />
        <Route path="historial" element={<MarcoSimple titulo="Historial de la aplicación"><HistorialGlobal /></MarcoSimple>} />
        <Route path="t/:tableroId" element={<MarcoTablero />}>
          <Route index element={<Navigate to="resumen" replace />} />
          <Route path="resumen" element={<Resumen />} />
          <Route path="scorecard" element={<Scorecard />} />
          <Route path="madurez" element={<Madurez />} />
          <Route path="portafolio" element={<Portafolio />} />
          <Route path="riesgos" element={<Riesgos />} />
          <Route path="contexto" element={<Contexto />} />
          <Route path="datos" element={<Datos />} />
          <Route path="historial" element={<HistorialTablero />} />
          <Route path="*" element={<Navigate to="resumen" replace />} />
        </Route>
      </Route>
      <Route path="*" element={<PantallaError titulo="Esa página no existe" detalle="Revise la dirección o vuelva al inicio." inicio />} />
    </Routes>
  );
}
