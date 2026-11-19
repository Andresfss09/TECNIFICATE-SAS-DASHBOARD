# Fase 4 · Interfaz web

El tablero que se sustentó en HTML ahora es una aplicación web conectada a la API:
los datos viven en PostgreSQL y los comparte todo el equipo, cada persona entra con su
rol y cada cambio queda en el historial. Se ve igual que el tablero aprobado y sigue
siendo igual de dinámico: mover el mes, el escenario o el simulador recalcula todo al
instante.

![Resumen para la dirección en el mes 12 con el escenario pesimista](capturas/02-resumen-pesimista-mes-12.png)

## Cómo usarla

```bash
npm install
npm run db:demo     # el tablero del caso y un usuario de demostración por rol
npm run dev         # API en el puerto 3000 e interfaz en el 5173
```

Abra <http://localhost:5173>. La pantalla de entrada ofrece los tres roles de
demostración con un clic (contraseña `Tablero-Demo-2026`).

Para usarla como en producción, todo en un solo puerto:

```bash
npm run build       # compila el motor, la API y la interfaz
npm start           # http://127.0.0.1:3000 sirve la interfaz y la API
```

## Arquitectura

```mermaid
flowchart LR
  subgraph Navegador
    UI["Interfaz React<br>vistas, formularios"] --> M["Motor de cálculo<br>(el mismo de la API)"]
    UI --> C["Caché de datos<br>TanStack Query"]
  end
  subgraph Servidor
    A["API Fastify<br>sesión, permisos, historial"] --> DB[("PostgreSQL")]
  end
  C -- "HTTP + cookie de sesión<br>If-Match en cada cambio" --> A
  A -. "sirve la interfaz compilada" .-> UI
```

La decisión central viene de la fase 1: **el motor corre en el navegador**. La interfaz
pide el tablero una vez y calcula con él. Mover el corte, cambiar el escenario o mover
un control del simulador no hace ninguna petición: el resultado aparece en el acto,
como en el HTML original. Una prueba lo comprueba vigilando la red mientras se mueve el
mes.

Lo que se guarda sí va a la API: una medición, una meta, un peso. Al volver la
respuesta, la interfaz vuelve a pedir el tablero y el cálculo se repite solo.

### Editar sin pisar a nadie

```mermaid
sequenceDiagram
  participant A as Gerente A
  participant B as Gerente B
  participant API
  A->>API: GET tablero (revisión 5)
  B->>API: GET tablero (revisión 5)
  A->>API: PATCH meta, If-Match "5"
  API-->>A: 200, revisión 6
  B->>API: PATCH meta, If-Match "5"
  API-->>B: 412: otra persona cambió el tablero
  B->>API: GET tablero (revisión 6)
  Note over B: Aviso: «Otra persona cambió el tablero<br>mientras usted editaba. Revise y repita»
```

Además, cada pestaña abierta vuelve a pedir el tablero cada 15 segundos (y al volver a
la ventana). Si la revisión subió por un cambio de otra persona, avisa: «Otra persona
actualizó el tablero (revisión 7). Los cálculos ya muestran sus cambios». Una prueba
abre tres navegadores a la vez y comprueba las dos cosas.

### Tecnologías

| Pieza | Elección | Por qué |
| --- | --- | --- |
| Interfaz | React 19 con TypeScript | Componentes reutilizables y tipos compartidos con el motor y la API. |
| Compilación | Vite 8 | Recarga al instante en desarrollo; en producción, un paquete de 143 kB comprimido. |
| Rutas | React Router 7 | Cada vista tiene su dirección; el corte viaja en ella (`?mes=12&esc=pes&ciclo=3`). |
| Datos del servidor | TanStack Query 5 | Caché compartida entre vistas, reintentos y consulta periódica sin escribirlos a mano. |
| Estilos | La hoja del tablero sustentado | La aplicación se ve igual que lo que ya se aprobó. Sin librería de componentes. |
| Gráficos | SVG propio | Un solo componente con guía al pasar el puntero, clic para mover el corte y vista de tabla. |
| Fuentes | Instaladas con el proyecto | No se piden a Google: funciona sin internet y la política de contenido solo permite el propio servidor. |
| Producción | La API sirve la interfaz | Un solo origen: la cookie `SameSite=Strict` funciona y no hace falta abrir CORS. |

### Estructura

```
apps/web/
├── index.html
├── vite.config.ts        Proxy /api → 3000 en desarrollo; el motor se usa desde su código
├── src/
│   ├── main.tsx          Fuentes, estilos, caché, sesión, avisos y rutas
│   ├── Aplicacion.tsx    Las rutas y la protección por sesión
│   ├── api/              Cliente HTTP, tipos, consultas y ediciones con If-Match
│   ├── sesion/           Quién entró y qué puede hacer
│   ├── estado/corte.tsx  Mes, ciclo, escenario y simulador; calcula con el motor
│   ├── marco/            Barra, pestañas, riel de tiempo, simulador, tema
│   ├── componentes/      Tarjetas, gráfico, diálogos, formularios, avisos
│   ├── paginas/          Una por vista
│   └── estilos.css
├── test/                 Pruebas sin navegador
└── e2e/                  Pruebas en Chromium contra la aplicación completa, y capturas
```

