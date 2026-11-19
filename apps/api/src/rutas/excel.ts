/**
 * Excel: descargar la plantilla e importar mediciones y avances.
 *
 * El archivo viaja dentro de un cuerpo JSON (en base64), no como formulario: así la
 * API sigue aceptando solo JSON, que es parte de su defensa contra peticiones
 * enviadas desde otros sitios.
 */
import { revisionEsperada, ponerRevision, type App } from '../app.js';
import { paramTablero } from '../esquemas/comunes.js';
import { z } from '../esquemas/zod.js';
import { invalido } from '../errores.js';
import { modificarTablero } from '../repos/cambios.js';
import { editarAccion, listarMediciones, registrarMedicion } from '../repos/edicion.js';
import { leerTablero } from '../repos/tableros.js';
import { fechaHora } from '../reportes/modelo.js';
import { crearPlantilla, leerLibro, MIME_XLSX } from '../servicios/excel.js';
import { autorDe, cabeceraIfMatch, errores } from './comun.js';

const nombreArchivo = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 50) || 'tablero';

const filaError = z.object({ hoja: z.string(), fila: z.number().int(), columna: z.string(), mensaje: z.string() });
const respuestaImportacion = z.object({
  aplicado: z.boolean().describe('true si se guardaron los cambios'),
  revision: z.number().int().describe('Revisión del tablero después de la importación (o la actual, si no se aplicó)'),
  resumen: z.object({
    medicionesNuevas: z.number().int(),
    medicionesActualizadas: z.number().int(),
    accionesActualizadas: z.number().int(),
    sinCambio: z.number().int(),
    errores: z.number().int(),
    avisos: z.number().int(),
  }),
  mediciones: z.array(
    z.object({
      fila: z.number().int(),
      indicadorId: z.string(),
      mes: z.number().int(),
      valor: z.number(),
      nota: z.string(),
      tipo: z.enum(['nueva', 'actualiza', 'igual']),
      antes: z.object({ valor: z.number(), nota: z.string() }).nullable(),
    }),
  ),
  acciones: z.array(z.object({ fila: z.number().int(), codigo: z.string(), avanceReal: z.number(), antes: z.number().nullable(), tipo: z.enum(['actualiza', 'igual']) })),
  errores: z.array(filaError),
  avisos: z.array(filaError),
});

export function rutasExcel(app: App): void {
  app.get(
    '/tableros/:tableroId/plantilla.xlsx',
    {
      schema: {
        tags: ['Excel'],
        summary: 'Plantilla de Excel para registrar mediciones y avances',
        description:
          'Libro con instrucciones, la hoja Mediciones (con lista desplegable de indicadores y las mediciones actuales), la hoja Acciones (con el avance real actual) y una hoja de referencia con los indicadores.',
        params: paramTablero,
        response: { 200: z.any().describe('Archivo .xlsx'), ...errores },
      },
    },
    async (req, reply) => {
      const { info, tablero } = await leerTablero(app.db, req.params.tableroId);
      const mediciones = await listarMediciones(app.db, info.id);
      const libro = await crearPlantilla({ nombre: info.nombre, revision: info.revision, tablero, mediciones, generado: fechaHora(app.ahora()) });
      ponerRevision(reply, info.revision);
      return reply.type(MIME_XLSX).header('content-disposition', `attachment; filename="plantilla-${nombreArchivo(info.nombre)}.xlsx"`).send(libro);
    },
  );

  app.post(
    '/tableros/:tableroId/importar-excel',
    {
      schema: {
        tags: ['Excel'],
        summary: 'Importa mediciones y avances desde un libro de Excel',
        description:
          'Primero se envía con `confirmar: false` para ver qué va a cambiar y qué filas tienen errores, sin guardar nada. ' +
          'Con `confirmar: true` aplica todo en una sola transacción, siempre que no haya errores; si hay alguno no guarda nada y responde 400 con cada fila. ' +
          'Queda una sola entrada en el historial con todos los cambios. Las mediciones existentes que no estén en el archivo no se borran.',
        params: paramTablero,
        headers: cabeceraIfMatch,
        body: z
          .object({
            archivo: z
              .string()
              .min(10, 'El archivo está vacío')
              .max(2_000_000, 'El archivo pasa de 1,5 MB')
              .regex(/^[A-Za-z0-9+/=\s]+$/, 'El archivo debe ir en base64')
              .describe('El .xlsx en base64'),
            confirmar: z.boolean().default(false),
          })
          .strict(),
        response: { 200: respuestaImportacion, ...errores },
      },
    },
    async (req, reply) => {
      const tableroId = req.params.tableroId;
      const { info, tablero } = await leerTablero(app.db, tableroId);
      const lectura = await leerLibro(Buffer.from(req.body.archivo, 'base64'), tablero, await listarMediciones(app.db, tableroId));
      const nuevas = lectura.mediciones.filter((m) => m.tipo === 'nueva');
      const actualizadas = lectura.mediciones.filter((m) => m.tipo === 'actualiza');
      const acciones = lectura.acciones.filter((a) => a.tipo === 'actualiza');
      const resumen = {
        medicionesNuevas: nuevas.length,
        medicionesActualizadas: actualizadas.length,
        accionesActualizadas: acciones.length,
        sinCambio: lectura.mediciones.length + lectura.acciones.length - nuevas.length - actualizadas.length - acciones.length,
        errores: lectura.errores.length,
        avisos: lectura.avisos.length,
      };
      const respuesta = (aplicado: boolean, revision: number) => ({ aplicado, revision, resumen, ...lectura });

      if (!req.body.confirmar) {
        ponerRevision(reply, info.revision);
        return respuesta(false, info.revision);
      }
      if (lectura.errores.length) {
        throw invalido(
          `El archivo tiene ${lectura.errores.length === 1 ? 'un error' : `${lectura.errores.length} errores`}: no se guardó nada. Corríjalos y vuelva a subirlo.`,
          lectura.errores.slice(0, 100).map((e) => ({ campo: `${e.hoja}!${e.columna}${e.fila}`, mensaje: e.mensaje })),
        );
      }
      if (!nuevas.length && !actualizadas.length && !acciones.length) {
        ponerRevision(reply, info.revision);
        return respuesta(false, info.revision);
      }
      const { revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), async (tx) => {
        for (const m of [...nuevas, ...actualizadas]) await registrarMedicion(tx, tableroId, { indicadorId: m.indicadorId, mes: m.mes, valor: m.valor, nota: m.nota });
        for (const a of acciones) await editarAccion(tx, tableroId, a.codigo, { avanceReal: a.avanceReal });
      });
      ponerRevision(reply, revision);
      return respuesta(true, revision);
    },
  );
}
