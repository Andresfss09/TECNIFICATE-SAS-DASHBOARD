/** Ayudas compartidas por las vistas del tablero. */
import { fecha } from '@tecnificate/engine';
import { useCallback } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { useCorte } from '../estado/corte';

/** Navega a otra vista del mismo tablero conservando el corte (mes, ciclo, escenario). */
export function useIr() {
  const { tableroId } = useParams();
  const { search } = useLocation();
  const navegar = useNavigate();
  return useCallback(
    (vista: string, extra: Record<string, string> = {}) => {
      const q = new URLSearchParams(search);
      for (const [k, v] of Object.entries(extra)) q.set(k, v);
      navegar(`/t/${tableroId}/${vista}${q.size ? `?${q}` : ''}`);
    },
    [tableroId, search, navegar],
  );
}

/** Elemento seleccionado en la dirección (?k=F1), para que un enlace abra el detalle. */
export function useSeleccion(clave: string, defecto: string): [string, (v: string) => void] {
  const { search, pathname } = useLocation();
  const navegar = useNavigate();
  const q = new URLSearchParams(search);
  const valor = q.get(clave) ?? defecto;
  const elegir = useCallback(
    (v: string) => {
      const n = new URLSearchParams(search);
      n.set(clave, v);
      navegar(`${pathname}?${n}`, { replace: true });
    },
    [clave, search, pathname, navegar],
  );
  return [valor, elegir];
}

/** Etiqueta corta de un mes del plan para los ejes: "nov 26". */
export function useEtiquetaMes() {
  const { tablero } = useCorte();
  return useCallback((m: number) => fecha(tablero.meta.inicio, m), [tablero.meta.inicio]);
}

export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Fecha y hora legibles en español de Colombia. */
export const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
