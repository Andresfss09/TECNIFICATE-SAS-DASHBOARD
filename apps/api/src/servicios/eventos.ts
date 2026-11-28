/**
 * Bus ligero de eventos en tiempo real por tablero (para Server-Sent Events).
 */
export interface EventoTablero {
  tipo: 'tablero_actualizado';
  tableroId: string;
  revision: number;
  resumen: string;
  autor: string;
  ts: string;
}

type Escucha = (ev: EventoTablero) => void;
const suscriptores = new Map<string, Set<Escucha>>();

export function suscribirTablero(tableroId: string, escucha: Escucha): () => void {
  let grupo = suscriptores.get(tableroId);
  if (!grupo) {
    grupo = new Set();
    suscriptores.set(tableroId, grupo);
  }
  grupo.add(escucha);
  return () => {
    const g = suscriptores.get(tableroId);
    if (!g) return;
    g.delete(escucha);
    if (g.size === 0) suscriptores.delete(tableroId);
  };
}

export function emitirCambioTablero(ev: Omit<EventoTablero, 'tipo' | 'ts'>): void {
  const grupo = suscriptores.get(ev.tableroId);
  if (!grupo || grupo.size === 0) return;
  const payload: EventoTablero = { ...ev, tipo: 'tablero_actualizado', ts: new Date().toISOString() };
  for (const fn of grupo) {
    try {
      fn(payload);
    } catch {
      /* un cliente desconectado se limpia al cerrar el stream */
    }
  }
}
