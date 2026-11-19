import { ponerRevision, revisionEsperada, type App } from '../app.js';
import { codigo, mesPlan, noVacio, paramCodigo, paramTablero, texto, textoNoVacio } from '../esquemas/comunes.js';
import { esquemaIndicador } from '../esquemas/tablero.js';
import { z } from '../esquemas/zod.js';
import { noEncontrado } from '../errores.js';
import { editarIndicador } from '../repos/edicion.js';
import { modificarTablero } from '../repos/cambios.js';
import { leerTablero } from '../repos/tableros.js';
import { autorDe, cabeceraIfMatch, conRevision, errores } from './comun.js';

export const cambiosIndicador = noVacio(
  z
    .object({
      objetivo: textoNoVacio,
      indicador: textoNoVacio,
      formula: texto,
      frecuencia: texto,
      fuente: texto,
      responsable: texto,
      lineaBase: z.number().nullable().describe('null = todavía no se ha medido'),
      meta: z.number().nullable().describe('null = meta por fijar'),
      plazoMeses: mesPlan,
      iniciativa: texto,
      causa: texto,
      nota: texto.nullable(),
      metaTexto: texto.nullable(),
      simulacionBase: z.number().nullable().describe('Línea base de demostración mientras no haya medición'),
      impulsores: z
        .array(z.object({ accionId: codigo, peso: z.number().min(0).max(100) }).strict())
        .max(20)
        .describe('Reemplaza la lista completa de acciones que mueven el indicador'),
    })
    .partial(),
);

export function rutasIndicadores(app: App): void {
  app.get(
    '/tableros/:tableroId/indicadores',
    {
      schema: {
        tags: ['Indicadores'],
        summary: 'Los indicadores del BSC',
        params: paramTablero,
        querystring: z.object({ perspectiva: z.enum(['F', 'C', 'P', 'A']).optional() }),
        response: { 200: z.array(esquemaIndicador), ...errores },
      },
    },
    async (req, reply) => {
      const { info, tablero } = await leerTablero(app.db, req.params.tableroId);
      ponerRevision(reply, info.revision);
      return tablero.indicadores.filter((k) => !req.query.perspectiva || k.perspectiva === req.query.perspectiva);
    },
  );

  app.get(
    '/tableros/:tableroId/indicadores/:codigo',
    { schema: { tags: ['Indicadores'], summary: 'Un indicador', params: paramCodigo, response: { 200: esquemaIndicador, ...errores } } },
    async (req, reply) => {
      const { info, tablero } = await leerTablero(app.db, req.params.tableroId);
      const k = tablero.indicadores.find((x) => x.id === req.params.codigo);
      if (!k) throw noEncontrado(`El indicador ${req.params.codigo}`);
      ponerRevision(reply, info.revision);
      return k;
    },
  );

  app.patch(
    '/tableros/:tableroId/indicadores/:codigo',
    {
      schema: {
        tags: ['Indicadores'],
        summary: 'Cambia la línea base, la meta, el plazo, el responsable o las acciones de un indicador',
        params: paramCodigo,
        headers: cabeceraIfMatch,
        body: cambiosIndicador,
        response: { 200: conRevision({ indicador: esquemaIndicador }), ...errores },
      },
    },
    async (req, reply) => {
      const { tableroId, codigo: c } = req.params;
      const { revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => editarIndicador(tx, tableroId, c, req.body));
      ponerRevision(reply, revision);
      const indicador = (await leerTablero(app.db, tableroId)).tablero.indicadores.find((k) => k.id === c)!;
      return { revision, indicador };
    },
  );
}
