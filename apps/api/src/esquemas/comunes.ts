import { z } from './zod.js';

export const codigo = z
  .string()
  .trim()
  .min(1)
  .max(12)
  .regex(/^[A-Za-z0-9_-]+$/, 'Use solo letras, números, guion o guion bajo');
export const texto = z.string().max(2000);
export const textoNoVacio = z.string().trim().min(1, 'No puede quedar vacío').max(2000);
export const entero = (min: number, max: number) => z.number().int('Debe ser un número entero').min(min).max(max);
export const mes = entero(0, 36);
export const mesPlan = entero(1, 36);

/* Parámetros de ruta */
export const paramTablero = z.object({ tableroId: z.uuid('El id del tablero no es un UUID válido') });
export const paramCodigo = paramTablero.extend({ codigo });
export const idNumerico = z.coerce.number().int().positive();
export const paramEscenario = paramTablero.extend({ escenarioId: z.uuid('El id del escenario no es un UUID válido') });

/* Consultas de cálculo: ?mes=12&escenario=pes&ciclo=3 */
export const consultaCorte = z.object({
  mes: z.coerce.number().int().min(0).max(36).optional().describe('Mes de corte (0 a 36). Por defecto, el mes actual del plan.'),
  escenario: z.string().default('plan').describe('plan, pes, opt o el id de un escenario guardado.'),
  ciclo: z.coerce
    .number()
    .refine((v) => [1, 3, 4, 6].includes(v), 'El ciclo debe ser 1, 3, 4 o 6 meses')
    .default(1)
    .describe('Ciclo de seguimiento en meses: 1, 3, 4 o 6.'),
});

/** Al menos un campo en un PATCH. */
export const noVacio = <T extends z.ZodObject>(o: T) =>
  o.strict().refine((v) => Object.keys(v).length > 0, 'Envíe al menos un campo para cambiar');

export const respuestaError = z.object({
  error: z.object({
    codigo: z.enum(['validacion', 'no-autenticado', 'prohibido', 'no-encontrado', 'conflicto', 'revision', 'demasiados-intentos', 'interno']),
    mensaje: z.string(),
    detalles: z.array(z.object({ campo: z.string(), mensaje: z.string() })).optional(),
  }),
});
