# Arquitectura

## Visión general

La aplicación tiene tres partes que viven en un mismo repositorio (monorepo):

```mermaid
flowchart LR
  subgraph Navegador
    W["apps/web<br>Interfaz en React"]
  end
  subgraph Servidor
    A["apps/api<br>API en Node"] --> DB[("Base de datos")]
  end
  E["packages/engine<br>Motor de cálculo"]
  W -- "HTTP y JSON" --> A
  W -. usa .-> E
  A -. usa .-> E
```

| Parte | Responsabilidad |
| --- | --- |
| `packages/engine` | Todas las reglas del negocio: avance del plan, indicadores, semáforos, madurez, presupuesto, alertas. No sabe de pantallas ni de bases de datos. |
| `apps/api` | Guarda y entrega los datos, valida lo que llega y calcula con el motor para el informe en PDF y las simulaciones. Controla quién puede hacer qué, registra cada cambio con su autor e importa el seguimiento desde Excel. |
| `apps/web` | Muestra el tablero, calcula con el motor en el navegador y envía a la API lo que el usuario edita. En producción la sirve la misma API. |

## Por qué el motor es un paquete aparte

El tablero recalcula todo cada vez que se mueve el corte o un control del simulador.
Si ese cálculo viviera solo en el servidor, cada movimiento sería una petición de red
y la simulación dejaría de sentirse inmediata. Si viviera solo en el navegador, el
servidor no podría generar reportes ni alertas por su cuenta.

Con el motor en un paquete compartido, el navegador y el servidor ejecutan exactamente
el mismo código. Eso es posible porque el motor es una función pura: no usa la red,
el disco, la hora ni ninguna función propia de Node o del navegador.

## Decisiones de la fase 5

| Decisión | Motivo |
| --- | --- |
| El informe PDF lo genera la API | Es igual en cualquier equipo, se puede pedir con un enlace y lleva el historial, que vive en el servidor. |
| pdfkit, sin navegador | Un PDF vectorial con la tipografía de la interfaz, sin instalar Chromium en el servidor. |
| Modelo del informe separado del dibujo | Los números se prueban contra el motor sin abrir el PDF; el dibujo solo presenta. |
| Excel con vista previa y todo o nada | Nadie aplica un archivo sin ver qué cambia, y nunca queda una importación a medias. |
| El archivo viaja en base64 dentro de JSON | La API sigue aceptando solo JSON, parte de su defensa contra peticiones de otros sitios. |
| Revisar el índice del zip antes de abrirlo | Una bomba zip se rechaza sin descomprimir nada. |
| La importación usa los permisos de siempre | Importar es registrar seguimiento: el analista no puede cambiar fechas por Excel si no puede en la aplicación. |

## Decisiones de la fase 4

| Decisión | Motivo |
| --- | --- |
| React, Vite y TypeScript | Componentes reutilizables y los mismos tipos del motor y la API, sin traducirlos. |
| El motor calcula en el navegador | Mover el corte o el simulador no espera a la red: el tablero se siente igual de inmediato que el HTML original. |
| El corte en la dirección (`?mes=12&esc=pes`) | Un enlace muestra exactamente la misma vista a quien lo reciba. |
| TanStack Query, consulta cada 15 s | Caché compartida entre vistas; los cambios de otras personas llegan sin recargar. |
| La hoja de estilos del tablero sustentado | El diseño ya estaba aprobado; sin librería de componentes. |
| La API sirve la interfaz | Un solo origen: la cookie de sesión funciona sin abrir CORS. |
| Pruebas en Chromium por rol | Lo que importa es lo que ve y puede hacer cada persona, no solo que la API responda. |

## Decisiones de la fase 3

