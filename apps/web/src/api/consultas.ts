/**
 * Datos del servidor con TanStack Query: cada consulta se guarda en caché, se
 * comparte entre las vistas y se vuelve a pedir sola. El tablero se consulta cada
 * 15 segundos, así los cambios de otras personas aparecen sin recargar la página.
 */
import { QueryClient, useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { useAvisos } from '../componentes/Avisos';
import { api, BASE, ErrorApi, pedir, tokenSesion } from './cliente';
import type { EscenarioGuardado, InfoTablero, MedicionGuardada, PaginaHistorial, Salud, TableroCompleto, Usuario, Yo } from './tipos';

export const clienteConsultas = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5_000,
      retry: (n, e) => !(e instanceof ErrorApi && e.estado >= 400 && e.estado < 500) && n < 2,
      refetchOnWindowFocus: true,
    },
  },
});

export const useSalud = () => useQuery({ queryKey: ['salud'], queryFn: () => api.get<Salud>('/salud'), staleTime: 60_000 });

/** El usuario de la sesión, o null si no hay sesión. */
export const useYo = () =>
  useQuery({
    queryKey: ['yo'],
    queryFn: async (): Promise<Yo | null> => {
      try {
        return await api.get<Yo>('/auth/yo', { sinAvisar401: true });
      } catch (e) {
        if (e instanceof ErrorApi && e.estado === 401) return null;
        throw e;
      }
    },
    staleTime: 30_000,
  });

export const useTableros = (activo = true) =>
  useQuery({ queryKey: ['tableros'], queryFn: () => api.get<InfoTablero[]>('/tableros'), enabled: activo });

export const useTablero = (id: string | undefined) =>
  useQuery({
    queryKey: ['tablero', id],
    queryFn: () => api.get<TableroCompleto>(`/tableros/${id}`),
    enabled: !!id,
    refetchInterval: 15_000,
  });

export const useEscenarios = (id: string | undefined) =>
  useQuery({ queryKey: ['escenarios', id], queryFn: () => api.get<EscenarioGuardado[]>(`/tableros/${id}/escenarios`), enabled: !!id });

export const useMediciones = (id: string | undefined) =>
  useQuery({ queryKey: ['mediciones', id], queryFn: () => api.get<MedicionGuardada[]>(`/tableros/${id}/mediciones`), enabled: !!id });

export const useUsuarios = (activo: boolean) => useQuery({ queryKey: ['usuarios'], queryFn: () => api.get<Usuario[]>('/usuarios'), enabled: activo });

export interface FiltrosHistorial {
  tableroId?: string;
  usuario?: string;
  entidad?: string;
  tipo?: 'cambio' | 'seguridad';
}

export const useHistorial = (f: FiltrosHistorial) =>
  useInfiniteQuery({
    queryKey: ['historial', f],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => {
      const q = new URLSearchParams({ limite: '25' });
      if (pageParam) q.set('antesDe', String(pageParam));
      if (f.usuario) q.set('usuario', f.usuario);
      if (f.entidad) q.set('entidad', f.entidad);
      if (f.tipo) q.set('tipo', f.tipo);
      if (f.tableroId && f.tipo !== 'seguridad') return api.get<PaginaHistorial>(`/tableros/${f.tableroId}/historial?${q}`);
      if (f.tableroId) q.set('tablero', f.tableroId);
      return api.get<PaginaHistorial>(`/historial?${q}`);
    },
    getNextPageParam: (p) => p.siguiente ?? undefined,
  });

/* ---------- Ediciones ---------- */

/** Revisiones que produjo esta pestaña: sirven para distinguir los cambios propios de los de otras personas. */
export const revisionesPropias = new Set<string>();

export interface OpcionesEdicion {
  /** Aviso al terminar bien. */
  ok?: string;
}

/**
 * Hace un cambio en un tablero con la revisión que se tiene en If-Match. Si la API
 * responde 412 (otra persona cambió algo antes), recarga y avisa. Los demás errores
 * se relanzan para que el formulario los muestre junto a cada campo.
 */
