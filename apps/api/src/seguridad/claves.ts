/**
 * Contraseñas. Se guardan derivadas con scrypt, una función diseñada para ser
 * lenta y costosa en memoria: probar millones de contraseñas contra una base
 * robada se vuelve impráctico. Viene con Node; no hace falta ninguna librería.
 *
 * Formato guardado: scrypt$N$r$p$sal$hash (sal y hash en base64).
 */
import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from 'node:crypto';

const scrypt = (clave: string, sal: Buffer, largo: number, o: ScryptOptions) =>
  new Promise<Buffer>((ok, mal) => scryptCb(clave, sal, largo, o, (e, k) => (e ? mal(e) : ok(k))));

/** Costo 2^15 con bloques de 8: unos 32 MB y decenas de milisegundos por intento. */
const N = 2 ** 15;
const R = 8;
const P = 1;
const LARGO = 32;
const MEMORIA = 64 * 1024 * 1024;

export async function derivarClave(clave: string): Promise<string> {
  const sal = randomBytes(16);
  const hash = await scrypt(clave.normalize('NFC'), sal, LARGO, { N, r: R, p: P, maxmem: MEMORIA });
  return `scrypt$${N}$${R}$${P}$${sal.toString('base64')}$${hash.toString('base64')}`;
}

/** Compara en tiempo constante, para no revelar por la demora cuántos bytes coinciden. */
export async function verificarClave(clave: string, guardada: string): Promise<boolean> {
  const partes = guardada.split('$');
  if (partes.length !== 6 || partes[0] !== 'scrypt') return false;
  const [, n, r, p, sal, hash] = partes as [string, string, string, string, string, string];
  const esperado = Buffer.from(hash, 'base64');
  const calculado = await scrypt(clave.normalize('NFC'), Buffer.from(sal, 'base64'), esperado.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: MEMORIA,
  });
  return calculado.length === esperado.length && timingSafeEqual(calculado, esperado);
}

/**
 * Hash de una contraseña que nadie tiene. Cuando el correo no existe se verifica
 * contra este, para que la respuesta tarde lo mismo y no delate qué correos existen.
 */
let hashSenuelo: Promise<string> | null = null;
export const senuelo = () => (hashSenuelo ??= derivarClave(randomBytes(24).toString('base64')));

const COMUNES = new Set([
  '1234567890', '12345678910', '0123456789', 'qwertyuiop', 'contraseña', 'contrasena', 'contraseña1', 'password', 'password1',
  'password123', 'administrador', 'admin12345', 'tecnificate', 'tecnificate1', 'tecnificate123', 'colombia123', 'girardot123',
]);

/** Problemas de una contraseña nueva; lista vacía si sirve. */
export function problemasClave(clave: string, correo?: string): string[] {
  const p: string[] = [];
  if (clave.length < 10) p.push('Debe tener al menos 10 caracteres.');
  if (clave.length > 128) p.push('No puede pasar de 128 caracteres.');
  if (!/\p{L}/u.test(clave) || !/\d/.test(clave)) p.push('Debe combinar letras y números.');
  if (COMUNES.has(clave.toLowerCase())) p.push('Es una contraseña demasiado común.');
  const local = correo?.split('@')[0]?.toLowerCase();
  if (local && local.length >= 4 && clave.toLowerCase().includes(local)) p.push('No puede contener su correo.');
  return p;
}

/** Contraseña temporal legible: 4 grupos de 4, sin caracteres que se confundan (0/O, 1/l). */
export function claveTemporal(): string {
  const letras = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = randomBytes(16);
  const s = Array.from(b, (x) => letras[x % letras.length]).join('');
  /* Garantiza letras y números */
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}-${s.slice(12, 15)}7`;
}
