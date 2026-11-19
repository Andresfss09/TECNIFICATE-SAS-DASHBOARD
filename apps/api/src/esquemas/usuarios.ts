/** Esquemas de sesión, usuarios e historial. */
import { PERMISOS, type Permiso } from '../seguridad/permisos.js';
import { z } from './zod.js';

export const rol = z.enum(['cio', 'gerente', 'analista']).describe('cio, gerente o analista');
export const permiso = z.enum(Object.keys(PERMISOS) as [Permiso, ...Permiso[]]);

export const esquemaUsuario = z.object({
  id: z.uuid(),
  correo: z.string(),
  nombre: z.string(),
  rol,
  rolNombre: z.string(),
  activo: z.boolean(),
  debeCambiarClave: z.boolean().describe('true mientras tenga una contraseña temporal sin cambiar'),
  bloqueadoHasta: z.string().nullable(),
  ultimoAcceso: z.string().nullable(),
  creadoEn: z.string(),
});

export const esquemaYo = z.object({
  usuario: esquemaUsuario,
  permisos: z.array(permiso).describe('Lo que su rol le permite hacer'),
});

export const correo = z.email('El correo no tiene un formato válido').max(254);
export const nombrePersona = z.string().trim().min(1, 'No puede quedar vacío').max(120);
/** Contraseña recibida: la política (largo, letras y números…) se revisa aparte, con mensajes propios. */
export const clave = z.string().max(256);

export const paramUsuario = z.object({ usuarioId: z.uuid('El id del usuario no es un UUID válido') });

const cambio = z.object({
  entidad: z.string(),
  id: z.string(),
  etiqueta: z.string(),
  campo: z.string(),
  antes: z.unknown(),
  despues: z.unknown(),
});

export const esquemaEntrada = z.object({
  id: z.number().int(),
  ocurridoEn: z.string(),
  usuario: z.object({ id: z.string().nullable(), nombre: z.string(), rol: rol.nullable() }),
  tablero: z.object({ id: z.string(), nombre: z.string() }).nullable(),
  tipo: z.enum(['cambio', 'seguridad']),
  operacion: z.string(),
  resumen: z.string(),
  cambios: z.array(cambio),
  revision: z.number().int().nullable(),
  ip: z.string().describe('Solo visible para quien tenga el permiso seguridad:leer'),
});

export const paginaHistorial = z.object({
  entradas: z.array(esquemaEntrada),
  siguiente: z.number().int().nullable().describe('Envíelo en antesDe para pedir la página siguiente; null si no hay más'),
});

export const ENTIDADES = ['tablero', 'parametros', 'pesos', 'indicador', 'medicion', 'accion', 'proyecto', 'objetivo', 'criterio', 'evaluacion', 'riesgo', 'escenario'] as const;

export const consultaHistorial = z.object({
  limite: z.coerce.number().int().min(1).max(200).default(50).describe('Entradas por página (1 a 200)'),
  antesDe: z.coerce.number().int().positive().optional().describe('Id de la última entrada recibida'),
  usuario: z.uuid().optional().describe('Solo los cambios de esta persona'),
  entidad: z.enum(ENTIDADES).optional().describe('Solo las entradas que tocan este tipo de dato'),
});
