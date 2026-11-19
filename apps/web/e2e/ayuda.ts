/** Ayudas para las pruebas en el navegador: arrancar todo, entrar con un rol y vigilar errores. */
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { arrancarServidor, type Servidor } from './servidor';

export const CLAVE_DEMO = 'Tablero-Demo-2026';
export type RolDemo = 'cio' | 'gerente' | 'analista';

export interface Escenario {
  srv: Servidor;
  navegador: Browser;
  /** Errores y advertencias de JavaScript en la consola (incluye violaciones de la política de contenido). */
  errores: string[];
  pagina(opciones?: Parameters<Browser['newContext']>[0]): Promise<Page>;
  cerrar(): Promise<void>;
}

export async function preparar(): Promise<Escenario> {
  const srv = await arrancarServidor();
  const navegador = await chromium.launch();
  const errores: string[] = [];
  const contextos: BrowserContext[] = [];
  return {
    srv,
    navegador,
    errores,
    async pagina(opciones = {}) {
      const ctx = await navegador.newContext({ baseURL: srv.url, viewport: { width: 1360, height: 900 }, locale: 'es-CO', ...opciones });
      contextos.push(ctx);
      const p = await ctx.newPage();
      p.on('console', (m) => {
        /* Las respuestas 4xx de la API son parte de las pruebas (401, 403, 412…): la interfaz las maneja */
        if ((m.type() === 'error' || m.type() === 'warning') && !/Failed to load resource: the server responded with a status of 4\d\d/.test(m.text())) {
          errores.push(`${p.url()} ${m.type()}: ${m.text()}`);
        }
      });
      p.on('pageerror', (e) => errores.push(`${p.url()} pageerror: ${e.message}`));
      p.on('dialog', (d) => void d.accept());
      return p;
    },
    async cerrar() {
      for (const c of contextos) await c.close();
      await navegador.close();
      await srv.cerrar();
    },
  };
}

/** Entra con el usuario de demostración de un rol y espera el resumen. */
export async function entrarComo(p: Page, rol: RolDemo): Promise<void> {
  await p.goto('/entrar');
  await p.getByLabel('Correo').fill(`${rol}@tecnificate.demo`);
  await p.getByLabel('Contraseña').fill(CLAVE_DEMO);
  await p.getByRole('button', { name: 'Entrar', exact: true }).click();
  await p.getByRole('heading', { name: 'Resumen para la dirección' }).waitFor();
}

/** Abre una pestaña del tablero por su nombre. */
export async function abrir(p: Page, pestana: string, titulo: string): Promise<void> {
  await p.getByRole('navigation', { name: 'Secciones del tablero' }).getByRole('link', { name: pestana, exact: true }).click();
  await p.getByRole('heading', { name: titulo, level: 1 }).waitFor();
}

/** Espera un aviso con ese texto. */
export const aviso = (p: Page, texto: string | RegExp) => p.locator('.aviso').filter({ hasText: texto }).first().waitFor({ timeout: 10_000 });

/** Llama a la API como un usuario (para preparar datos sin pasar por la interfaz). */
export async function apiComo(srv: Servidor, correo: string, clave: string) {
  const r = await fetch(`${srv.url}/api/v1/auth/sesion`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ correo, clave }) });
  const { token } = (await r.json()) as { token: string };
  return async <T = unknown>(metodo: string, ruta: string, cuerpo?: unknown): Promise<{ estado: number; datos: T }> => {
    const x = await fetch(`${srv.url}/api/v1${ruta}`, {
      method: metodo,
      headers: { authorization: `Bearer ${token}`, ...(cuerpo === undefined ? {} : { 'content-type': 'application/json' }) },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
    return { estado: x.status, datos: (x.headers.get('content-type')?.includes('json') ? await x.json() : null) as T };
  };
}
