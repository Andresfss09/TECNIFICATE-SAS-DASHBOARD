/**
 * Límite de intentos fallidos de inicio de sesión por dirección IP.
 *
 * Complementa el bloqueo por cuenta: el bloqueo frena a quien prueba muchas
 * contraseñas contra un correo; este límite frena a quien prueba pocas contraseñas
 * contra muchos correos desde el mismo lugar. Vive en memoria: con varias copias
 * de la API cada una lleva su propia cuenta, suficiente para este alcance.
 */
export class LimiteIntentos {
  private readonly fallos = new Map<string, number[]>();

  constructor(
    readonly maximo = 20,
    readonly ventanaMs = 15 * 60_000,
  ) {}

  private vigentes(clave: string, ahora: number): number[] {
    const l = (this.fallos.get(clave) ?? []).filter((t) => t > ahora - this.ventanaMs);
    if (l.length) this.fallos.set(clave, l);
    else this.fallos.delete(clave);
    return l;
  }

  /** Segundos que faltan para poder intentar de nuevo, o 0 si puede intentar ya. */
  espera(clave: string, ahora: Date): number {
    const l = this.vigentes(clave, ahora.getTime());
    if (l.length < this.maximo) return 0;
    return (l[l.length - this.maximo]! + this.ventanaMs - ahora.getTime()) / 1000;
  }

  fallo(clave: string, ahora: Date): void {
    const l = this.vigentes(clave, ahora.getTime());
    l.push(ahora.getTime());
    this.fallos.set(clave, l);
    /* Evita que el mapa crezca sin fin si llegan muchas IP distintas */
    if (this.fallos.size > 10_000) this.fallos.delete(this.fallos.keys().next().value!);
  }
}
