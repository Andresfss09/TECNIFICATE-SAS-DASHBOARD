# Documento final del proyecto

**Tablero de gobierno de TI para el CIO de TECNIFICATE S.A.S.**
Versión 1.0.1 · Gobierno y Servicios de TI · Universidad Santiago de Cali · 2026B

## 1. Resumen

TECNIFICATE S.A.S. es una empresa de software de Girardot con diez empleados. Su
diagnóstico de gobierno de TI la ubica en un nivel de madurez de 1,65 sobre 5 («En
desarrollo») y señala como causa principal que **no mide su desempeño**: no hay
indicadores, nadie responde formalmente por los cambios y las decisiones de TI no se
siguen en el tiempo.

El curso produjo un plan para esa empresa: un mapa estratégico con 14 objetivos de
Balanced Scorecard (BSC), un modelo de madurez de 17 criterios, un plan de 13 acciones
en 4 fases y un portafolio de 3 proyectos. Este proyecto convierte ese plan en una
**aplicación web** con la que el CIO y su equipo pueden seguirlo durante sus 36 meses:

- registrar mediciones reales y ver el semáforo de cada indicador;
- mover el tiempo y los supuestos para ver a dónde lleva el plan;
- saber quién cambió cada dato y cuándo;
- entregar a la dirección un informe en PDF del período;
- cargar el seguimiento desde Excel, que es como la empresa ya trabaja.

Se construyó en cinco fases, cada una probada antes de pasar a la siguiente. La
versión final tiene 374 pruebas automáticas, incluidas 31 que manejan la aplicación
completa en un navegador con cada rol.

## 2. El problema

### La empresa

| Dato | Valor |
| --- | --- |
| Ubicación | Girardot, Cundinamarca |
| Fundación | 2014; formalizada en 2016 |
| Sector | Software y servicios de TI |
| Personal | 10 empleados, 5 en TI |
| Productos | Apolo Académico, Apolo II Mobile, Portal ERP, AulaCloud |

### Lo que encontró el diagnóstico

El diagnóstico BSC de gobierno de TI (40 enunciados) identificó cuatro causas críticas,
cada una con los objetivos de COBIT 2019 que la atienden:

| Causa | Objetivos COBIT 2019 |
| --- | --- |
| C1 · No hay sistema de medición del desempeño | MEA01 · EDM02 |
| C2 · Sin gobierno de TI ni arquitectura empresarial | EDM01 · APO02 · APO03 |
| C3 · Sistemas de información fragmentados | APO14 · BAI03 |
| C4 · Talento desconectado de la estrategia | APO07 · BAI08 |

En la lectura según ISO/IEC 38500, el principio más bajo es **Responsabilidad**, con
20 sobre 100: los criterios C04 *Gestión de cambios y despliegues* y C17 *Indicadores y
medición del desempeño* están en nivel 1 con riesgo alto. El criterio C13 *Protección
de datos y seguridad de la información* tiene riesgo 3, «sin controles formales
documentados».

### Por qué no bastaba el tablero en HTML

En el curso ya se había sustentado un tablero en un solo archivo HTML. Calculaba bien
y era dinámico, pero tenía los límites de un archivo:

| Límite del HTML | Consecuencia para el gobierno de TI |
| --- | --- |
| Los datos viven en el navegador de una persona | No hay una fuente única: cada copia puede decir algo distinto |
| No hay usuarios | Cualquiera cambia cualquier cosa, y no se sabe quién fue |
| No hay historial | No se puede rendir cuentas de un cambio, justo el principio más bajo del caso |
| No hay reporte formal | Lo que llega a la dirección es una captura de pantalla |

## 3. Objetivos

**General.** Construir una aplicación web multiusuario que permita al CIO de
TECNIFICATE gobernar el plan de TI del caso: medir, simular, decidir y rendir cuentas,
con los mismos cálculos del tablero ya aprobado.

**Específicos.**

1. Separar las reglas del negocio en un motor de cálculo probado, que dé exactamente
   los mismos resultados que el tablero HTML.
2. Guardar los datos en una base PostgreSQL y exponerlos con una API REST validada y
   documentada.
3. Implementar roles según la separación de gobierno y gestión de ISO/IEC 38500, y un
   historial inalterable de cada cambio.
4. Ofrecer una interfaz web tan inmediata como el tablero original, que funcione para
   varias personas a la vez.
5. Producir el informe de gobierno en PDF e importar el seguimiento desde Excel.

## 4. La solución

### Arquitectura

