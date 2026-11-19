/** Ventana modal con <dialog>: el navegador maneja el foco, Escape y el fondo inerte. */
import { useEffect, useId, useRef, type ReactNode } from 'react';

export function Dialogo(p: { abierto: boolean; alCerrar: () => void; titulo: string; descripcion?: ReactNode; children: ReactNode; ancho?: 'normal' | 'ancho' }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (p.abierto && !d.open) d.showModal();
    if (!p.abierto && d.open) d.close();
  }, [p.abierto]);
  return (
    <dialog
      ref={ref}
      className={`dlg ${p.ancho === 'ancho' ? 'ancho' : ''}`}
      aria-labelledby={`${id}-t`}
      onClose={p.alCerrar}
      onClick={(e) => {
        if (e.target === ref.current) p.alCerrar();
      }}
    >
      {p.abierto && (
        <div className="dlg-in">
          <div className="dlg-h">
            <h2 id={`${id}-t`}>{p.titulo}</h2>
            <button className="btn ico ghost" aria-label="Cerrar" onClick={p.alCerrar}>
              ×
            </button>
          </div>
          {p.descripcion && <p className="hint">{p.descripcion}</p>}
          {p.children}
        </div>
      )}
    </dialog>
  );
}
