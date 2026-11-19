/** Lo que responde la API. Los tipos del tablero vienen del motor, que es el mismo en los dos lados. */
import type { ClavePermiso } from './permisos';
import type { Escenario, Tablero } from '@tecnificate/engine';

export type Rol = 'cio' | 'gerente' | 'analista';

export interface Usuario {
  id: string;
  correo: string;
  nombre: string;
  rol: Rol;
  rolNombre: string;
  activo: boolean;
  debeCambiarClave: boolean;
  bloqueadoHasta: string | null;
  ultimoAcceso: string | null;
  creadoEn: string;
}

export interface Yo {
  usuario: Usuario;
  permisos: ClavePermiso[];
}

export interface InfoTablero {
  id: string;
  nombre: string;
  descripcion: string;
  revision: number;
  creadoEn: string;
  actualizadoEn: string;
}

export interface TableroCompleto {
  info: InfoTablero;
  tablero: Tablero;
  /** Ids en la base de mediciones, evaluaciones y riesgos, en el mismo orden que en el tablero. */
  claves: { mediciones: number[]; evaluaciones: number[]; riesgos: number[] };
}

export interface EscenarioGuardado extends Escenario {
  predefinido: boolean;
  creadoEn?: string;
  actualizadoEn?: string;
}

export interface MedicionGuardada {
  id: number;
  indicadorId: string;
  mes: number;
  valor: number;
  nota: string;
  registradaEn: string;
}

export interface CambioHistorial {
  entidad: string;
  id: string;
  etiqueta: string;
  campo: string;
  antes: unknown;
  despues: unknown;
}

export interface EntradaHistorial {
  id: number;
  ocurridoEn: string;
  usuario: { id: string | null; nombre: string; rol: Rol | null };
  tablero: { id: string; nombre: string } | null;
  tipo: 'cambio' | 'seguridad';
  operacion: string;
  resumen: string;
  cambios: CambioHistorial[];
  revision: number | null;
  ip: string;
}

export interface PaginaHistorial {
  entradas: EntradaHistorial[];
  siguiente: number | null;
}

export interface Salud {
  estado: 'ok';
  version: string;
  demo: boolean;
}
