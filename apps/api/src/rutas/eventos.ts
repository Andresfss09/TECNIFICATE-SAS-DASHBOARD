/** Canal Server-Sent Events (SSE) para sincronizar cambios del tablero en vivo entre usuarios. */
import type { App } from '../app.js';
import { paramTablero } from '../esquemas/comunes.js';
import { z } from '../esquemas/zod.js';
import { infoTablero } from '../repos/tableros.js';
import { suscribirTablero } from '../servicios/eventos.js';
import { errores } from './comun.js';

export function rutasEventos(app: App): void {
  app.get(
    '/tableros/:tableroId/eventos',
    {
      schema: {
        tags: ['Cálculos'],
        summary: 'Flujo SSE en tiempo real del tablero',
        description:
          'Con cabecera `Accept: text/event-stream` mantiene abierto un canal Server-Sent Events que notifica modificaciones guardadas y emite un pulso cada 5 segundos. Sin esa cabecera devuelve el estado instantáneo de sincronización.',
        params: paramTablero,
        response: {
          200: z.object({ tableroId: z.string(), revision: z.number().int(), ts: z.string() }),
          401: errores[401],
          403: errores[403],
          404: errores[404],
        },
      },
    },
    async (req, reply) => {
      const info = await infoTablero(app.db, req.params.tableroId);
      const accept = String(req.headers.accept ?? '');
      if (!accept.includes('text/event-stream')) {
        return { tableroId: info.id, revision: info.revision, ts: new Date().toISOString() };
      }

      reply.hijack();
      const raw = reply.raw;
      const headers: Record<string, string> = {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      };
      const allowOrigin = reply.getHeader('access-control-allow-origin');
      if (allowOrigin) {
        headers['Access-Control-Allow-Origin'] = String(allowOrigin);
        headers.Vary = 'Origin';
      }
      raw.writeHead(200, headers);

      const enviar = (nombre: string, datos: unknown) => {
        if (!raw.writableEnded) raw.write(`event: ${nombre}\ndata: ${JSON.stringify(datos)}\n\n`);
      };

      enviar('conectado', { tableroId: info.id, revision: info.revision, ts: new Date().toISOString() });
      const quitar = suscribirTablero(info.id, (ev) => enviar('tablero_actualizado', ev));
      const pulso = setInterval(() => enviar('pulso', { tableroId: info.id, ts: new Date().toISOString() }), 5000);
      pulso.unref?.();

      const limpiar = () => {
        clearInterval(pulso);
        quitar();
      };
      req.raw.on('close', limpiar);
      req.raw.on('error', limpiar);
    },
  );
}
