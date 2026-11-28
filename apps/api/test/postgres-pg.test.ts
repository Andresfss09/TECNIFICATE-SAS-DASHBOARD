/**
 * El mismo código por el driver de producción.
 *
 * En producción la API habla con PostgreSQL por la red usando `pg`. Aquí se levanta
 * un servidor PostgreSQL de prueba (PGlite detrás de un socket TCP) y se repiten las
 * operaciones clave por ese camino: migraciones, ida y vuelta, restricciones,
 * transacciones, concurrencia y cálculos.
 *
 * Límite: ese servidor atiende una conexión a la vez, así que el pool es de 1. Para
 * probar con varias conexiones reales, defina PRUEBAS_DATABASE_URL con un servidor
 * PostgreSQL: estas pruebas (y todas las de la API) correrán contra él.
 */
import assert from 'node:assert/strict';
import net from 'node:net';
import { after, before, describe, it } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { CASO_BASE } from '@tecnificate/engine';
import { crearDbPostgres } from '../src/db/cliente.js';
import { leerTablero } from '../src/repos/tableros.js';
import { entorno, type Entorno } from './ayuda.js';

let pglite: PGlite;
let servidor: PGLiteSocketServer;
let E: Entorno;
let url: string;

/* Con PRUEBAS_DATABASE_URL, estas pruebas usan ese servidor y no el de PGlite */
const externo = !!process.env.PRUEBAS_DATABASE_URL;

before(async () => {
  if (externo) {
    E = await entorno();
    return;
  }
  pglite = await PGlite.create();
  /* Dos conexiones: el pool abre la nueva antes de que la vieja termine de cerrarse */
  servidor = new PGLiteSocketServer({ db: pglite, host: '127.0.0.1', port: 0, maxConnections: 2 });
  await servidor.start();
  url = `postgres://postgres:postgres@${servidor.getServerConn()}/postgres`;
  E = await entorno(crearDbPostgres(url, { max: 1 }));
});
after(async () => {
  await E.cerrar();
  if (externo) return;
  await servidor.stop();
  await pglite.close();
});

describe('Driver pg contra un servidor PostgreSQL por TCP', () => {
  it('la API informa que usa PostgreSQL por red', async () => {
    const r = await E.pedir('GET', '/api/v1/salud');
    assert.equal(r.cuerpo.baseDatos.motor, 'postgres');
    assert.deepEqual(r.cuerpo.baseDatos.migraciones, ['001', '002', '003']);
  });

  it('el caso base va y vuelve idéntico, con montos numeric convertidos a número', async () => {
    const { id } = await E.nuevoTablero();
    const { tablero } = await leerTablero(E.db, id);
    assert.deepEqual(tablero, CASO_BASE);
    assert.equal(typeof tablero.proyectos[0]!.beneficio, 'number');
  });

  it('las restricciones se traducen igual', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await E.pedir('PATCH', `${ruta}/acciones/I-05`, { inicio: 9 });
    assert.equal(r.estado, 400);
    assert.deepEqual(r.cuerpo.error.detalles, [{ campo: 'fin', mensaje: 'La acción no puede terminar antes de empezar.' }]);
    assert.equal((await E.pedir('DELETE', `${ruta}/acciones/I-04`)).estado, 409);
    await E.pedir('POST', `${ruta}/escenarios`, { nombre: 'A' });
    assert.equal((await E.pedir('POST', `${ruta}/escenarios`, { nombre: 'A' })).estado, 409);
  });

  it('una transacción que falla se deshace completa', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await E.pedir('PATCH', `${ruta}/indicadores/C3`, { meta: 4, impulsores: [{ accionId: 'I-01', peso: 1 }, { accionId: 'I-01', peso: 2 }] });
    assert.equal(r.estado, 409);
    const c3 = (await E.pedir('GET', `${ruta}/indicadores/C3`)).cuerpo;
    assert.equal(c3.meta, 5);
    assert.deepEqual(c3.impulsores, []);
    assert.equal((await E.pedir('GET', ruta)).etag, '"1"');
  });

  it('If-Match y peticiones simultáneas', async () => {
    const { ruta } = await E.nuevoTablero();
    const r = await Promise.all(Array.from({ length: 6 }, (_, i) => E.pedir('PATCH', `${ruta}/indicadores/C1`, { meta: 10 + i }, { 'if-match': '"1"' })));
    assert.deepEqual(r.map((x) => x.estado).sort(), [200, 412, 412, 412, 412, 412]);
    const m = await Promise.all(Array.from({ length: 8 }, (_, i) => E.pedir('POST', `${ruta}/mediciones`, { indicadorId: 'F1', mes: i + 1, valor: 80 - i })));
    assert.ok(m.every((x) => x.estado === 201));
    assert.equal((await E.pedir('GET', ruta)).etag, '"10"');
  });

  it('importar, editar y calcular de punta a punta', async () => {
    const im = await E.pedir('POST', '/api/v1/tableros/importar', { nombre: 'Por red', datos: CASO_BASE });
    assert.equal(im.estado, 201);
    const ruta = `/api/v1/tableros/${im.cuerpo.info.id}`;
    await E.pedir('POST', `${ruta}/evaluaciones`, { mes: 6 });
    await E.pedir('POST', `${ruta}/mediciones`, { indicadorId: 'C1', mes: 6, valor: 15 });
    const c = (await E.pedir('GET', `${ruta}/corte?mes=6`)).cuerpo;
    assert.equal(c.resumen.bsc.real, true);
    assert.equal(c.indicadores.find((k: { id: string }) => k.id === 'C1').valor, 15);
  });
});

