/**
 * La sesión en la interfaz: quién entró, con qué rol y qué puede hacer.
 *
 * `puede()` solo decide qué controles se muestran. La API vuelve a revisar el
 * permiso en cada petición, así que ocultar un botón no es la seguridad: es para no
 * ofrecerle a nadie algo que el servidor le va a negar.
 */
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, cuandoSePierdaLaSesion, ErrorApi, guardarTokenSesion } from '../api/cliente';
import { useYo } from '../api/consultas';
import type { ClavePermiso } from '../api/permisos';
import type { Yo } from '../api/tipos';

interface ContextoSesion {
  yo: Yo | null;
  cargando: boolean;
  /** Error al consultar la sesión (por ejemplo, la API está apagada). */
  error: Error | null;
  /** Mensaje para la pantalla de entrada, por ejemplo cuando la sesión venció. */
  motivo: string | null;
  puede: (p: ClavePermiso) => boolean;
  entrar: (correo: string, clave: string) => Promise<Yo>;
  salir: () => Promise<void>;
  actualizar: (yo: Yo) => void;
}

const Contexto = createContext<ContextoSesion | null>(null);

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const consulta = useYo();
  const [motivo, setMotivo] = useState<string | null>(null);

  useEffect(() => {
    cuandoSePierdaLaSesion(() => {
      const habiaSesion = !!qc.getQueryData(['yo']);
      guardarTokenSesion(null);
      if (habiaSesion) setMotivo('Su sesión venció o se cerró. Inicie sesión de nuevo.');
      qc.setQueryData(['yo'], null);
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'yo' && q.queryKey[0] !== 'salud' });
    });
  }, [qc]);

  const entrar = useCallback(
    async (correo: string, clave: string) => {
      const r = await api.post<Yo & { token?: string }>('/auth/sesion', { correo, clave }, { sinAvisar401: true });
      guardarTokenSesion(r.datos.token ?? null);
      const yo = { usuario: r.datos.usuario, permisos: r.datos.permisos };
      setMotivo(null);
      qc.setQueryData(['yo'], yo);
      return yo;
    },
    [qc],
  );

  const salir = useCallback(async () => {
    await qc.cancelQueries();
    try {
      await api.delete('/auth/sesion', { sinAvisar401: true });
    } catch (e) {
      if (!(e instanceof ErrorApi)) throw e;
    }
    guardarTokenSesion(null);
    setMotivo(null);
    qc.setQueryData(['yo'], null);
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'yo' && q.queryKey[0] !== 'salud' });
  }, [qc]);

  const yo = consulta.data ?? null;
  const valor = useMemo<ContextoSesion>(
    () => ({
      yo,
      cargando: consulta.isPending,
      error: consulta.error,
      motivo,
      puede: (p) => !!yo?.permisos.includes(p),
      entrar,
      salir,
      actualizar: (nuevo) => qc.setQueryData(['yo'], nuevo),
    }),
    [yo, consulta.isPending, consulta.error, motivo, entrar, salir, qc],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSesion(): ContextoSesion {
  const c = useContext(Contexto);
  if (!c) throw new Error('useSesion fuera de ProveedorSesion');
  return c;
}
