/** Avisos breves al pie de la pantalla (guardado, conflicto, error). */
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';

export type TipoAviso = 'ok' | 'error' | 'info';
interface Aviso {
  id: number;
  tipo: TipoAviso;
  texto: string;
  accion?: { texto: string; hacer: () => void };
}

const Contexto = createContext<(texto: string, tipo?: TipoAviso, accion?: Aviso['accion']) => void>(() => {});

export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const n = useRef(0);
  const quitar = useCallback((id: number) => setAvisos((l) => l.filter((a) => a.id !== id)), []);
  const avisar = useCallback(
    (texto: string, tipo: TipoAviso = 'ok', accion?: Aviso['accion']) => {
      const id = ++n.current;
      setAvisos((l) => [...l.slice(-2), { id, tipo, texto, accion }]);
      window.setTimeout(() => quitar(id), tipo === 'error' ? 9000 : 5000);
    },
    [quitar],
  );
  const valor = useMemo(() => avisar, [avisar]);
  return (
    <Contexto.Provider value={valor}>
      {children}
      <div className="avisos" role="status" aria-live="polite">
        {avisos.map((a) => (
          <div key={a.id} className={`aviso ${a.tipo}`}>
            <span>{a.texto}</span>
            {a.accion && (
              <button
                className="btn ghost"
                onClick={() => {
                  a.accion!.hacer();
                  quitar(a.id);
                }}
              >
                {a.accion.texto}
              </button>
            )}
            <button className="cerrar" aria-label="Cerrar aviso" onClick={() => quitar(a.id)}>
              ×
            </button>
          </div>
        ))}
      </div>
    </Contexto.Provider>
  );
}

export const useAvisos = () => useContext(Contexto);
