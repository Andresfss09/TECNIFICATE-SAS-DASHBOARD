# Tablero de gobierno de TI · TECNIFICATE S.A.S.

Aplicación web para el CIO de TECNIFICATE S.A.S.: Balanced Scorecard de TI, madurez
digital, portafolio del PETI y riesgos, con simulación por períodos y escenarios,
usuarios por rol, historial de cambios, informe en PDF e importación desde Excel.

Proyecto de Gobierno y Servicios de TI, Universidad Santiago de Cali, 2026B.
Versión 1.0.1. El [documento final](docs/documento-final.md) resume el proyecto y
trae el guion de sustentación.

## Estado

| Fase | Contenido | Estado |
| --- | --- | --- |
| 1 | Motor de cálculo en TypeScript, con pruebas y paridad con el tablero HTML | Lista |
| 2 | Base de datos PostgreSQL y API REST | Lista |
| 3 | Usuarios, roles e historial de cambios | Lista |
| 4 | Interfaz web conectada a la API | Lista |
| 5 | Informe en PDF, importación desde Excel y documentación final | Lista |
| 6 | Unificación corporativa: Evaluador IA (OCDE · USC) + Consola SGIA en vivo + esquema `sgia` | Lista |

## Requisitos

- Node.js 22, 24 o 26. Compruébelo con `node -v`.
- npm, que viene con Node.

No hace falta instalar PostgreSQL: en desarrollo la API usa PGlite, que es PostgreSQL
corriendo dentro de Node.

## Cómo empezar

```bash
npm install        # instala las dependencias (una sola vez)
npm run db:demo    # crea el tablero del caso y un usuario de demostración por rol
npm run dev        # levanta la API (puerto 3000) y la interfaz (puerto 5173)
```

Abra <http://localhost:5173>: la pantalla de entrada ofrece los tres roles con un clic.
La documentación interactiva de la API está en <http://127.0.0.1:3000/docs>.

![Resumen para la dirección](docs/capturas/02-resumen-pesimista-mes-12.png)

| Correo | Rol | Contraseña |
| --- | --- | --- |
| `cio@tecnificate.demo` | CIO: gobierna y administra los accesos | `Tablero-Demo-2026` |
| `gerente@tecnificate.demo` | Gerente: gestiona el plan | `Tablero-Demo-2026` |
| `analista@tecnificate.demo` | Analista: registra el seguimiento | `Tablero-Demo-2026` |

Los usuarios de demostración son para clase. Sin ellos, el primer arranque crea un CIO
(`cio@tecnificate.local`) y escribe en la terminal una contraseña temporal que hay que
cambiar al entrar; con `ADMIN_CORREO` y `ADMIN_CLAVE` se elige el correo y la contraseña.

El [manual de usuario](docs/manual-de-usuario.md) explica qué hace cada rol.

Otros comandos:

```bash
npm test           # las 348 pruebas del motor, la API y la interfaz
npm run e2e        # las 31 pruebas en un navegador real (antes: npx playwright install chromium)
npm run build      # compila el motor, la API y la interfaz
npm start          # la versión compilada: interfaz y API en http://127.0.0.1:3000
npm run demo       # muestra el motor en la terminal, sin servidor
docker compose up --build   # la aplicación más PostgreSQL 17, como en producción
```

## Publicar en internet

