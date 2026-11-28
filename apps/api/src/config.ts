/**
 * Configuración por variables de entorno. Ninguna es obligatoria: sin nada, la API
 * arranca con PGlite guardado en ./datos y escucha solo en esta máquina.
 */
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface Configuracion {
  /** postgres://… para un servidor PostgreSQL; pglite:carpeta o pglite:memoria para PGlite. */
  urlBaseDatos: string;
  puerto: number;
  /** 127.0.0.1 = solo esta máquina; 0.0.0.0 = toda la red (necesario dentro de Docker). */
  host: string;
  nivelRegistro: string;
  /** Crear el tablero del caso TECNIFICATE si la base no tiene ninguno. */
  sembrarSiVacia: boolean;
  documentacion: boolean;
  /** CIO que se crea si la base no tiene usuarios. Sin clave, se genera una temporal. */
  admin: { correo: string; nombre: string; clave?: string };
  /** Crear un usuario de demostración por rol (contraseña conocida: solo para clase). */
  usuariosDemo: boolean;
  /** Carpeta de la interfaz web compilada; null si no se sirve. */
  web: string | null;
  /** Orígenes permitidos para CORS (por ejemplo, frontend separado en Vercel). */
  corsOrigen: string[];
  /**
   * Si la API está detrás de un proxy (Render, Nginx…): confiar en sus cabeceras
   * X-Forwarded-* para saber la IP real de quien pide y si llegó por HTTPS.
   */
  confiarEnProxy: boolean;
}

/** apps/web/dist, visto desde apps/api/src o apps/api/dist. */
export const WEB_POR_DEFECTO = resolve(dirname(fileURLToPath(import.meta.url)), '../../web/dist');

const booleano = (v: string | undefined, defecto: boolean) => (v == null || v === '' ? defecto : /^(1|true|si|sí|yes)$/i.test(v.trim()));

/** apps/api/src o apps/api/dist → la raíz del proyecto, donde está .env.example. */
export const ENV_POR_DEFECTO = resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env');

/**
 * Carga las variables del archivo .env, si existe. Las que ya vienen del sistema
 * (por ejemplo, las que define el servicio de hospedaje) tienen prioridad.
 */
export function cargarArchivoEnv(ruta = ENV_POR_DEFECTO): boolean {
  if (!existsSync(ruta)) return false;
  process.loadEnvFile(ruta);
  return true;
}

export function leerConfiguracion(env: NodeJS.ProcessEnv = process.env): Configuracion {
  const puerto = Number(env.PORT ?? 3000);
  if (!Number.isInteger(puerto) || puerto < 0 || puerto > 65535) throw new Error(`PORT debe ser un número de 0 a 65535 (recibido "${env.PORT}").`);
  return {
    urlBaseDatos: env.DATABASE_URL?.trim() || 'pglite:./datos/pglite',
    puerto,
    host: env.HOST?.trim() || '127.0.0.1',
    nivelRegistro: env.LOG_LEVEL?.trim() || 'info',
    sembrarSiVacia: booleano(env.SEMBRAR_SI_VACIA, true),
    documentacion: booleano(env.DOCUMENTACION, true),
    admin: {
      correo: env.ADMIN_CORREO?.trim().toLowerCase() || 'cio@tecnificate.local',
      nombre: env.ADMIN_NOMBRE?.trim() || 'Administrador (CIO)',
      ...(env.ADMIN_CLAVE ? { clave: env.ADMIN_CLAVE } : {}),
    },
    usuariosDemo: booleano(env.USUARIOS_DEMO, false),
    web: env.WEB_DIR === '' ? null : env.WEB_DIR?.trim() || WEB_POR_DEFECTO,
    corsOrigen: (env.CORS_ORIGIN ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    confiarEnProxy: booleano(env.TRUST_PROXY, false),
  };
}

/** La URL sin la contraseña, para escribirla en el registro. */
export const ocultarClave = (url: string) => url.replace(/(\/\/[^:/@]+):[^@]*@/, '$1:****@');