/**
 * Un proxy TCP entre la API y PostgreSQL para cortar las conexiones a voluntad, como
 * cuando el servidor se reinicia, un administrador las termina o se cae la red.
 */
async function proxyCortable(destino: URL) {
  const sockets = new Set<net.Socket>();
  const proxy = net.createServer((entrada) => {
    const salida = net.connect(Number(destino.port || 5432), destino.hostname);
    for (const s of [entrada, salida]) {
      sockets.add(s);
      s.on('error', () => {});
      s.on('close', () => {
        entrada.destroy();
        salida.destroy();
        sockets.delete(s);
      });
    }
    entrada.pipe(salida).pipe(entrada);
  });
  await new Promise<void>((listo) => proxy.listen(0, '127.0.0.1', listo));
  const u = new URL(destino);
  u.hostname = '127.0.0.1';
  u.port = String((proxy.address() as net.AddressInfo).port);
  return {
    url: u.toString(),
    cortar: () => sockets.forEach((s) => s.destroy()),
    cerrar: () => new Promise<void>((listo) => (sockets.forEach((s) => s.destroy()), proxy.close(() => listo()))),
  };
}

async function esperar(condicion: () => boolean, ms = 5000) {
  const fin = Date.now() + ms;
  while (!condicion()) {
    if (Date.now() > fin) throw new Error('No ocurrió a tiempo');
    await new Promise((r) => setTimeout(r, 20));
  }
}

describe('Conexiones que se pierden', () => {
  it('si PostgreSQL cierra una conexión, la API avisa, no se detiene y abre otra', async () => {
    /* Sin servidor externo, uno propio: el de arriba atiende una conexión a la vez */
    const propio = externo ? null : await PGlite.create();
    const srv = propio ? new PGLiteSocketServer({ db: propio, host: '127.0.0.1', port: 0, maxConnections: 2 }) : null;
    await srv?.start();
    const destino = new URL(srv ? `postgres://postgres:postgres@${srv.getServerConn()}/postgres` : process.env.PRUEBAS_DATABASE_URL!);
    const red = await proxyCortable(destino);
    const perdidas: Error[] = [];
    const db = crearDbPostgres(red.url, { max: 1, alPerderConexion: (e) => perdidas.push(e) });
    try {
      /* Una conexión libre en el pool */
      assert.equal((await db.query<{ n: number }>('select 1 as n')).rows[0]!.n, 1);
      red.cortar();
      await esperar(() => perdidas.length > 0);
      assert.equal((await db.query<{ n: number }>('select 2 as n')).rows[0]!.n, 2);

      /* Una conexión en uso, en medio de una transacción */
      await assert.rejects(
        db.transaccion(async (tx) => {
          await tx.query('select 3');
          red.cortar();
          await tx.query('select 4');
        }),
      );
      assert.equal((await db.query<{ n: number }>('select 5 as n')).rows[0]!.n, 5);
    } finally {
      await db.cerrar();
      await red.cerrar();
      await srv?.stop();
      await propio?.close();
    }
  });
});
