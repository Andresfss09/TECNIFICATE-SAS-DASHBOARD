/** Direcciones de los archivos que genera la API: informe PDF, plantilla de Excel, respaldos. */
import type { Escenario } from '@tecnificate/engine';
import { BASE, ORIGEN_API, tokenSesion } from './cliente';

export interface CorteInforme {
  mes: number;
  ciclo: number;
  escRef: string;
  /** Escenario elegido, sin ajustes. */
  base: Escenario;
  /** Escenario con los ajustes del simulador. */
  escenario: Escenario;
  exigencia?: number;
}

/**
 * Dirección del informe PDF para el corte que se está viendo, incluidos los ajustes
 * del simulador: el informe muestra lo mismo que la pantalla.
 */
export function urlInforme(tableroId: string, c: CorteInforme): string {
  const q = new URLSearchParams({ mes: String(c.mes) });
  if (c.ciclo !== 1) q.set('ciclo', String(c.ciclo));
  if (c.escRef !== 'plan') q.set('escenario', c.escRef);
  for (const k of ['ritmo', 'retraso', 'efectividad', 'sobrecosto'] as const) if (c.escenario[k] !== c.base[k]) q.set(k, String(c.escenario[k]));
  if (c.exigencia != null) q.set('exigencia', String(c.exigencia));
  const fases = [1, 2, 3, 4].filter((f) => c.escenario.fases[f] === false && c.base.fases[f] !== false);
  if (fases.length) q.set('sinFases', fases.join(','));
  const proyectos = Object.entries(c.escenario.proyectos)
    .filter(([p, v]) => v === false && c.base.proyectos[p] !== false)
    .map(([p]) => p);
  if (proyectos.length) q.set('sinProyectos', proyectos.join(','));
  return `${BASE}/tableros/${tableroId}/informe.pdf?${q}`;
}

export const urlPlantilla = (tableroId: string) => `${BASE}/tableros/${tableroId}/plantilla.xlsx`;

/** Descarga autenticada con Bearer cuando el frontend apunta a un dominio distinto (Vercel -> Render). */
export async function descargarConToken(url: string, nombre: string): Promise<void> {
  const token = tokenSesion();
  const r = await fetch(url, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
    credentials: ORIGEN_API ? 'omit' : 'same-origin',
  });
  if (!r.ok) throw new Error(`No fue posible descargar el archivo (${r.status})`);
  const blobUrl = URL.createObjectURL(await r.blob());
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(blobUrl);
}

/** Contenido de un archivo en base64, para enviarlo dentro de un cuerpo JSON. */
export function aBase64(archivo: Blob): Promise<string> {
  return new Promise((ok, mal) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).replace(/^data:[^,]*,/, ''));
    r.onerror = () => mal(r.error ?? new Error('No se pudo leer el archivo'));
    r.readAsDataURL(archivo);
  });
}
