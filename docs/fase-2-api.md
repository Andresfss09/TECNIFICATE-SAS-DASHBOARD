# Fase 2 · Base de datos y API

## Qué es

Un servidor que guarda los datos del tablero en PostgreSQL y los ofrece por HTTP en
formato JSON. Cualquier cliente puede usarlo: la interfaz web de la fase 4, una app
móvil, Postman o una hoja de cálculo que descargue el CSV.

El servidor también calcula: usa el mismo motor de la fase 1 para entregar el corte de
un mes, las alertas o una simulación. Así un reporte da los mismos números que la
pantalla.

## Cómo correrla

```bash
npm install
npm run dev
```

Abra <http://127.0.0.1:3000/docs>: es la documentación interactiva, donde se puede
probar cada ruta desde el navegador. La primera vez la base está vacía y se crea sola
el tablero del caso TECNIFICATE en su línea base.

Por defecto no hace falta instalar PostgreSQL: la API usa **PGlite**, que es PostgreSQL
compilado para correr dentro de Node, y guarda los datos en `apps/api/datos/`.

| Para… | Haga |
| --- | --- |
| Usar un servidor PostgreSQL propio | `DATABASE_URL=postgres://usuario:clave@localhost:5432/tablero npm run dev` |
| Empezar de cero | Borre la carpeta `apps/api/datos/` |
| Datos que se borran al cerrar | `DATABASE_URL=pglite:memoria npm run dev` |
| Producción con Docker | `docker compose up --build` (API más PostgreSQL 17) |
| Aplicar migraciones sin levantar la API | `npm run db:migrar` |

Las demás variables están explicadas en `.env.example`. En `apps/api/ejemplos.http`
hay peticiones listas para la sustentación (con la extensión REST Client de VS Code).

## Arquitectura

```mermaid
flowchart TB
  C["Cliente<br>navegador, Postman, curl"] -- "HTTP y JSON" --> R
  subgraph API["apps/api"]
    R["Rutas<br>src/rutas"] --> V["Validación<br>Zod"]
    V --> RE["Repositorios<br>src/repos"]
    R --> S["Servicio de corte<br>src/servicios"]
    RE --> D["Acceso a datos<br>src/db"]
  end
  S --> M["Motor<br>packages/engine"]
  R --> M
  D -- "pg por TCP" --> PG[("PostgreSQL")]
  D -- "en el mismo proceso" --> PL[("PGlite")]
```

Cada capa tiene una sola responsabilidad:

| Capa | Archivos | Hace | No hace |
| --- | --- | --- | --- |
| Rutas | `src/rutas/*.ts` | Define URL, método, esquema de entrada y respuesta | SQL ni cálculos |
| Validación | `src/esquemas/*.ts` | Revisa tipos, rangos y campos permitidos | Consultar la base |
| Repositorios | `src/repos/*.ts` | Traduce entre el `Tablero` del motor y las tablas; aplica reglas de negocio | Conocer HTTP |
| Acceso a datos | `src/db/*.ts` | Conexión, transacciones y migraciones, igual para PGlite y PostgreSQL | Conocer el negocio |
| Motor | `packages/engine` | Todos los cálculos | Guardar nada |

## Modelo de datos

Diecisiete tablas. Cada entidad tiene un id interno y un código legible (F1, I-04, C17)
que es único dentro de su tablero.

