import { exposicion, nivelRiesgo } from '@tecnificate/engine';
import { ponerRevision, revisionEsperada, type App } from '../app.js';
import { entero, idNumerico, noVacio, paramTablero, texto, textoNoVacio } from '../esquemas/comunes.js';
import { z } from '../esquemas/zod.js';
import { crearRiesgo, editarRiesgo, eliminarRiesgo, listarRiesgos, type RiesgoGuardado } from '../repos/edicion.js';
import { modificarTablero } from '../repos/cambios.js';
import { infoTablero } from '../repos/tableros.js';
import { autorDe, cabeceraIfMatch, conRevision, errores } from './comun.js';

const esquemaRiesgo = z.object({
  id: z.number().int(),
  nombre: z.string(),
  respuesta: z.string(),
  probabilidad: z.number().int(),
  impacto: z.number().int(),
  exposicion: z.number().int().describe('Probabilidad por impacto, de 1 a 9'),
  nivel: z.enum(['crit', 'mod', 'ok']).describe('Zona alta desde 6, media desde 3'),
});
const conNivel = (r: RiesgoGuardado) => ({ ...r, exposicion: exposicion(r), nivel: nivelRiesgo(exposicion(r)) });
const paramRiesgo = paramTablero.extend({ riesgoId: idNumerico });
const campos = { nombre: textoNoVacio, respuesta: texto, probabilidad: entero(1, 3), impacto: entero(1, 3) };

export function rutasRiesgos(app: App): void {
  const buscar = async (tableroId: string, id: number) => conNivel((await listarRiesgos(app.db, tableroId)).find((r) => r.id === id)!);

  app.get(
    '/tableros/:tableroId/riesgos',
    { schema: { tags: ['Riesgos'], summary: 'Riesgos del plan', params: paramTablero, response: { 200: z.array(esquemaRiesgo), ...errores } } },
    async (req, reply) => {
      ponerRevision(reply, (await infoTablero(app.db, req.params.tableroId)).revision);
      return (await listarRiesgos(app.db, req.params.tableroId)).map(conNivel);
    },
  );

  app.post(
    '/tableros/:tableroId/riesgos',
    {
      schema: {
        tags: ['Riesgos'],
        summary: 'Agrega un riesgo',
        params: paramTablero,
        headers: cabeceraIfMatch,
        body: z.object({ ...campos, respuesta: texto.optional() }).strict(),
        response: { 201: conRevision({ riesgo: esquemaRiesgo }), ...errores },
      },
    },
    async (req, reply) => {
      const { tableroId } = req.params;
      const { valor: id, revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => crearRiesgo(tx, tableroId, req.body));
      ponerRevision(reply, revision);
      return reply.status(201).send({ revision, riesgo: await buscar(tableroId, id) });
    },
  );

  app.patch(
    '/tableros/:tableroId/riesgos/:riesgoId',
    {
      schema: {
        tags: ['Riesgos'],
        summary: 'Cambia un riesgo',
        params: paramRiesgo,
        headers: cabeceraIfMatch,
        body: noVacio(z.object(campos).partial()),
        response: { 200: conRevision({ riesgo: esquemaRiesgo }), ...errores },
      },
    },
    async (req, reply) => {
      const { tableroId, riesgoId } = req.params;
      const { revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => editarRiesgo(tx, tableroId, riesgoId, req.body));
      ponerRevision(reply, revision);
      return { revision, riesgo: await buscar(tableroId, riesgoId) };
    },
  );

  app.delete(
    '/tableros/:tableroId/riesgos/:riesgoId',
    { schema: { tags: ['Riesgos'], summary: 'Quita un riesgo', params: paramRiesgo, headers: cabeceraIfMatch, response: { 200: conRevision({}), ...errores } } },
    async (req, reply) => {
      const { tableroId, riesgoId } = req.params;
      const { revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => eliminarRiesgo(tx, tableroId, riesgoId));
      ponerRevision(reply, revision);
      return { revision };
    },
  );
}
