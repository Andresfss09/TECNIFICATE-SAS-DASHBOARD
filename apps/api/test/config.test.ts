import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cargarArchivoEnv, ENV_POR_DEFECTO, leerConfiguracion, ocultarClave, WEB_POR_DEFECTO } from '../src/config.js';
import { conectar, pgliteSinCrear } from '../src/db/cliente.js';
import { rutaCampo } from '../src/app.js';

describe('Configuración', () => {
  it('sin variables arranca con PGlite en ./datos, solo en esta máquina', () => {
    assert.deepEqual(leerConfiguracion({}), {
      urlBaseDatos: 'pglite:./datos/pglite',
      puerto: 3000,
      host: '127.0.0.1',
      nivelRegistro: 'info',
      sembrarSiVacia: true,
      documentacion: true,
      admin: { correo: 'cio@tecnificate.local', nombre: 'Administrador (CIO)' },
      usuariosDemo: false,
      web: WEB_POR_DEFECTO,
      corsOrigen: [],
      confiarEnProxy: false,
    });
  });

  it('CORS_ORIGIN: acepta lista separada por comas y comodín', () => {
    assert.deepEqual(leerConfiguracion({ CORS_ORIGIN: 'https://a.vercel.app, https://b.vercel.app' }).corsOrigen, ['https://a.vercel.app', 'https://b.vercel.app']);
    assert.deepEqual(leerConfiguracion({ CORS_ORIGIN: '*' }).corsOrigen, ['*']);
  });

  it('TRUST_PROXY: confiar o no en el proxy', () => {
    assert.equal(leerConfiguracion({ TRUST_PROXY: 'true' }).confiarEnProxy, true);
    assert.equal(leerConfiguracion({ TRUST_PROXY: '1' }).confiarEnProxy, true);
    assert.equal(leerConfiguracion({ TRUST_PROXY: 'no' }).confiarEnProxy, false);
    assert.equal(leerConfiguracion({ TRUST_PROXY: '' }).confiarEnProxy, false);
  });

  it('lee el archivo .env de la raíz sin reemplazar lo que ya define el sistema', () => {
    assert.equal(ENV_POR_DEFECTO, join(import.meta.dirname, '../../../.env'));
    const dir = mkdtempSync(join(tmpdir(), 'env-'));
    const ruta = join(dir, '.env');
    assert.equal(cargarArchivoEnv(ruta), false);
    writeFileSync(ruta, 'PRUEBA_ENV_ARCHIVO=del-archivo\nPRUEBA_ENV_SISTEMA=del-archivo\n');
    process.env.PRUEBA_ENV_SISTEMA = 'del-sistema';
    try {
      assert.equal(cargarArchivoEnv(ruta), true);
      assert.equal(process.env.PRUEBA_ENV_ARCHIVO, 'del-archivo');
      assert.equal(process.env.PRUEBA_ENV_SISTEMA, 'del-sistema');
    } finally {
      delete process.env.PRUEBA_ENV_ARCHIVO;
      delete process.env.PRUEBA_ENV_SISTEMA;
    }
  });

  it('lee el administrador inicial y los usuarios de demostración', () => {
    const c = leerConfiguracion({ ADMIN_CORREO: ' Jefe@Empresa.CO ', ADMIN_NOMBRE: 'Jefa de TI', ADMIN_CLAVE: 'Una-Clave-2026', USUARIOS_DEMO: 'sí' });
    assert.deepEqual(c.admin, { correo: 'jefe@empresa.co', nombre: 'Jefa de TI', clave: 'Una-Clave-2026' });
    assert.equal(c.usuariosDemo, true);
  });

  it('lee las variables y valida el puerto', () => {
    const c = leerConfiguracion({ DATABASE_URL: 'postgres://u:p@db:5432/t', PORT: '8080', HOST: '0.0.0.0', SEMBRAR_SI_VACIA: 'no', DOCUMENTACION: 'false' });
    assert.deepEqual([c.urlBaseDatos, c.puerto, c.host, c.sembrarSiVacia, c.documentacion], ['postgres://u:p@db:5432/t', 8080, '0.0.0.0', false, false]);
    assert.throws(() => leerConfiguracion({ PORT: 'abc' }), /PORT debe ser un número/);
    assert.throws(() => leerConfiguracion({ PORT: '70000' }), /PORT/);
  });

  it('no escribe la contraseña de la base en el registro', () => {
    assert.equal(ocultarClave('postgres://tablero:Sup3rS3creta@db:5432/tablero'), 'postgres://tablero:****@db:5432/tablero');
    assert.equal(ocultarClave('pglite:./datos/pglite'), 'pglite:./datos/pglite');
  });

  it('PGlite usa 16 MB de búfer compartido, para caber en un servidor de 512 MB', async () => {
    const db = await conectar('pglite:memoria');
    try {
      assert.equal((await db.query<{ shared_buffers: string }>('show shared_buffers')).rows[0]!.shared_buffers, '16MB');
    } finally {
      await db.cerrar();
    }
  });

  it('sabe si una base PGlite ya está creada (crearla pide mucha más memoria que abrirla)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'pg-'));
    assert.equal(pgliteSinCrear(`pglite:${dir}`), true);
    assert.equal(pgliteSinCrear('pglite:memoria'), true);
    assert.equal(pgliteSinCrear('postgres://u:p@db:5432/t'), false);
    const db = await conectar(`pglite:${dir}`);
    await db.cerrar();
    assert.equal(pgliteSinCrear(`pglite:${dir}`), false);
  });

  it('una URL de base de datos desconocida da un error claro', async () => {
    await assert.rejects(() => conectar('mysql://x'), /debe empezar por postgres:\/\/ o pglite:/);
  });

  it('la ruta de un campo se escribe como en JavaScript', () => {
    assert.equal(rutaCampo('/impulsores/1/accionId'), 'impulsores[1].accionId');
    assert.equal(rutaCampo('/'), '');
    assert.equal(rutaCampo('/meta'), 'meta');
  });
});