```mermaid
flowchart LR
  subgraph Navegador
    W["Interfaz web<br>React"] --> E1["Motor de cálculo"]
  end
  subgraph Servidor
    A["API REST<br>Fastify"] --> E2["Motor de cálculo"]
    A --> DB[("PostgreSQL<br>datos, usuarios,<br>historial")]
    A --> R["Informe PDF<br>e importación Excel"]
  end
  W -- "HTTPS, JSON<br>cookie de sesión" --> A
```

El mismo motor corre en el navegador y en el servidor. En el navegador, mover el mes o
el simulador recalcula al instante, sin esperar a la red. En el servidor, el informe
PDF usa esos mismos números, así que la pantalla y el papel nunca difieren.

| Parte | Tecnología | Qué hace |
| --- | --- | --- |
| `packages/engine` | TypeScript, sin dependencias | Avance del plan, indicadores, semáforos, madurez, presupuesto, alertas |
| `apps/api` | Node 22, Fastify 5, Zod 4, PostgreSQL | Datos, validación, permisos, historial, informe y Excel |
| `apps/web` | React 19, Vite, TanStack Query | Las vistas del tablero, los formularios y el simulador |

### Las cinco fases

| Fase | Entregó | Documento |
| --- | --- | --- |
| 1 · Motor | El cálculo del tablero como función pura, con paridad exacta frente al HTML en el caso base y en 300 casos aleatorios | [fase-1-motor.md](fase-1-motor.md) |
| 2 · Datos y API | Esquema PostgreSQL con restricciones de dominio, 9 entidades, API REST con documentación OpenAPI y control de concurrencia | [fase-2-api.md](fase-2-api.md) |
| 3 · Usuarios | Tres roles, permisos por ruta y por campo, contraseñas con scrypt, sesiones revocables, historial protegido por disparadores | [fase-3-seguridad.md](fase-3-seguridad.md) |
| 4 · Interfaz | La aplicación web con las vistas del tablero, edición por rol, avisos de cambios de otras personas y diseño adaptable | [fase-4-web.md](fase-4-web.md) |
| 5 · Reportes | Informe de gobierno en PDF, importación desde Excel con vista previa, documentación final | [fase-5-reportes-excel.md](fase-5-reportes-excel.md) |

## 5. Alineación con los marcos del curso

### ISO/IEC 38500

La norma pide que la dirección **evalúe, dirija y monitoree** la TI, y separa ese
gobierno de la gestión del día a día. Los roles de la aplicación siguen esa separación:

| Rol | Papel | Ejemplos de lo que solo él puede hacer |
| --- | --- | --- |
| CIO | Gobierna: evalúa y dirige | Pesos de las perspectivas y los objetivos, parámetros del modelo, metas de madurez, usuarios |
| Gerente | Gestiona | Metas de los indicadores, fechas y responsables del plan, portafolio, riesgos, escenarios |
| Analista | Monitorea | Mediciones, avance real, nivel observado de los criterios |

Cómo atiende la aplicación cada principio:

| Principio | Lo que hace la aplicación |
| --- | --- |
| Responsabilidad | Cada cambio queda con autor, rol, fecha, antes y después; nadie puede alterar el historial, ni con SQL. El informe incluye una sección de rendición de cuentas. |
| Estrategia | El mapa estratégico del BSC con sus relaciones causa-efecto; el CIO fija el peso de cada perspectiva y objetivo. |
| Adquisición | El portafolio del PETI con la priorización Cassidy y la relación beneficio/costo de cada proyecto, también bajo escenarios adversos. |
| Desempeño | Las mediciones reales frente a la meta y al avance esperado, con semáforo y alertas para la dirección. |
| Conformidad | Permisos revisados en cada petición, controles de seguridad probados y un registro de eventos de seguridad. |
| Comportamiento humano | Cada persona ve qué le corresponde y por qué; los formularios explican quién puede cambiar lo que su rol no puede. |

### COBIT 2019

| Objetivo | Dónde se ve en la aplicación |
| --- | --- |
| EDM01 · Marco de gobierno | Roles y permisos en una política única que se revisa de un vistazo; sin regla para una ruta, el servidor no arranca |
| EDM02 · Entrega de beneficios | Beneficio y costo acumulados por proyecto, B/C por escenario |
| APO02 · Estrategia | Mapa estratégico BSC y PETI |
| APO12 · Riesgo | Mapa de riesgos por probabilidad e impacto, con su respuesta |
| APO13 · Seguridad | Contraseñas con hash, sesiones revocables, bloqueo por intentos, política de contenido |
| APO14 · Datos | Una sola base con restricciones de dominio; validación de todo lo que entra, también desde Excel; respaldos |
| BAI06 · Cambios de TI | Historial de cada cambio y concurrencia optimista: nadie pisa el trabajo de otro |
| MEA01 · Monitoreo del desempeño | Mediciones, semáforos, alertas, trayectorias e informe del período |

