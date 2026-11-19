/** Limita `x` al intervalo [a, b]. */
export const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));

/** Promedio aritmético; 0 para una lista vacía. */
export const promedio = (a: number[]): number => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

/** Evalúa `f` en cada mes, de 0 a `horizonte`. */
export function serie<T>(horizonte: number, f: (mes: number) => T): T[] {
  const a: T[] = [];
  for (let t = 0; t <= horizonte; t++) a.push(f(t));
  return a;
}

/** Tolerancia para decidir que un avance llegó a 0 o a 1. */
export const EPS = 1e-9;

/** Copia profunda de datos planos (lo que cabe en JSON), sin depender del navegador ni de Node. */
export const copiar = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