## Vistas y lo que cada rol puede hacer en ellas

| Vista | Qué muestra | Analista | Gerente | CIO |
| --- | --- | --- | --- | --- |
| Resumen | Seis indicadores clave, alertas, salud por perspectiva, trayectoria, qué cambió, próximos hitos | Ver | Ver | Ver |
| Scorecard BSC | Los 14 indicadores, su trayectoria, ficha y mediciones; pesos de las perspectivas | Registrar y corregir mediciones | + ajustar metas | + cambiar pesos |
| Madurez | Los 17 criterios, las dimensiones, los seis principios de ISO/IEC 38500 y los 40 enunciados | Nivel observado, evidencia, evaluaciones | + vincular acciones | + metas, riesgo, principio |
| Portafolio | Inversión y beneficio, Cassidy, proyectos, plan de acción por fases | Avance real de las acciones | + fechas, responsables, proyectos | + pesos de los objetivos |
| Riesgos y brechas | Mapa de riesgos, brechas priorizadas, causas críticas y COBIT | Ver | Agregar, ajustar y quitar riesgos | Igual |
| Contexto | Empresa, cadena de valor (cambia con el corte), DOFA, Porter | Ver | Ver | Ver |
| Datos | Datos del tablero, parámetros, mediciones, exportar e importar | Exportar | + datos del tablero, importar como tablero nuevo, copiar | + parámetros, reemplazar contenido, eliminar |
| Historial | Cada cambio con autor, rol, fecha y antes/después | Ver | Ver | + eventos de seguridad e IP |
| Usuarios | Crear, cambiar rol, desactivar, restablecer contraseña | — | — | Todo |
| Simulador | Ritmo, retraso, efectividad, sobrecosto, exigencia, fases y proyectos | Simular | + guardar escenarios | Igual |

Los formularios muestran deshabilitados los campos que el rol no puede cambiar y lo
dicen («Su rol registra el avance real. Las fechas… las ajustan el gerente o el CIO»).
Eso es comodidad, no seguridad: la API revisa el permiso de cada petición. Una prueba
llama a la API directamente como analista, sin pasar por la interfaz, y recibe 403.

## Lo dinámico

- **El corte**: el riel de tiempo muestra las cuatro fases del plan y el mes de hoy. Se
  mueve con el deslizador, con las flechas, con el botón de reproducir o haciendo clic
  en cualquier gráfico.
- **El ciclo**: mensual, trimestral, cuatrimestral o semestral. Cambia los puntos de
  los gráficos y el texto «Qué cambió frente al trimestre anterior».
- **El escenario**: plan, pesimista, optimista o uno guardado por el equipo.
- **El simulador**: siete controles que recalculan todo y muestran la diferencia frente
  al plan. El gerente o el CIO pueden guardar el resultado como escenario con nombre.
- **La dirección conserva el corte**: un enlace como
  `/t/…/resumen?mes=12&esc=pes&ciclo=3` abre exactamente esa vista para quien lo reciba.
- **Los datos de los demás llegan solos**, como se explicó arriba.

## Seguridad en el navegador

- La sesión viaja en una cookie `httpOnly`: el código de la página no la puede leer
  (una prueba comprueba que `document.cookie` está vacío). Si una inyección de código
  llegara a ocurrir, no podría robar la sesión.
- La API envía una política de contenido (`Content-Security-Policy`) que solo permite
  código, estilos, fuentes y conexiones de su propio origen, y que impide incrustar la
  aplicación en otra página. Las pruebas en el navegador fallan si aparece una
  violación en la consola.
- Si la sesión vence o el CIO la cierra, la siguiente petición responde 401 y la
  interfaz vuelve a la entrada con un aviso.
- Con una contraseña temporal, la interfaz solo muestra el cambio de contraseña.
- La contraseña nueva la valida la API con su política, y la interfaz muestra sus
  mensajes junto al campo.

## Accesibilidad

- Cada campo tiene su etiqueta asociada; la ayuda y el error se anuncian como
  descripción del campo.
- Todo se puede usar con el teclado y el foco siempre se ve. Los gráficos se recorren
  con las flechas y Enter mueve el corte.
- Cada gráfico tiene «Ver tabla» con los mismos datos.
- Los colores de las series se validaron para las tres formas comunes de daltonismo,
  en claro y en oscuro, y cada línea lleva su nombre al final, no solo su color.
