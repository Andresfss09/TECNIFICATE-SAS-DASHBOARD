/**
 * Punto de entrada: lee la configuración, conecta la base, aplica las migraciones,
 * siembra el caso si la base está vacía y levanta la API.
 *
 *   npm run dev      (desarrollo, se reinicia al guardar)
 *   npm start        (producción, desde dist/)
 */
import { construirApp } from './app.js';
import { cargarArchivoEnv, leerConfiguracion, ocultarClave } from './config.js';
import { conectar, pgliteSinCrear } from './db/cliente.js';
import { migrar } from './db/migrar.js';
import { sembrarSiVacia } from './sembrar.js';
import { sembrarSgiaSiVacio } from './repos/sgia.js';
import { CLAVE_DEMO, crearAdministradorSiFalta, crearUsuariosDemo } from './seguridad/arranque.js';
import { detenerSimuladorSgia, iniciarSimuladorSgia } from './servicios/sgiaSimulador.js';

async function principal(): Promise<void> {
  const conEnv = cargarArchivoEnv();
  const cfg = leerConfiguracion();
  /* En Render (que define RENDER=true) el plan gratuito tiene 512 MB y el disco se borra
     al reiniciar: la base tiene que venir creada desde la compilación. Si no, crearla
     aquí agota la memoria y el servicio se reinicia sin cesar; esto deja la causa escrita
     en el registro antes de que pase. */
  if (process.env.RENDER === 'true' && pgliteSinCrear(cfg.urlBaseDatos)) {
    console.error(
      'La base PGlite no existe y crearla ahora pide unos 900 MB de memoria: en el plan gratuito de Render (512 MB) ' +
        'el servicio se detendrá. Use como Build Command: npm ci --include=dev && npm run build && npm run db:demo',
    );
  }
  let avisar = (m: string) => console.warn(m);
  const db = await conectar(cfg.urlBaseDatos, { alPerderConexion: (e) => avisar(`PostgreSQL cerró una conexión (${e.message}); se abrirá otra cuando haga falta.`) });
  const app = await construirApp({
    db,
    registro: { level: cfg.nivelRegistro },
    documentacion: cfg.documentacion,
    web: cfg.web,
    corsOrigen: cfg.corsOrigen,
    confiarEnProxy: cfg.confiarEnProxy,
  });
  if (conEnv) app.log.info('Variables leídas del archivo .env');
  avisar = (m) => app.log.warn(m);
  app.log.info(`Base de datos: ${ocultarClave(cfg.urlBaseDatos)} (${db.tipo})`);
  const aplicadas = await migrar(db);
  if (aplicadas.length) app.log.info(`Migraciones aplicadas: ${aplicadas.join(', ')}`);
  if (cfg.sembrarSiVacia) {
    const id = await sembrarSiVacia(db);
    if (id) app.log.info(`Base vacía: se creó el tablero del caso TECNIFICATE (${id})`);
  }
  await sembrarSgiaSiVacio(db);
  iniciarSimuladorSgia(db, 5000);
  /* Primero los de demostración: si existen, el CIO de demostración es el administrador */
  if (cfg.usuariosDemo) {
    const demo = await crearUsuariosDemo(db);
    if (demo.length) app.log.warn(`Usuarios de demostración creados (${demo.join(', ')}), contraseña ${CLAVE_DEMO}. No use USUARIOS_DEMO en producción.`);
  }
  const admin = await crearAdministradorSiFalta(db, cfg.admin);
  if (admin?.claveGenerada) {
    app.log.warn(
      `No había usuarios: se creó el CIO ${admin.correo} con la contraseña temporal ${admin.claveGenerada} . ` +
        'Se muestra solo esta vez; al entrar, el sistema pedirá cambiarla.',
    );
  } else if (admin) {
    app.log.info(`No había usuarios: se creó el CIO ${admin.correo} con la contraseña de ADMIN_CLAVE.`);
  }

  let cerrando = false;
  const cerrar = async (senal: string) => {
    if (cerrando) return;
    cerrando = true;
    app.log.info(`${senal} recibida: cerrando`);
    detenerSimuladorSgia();
    await app.close();
    await db.cerrar();
    process.exit(0);
  };
  process.on('SIGINT', () => void cerrar('SIGINT'));
  process.on('SIGTERM', () => void cerrar('SIGTERM'));

  await app.listen({ port: cfg.puerto, host: cfg.host });
  const base = `http://${cfg.host === '0.0.0.0' ? 'localhost' : cfg.host}:${cfg.puerto}`;
  if (app.hasRoute({ method: 'GET', url: '/api' })) app.log.info(`Tablero: ${base}/`);
  else app.log.info('La interfaz web no está compilada (npm run build): solo responde la API.');
  if (cfg.documentacion) app.log.info(`Documentación: ${base}/docs`);
}

principal().catch((e) => {
  console.error('No se pudo iniciar la API:', e instanceof Error ? e.message : e);
  process.exit(1);
});
