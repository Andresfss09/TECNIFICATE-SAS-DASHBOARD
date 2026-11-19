/**
 * Tareas de mantenimiento de la base de datos, para usar sin levantar la API.
 *
 *   npm run db:migrar     aplica las migraciones pendientes
 *   npm run db:sembrar    crea el tablero del caso TECNIFICATE si no hay ninguno
 *   npm run db:demo       crea un usuario de demostración por rol (CIO, gerente, analista)
 */
import { cargarArchivoEnv, leerConfiguracion, ocultarClave } from './config.js';
import { conectar } from './db/cliente.js';
import { migrar } from './db/migrar.js';
import { sembrarSiVacia } from './sembrar.js';
import { CLAVE_DEMO, crearUsuariosDemo, USUARIOS_DEMO } from './seguridad/arranque.js';

const tarea = process.argv[2];
cargarArchivoEnv();
const cfg = leerConfiguracion();
const db = await conectar(cfg.urlBaseDatos);
try {
  console.log(`Base de datos: ${ocultarClave(cfg.urlBaseDatos)} (${db.tipo})`);
  const aplicadas = await migrar(db);
  console.log(aplicadas.length ? `Migraciones aplicadas: ${aplicadas.join(', ')}` : 'El esquema ya estaba al día.');
  if (tarea === 'sembrar') {
    const id = await sembrarSiVacia(db);
    console.log(id ? `Se creó el tablero del caso TECNIFICATE: ${id}` : 'La base ya tiene tableros: no se sembró nada.');
  } else if (tarea === 'demo') {
    const id = await sembrarSiVacia(db);
    if (id) console.log(`Se creó el tablero del caso TECNIFICATE: ${id}`);
    const creados = await crearUsuariosDemo(db);
    console.log(creados.length ? `Usuarios de demostración creados: ${creados.length}` : 'Los usuarios de demostración ya existían.');
    for (const u of USUARIOS_DEMO) console.log(`  ${u.rol.padEnd(9)} ${u.correo}`);
    console.log(`  Contraseña de los tres: ${CLAVE_DEMO}  (solo para presentar el proyecto)`);
  } else if (tarea !== 'migrar') {
    console.error(`Tarea desconocida: "${tarea}". Use migrar, sembrar o demo.`);
    process.exitCode = 1;
  }
} finally {
  await db.cerrar();
}