### Balanced Scorecard

Las cuatro perspectivas del caso (finanzas, clientes, procesos internos, aprendizaje
y crecimiento) con sus 14 objetivos, indicadores, líneas base, metas y plazos. Cada
indicador muestra su avance frente al esperado para el corte y su estado (normal,
moderado o crítico). Los objetivos se mueven por las acciones del plan y por el efecto
de los objetivos que los anteceden en el mapa.

## 6. Seguridad

| Control | Cómo |
| --- | --- |
| Contraseñas | scrypt con sal; al menos 10 caracteres, letras y números; temporales que hay que cambiar |
| Sesiones | Token aleatorio guardado solo como hash; cookie httpOnly y SameSite=Strict; vence a las 8 horas sin uso y a las 24 |
| Fuerza bruta | Bloqueo de la cuenta tras cinco intentos y límite por dirección IP |
| Permisos | Por ruta y por campo, en un solo archivo; todo lo que no tiene regla se niega |
| Datos que llegan | Esquemas Zod en cada ruta; el Excel se revisa contra bombas zip antes de abrirse |
| Navegador | Política de contenido que solo permite el propio servidor; sin recursos externos |
| Historial | Protegido por disparadores de la base: no se puede editar ni borrar |

Para comprobar que las pruebas detectan fallas de seguridad, se dañó a propósito cada
control y se corrieron las pruebas: todas las fallas se detectaron.

## 7. Calidad

| Conjunto | Pruebas | Qué cubre |
| --- | --- | --- |
| Motor | 87 | Cálculos, casos límite y paridad con el HTML en 300 casos aleatorios |
| API | 244 | Rutas, validación, concurrencia, permisos de las 64 rutas con cada rol, historial, informe y Excel |
| Interfaz, sin navegador | 12 | Cliente HTTP, direcciones del informe y de la plantilla |
| Navegador (Chromium) | 31 | La aplicación completa por rol: entrar, editar, dos personas a la vez, simulador, informe, importación, teléfono, tema oscuro |
| **Total** | **374** | |

Las pruebas de la API pasan con PGlite y contra PostgreSQL 17.11 y 16.15 nativos, con
un pool de 10 conexiones simultáneas.

La verificación final contra PostgreSQL 16 encontró un fallo real: si el servidor de
base de datos cerraba una conexión que la API tenía libre (al reiniciarse, por
ejemplo), la API entera se detenía. Se corrigió para que lo registre y abra otra
conexión, y se agregó una prueba que corta la red a propósito.

`npm audit` no reporta vulnerabilidades.

## 8. Cómo ejecutarla

Requiere Node.js 22, 24 o 26.

```bash
npm install
npm run db:demo     # el tablero del caso y un usuario por rol
npm run dev         # interfaz en http://localhost:5173
```

Usuarios de demostración: `cio@tecnificate.demo`, `gerente@tecnificate.demo` y
`analista@tecnificate.demo`, con la contraseña `Tablero-Demo-2026`.