```mermaid
erDiagram
  tablero ||--|| parametros : "tiene"
  tablero ||--|{ perspectiva_peso : "pondera"
  tablero ||--|{ criterio : "tiene"
  tablero ||--|{ accion : "tiene"
  tablero ||--|{ indicador : "tiene"
  tablero ||--|{ proyecto : "tiene"
  tablero ||--|{ objetivo_estrategico : "tiene"
  tablero ||--|{ evaluacion : "tiene"
  tablero ||--o{ riesgo : "tiene"
  tablero ||--o{ escenario : "guarda"
  criterio ||--o{ accion : "atendido por"
  criterio ||--o{ criterio_accion : ""
  accion ||--o{ criterio_accion : "sube"
  indicador ||--o{ indicador_impulsor : ""
  accion ||--o{ indicador_impulsor : "mueve"
  indicador ||--o{ medicion : "se mide en"
  proyecto ||--o{ proyecto_impacto : ""
  objetivo_estrategico ||--o{ proyecto_impacto : "Cassidy"
  evaluacion ||--|{ evaluacion_puntaje : "40 enunciados"
  escenario ||--o{ escenario_proyecto_excluido : "no financia"
  proyecto ||--o{ escenario_proyecto_excluido : ""
  accion |o--o| parametros : "mide líneas base"

  tablero {
    uuid id PK
    text nombre
    char inicio "AAAA-MM"
    smallint mes_actual "null = hoy"
    integer revision "concurrencia"
  }
  indicador {
    integer id PK
    varchar codigo "F1…A3"
    char perspectiva "F C P A"
    float linea_base "null = sin medir"
    float meta "null = por fijar"
    smallint plazo_meses "1 a 36"
  }
  accion {
    integer id PK
    varchar codigo "I-01…"
    smallint fase "1 a 4"
    smallint inicio "1 a 36"
    smallint fin "inicio a 36"
    float avance_real "0 a 100"
  }
  medicion {
    integer id PK
    smallint mes "0 a 36"
    float valor
  }
  criterio {
    integer id PK
    varchar codigo "C01…C17"
    float nivel_actual "0 a 5"
    float nivel_meta "0 a 5"
    smallint riesgo "1 a 3"
    char principio_iso
  }
  evaluacion_puntaje {
    smallint enunciado "1 a 40"
    smallint puntaje "0 a 10"
  }
```

Decisiones del modelo:

- **Normalizado.** Los 40 puntajes de una evaluación son 40 filas, no una lista dentro
  de una celda; las acciones de cada indicador y de cada criterio son tablas de relación.
  Así la base puede validar cada valor por separado.
- **Claves foráneas compuestas.** Las tablas de relación repiten `tablero_id` y apuntan
  a `(tablero_id, id)`. La base impide que un indicador de un tablero apunte a una
  acción de otro, aunque la aplicación tuviera un error.
- **Restricciones con nombre.** Cada rango del negocio (meses 1 a 36, niveles 0 a 5,
  puntajes 0 a 10, inicio antes que fin) es una restricción `CHECK` con nombre. Cuando
  la base rechaza un dato, la API traduce ese nombre a un mensaje en español.
- **Lo fijo se queda en el código.** El mapa estratégico, los enunciados, la DOFA y la
  cadena de valor no cambian entre tableros; viven en el motor (`REFERENCIA`) y se
  entregan en `GET /referencia`.

El esquema completo, comentado, está en `apps/api/migraciones/001_esquema_inicial.sql`.

## Tres capas de validación

Un dato pasa por tres filtros antes de quedar guardado:

1. **Forma** (Zod, en la ruta). Tipos, rangos y campos permitidos. Un campo mal escrito
   (`metaa`) se rechaza en vez de ignorarse en silencio.
2. **Reglas del negocio** (repositorios). Lo que depende de otros datos: F2 se calcula
   y no admite mediciones, la evaluación de línea base no se puede borrar, una
   importación no puede referirse a acciones que no existen.
3. **Restricciones de la base** (PostgreSQL). La última barrera: aunque alguien escriba
   directo en la base, no puede guardar una acción que termina antes de empezar.

Todas responden con la misma forma:

```json
{
  "error": {
    "codigo": "validacion",
    "mensaje": "Hay datos no válidos en el cuerpo.",
    "detalles": [{ "campo": "impulsores[1].peso", "mensaje": "Demasiado grande: se esperaba que número fuera <=100" }]
  }
}
```