export function useEditar(tableroId: string | undefined) {
  const qc = useQueryClient();
  const avisar = useAvisos();
  return useCallback(
    async <T,>(metodo: 'POST' | 'PATCH' | 'PUT' | 'DELETE', ruta: string, cuerpo?: unknown, o: OpcionesEdicion = {}): Promise<T> => {
      const actual = qc.getQueryData<TableroCompleto>(['tablero', tableroId]);
      const recargar = () =>
        Promise.all([
          qc.invalidateQueries({ queryKey: ['tablero', tableroId] }),
          qc.invalidateQueries({ queryKey: ['escenarios', tableroId] }),
          qc.invalidateQueries({ queryKey: ['mediciones', tableroId] }),
          qc.invalidateQueries({ queryKey: ['historial'] }),
          qc.invalidateQueries({ queryKey: ['tableros'] }),
        ]);
      try {
        const r = await pedir<T & { revision?: number }>(metodo, `/tableros/${tableroId}${ruta}`, metodo === 'DELETE' ? undefined : (cuerpo ?? {}), {
          revision: actual?.info.revision,
        });
        const revision = (r.datos as { revision?: number } | null)?.revision ?? r.revision;
        if (revision != null) revisionesPropias.add(`${tableroId}:${revision}`);
        await recargar();
        if (o.ok) avisar(revision != null ? `${o.ok} · revisión ${revision}` : o.ok);
        return r.datos;
      } catch (e) {
        if (e instanceof ErrorApi && e.codigo === 'revision') {
          await recargar();
          avisar('Otra persona cambió el tablero mientras usted editaba. Ya se cargaron sus cambios: revise y repita el suyo.', 'error');
        } else if (e instanceof ErrorApi && (e.estado === 403 || e.estado === 409 || e.estado === 0)) {
          avisar(e.message, 'error');
        }
        throw e;
      }
    },
    [qc, tableroId, avisar],
  );
}

export type EstadoStream = 'conectando' | 'en_vivo' | 'reconectando';

/**
 * Suscripción SSE en tiempo real al tablero activo. Refresca al instante las consultas
 * cuando otro usuario guarda un cambio sin esperar al sondeo periódico.
 */
export function useEventosTablero(tableroId: string | undefined) {
  const qc = useQueryClient();
  const [estado, setEstado] = useState<EstadoStream>('conectando');
  const [ultimoPulso, setUltimoPulso] = useState<Date | null>(null);

  useEffect(() => {
    if (!tableroId || typeof EventSource === 'undefined') return;
    setEstado('conectando');
    const token = tokenSesion();
    const qs = token ? `?token=${encodeURIComponent(token)}` : '';
    const es = new EventSource(`${BASE}/tableros/${tableroId}/eventos${qs}`);

    let pendiente = false;
    const recargar = () => {
      pendiente = false;
      void Promise.all([
        qc.invalidateQueries({ queryKey: ['tablero', tableroId] }),
        qc.invalidateQueries({ queryKey: ['escenarios', tableroId] }),
        qc.invalidateQueries({ queryKey: ['mediciones', tableroId] }),
        qc.invalidateQueries({ queryKey: ['historial'] }),
        qc.invalidateQueries({ queryKey: ['tableros'] }),
      ]);
    };

    const marcarVivo = () => {
      setEstado('en_vivo');
      setUltimoPulso(new Date());
    };
    const alConectado = () => marcarVivo();
    const alPulso = () => marcarVivo();
    const alCambio = (ev: MessageEvent<string>) => {
      marcarVivo();
      try {
        const d = JSON.parse(ev.data) as { revision?: number };
        if (d.revision != null && revisionesPropias.has(`${tableroId}:${d.revision}`)) return;
      } catch {
        /* recargar de todas formas */
      }
      if (typeof document !== 'undefined' && document.querySelector('dialog[open]')) {
        pendiente = true;
        return;
      }
      recargar();
    };

    const observador =
      typeof MutationObserver !== 'undefined' && typeof document !== 'undefined'
        ? new MutationObserver(() => {
            if (pendiente && !document.querySelector('dialog[open]')) recargar();
          })
        : null;
    observador?.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });

    es.onopen = marcarVivo;
    es.onerror = () => setEstado('reconectando');
    es.addEventListener('conectado', alConectado);
    es.addEventListener('pulso', alPulso);
    es.addEventListener('tablero_actualizado', alCambio);

    return () => {
      observador?.disconnect();
      es.removeEventListener('conectado', alConectado);
      es.removeEventListener('pulso', alPulso);
      es.removeEventListener('tablero_actualizado', alCambio);
      es.close();
    };
  }, [tableroId, qc]);

  return { estado, ultimoPulso };
}
