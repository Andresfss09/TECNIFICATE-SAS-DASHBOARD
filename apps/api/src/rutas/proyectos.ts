import { cassidy } from '@tecnificate/engine';
import { ponerRevision, revisionEsperada, type App } from '../app.js';
import { entero, mesPlan, noVacio, paramCodigo, paramTablero, texto, textoNoVacio } from '../esquemas/comunes.js';
import { esquemaObjetivo, esquemaProyecto } from '../esquemas/tablero.js';
import { z } from '../esquemas/zod.js';
import { noEncontrado } from '../errores.js';
import { editarObjetivo, editarProyecto } from '../repos/edicion.js';
import { modificarTablero } from '../repos/cambios.js';
import { leerTablero } from '../repos/tableros.js';
import { autorDe, cabeceraIfMatch, conRevision, errores } from './comun.js';

const esquemaCassidy = z.array(z.object({ id: z.string(), corto: z.string(), puntaje: z.number() }));
const paramObjetivo = paramTablero.extend({ numero: z.coerce.number().int().min(1).describe('Número del objetivo, desde 1') });

export function rutasProyectos(app: App): void {
  app.get(
    '/tableros/:tableroId/proyectos',
    {
      schema: {
        tags: ['Portafolio'],
        summary: 'Los proyectos del PETI con su priorización Cassidy',
        params: paramTablero,
        response: { 200: z.object({ proyectos: z.array(esquemaProyecto), objetivos: z.array(esquemaObjetivo), cassidy: esquemaCassidy }), ...errores },
      },
    },
    async (req, reply) => {
      const { info, tablero } = await leerTablero(app.db, req.params.tableroId);
      ponerRevision(reply, info.revision);
      return {
        proyectos: tablero.proyectos,
        objetivos: tablero.objetivos,
        cassidy: cassidy(tablero).map((x) => ({ id: x.proyecto.id, corto: x.proyecto.corto, puntaje: x.puntaje })),
      };
    },
  );

  app.patch(
    '/tableros/:tableroId/proyectos/:codigo',
    {
      schema: {
        tags: ['Portafolio'],
        summary: 'Cambia costo, beneficio, cronograma o impactos de un proyecto',
        params: paramCodigo,
        headers: cabeceraIfMatch,
        body: noVacio(
          z
            .object({
              nombre: textoNoVacio,
              corto: textoNoVacio,
              costo: z.number().min(0).max(1e9),
              beneficio: z.number().min(0).max(1e9),
              inicio: mesPlan,
              fin: mesPlan,
              descripcion: texto,
              impactos: z.array(entero(0, 10)).max(20).describe('Un impacto por objetivo estratégico, en orden'),
            })
            .partial(),
        ),
        response: { 200: conRevision({ proyecto: esquemaProyecto }), ...errores },
      },
    },
    async (req, reply) => {
      const { tableroId, codigo: c } = req.params;
      const { revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => editarProyecto(tx, tableroId, c, req.body));
      ponerRevision(reply, revision);
      return { revision, proyecto: (await leerTablero(app.db, tableroId)).tablero.proyectos.find((p) => p.id === c)! };
    },
  );

  app.patch(
    '/tableros/:tableroId/objetivos/:numero',
    {
      schema: {
        tags: ['Portafolio'],
        summary: 'Cambia el peso de un objetivo estratégico en el método Cassidy',
        description: 'La respuesta trae la nueva priorización, para ver si el orden de los proyectos se sostiene.',
        params: paramObjetivo,
        headers: cabeceraIfMatch,
        body: noVacio(z.object({ nombre: textoNoVacio, corto: textoNoVacio, peso: entero(1, 10) }).partial()),
        response: { 200: conRevision({ objetivo: esquemaObjetivo, cassidy: esquemaCassidy }), ...errores },
      },
    },
    async (req, reply) => {
      const { tableroId, numero } = req.params;
      const { revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => editarObjetivo(tx, tableroId, numero - 1, req.body));
      ponerRevision(reply, revision);
      const { tablero } = await leerTablero(app.db, tableroId);
      const objetivo = tablero.objetivos[numero - 1];
      if (!objetivo) throw noEncontrado(`El objetivo estratégico ${numero}`);
      return { revision, objetivo, cassidy: cassidy(tablero).map((x) => ({ id: x.proyecto.id, corto: x.proyecto.corto, puntaje: x.puntaje })) };
    },
  );
}
