/** Piezas compartidas por las rutas. */
import type { FastifyRequest } from 'fastify';
import type { Autor } from '../auditoria/registro.js';
import { respuestaError } from '../esquemas/comunes.js';
import { z } from '../esquemas/zod.js';

/** Respuestas de error documentadas en OpenAPI. */
export const errores = {
  400: respuestaError.describe('Datos no válidos'),
  401: respuestaError.describe('Falta iniciar sesión, o la sesión venció'),
  403: respuestaError.describe('Su rol no permite esta operación'),
  404: respuestaError.describe('No existe'),
  409: respuestaError.describe('Conflicto con los datos guardados'),
  412: respuestaError.describe('El tablero cambió: la revisión de If-Match ya no es la actual'),
};

export const cabeceraIfMatch = z.object({
  'if-match': z.string().optional().describe('Revisión del tablero que el cliente tiene, por ejemplo "7". Si no coincide, responde 412.'),
});

/** Envoltura de las respuestas de cambio: la nueva revisión y lo que cambió. */
export const conRevision = <T extends z.ZodRawShape>(forma: T) => z.object({ revision: z.number().int(), ...forma });

/** Quién hace la petición, para el historial. */
export function autorDe(req: FastifyRequest): Autor {
  const u = req.sesion?.usuario;
  return {
    id: u?.id ?? null,
    nombre: u?.nombre ?? '',
    rol: u?.rol ?? null,
    ip: req.ip,
    operacion: `${req.method} ${(req.routeOptions.url ?? req.url).replace(/^\/api\/v1/, '')}`,
    descripcion: (req.routeOptions.schema as { summary?: string } | undefined)?.summary ?? 'Cambio',
  };
}
