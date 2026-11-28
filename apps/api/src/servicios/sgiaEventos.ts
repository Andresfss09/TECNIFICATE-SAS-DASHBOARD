/**
 * Bus de eventos en tiempo real para telemetría de sistemas de IA, decisiones SGIA,
 * escaneos PII, bitácora SHA-256 y cambios en el Evaluador IA.
 */
export type TipoEventoSgia =
  | 'telemetria'
  | 'sistema'
  | 'decision'
  | 'datos'
  | 'evaluador'
  | 'bitacora'
  | 'alerta';

export interface MensajeSgia {
  tipo: TipoEventoSgia;
  datos: unknown;
}

type EscuchaSgia = (msg: MensajeSgia) => void;
const escuchas = new Set<EscuchaSgia>();

export function suscribirSgia(fn: EscuchaSgia): () => void {
  escuchas.add(fn);
  return () => {
    escuchas.delete(fn);
  };
}

export function emitirEventoSgia(tipo: TipoEventoSgia, datos: unknown): void {
  if (escuchas.size === 0) return;
  for (const fn of escuchas) {
    try {
      fn({ tipo, datos });
    } catch {
      /* el cierre del socket limpia la suscripción */
    }
  }
}

export function totalClientesSgia(): number {
  return escuchas.size;
}