| Código | Estado HTTP | Cuándo |
| --- | --- | --- |
| `validacion` | 400 | Datos mal formados o fuera de rango |
| `no-encontrado` | 404 | El tablero, la entidad o la ruta no existen |
| `conflicto` | 409 | Choca con lo guardado: código repetido, borrar la acción que mide las líneas base |
| `revision` | 412 | Otra persona cambió el tablero (ver concurrencia) |
| `interno` | 500 | Error inesperado; el detalle queda en el registro del servidor, no en la respuesta |

## Concurrencia: dos personas editando a la vez

Cada tablero tiene un número de **revisión** que sube con cada cambio y viaja en la
cabecera `ETag`. Si el cliente envía la revisión que tenía en `If-Match` y otra persona
ya guardó algo, la API responde 412 en vez de pisar ese cambio.

```mermaid
sequenceDiagram
  participant A as Ana
  participant API
  participant B as Bruno
  A->>API: GET /tableros/7
  API-->>A: ETag "5"
  B->>API: GET /tableros/7
  API-->>B: ETag "5"
  A->>API: PATCH meta F1 (If-Match "5")
  Note over API: bloquea la fila del tablero,<br>la revisión es 5: aplica y pasa a 6
  API-->>A: 200, ETag "6"
  B->>API: PATCH meta F1 (If-Match "5")
  Note over API: la revisión ya es 6
  API-->>B: 412 Otra persona cambió el tablero
```

Por dentro, cada cambio es una transacción que empieza con
`select … from tablero where id = $1 for update`. Ese bloqueo hace que dos cambios al
mismo tablero se apliquen uno tras otro, nunca mezclados. `If-Match` es opcional: sin
él, los cambios se aplican en orden de llegada.

## Rutas

Todas empiezan por `/api/v1`. La documentación interactiva en `/docs` muestra los
campos de cada una.

| Grupo | Método | Ruta | Qué hace |
| --- | --- | --- | --- |
| Sistema | GET | `/salud` | Estado del servicio y de la base |
| | GET | `/referencia` | Contenido fijo del caso |
| Tableros | GET, POST | `/tableros` | Listar; crear desde el caso base o copiar otro |
| | POST | `/tableros/importar` | Crear desde un archivo exportado (de la API o del HTML) |
| | GET, PATCH, DELETE | `/tableros/:id` | Leer completo; renombrar o cambiar el mes actual; borrar |
| | PUT | `/tableros/:id/contenido` | Reemplazar todo con un archivo |
| | GET | `/tableros/:id/exportar` | Descargar en formato del motor o del HTML |
| | GET, PATCH | `/tableros/:id/parametros` | Umbrales, efecto causal, lente, exigencia |
| | PATCH | `/tableros/:id/pesos` | Peso de cada perspectiva |
| Indicadores | GET | `/tableros/:id/indicadores` | Los 14 objetivos del BSC |
| | GET, PATCH | `/tableros/:id/indicadores/:codigo` | Línea base, meta, plazo, acciones que lo mueven |
| Mediciones | GET, POST | `/tableros/:id/mediciones` | Listar; registrar (reemplaza la del mismo mes) |
| | PATCH, DELETE | `/tableros/:id/mediciones/:mid` | Corregir; quitar |
| Plan de acción | GET, POST | `/tableros/:id/acciones` | Listar; agregar |
| | GET, PATCH, DELETE | `/tableros/:id/acciones/:codigo` | Leer; mover fechas o registrar avance; quitar |
| Portafolio | GET | `/tableros/:id/proyectos` | Proyectos, objetivos y priorización Cassidy |
| | PATCH | `/tableros/:id/proyectos/:codigo` | Costo, beneficio, cronograma, impactos |
| | PATCH | `/tableros/:id/objetivos/:n` | Peso de un objetivo; devuelve la nueva priorización |
| Madurez | GET | `/tableros/:id/criterios` | Los 17 criterios |
| | PATCH | `/tableros/:id/criterios/:codigo` | Nivel, meta, riesgo, acciones |
| Diagnóstico BSC | GET, POST | `/tableros/:id/evaluaciones` | Listar; registrar una aplicación |
| | PATCH, DELETE | `/tableros/:id/evaluaciones/:eid` | Cambiar; quitar (no la de línea base) |
| | PUT | `/tableros/:id/evaluaciones/:eid/enunciados/:n` | Puntaje de un enunciado |
| Riesgos | GET, POST | `/tableros/:id/riesgos` | Listar con exposición; agregar |
| | PATCH, DELETE | `/tableros/:id/riesgos/:rid` | Cambiar; quitar |
| Escenarios | GET, POST | `/tableros/:id/escenarios` | Predefinidos y guardados; guardar uno |
| | GET, PATCH, DELETE | `/tableros/:id/escenarios/:eid` | Leer; cambiar; borrar |
| Cálculos | GET | `/tableros/:id/corte` | Todo el tablero en un mes (`?mes=12&escenario=pes&ciclo=3`) |
| | GET | `/tableros/:id/resultado` | Todas las series del motor, mes 0 a 36 |
| | GET | `/tableros/:id/alertas` | Alertas para la dirección |
| | POST | `/tableros/:id/simulaciones` | Simular un escenario sin guardarlo, con la diferencia frente al plan |
| | GET | `/tableros/:id/indicadores.csv` | Series en CSV para Excel |

