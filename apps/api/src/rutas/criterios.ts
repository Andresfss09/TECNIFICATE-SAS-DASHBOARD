import { ponerRevision, revisionEsperada, type App } from '../app.js';
import { codigo, entero, noVacio, paramCodigo, paramTablero, texto, textoNoVacio } from '../esquemas/comunes.js';
import { esquemaCriterio } from '../esquemas/tablero.js';
import { z } from '../esquemas/zod.js';
import { editarCriterio } from '../repos/edicion.js';
import { modificarTablero } from '../repos/cambios.js';
import { leerTablero } from '../repos/tableros.js';
import { autorDe, cabeceraIfMatch, conRevision, errores } from './comun.js';

export function rutasCriterios(app: App): void {
  app.get(
    '/tableros/:tableroId/criterios',
    { schema: { tags: ['Madurez'], summary: 'Los criterios del modelo de madurez', params: paramTablero, response: { 200: z.array(esquemaCriterio), ...errores } } },
    async (req, reply) => {
      const { info, tablero } = await leerTablero(app.db, req.params.tableroId);
      ponerRevision(reply, info.revision);
      return tablero.criterios;
    },
  );

  app.patch(
    '/tableros/:tableroId/criterios/:codigo',
    {
      schema: {
        tags: ['Madurez'],
        summary: 'Cambia el nivel, la meta, el riesgo o las acciones de un criterio',
        description: 'Cambiar `accionesIds` marca el vínculo como supuesto del tablero, salvo que se envíe `vinculoSupuesto`.',
        params: paramCodigo,
        headers: cabeceraIfMatch,
        body: noVacio(
          z
            .object({
              nombre: textoNoVacio,
              nivelActual: z.number().min(0).max(5),
              nivelMeta: z.number().min(0).max(5),
              riesgo: entero(1, 3),
              principioIso: z.enum(['RES', 'EST', 'ADQ', 'REN', 'CON', 'HUM']),
              accionesIds: z.array(codigo).max(20),
              vinculoSupuesto: z.boolean(),
              evidencia: texto,
            })
            .partial(),
        ),
        response: { 200: conRevision({ criterio: esquemaCriterio }), ...errores },
      },
    },
    async (req, reply) => {
      const { tableroId, codigo: c } = req.params;
      const { revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => editarCriterio(tx, tableroId, c, req.body));
      ponerRevision(reply, revision);
      return { revision, criterio: (await leerTablero(app.db, tableroId)).tablero.criterios.find((x) => x.id === c)! };
    },
  );
}
