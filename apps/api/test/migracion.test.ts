/**
 * Actualización de una base de la fase 2 (solo la migración 001, con datos) a la
 * fase 3: los datos quedan intactos y aparecen el administrador y el historial.
 */
import assert from 'node:assert/strict';
import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { construirApp } from '../src/app.js';
import type { Db } from '../src/db/cliente.js';
import { CARPETA_MIGRACIONES, migrar } from '../src/db/migrar.js';
import { insertarContenido, leerTablero } from '../src/repos/tableros.js';
import { crearAdministradorSiFalta } from '../src/seguridad/arranque.js';
import { AHORA, casoFijo, cliente, crearDbPrueba } from './ayuda.js';

let db: Db;
let carpeta: string;
before(async () => {
  db = await crearDbPrueba();
  carpeta = await mkdtemp(join(tmpdir(), 'migraciones-'));
  await copyFile(join(CARPETA_MIGRACIONES, '001_esquema_inicial.sql'), join(carpeta, '001_esquema_inicial.sql'));
});
after(async () => {
  await db.cerrar();
  await rm(carpeta, { recursive: true, force: true });
});

describe('De la fase 2 a la fase 3', () => {
  it('conserva los tableros, agrega las tablas de seguridad y la API funciona con sesión', async () => {
    /* Una base como la dejó la fase 2 */
    assert.deepEqual(await migrar(db, carpeta), ['001']);
    const original = casoFijo(6);
    const id = await db.transaccion(async (tx) => {
      const r = await tx.query<{ id: string }>(
        "insert into tablero (nombre, inicio, mes_actual, horizonte, version_formato) values ('De la fase 2', $1, $2, $3, $4) returning id",
        [original.meta.inicio, original.meta.mesActual, original.meta.horizonte, original.version],
      );
      await insertarContenido(tx, r.rows[0]!.id, original);
      return r.rows[0]!.id;
    });

    /* Arranque de la fase 3 */
    assert.deepEqual(await migrar(db), ['002', '003']);
    assert.deepEqual((await leerTablero(db, id)).tablero, original);
    const admin = await crearAdministradorSiFalta(db, { correo: 'cio@empresa.co', nombre: 'CIO', clave: 'Fase-Tres-2026' });
    assert.deepEqual(admin, { correo: 'cio@empresa.co', claveGenerada: null });
    assert.equal(await crearAdministradorSiFalta(db, { correo: 'otro@empresa.co', nombre: 'Otro' }), null, 'solo si no hay usuarios');

    const app = await construirApp({ db, ahora: () => AHORA, documentacion: false });
    try {
      const login = await app.inject({ method: 'POST', url: '/api/v1/auth/sesion', payload: { correo: 'cio@empresa.co', clave: 'Fase-Tres-2026' } });
      assert.equal(login.statusCode, 200);
      assert.equal(login.json().usuario.debeCambiarClave, false, 'con ADMIN_CLAVE no se exige cambio');
      const pedir = cliente(app, login.json().token);
      const ruta = `/api/v1/tableros/${id}`;
      assert.equal((await pedir('PATCH', `${ruta}/indicadores/F1`, { meta: 44 }, { 'if-match': '"1"' })).estado, 200);
      const h = await pedir('GET', `${ruta}/historial`);
      assert.equal(h.cuerpo.entradas.length, 1, 'el historial empieza con la actualización: lo anterior no tenía autor');
      assert.equal(h.cuerpo.entradas[0].usuario.nombre, 'CIO');
    } finally {
      await app.close();
    }
  });
});