| Decisión | Motivo |
| --- | --- |
| Tres roles: CIO, gerente y analista | Separan gobernar, gestionar y monitorear, como pide ISO/IEC 38500. |
| Las rutas piden permisos, no roles (RBAC) | Agregar un rol no obliga a revisar las rutas. |
| Toda la política en un archivo, y sin regla no arranca | Se revisa de un vistazo y ninguna ruta queda abierta por olvido. |
| scrypt para las contraseñas | Lento y exigente en memoria a propósito; viene con Node. |
| Sesiones en la base, no JWT | Cerrar sesión o desactivar a alguien surte efecto de inmediato. |
| Cookie httpOnly y SameSite=Strict, o Bearer | El navegador no expone el token a JavaScript; los scripts y Postman usan la cabecera. |
| Historial por diferencias entre dos fotos, en la misma transacción | Ninguna ruta tiene que contar lo que cambió, y no puede quedar un cambio sin registro ni un registro sin cambio. |
| Historial protegido por disparadores | Nadie puede alterarlo, tampoco con SQL directo. |

## Decisiones de la fase 2

| Decisión | Motivo |
| --- | --- |
| PostgreSQL | Datos relacionales con integridad referencial y restricciones de dominio. Libre, como pide la estrategia FO3 del caso. |
| PGlite en desarrollo y pruebas | Es PostgreSQL dentro de Node: nadie del equipo tiene que instalar un servidor, y el SQL es el mismo de producción. |
| `pg` (node-postgres) en producción | El driver estándar; el mismo código funciona con los dos gracias a la interfaz `Db`. |
| SQL escrito a mano, sin ORM | Cada consulta se puede leer y explicar en la sustentación. El esquema completo está en un solo archivo comentado. |
| Fastify | Valida cada petición con un esquema y genera la documentación OpenAPI a partir de él. |
| Zod | Los esquemas de validación también dan los tipos de TypeScript y los mensajes en español. |
| Concurrencia optimista (ETag, If-Match) | Nadie queda bloqueado al leer; solo se verifica al guardar. |

## Decisiones de la fase 1

| Decisión | Motivo |
| --- | --- |
| TypeScript en modo estricto | Los errores de datos (un campo que falta, un `null` inesperado) se detectan al compilar y no en la sustentación. |
| Sin dependencias en producción | El motor son solo operaciones aritméticas; menos dependencias es menos riesgo y menos mantenimiento. |
| Corredor de pruebas nativo de Node | Viene con Node, no hay que instalarlo. Se probó Vitest 5, pero `npm install` fallaba con npm 10.9 al resolver sus dependencias. |
| Versiones fijas en `package.json` | La instalación da el mismo resultado hoy y dentro de un año. |
| El HTML original se conserva en `legacy/` | Es el patrón de comparación: las pruebas lo ejecutan y exigen los mismos números. |
| Formato de números propio, sin `Intl` | El texto de una alerta es idéntico en el servidor y en cualquier navegador. |

## Modelo de datos

El motor trabaja con un objeto `Tablero`. Desde la fase 2 cada lista es una tabla de
PostgreSQL; el diagrama entidad-relación está en [fase-2-api.md](fase-2-api.md).

| Entidad | Qué guarda | Cantidad en el caso |
| --- | --- | --- |
| `Indicador` | Objetivo del BSC, línea base, meta, plazo y acciones que lo mueven | 14 |
| `Medicion` | Valor real de un indicador en un mes | Las que se registren |
| `Accion` | Acción del plan: fase, responsable, inicio, fin y avance real | 13 |
| `Proyecto` | Proyecto del PETI: costo, beneficio, cronograma e impactos | 3 |
| `Criterio` | Criterio de madurez: nivel actual, meta, riesgo y principio ISO 38500 | 17 |
| `Evaluacion` | Una aplicación del diagnóstico BSC: 40 puntajes | 1 (línea base) |
| `Riesgo` | Riesgo del plan: probabilidad, impacto y respuesta | 5 |
| `Parametros` | Umbrales del semáforo y supuestos del modelo | 1 |
| `Escenario` | Ritmo, retraso, efectividad, sobrecosto y qué se financia | Los que se guarden |

El contenido que no cambia (mapa estratégico, enunciados del diagnóstico, DOFA, Porter,
cadena de valor, CEIPA) está en `REFERENCIA`.
