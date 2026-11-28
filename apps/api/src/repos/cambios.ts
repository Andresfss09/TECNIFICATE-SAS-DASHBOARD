/**
 * Toda modificación de un tablero pasa por aquí: bloqueo, control de revisión,
 * el cambio en sí y su registro en el historial, en una sola transacción.
 */
import type { Consultor, Db } from '../db/cliente.js';
import { diferencias, resumir, type Cambio, type Foto } from '../auditoria/diferencias.js';
import { registrar, type Autor } from '../auditoria/registro.js';
import { ErrorApi, noEncontrado } from '../errores.js';
import { emitirCambioTablero } from '../servicios/eventos.js';
import { listarEscenarios, paraMotor } from './escenarios.js';
import { leerTablero } from './tableros.js';

/** El tablero completo y sus escenarios guardados, tal como están ahora. */
export async function fotografiar(tx: Consultor, id: string): Promise<Foto> {
  const { info, tablero, claves } = await leerTablero(tx, id);
  const escenarios = (await listarEscenarios(tx, id)).filter((e) => !e.predefinido).map(paraMotor);
  const notas = await tx.query<{ clave: string; nota: string }>(
    "select i.codigo || '/' || m.mes as clave, m.nota from medicion m join indicador i on i.id = m.indicador_id where m.tablero_id = $1 and m.nota <> ''",
    [id],
  );
  const notasMedicion = Object.fromEntries(notas.rows.map((r) => [r.clave, r.nota]));
  return { nombre: info.nombre, descripcion: info.descripcion, tablero, claves, escenarios, notasMedicion };
}

/**
 * Ejecuta un cambio sobre un tablero dentro de una transacción.
 *
 * Bloquea la fila del tablero (`for update`) para que dos cambios simultáneos no se
 * pisen, comprueba la revisión esperada si el cliente la envió (control de
 * concurrencia optimista), aplica el cambio, aumenta la revisión y anota en el
 * historial quién cambió qué. Si algo falla, no queda ni el cambio ni su registro.
 */
export async function modificarTablero<T>(
  db: Db,
  id: string,
  revisionEsperada: number | undefined,
  autor: Autor,
  cambio: (tx: Consultor) => Promise<T>,
): Promise<{ valor: T; revision: number; cambios: Cambio[] }> {
  const res = await db.transaccion(async (tx) => {
    const r = await tx.query<{ revision: number }>('select revision from tablero where id = $1 for update', [id]);
    if (!r.rows.length) throw noEncontrado('El tablero');
    const actual = r.rows[0]!.revision;
    if (revisionEsperada != null && revisionEsperada !== actual) {
      throw new ErrorApi(
        'revision',
        `Otra persona cambió el tablero mientras usted editaba (va en la revisión ${actual} y usted tenía la ${revisionEsperada}). Recargue los datos y repita el cambio.`,
      );
    }
    const antes = await fotografiar(tx, id);
    const valor = await cambio(tx);
    const despues = await fotografiar(tx, id);
    const u = await tx.query<{ revision: number }>('update tablero set revision = revision + 1, actualizado_en = now() where id = $1 returning revision', [id]);
    const revision = u.rows[0]!.revision;
    const cambios = diferencias(antes, despues);
    const resumen = resumir(autor.descripcion, cambios);
    await registrar(tx, autor, {
      tipo: 'cambio',
      tableroId: id,
      tableroNombre: despues.nombre,
      resumen,
      cambios,
      revision,
    });
    return { valor, revision, cambios, resumen };
  });
  emitirCambioTablero({ tableroId: id, revision: res.revision, resumen: res.resumen, autor: autor.nombre || 'Usuario' });
  return { valor: res.valor, revision: res.revision, cambios: res.cambios };
}
