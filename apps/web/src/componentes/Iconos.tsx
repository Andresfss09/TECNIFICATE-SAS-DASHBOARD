/** Íconos en SVG: se ven igual en cualquier sistema, a diferencia de los caracteres especiales. */
const base = { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export const IconoAnterior = () => <svg {...base}><path d="M10 3 5 8l5 5" /></svg>;
export const IconoSiguiente = () => <svg {...base}><path d="m6 3 5 5-5 5" /></svg>;
export const IconoReproducir = () => <svg {...base}><path d="M5 3v10l8-5z" fill="currentColor" /></svg>;
export const IconoPausa = () => <svg {...base}><path d="M5 3v10M11 3v10" strokeWidth={2.6} /></svg>;
export const IconoSol = () => <svg {...base}><circle cx="8" cy="8" r="3" /><path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M3 13l1-1M12 4l1-1" /></svg>;
export const IconoLuna = () => <svg {...base}><path d="M13 9.5A5.5 5.5 0 0 1 6.5 3a5.5 5.5 0 1 0 6.5 6.5z" /></svg>;
export const IconoAuto = () => <svg {...base}><circle cx="8" cy="8" r="6" /><path d="M8 2v12a6 6 0 0 0 0-12z" fill="currentColor" /></svg>;