Para que otra persona abra el tablero con un enlace, sin instalar nada, se puede
publicar gratis en [Render](https://render.com) desde este repositorio de GitHub. En
Render: **New → Web Service**, elija el repositorio y use estos valores:

| Campo | Valor |
| --- | --- |
| Language | Node |
| Branch | `main` |
| Build Command | `npm ci --include=dev && npm run build && npm run db:demo` |
| Start Command | `cd apps/api && node dist/servidor.js` |
| Instance Type | Free |
| Health Check Path (en *Advanced*) | `/api/v1/salud` |

Y estas variables de entorno (*Environment Variables*):

| Variable | Valor | Para qué |
| --- | --- | --- |
| `HOST` | `0.0.0.0` | Recibir las visitas que llegan de afuera |
| `TRUST_PROXY` | `true` | Render recibe el HTTPS y reenvía; así la API conoce la IP real y la cookie de sesión va marcada Secure |
| `USUARIOS_DEMO` | `true` | Los tres usuarios de demostración, con entrada de un clic |

Las dos órdenes están pensadas para los 512 MB del plan gratuito. Crear una base PGlite
pide unos 900 MB por un momento, así que `npm run db:demo` la crea durante la
compilación, que en Render tiene más memoria; al arrancar solo se abre (unos 200 MB). Y
arrancar con `node` en vez de `npm start` ahorra unos 100 MB de los procesos de npm. Si
la base no viene creada, el registro de Render lo dice antes de que el servicio se
quede sin memoria.

Render asigna el puerto (`PORT`) solo y toma la versión de Node (22) del archivo
`.nvmrc`. Con el plan gratuito, el servicio se duerme tras
15 minutos sin visitas y tarda cerca de un minuto en despertar. Su disco no es
permanente: cada vez que despierta vuelve a empezar con el caso base y los usuarios de
demostración, así que cualquier cambio de prueba se borra solo. Para guardar datos de
verdad hace falta un PostgreSQL en `DATABASE_URL`.

## Estructura

```
tecnificate-cio/
├── packages/engine/     Motor de cálculo (fase 1)
├── apps/web/            Interfaz web en React (fase 4)
├── apps/api/            API REST, base de datos (fase 2), seguridad (fase 3),
│   │                    informe PDF y Excel (fase 5)
│   ├── migraciones/     Esquema SQL, un archivo por versión
│   ├── src/             Rutas, validación, repositorios, seguridad, historial, reportes
│   ├── test/            Pruebas
│   └── ejemplos.http    Peticiones listas para la sustentación
├── tools/               Carga del HTML original, migración de datos, demostración
├── legacy/              El tablero HTML que ya se sustentó; sirve de referencia
├── docs/                Documento final, manual, arquitectura y cada fase
│   ├── capturas/        Pantallas de la aplicación
│   └── ejemplos/        Un informe PDF y una plantilla de Excel reales
├── CHANGELOG.md         Qué cambió en cada versión
├── Dockerfile           Imagen de la aplicación
└── docker-compose.yml   Aplicación más PostgreSQL
```

## Qué está verificado

- Las 374 pruebas pasan en Linux con Node 22: 87 del motor, 244 de la API, 12
  de la interfaz y 31 en un navegador Chromium que maneja la aplicación completa por
  cada rol. La versión 1.0.0 también pasó completa con Node 24 y 26.
- El motor da los mismos resultados que el tablero HTML en el caso base y en 300 casos
  aleatorios.
- Las pruebas de la API pasan con PGlite y también contra PostgreSQL 17.11 y 16.15
  nativos, con un pool de 10 conexiones simultáneas.
- Si PostgreSQL cierra una conexión (un reinicio, una caída de la red), la API lo
  registra y abre otra en vez de detenerse: una prueba corta la red a propósito, con
  la conexión libre y en medio de una transacción.
- En el navegador: dos personas editando a la vez, el aviso de cambios ajenos, el
  corte que recalcula sin pedir nada a la API, el informe PDF con la simulación activa,
  una importación desde Excel con errores y su corrección, cada vista en el ancho de un
  teléfono, el tema oscuro y ningún error de JavaScript ni de la política de contenido.
- Cada una de las 64 rutas se probó sin sesión y con cada rol, frente a la política de
  permisos. Se dañó a propósito cada control de seguridad y las pruebas lo detectaron.
- El informe de ejemplo se revisó página por página. Una plantilla llena y vuelta a
  guardar con LibreOffice Calc se importa igual que la original. Un Excel malicioso
  (una bomba zip de 60 MB) se rechaza sin descomprimirlo.
- Una base de la fase 2 con datos se actualiza a la fase 3 sin perder nada.
- El servidor arranca como proceso, guarda en disco y conserva datos, usuarios e
  historial al reiniciar. La versión compilada (`npm start`) también se probó.
- `npm audit` no reporta vulnerabilidades. Una instalación limpia desde el .zip
  entregado pasa todas las pruebas.

## Qué no está verificado

- Docker: los archivos están escritos, pero no se pudieron construir en el entorno de
  desarrollo porque no tenía acceso a Docker Hub.
- Windows: la aplicación se instaló y se usó sin problemas, pero las pruebas
  automáticas solo se corrieron en Linux. macOS no se probó. Firefox y Safari: las
  pruebas automáticas usan Chromium.
- Microsoft Excel y Acrobat: la plantilla se llenó, se guardó con LibreOffice Calc y
  se importó con el mismo resultado y sus validaciones intactas; el informe pasa la
  revisión estructural de qpdf y trae sus fuentes incrustadas. Pero ninguno de los dos
  se abrió en los programas de Microsoft o Adobe, ni se imprimió.
- La integración continua en GitHub (`.github/workflows/ci.yml`): está escrita, no ejecutada.
- Render: la configuración de arriba se probó simulando su entorno, no en Render
  mismo. La simulación: un commit de la carpeta del proyecto, un clon de ese
  repositorio, la compilación con `NODE_ENV=production`, el servidor en un límite de
  512 MB y un proxy con HTTPS delante. Ahí la aplicación usó unos 320 MB como máximo (con
  cinco informes, la plantilla y una importación), marcó la cookie Secure y registró la
  IP real. Sin crear la base en la compilación, el sistema la detuvo por memoria.

## Arquitectura en tiempo real y despliegue (Render y Vercel)

- **Consola unificada (TI · Datos · IA)**: integra en una sola plataforma el tablero estratégico PETI/BSC a 36 meses (esquema `public`), el Evaluador de Gobernanza de IA de 30 preguntas (OCDE · USC · CONPES 4144) y la Consola SGIA operativa en esquema PostgreSQL dedicado (`sgia` en `003_sgia_y_evaluador.sql`: inventario `SIA-01..04`, telemetría continua, deriva PSI ≥ 0,25 con recalibración automática, catálogo PII Ley 1581, matriz Fairlearn/EU AI Act, mapa NIST AI RMF 5×5, decisiones ejecutivas y bitácora criptográfica encadenada SHA-256).
- **Sincronización en vivo (SSE)**: tanto `GET /api/v1/tableros/:tableroId/eventos` como `GET /api/v1/sgia/eventos` transmiten actualizaciones y telemetría reactiva cada 5 s por `EventSource` hacia clientes concurrentes con TanStack Query.
- **Backend y PostgreSQL en Render**: el archivo `render.yaml` define el servicio web Node (`@tecnificate/api`) junto con la base PostgreSQL administrada (`tecnificate-cio-db`), migraciones automáticas, carga inicial de demostración (`USUARIOS_DEMO=true`, `SEMBRAR_DEMO=true`) y verificación de salud en `/api/v1/salud`.
- **Frontend en Vercel (o integrado en Render)**: `apps/web/vercel.json` configura el enrutamiento SPA de la consola web. Al desplegar por separado en Vercel, defina `VITE_API_URL` en el frontend (por ejemplo `https://<tu-api>.onrender.com/api/v1`) y `CORS_ORIGIN` en el backend de Render con el dominio de Vercel.

## Documentación

- [docs/documento-final.md](docs/documento-final.md): el problema, los objetivos, la
  solución, la alineación con ISO/IEC 38500, COBIT 2019 y BSC, las pruebas, las
  limitaciones y el guion de sustentación.
- [docs/manual-de-usuario.md](docs/manual-de-usuario.md): el uso diario, por rol.
- [docs/arquitectura.md](docs/arquitectura.md): visión general y decisiones.
- [docs/fase-1-motor.md](docs/fase-1-motor.md): cómo calcula el motor y cómo se probó.
- [docs/fase-2-api.md](docs/fase-2-api.md): modelo de datos, rutas, validación,
  concurrencia y preguntas de sustentación.
- [docs/fase-3-seguridad.md](docs/fase-3-seguridad.md): roles según ISO/IEC 38500,
  permisos, contraseñas, sesiones, historial de cambios y preguntas de sustentación.
- [docs/fase-4-web.md](docs/fase-4-web.md): la interfaz, cómo calcula en el navegador,
  qué puede hacer cada rol en cada vista, cómo se probó y preguntas de sustentación.
- [docs/fase-5-reportes-excel.md](docs/fase-5-reportes-excel.md): el informe en PDF,
  la importación desde Excel, sus reglas y su seguridad.
- [docs/ejemplos/](docs/ejemplos/): un informe y una plantilla generados por la
  aplicación.
- [CHANGELOG.md](CHANGELOG.md): qué cambió en cada versión.