Son 49 operaciones en total. `escenario` acepta `plan`, `pes`, `opt` o el id de uno guardado.

## Pruebas

```bash
npm test                     # motor y API: 181 pruebas
npm test -w @tecnificate/api # solo la API: 94 pruebas
```

| Archivo | Qué comprueba |
| --- | --- |
| `esquema.test.ts` | Migraciones; restricciones; que cada restricción tenga su mensaje y que no sobren mensajes |
| `repositorio.test.ts` | Ida y vuelta Tablero → base → Tablero con el caso y 40 casos aleatorios; transacciones todo o nada |
| `tableros.test.ts` | Crear, copiar, importar desde el HTML, exportar en los dos formatos, parámetros y pesos |
| `edicion.test.ts` | Cada entidad con sus reglas: F2 sin mediciones, código automático de acciones, Cassidy, evaluación de línea base |
| `concurrencia.test.ts` | Revisión y ETag; If-Match; 20 cambios simultáneos; 10 personas editando la misma versión |
| `calculos.test.ts` | Que el servidor calcule exactamente lo mismo que el motor, y que lo editado cambie lo calculado |
| `validacion.test.ts` | Forma de los errores: campo desconocido, tipo, rango, JSON roto, 404, 415, 413 y 500 sin filtrar detalles |
| `documentacion.test.ts` | Que OpenAPI cubra todas las rutas con grupo y resumen |
| `postgres-pg.test.ts` | El driver de producción (`pg`) contra un servidor PostgreSQL por TCP |
| `servidor.test.ts` | El servidor real como proceso: arranca, guarda en disco, cierra con SIGTERM y conserva los datos al reiniciar |
| `config.test.ts` | Variables de entorno y que la contraseña no salga en el registro |

### Correr las pruebas contra su propio PostgreSQL

```bash
PRUEBAS_DATABASE_URL=postgres://postgres:clave@localhost:5432/postgres npm test -w @tecnificate/api
```

Cada archivo de pruebas crea una base temporal en ese servidor, usa un pool de 10
conexiones y la borra al terminar. El usuario necesita permiso para crear bases.

## Qué está verificado

- Las 181 pruebas pasan en Linux con Node 22.
- **Las 94 pruebas de la API pasan contra PostgreSQL 17.11 nativo**, con un pool de 10
  conexiones simultáneas reales. Se usaron los binarios oficiales de PostgreSQL que se
  distribuyen en npm (`embedded-postgres`), fuera del proyecto.
- El servidor compilado (`node apps/api/dist/servidor.js`) arranca contra ese PostgreSQL,
  aplica la migración, siembra el caso y responde.
- La instalación desde el `.zip` en una carpeta limpia funciona (ver el README).

## Qué no está verificado

- **Docker.** El `Dockerfile` y el `docker-compose.yml` están escritos, pero en este
  entorno Docker no puede descargar imágenes, así que no se construyeron ni se
  ejecutaron. Si `docker compose up` falla, el error dirá qué ajustar.
