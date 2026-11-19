/**
 * Formularios: enviar, mostrar el error de cada campo que devuelve la API y
 * bloquear el botón mientras se guarda.
 */
import { cloneElement, isValidElement, useId, useState, type FormEvent, type ReactElement, type ReactNode } from 'react';
import { ErrorApi } from '../api/cliente';

export function useEnvio() {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const enviar = (f: () => Promise<unknown>, alTerminar?: () => void) => async (e?: FormEvent) => {
    e?.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      await f();
      alTerminar?.();
    } catch (x) {
      setError(x instanceof ErrorApi ? x : new ErrorApi(0, 'interno', (x as Error).message));
    } finally {
      setEnviando(false);
    }
  };
  return { enviando, error, enviar, limpiar: () => setError(null) };
}

/** Mensaje general del error, salvo cuando ya se muestra junto a cada campo. */
export function ErrorFormulario({ error, campos = [] }: { error: ErrorApi | null; campos?: string[] }) {
  if (!error) return null;
  const sueltos = error.detalles.filter((d) => !campos.some((c) => d.campo === c || d.campo.startsWith(`${c}.`) || d.campo.startsWith(`${c}[`)));
  return (
    <div className="err" role="alert">
      <b>{error.message}</b>
      {sueltos.length > 0 && (
        <ul>
          {sueltos.map((d, i) => (
            <li key={i}>
              {d.campo}: {d.mensaje}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Un campo con su etiqueta, su ayuda y su error. La etiqueta queda asociada al control
 * (for/id) y la ayuda y el error se leen como descripción (aria-describedby), así un
 * lector de pantalla anuncia "Meta, campo de número, Vacío si está por fijar".
 */
export function Campo(p: { etiqueta: string; ayuda?: ReactNode; error?: string; children: ReactNode; ancho?: boolean }) {
  const id = useId();
  const describe = [p.ayuda ? `${id}-a` : '', p.error ? `${id}-e` : ''].filter(Boolean).join(' ') || undefined;
  const control = isValidElement(p.children)
    ? cloneElement(p.children as ReactElement<Record<string, unknown>>, { id, 'aria-describedby': describe, 'aria-invalid': p.error ? true : undefined })
    : p.children;
  return (
    <div className={`campo ${p.ancho ? 'ancho' : ''} ${p.error ? 'con-error' : ''}`}>
      <label htmlFor={id}>{p.etiqueta}</label>
      {p.ayuda && <small id={`${id}-a`}>{p.ayuda}</small>}
      {control}
      {p.error && (
        <em id={`${id}-e`} role="alert">
          {p.error}
        </em>
      )}
    </div>
  );
}

/** Número que puede quedar vacío (null). */
export function EntradaNumero(p: {
  valor: number | null;
  alCambiar: (v: number | null) => void;
  min?: number;
  max?: number;
  paso?: number;
  vacio?: boolean;
  nombre?: string;
  deshabilitado?: boolean;
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
}) {
  return (
    <input
      id={p.id}
      aria-describedby={p['aria-describedby']}
      aria-invalid={p['aria-invalid']}
      disabled={p.deshabilitado}
      className="inp"
      type="number"
      inputMode="decimal"
      name={p.nombre}
      value={p.valor ?? ''}
      min={p.min}
      max={p.max}
      step={p.paso ?? 'any'}
      required={!p.vacio}
      onChange={(e) => p.alCambiar(e.target.value === '' ? null : Number(e.target.value))}
    />
  );
}

export function Pie({ enviando, texto, alCancelar, peligro }: { enviando: boolean; texto: string; alCancelar: () => void; peligro?: boolean }) {
  return (
    <div className="dlg-pie">
      <button type="button" className="btn ghost" onClick={alCancelar}>
        Cancelar
      </button>
      <button type="submit" className={`btn ${peligro ? 'peligro' : 'pri'}`} disabled={enviando}>
        {enviando ? 'Guardando…' : texto}
      </button>
    </div>
  );
}

/** Solo los campos que cambiaron, para enviar un PATCH limpio. */
export function cambiados<T extends object>(antes: T, despues: T): Partial<T> {
  const r: Partial<T> = {};
  for (const k of Object.keys(despues) as (keyof T)[]) if (JSON.stringify(antes[k]) !== JSON.stringify(despues[k])) r[k] = despues[k];
  return r;
}
