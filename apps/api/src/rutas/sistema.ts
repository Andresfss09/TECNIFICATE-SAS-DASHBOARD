import { REFERENCIA } from '@tecnificate/engine';
import { VERSION_API, type App } from '../app.js';
import { z } from '../esquemas/zod.js';

export function rutasSistema(app: App): void {
  app.get(
    '/salud',
    {
      schema: {
        tags: ['Sistema'],
        summary: 'Estado del servicio y de la base de datos',
        response: {
          200: z.object({
            estado: z.literal('ok'),
            version: z.string(),
            baseDatos: z.object({ motor: z.string(), version: z.string(), migraciones: z.array(z.string()) }),
            demo: z.boolean().describe('true si existen los usuarios de demostración (@tecnificate.demo): la pantalla de entrada los ofrece'),
          }),
        },
      },
    },
    async () => {
      const v = (await app.db.query<{ version: string }>('select version()')).rows[0]!.version;
      const m = (await app.db.query<{ version: string }>('select version from esquema_migracion order by version')).rows.map((r) => r.version);
      const demo = (await app.db.query<{ n: number }>("select count(*)::int as n from usuario where activo and correo like '%@tecnificate.demo'")).rows[0]!.n > 0;
      return { estado: 'ok' as const, version: VERSION_API, baseDatos: { motor: app.db.tipo, version: v.split(' on ')[0]!, migraciones: m }, demo };
    },
  );

  app.get(
    '/referencia',
    {
      schema: {
        tags: ['Sistema'],
        summary: 'Contenido fijo del caso',
        description: 'Mapa estratégico, enunciados del diagnóstico BSC, DOFA, Porter, cadena de valor, CEIPA y fuentes. No cambia entre tableros.',
      },
    },
    async () => REFERENCIA,
  );
}
