/**
 * Cliente HTTP de la API.
 *
 * - La sesión viaja en la cookie httpOnly: este código nunca ve ni guarda el token.
 * - Las ediciones envían la revisión que se tiene en If-Match. Si otra persona cambió
 *   el tablero, la API responde 412 y la interfaz recarga antes de seguir.
 * - Todos los errores llegan como `ErrorApi`, con el código y el mensaje de la API.
 */
export const ORIGEN_API = ((import.meta.env?.VITE_API_URL as string | undefined) ?? '')
  .trim()
  .replace(/\/api\/v1\/?$/i, '')
  .replace(/\/$/, '');
export const BASE = `${ORIGEN_API}/api/v1`;
const CLAVE_TOKEN = 'tecnificate.cio.token';

export function tokenSesion(): string | null {
  if (!ORIGEN_API) return null;
  try {
    return sessionStorage.getItem(CLAVE_TOKEN);
  } catch {
    return null;
  }
}

export function guardarTokenSesion(token: string | null): void {
  if (!ORIGEN_API) return;
  try {
    if (token) sessionStorage.setItem(CLAVE_TOKEN, token);
    else sessionStorage.removeItem(CLAVE_TOKEN);
  } catch {
    /* entorno sin almacenamiento */
  }
}

export interface DetalleError {
  campo: string;
  mensaje: string;
}

export type CodigoError =
  | 'validacion'
  | 'no-autenticado'
  | 'prohibido'
  | 'no-encontrado'
  | 'conflicto'
  | 'revision'
  | 'demasiados-intentos'
  | 'interno'
  | 'red';

export class ErrorApi extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: CodigoError,
    mensaje: string,
    readonly detalles: DetalleError[] = [],
  ) {
    super(mensaje);
  }

  /** Mensajes de un campo (y de sus elementos), para mostrarlos junto a él en un formulario. */
  delCampo(campo: string): string | undefined {
    const m = this.detalles.filter((d) => d.campo === campo || d.campo.startsWith(`${campo}.`) || d.campo.startsWith(`${campo}[`)).map((d) => d.mensaje);
    return m.length ? m.join(' ') : undefined;
  }
}

export interface Respuesta<T> {
  datos: T;
  /** Revisión del tablero que trae la cabecera ETag, si la trae. */
  revision?: number;
}

type Escucha = (e: ErrorApi) => void;
let alPerderSesion: Escucha = () => {};
/** Lo que hay que hacer cuando una petición responde 401 (la sesión venció o se cerró). */
export const cuandoSePierdaLaSesion = (f: Escucha) => {
  alPerderSesion = f;
};

/** Convierte el cuerpo de error de la API ({ error: { codigo, mensaje, detalles } }) en un ErrorApi. */
export function errorDesdeRespuesta(estado: number, cuerpo: unknown): ErrorApi {
  const e = (cuerpo as { error?: { codigo?: CodigoError; mensaje?: string; detalles?: DetalleError[] } } | null)?.error;
  if (e?.mensaje) return new ErrorApi(estado, e.codigo ?? 'interno', e.mensaje, e.detalles ?? []);
  return new ErrorApi(estado, estado >= 500 ? 'interno' : 'validacion', `El servidor respondió ${estado}.`);
}

export const revisionDeEtag = (etag: string | null): number | undefined => {
  const m = etag ? /^(?:W\/)?"?(\d+)"?$/.exec(etag.trim()) : null;
  return m ? Number(m[1]) : undefined;
};

export interface OpcionesPedido {
  /** Revisión que se tiene del tablero; se envía en If-Match. */
  revision?: number;
  /** No avisar a la sesión si responde 401 (para el inicio de sesión). */
  sinAvisar401?: boolean;
  senal?: AbortSignal;
}

export async function pedir<T>(metodo: string, ruta: string, cuerpo?: unknown, o: OpcionesPedido = {}): Promise<Respuesta<T>> {
  const cabeceras: Record<string, string> = { accept: 'application/json' };
  const token = tokenSesion();
  if (token) cabeceras.authorization = `Bearer ${token}`;
  if (cuerpo !== undefined) cabeceras['content-type'] = 'application/json';
  if (o.revision !== undefined) cabeceras['if-match'] = `"${o.revision}"`;
  let r: Response;
  try {
    r = await fetch(BASE + ruta, {
      method: metodo,
      headers: cabeceras,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      credentials: ORIGEN_API ? 'omit' : 'same-origin',
      signal: o.senal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ErrorApi(0, 'red', 'No hay conexión con el servidor. Revise que la API esté encendida.');
  }
  const texto = await r.text();
  let datos: unknown = null;
  if (texto && (r.headers.get('content-type') ?? '').includes('json')) {
    try {
      datos = JSON.parse(texto);
    } catch {
      datos = null;
    }
  }
  if (!r.ok) {
    const e = errorDesdeRespuesta(r.status, datos);
    if (r.status === 401 && !o.sinAvisar401) alPerderSesion(e);
    throw e;
  }
  return { datos: (datos ?? texto) as T, revision: revisionDeEtag(r.headers.get('etag')) };
}

export const api = {
  get: <T>(ruta: string, o?: OpcionesPedido) => pedir<T>('GET', ruta, undefined, o).then((r) => r.datos),
  post: <T>(ruta: string, cuerpo?: unknown, o?: OpcionesPedido) => pedir<T>('POST', ruta, cuerpo ?? {}, o),
  patch: <T>(ruta: string, cuerpo: unknown, o?: OpcionesPedido) => pedir<T>('PATCH', ruta, cuerpo, o),
  put: <T>(ruta: string, cuerpo: unknown, o?: OpcionesPedido) => pedir<T>('PUT', ruta, cuerpo, o),
  delete: <T>(ruta: string, o?: OpcionesPedido) => pedir<T>('DELETE', ruta, undefined, o),
};
