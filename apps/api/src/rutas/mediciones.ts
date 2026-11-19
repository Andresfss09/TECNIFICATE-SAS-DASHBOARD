import { ponerRevision, revisionEsperada, type App } from '../app.js';
import { codigo, idNumerico, mes, noVacio, paramTablero, texto } from '../esquemas/comunes.js';
import { z } from '../esquemas/zod.js';
import { editarMedicion, eliminarMedicion, listarMediciones, registrarMedicion } from '../repos/edicion.js';
import { modificarTablero } from '../repos/cambios.js';
import { infoTablero } from '../repos/tableros.js';
import { autorDe, cabeceraIfMatch, conRevision, errores } from './comun.js';

const esquemaMedicion = z.object({
  id: z.number().int(),
  indicadorId: z.string(),
  mes: z.number().int(),
  valor: z.number(),
  nota: z.string(),
  registradaEn: z.string(),
});
const paramMedicion = paramTablero.extend({ medicionId: idNumerico });

export function rutasMediciones(app: App): void {
  app.get(
    '/tableros/:tableroId/mediciones',
    {
      schema: {
        tags: ['Mediciones'],
        summary: 'Mediciones registradas',
        params: paramTablero,
        querystring: z.object({ indicador: codigo.optional().describe('Solo las de este indicador, por ejemplo F1') }),
        response: { 200: z.array(esquemaMedicion), ...errores },
      },
    },
    async (req, reply) => {
      const info = await infoTablero(app.db, req.params.tableroId);
      ponerRevision(reply, info.revision);
      return listarMediciones(app.db, req.params.tableroId, req.query.indicador);
    },
  );

  app.post(
    '/tableros/:tableroId/mediciones',
    {
      schema: {
        tags: ['Mediciones'],
        summary: 'Registra una medición real',
        description: 'Si ya había una del mismo indicador en el mismo mes, la reemplaza y responde 200 con `reemplazo: true`.',
        params: paramTablero,
        headers: cabeceraIfMatch,
        body: z.object({ indicadorId: codigo, mes, valor: z.number(), nota: texto.optional() }).strict(),
        response: { 200: conRevision({ medicion: esquemaMedicion, reemplazo: z.boolean() }), 201: conRevision({ medicion: esquemaMedicion, reemplazo: z.boolean() }), ...errores },
      },
    },
    async (req, reply) => {
      const { tableroId } = req.params;
      const { valor, revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => registrarMedicion(tx, tableroId, req.body));
      ponerRevision(reply, revision);
      const medicion = (await listarMediciones(app.db, tableroId)).find((m) => m.id === valor.id)!;
      return reply.status(valor.reemplazo ? 200 : 201).send({ revision, medicion, reemplazo: valor.reemplazo });
    },
  );

  app.patch(
    '/tableros/:tableroId/mediciones/:medicionId',
    {
      schema: {
        tags: ['Mediciones'],
        summary: 'Corrige una medición',
        params: paramMedicion,
        headers: cabeceraIfMatch,
        body: noVacio(z.object({ mes, valor: z.number(), nota: texto }).partial()),
        response: { 200: conRevision({ medicion: esquemaMedicion }), ...errores },
      },
    },
    async (req, reply) => {
      const { tableroId, medicionId } = req.params;
      const { revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => editarMedicion(tx, tableroId, medicionId, req.body));
      ponerRevision(reply, revision);
      return { revision, medicion: (await listarMediciones(app.db, tableroId)).find((m) => m.id === medicionId)! };
    },
  );

  app.delete(
    '/tableros/:tableroId/mediciones/:medicionId',
    {
      schema: { tags: ['Mediciones'], summary: 'Quita una medición', params: paramMedicion, headers: cabeceraIfMatch, response: { 200: conRevision({}), ...errores } },
    },
    async (req, reply) => {
      const { tableroId, medicionId } = req.params;
      const { revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => eliminarMedicion(tx, tableroId, medicionId));
      ponerRevision(reply, revision);
      return { revision };
    },
  );
}