Para producción, `npm run build` y `npm start` sirven todo en un solo puerto, o
`docker compose up --build` con PostgreSQL 17. Para compartirla con un enlace, el
[README](../README.md#publicar-en-internet) explica cómo publicarla gratis en Render
desde GitHub. El [manual de usuario](manual-de-usuario.md) explica el uso diario.

## 9. Limitaciones

- **Docker** está configurado pero no se pudo construir en el entorno de desarrollo.
- Las pruebas automáticas se corrieron en **Linux** con el navegador **Chromium**. En
  **Windows** se instaló y se usó la aplicación sin problemas, pero sin correr las
  pruebas. Firefox, Safari y macOS no se probaron.
- La API no cifra la conexión por sí misma: en producción va detrás de un proxy con
  certificado (Nginx, Caddy o el de la nube).
- No hay recuperación de contraseña por correo: la restablece el CIO.
- El modelo de cálculo es el del caso: las relaciones entre objetivos y los efectos de
  cada acción son supuestos del plan, no datos medidos.
- La integración continua está escrita pero no se ejecutó en GitHub.

## 10. Trabajo futuro

- Enviar el informe mensual por correo a la dirección con una tarea programada.
- Inicio de sesión con la cuenta de la empresa (Microsoft o Google).
- Registrar mediciones automáticamente desde los sistemas de origen (ERP, mesa de
  ayuda).
- Calibrar el modelo con los datos reales del primer año.
- Varios tableros por área con un consolidado para la gerencia general.

## 11. Guion de sustentación (unos 10 minutos)

Antes de empezar: `npm run db:demo` y `npm run dev`, el navegador abierto en
<http://localhost:5173> y el informe de ejemplo a mano por si falla la red.

| Minuto | Qué mostrar | Qué decir |
| --- | --- | --- |
| 0–1 | Esta sección 2 | El caso: madurez 1,65, no mide su desempeño, Responsabilidad en 20 sobre 100. El tablero HTML funcionaba para una persona; el gobierno de TI necesita una fuente única, roles e historial. |
| 1–2 | Entrar como **gerente**, Resumen | El plan en el mes 0. Mover el riel al mes 12: todo recalcula al instante, sin red, porque el motor corre en el navegador. |
| 2–3 | Escenario **Pesimista**, luego **Simular** y bajar la efectividad | En el mes 12 del pesimista el B/C cae a 0,97: el plan deja de pagarse. El simulador muestra la diferencia frente al plan. Esta es la conversación con la dirección: qué pasa si el plan se atrasa. |
| 3–4 | **Informe PDF** | El informe del corte que estoy viendo, con la simulación en la portada. Mostrar la sección de rendición de cuentas. |
| 4–5 | Otra ventana como **analista**: Scorecard, registrar una medición | El analista mide. Volver a la ventana del gerente: aparece el aviso «Otra persona actualizó el tablero». |
| 5–6 | Como analista, intentar cambiar la fecha de una acción | El campo está deshabilitado y dice quién puede. Mostrar en `ejemplos.http` que la API responde 403 aunque se salte la interfaz. |
| 6–7 | Datos: plantilla Excel con un error, subirla | La vista previa muestra la celda con el error y no guarda nada. Corregir, aplicar. |
| 7–8 | Historial | Quién hizo cada cambio, con qué rol, antes y después. Esto es el principio de Responsabilidad hecho software. No se puede borrar, ni con SQL. |
| 8–9 | Entrar como **CIO**: Usuarios y eventos de seguridad | El CIO gobierna: decide los pesos y administra quién accede. Los intentos fallidos quedan registrados. |
| 9–10 | Sección 7 de este documento | 374 pruebas, 31 de ellas en un navegador real por rol. Cerrar con las limitaciones y el trabajo futuro. |

### Preguntas probables

**¿Por qué no se hizo en Power BI o Excel?**
Ninguno de los dos da roles con permisos por campo, historial inalterable ni
simulación de escenarios con las reglas del caso. Excel se conserva como entrada de
datos, que es donde aporta.

**¿Cómo saben que los cálculos están bien?**
El motor se compara contra el tablero HTML que ya se había sustentado: mismos
resultados en el caso base y en 300 casos aleatorios. El informe PDF usa ese mismo
motor.

**¿Qué pasa si dos personas editan a la vez?**
Cada cambio lleva la revisión del tablero que la persona estaba viendo. Si otra guardó
antes, la API rechaza el segundo cambio con 412 y la interfaz pide revisar y repetir.
Nadie pierde trabajo sin saberlo.

**¿Por qué tres roles y no más?**
Corresponden a evaluar y dirigir, gestionar y monitorear. Los permisos están separados
de los roles, así que agregar uno (por ejemplo, un auditor de solo lectura) es agregar
una línea a la política.

**¿Qué costaría ponerlo en producción?**
Todo es software libre. Basta un servidor pequeño con Node y PostgreSQL, o un servicio
administrado en la nube, más un certificado HTTPS gratuito.

## Anexo: documentos del proyecto

| Documento | Para qué |
| --- | --- |
| [README.md](../README.md) | Cómo instalar y ejecutar |
| [manual-de-usuario.md](manual-de-usuario.md) | Uso diario por rol |
| [arquitectura.md](arquitectura.md) | Visión general y decisiones de cada fase |
| [fase-1-motor.md](fase-1-motor.md) a [fase-5-reportes-excel.md](fase-5-reportes-excel.md) | Detalle técnico y preguntas de cada fase |
| [ejemplos/](ejemplos/) | Un informe PDF y una plantilla de Excel generados por la aplicación |
| [CHANGELOG.md](../CHANGELOG.md) | Qué cambió en cada versión |
| [apps/api/ejemplos.http](../apps/api/ejemplos.http) | Peticiones a la API listas para la sustentación |
