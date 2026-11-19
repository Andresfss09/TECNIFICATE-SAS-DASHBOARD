/** Tema claro, oscuro o el del sistema. Se recuerda en este navegador. */
export type Tema = 'auto' | 'light' | 'dark';
const CLAVE = 'tablero-tema';

export function temaGuardado(): Tema {
  try {
    const t = localStorage.getItem(CLAVE);
    return t === 'light' || t === 'dark' ? t : 'auto';
  } catch {
    return 'auto';
  }
}

export function aplicarTema(t: Tema): void {
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
  try {
    localStorage.setItem(CLAVE, t);
  } catch {
    /* sin almacenamiento: el tema dura hasta recargar */
  }
}

export const siguienteTema = (t: Tema): Tema => (t === 'auto' ? 'dark' : t === 'dark' ? 'light' : 'auto');
export const NOMBRE_TEMA: Record<Tema, string> = { auto: 'Tema del sistema', dark: 'Tema oscuro', light: 'Tema claro' };

/** Último tablero abierto, para volver a él al entrar. */
const CLAVE_TABLERO = 'tablero-ultimo';
export const ultimoTablero = () => {
  try {
    return localStorage.getItem(CLAVE_TABLERO);
  } catch {
    return null;
  }
};
export const recordarTablero = (id: string) => {
  try {
    localStorage.setItem(CLAVE_TABLERO, id);
  } catch {
    /* nada */
  }
};