- **Windows y macOS.** Solo se probó en Linux.
- **La integración continua.** El archivo de GitHub Actions no se ha ejecutado en GitHub.

## Cambios frente a lo planeado

| Planeado | Hecho | Por qué |
| --- | --- | --- |
| SQLite en desarrollo, PostgreSQL en producción | PostgreSQL en ambos (PGlite en desarrollo) | El mismo motor de base en todas partes: lo que se prueba es lo que corre en producción. Sin instalar nada. |
| Esquema para PostgreSQL sin ejecutar | Ejecutado en PostgreSQL 18.6 (PGlite) y 17.11 (nativo) | Se encontró la forma de probarlo aquí. |
| Usuarios y roles | Hechos en la fase 3 | Ver [fase-3-seguridad.md](fase-3-seguridad.md). |

## Preguntas que puede hacer el profesor

**¿Por qué PostgreSQL y no MySQL o MongoDB?**
Los datos son relacionales por naturaleza: un indicador se mueve por acciones, una
acción atiende un criterio, un proyecto impacta objetivos. PostgreSQL valida esas
relaciones con claves foráneas y los rangos con restricciones `CHECK`. Además es libre,
lo que encaja con la estrategia FO3 y DO3 del caso (tecnologías de código abierto).

**¿Qué es PGlite y por qué no instalar PostgreSQL?**
Es PostgreSQL compilado a WebAssembly, que corre dentro de Node. Permite que cualquier
integrante del equipo clone el proyecto y lo corra sin instalar un servidor. Como es el
mismo PostgreSQL, el SQL que funciona ahí funciona en producción; las pruebas lo
confirman corriendo también contra PostgreSQL 17 nativo.

**¿Qué pasa si dos personas editan al mismo tiempo?**
Cada cambio bloquea la fila del tablero con `for update`, así que se aplican uno tras
otro. Si el cliente envía la revisión que tenía en `If-Match` y alguien ya cambió algo,
recibe 412 y debe recargar. Es control de concurrencia optimista: no se bloquea a nadie
mientras lee, solo se verifica al guardar. Una prueba lanza diez ediciones simultáneas
de la misma versión y comprueba que gana exactamente una.

**¿Cómo se evita la inyección SQL?**
Todos los valores van como parámetros (`$1`, `$2`), nunca concatenados en el texto de
la consulta. Los nombres de tablas y columnas que sí se arman en el código salen de
listas fijas, no de lo que envía el usuario. Hay una prueba que guarda un riesgo llamado
`O'Brien; drop table tablero; --` y lo lee de vuelta intacto.

**¿Para qué sirve el `tablero_id` repetido en las tablas de relación?**
Para que la clave foránea sea compuesta: `(tablero_id, accion_id)` debe existir en
`accion`. Sin eso, un error en la aplicación podría vincular un indicador de un tablero
con una acción de otro. Hay una prueba que intenta hacerlo directo en SQL y la base lo
rechaza.

**¿Por qué validar en la API si la base ya valida?**
Por el mensaje. La base solo dice qué restricción falló; la API dice qué campo, por qué
y en español, y puede revisar todo un archivo importado y listar todos los problemas a
la vez. La base queda como red de seguridad.

**¿Qué es una migración?**
Un archivo SQL numerado que lleva la base de una versión del esquema a la siguiente. La
tabla `esquema_migracion` registra cuáles se aplicaron; al arrancar, la API aplica las
pendientes, cada una en una transacción. La fase 3 agregó los usuarios como la
migración 002, y las bases que ya existían se actualizan solas al arrancar (hay una
prueba que lo comprueba con datos).

**¿Por qué el servidor calcula si el navegador también puede?**
Para que un reporte, una alerta por correo o cualquier cliente sin el motor obtenga los
mismos números que la pantalla. Como ambos usan el mismo paquete, no pueden diferir; la
prueba `calculos.test.ts` lo verifica.