- Tema claro, oscuro o el del sistema. Respeta «reducir movimiento».
- En un teléfono ninguna vista se sale de la pantalla (lo comprueba una prueba vista
  por vista); las tablas anchas se desplazan dentro de su tarjeta.

## Cómo se probó

| Prueba | Dónde | Qué comprueba |
| --- | --- | --- |
| Unitarias (9) | `apps/web/test` | Errores de la API por campo, revisión del ETag, escenarios y ajustes del simulador, PATCH solo con lo que cambió, ejes y valores del historial |
| Interfaz servida (7) | `apps/api/test/web.test.ts` | `index.html` en las rutas de la interfaz, caché de archivos con hash, política de contenido, la API sigue respondiendo JSON, modo de demostración |
| Sesión (7) | `e2e/sesion.e2e.ts` | Entrada, mensajes de error, roles de demostración, cookie ilegible, sesión cerrada desde el servidor, contraseña temporal obligatoria |
| Roles (12) | `e2e/roles.e2e.ts` | Lo que ve y guarda cada rol, el historial con su nombre, permisos por campo, escenarios compartidos, usuarios, último CIO, eventos de seguridad |
| Lo dinámico (9) | `e2e/dinamico.e2e.ts` | El corte sin peticiones, la dirección, escenarios y ciclos, simulador, clic en el gráfico, dos ediciones a la vez, aviso de cambios ajenos, teléfono, tema oscuro, teclado |

Las pruebas de `e2e/` arrancan la aplicación completa (la API real con PostgreSQL en
memoria y la interfaz compilada) y la manejan con Chromium, como lo haría una persona.
Además, ninguna de ellas termina bien si la consola del navegador muestra un error de
JavaScript o una violación de la política de contenido.

```bash
npx playwright install chromium   # una sola vez: descarga el navegador de pruebas
npm run e2e                        # compila la interfaz y corre las 28 pruebas
npm run capturas -w @tecnificate/web   # regenera las capturas de docs/capturas
```

## Capturas

| | |
| --- | --- |
| ![Entrada](capturas/01-entrada.png) | ![Scorecard](capturas/03-scorecard.png) |
| ![Simulador](capturas/04-simulador.png) | ![Historial](capturas/05-historial.png) |
| ![Madurez en tema oscuro](capturas/06-madurez-oscuro.png) | ![En un teléfono](capturas/07-telefono.png) |

## Lo que esta fase no cubre

- **Tiempo real**: los cambios de otras personas llegan en hasta 15 segundos, por
  consulta periódica. Para algo instantáneo haría falta WebSocket, que no se justificaba
  para un tablero de gestión.
- **Sin conexión**: la aplicación necesita la API. No guarda datos en el navegador.
- **Navegadores**: las pruebas automáticas corren en Chromium. Firefox y Safari no se
  probaron de forma automática.
- **Confirmaciones**: borrar una medición o un riesgo pide confirmación con el diálogo
  del navegador; eliminar un tablero pide escribir su nombre.
- **Docker**: el Dockerfile ya compila e incluye la interfaz, pero no se pudo construir
  en el entorno de desarrollo (sin acceso a Docker Hub).

## Preguntas que puede hacer el profesor

**¿Por qué el navegador calcula si la API también puede?**
Por la experiencia: el profesor pidió que el tablero sea lo más dinámico posible. Si
cada movimiento del corte fuera una petición, el deslizador se sentiría lento. Como el
motor es el mismo paquete en los dos lados, los números no pueden diferir: la API lo
usa para reportes y la interfaz para la interacción.

**¿Qué pasa si dos personas editan lo mismo?**
La segunda recibe 412 porque envió una revisión vieja en `If-Match`. La interfaz recarga
los datos y le avisa que repita su cambio sobre lo nuevo. Nadie pisa a nadie sin saberlo.

**Si la interfaz oculta los botones, ¿para qué la API revisa permisos?**
Porque cualquiera puede abrir las herramientas del navegador o usar Postman. La
interfaz oculta para no ofrecer algo que se va a negar; la API es la que decide.

**¿Por qué el token no está en `localStorage`?**
Porque `localStorage` lo puede leer cualquier código que corra en la página. En una
cookie `httpOnly` el navegador lo envía solo y JavaScript no lo ve.

**¿Por qué React y no Angular o Vue?**
Los tres servirían. React tiene el ecosistema más grande, TypeScript funciona sin
configuración especial y permite compartir los tipos del motor sin traducirlos.

**¿Por qué no una librería de componentes como Material?**
Porque el diseño ya estaba aprobado en el tablero HTML. Se reutilizó su hoja de estilos:
la aplicación se ve igual y no carga estilos que no usa.

**¿Cómo se sabe que funciona en un teléfono?**
Una prueba abre cada vista con el tamaño de un iPhone y comprueba que nada se sale del
ancho de la pantalla. La captura `07-telefono.png` la tomó esa misma herramienta.
