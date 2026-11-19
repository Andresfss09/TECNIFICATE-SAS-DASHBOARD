# Fase 3 · Usuarios, roles e historial de cambios

La API ya no está abierta: cada persona inicia sesión, cada rol puede hacer solo lo
que le corresponde y cada cambio queda registrado con su autor, la fecha y el valor
de antes y de después. Nadie puede borrar ni alterar ese registro, ni siquiera con SQL
directo.

## Por qué esta fase, según el propio caso

El diagnóstico de madurez de TECNIFICATE señala justo lo que esta fase resuelve:

| Hallazgo del caso | Qué hace la aplicación |
| --- | --- |
| **Responsabilidad** es el principio de ISO/IEC 38500 más bajo: 20 sobre 100. Sus dos criterios, C04 *Gestión de cambios y despliegues* y C17 *Indicadores y medición del desempeño*, están en nivel 1 con riesgo 3. | Cada cambio queda atribuido a una persona y a un rol. Una medición registrada dice quién la registró. |
| C13 *Protección de datos y seguridad de la información* tiene riesgo 3: «sin controles formales documentados (A2, A4)». | Contraseñas con hash, sesiones revocables, bloqueo por intentos, permisos por rol. |
| Amenaza **A4** *Vulnerabilidad de activos*: «robo o compromiso de activos tecnológicos e información». | Los tokens se guardan como hash: quien lea la base no puede usar las sesiones. |
| Estrategia **FA3**: «usar el conocimiento del ERP para controles de acceso, respaldos y protección de activos». | Control de acceso por rol y, para un tablero eliminado, una copia completa en el historial. |

## Roles: separar gobernar, gestionar y monitorear

ISO/IEC 38500 distingue a quien **evalúa y dirige** la TI (gobierno) de quien la
**gestiona**. COBIT lo resume en el ciclo Evaluar, Dirigir, Monitorear. Los tres roles
siguen esa separación:

| Rol | Papel en ISO/IEC 38500 | Qué hace en la aplicación |
| --- | --- | --- |
| **CIO** | Gobierna: evalúa y dirige | Fija los parámetros del modelo, los pesos de las perspectivas y de los objetivos estratégicos y las metas de madurez. Elimina tableros. Administra los usuarios. Ve los eventos de seguridad. |
| **Gerente** | Gestiona | Ajusta el plan de acción, las metas de los indicadores, el portafolio, los riesgos y los escenarios. Crea tableros. |
| **Analista** | Monitorea | Registra mediciones, el avance real de las acciones, el nivel observado de los criterios y las evaluaciones del diagnóstico. |

Cada rol puede todo lo del rol de abajo y algo más (una prueba lo comprueba). Todos
pueden leer los tableros y el historial de cambios: la transparencia también es parte
del principio de Responsabilidad.

### Matriz de permisos

| Permiso | Qué permite | CIO | Gerente | Analista |
| --- | --- | :-: | :-: | :-: |
| `tablero:leer` | Ver tableros, cálculos, alertas y simulaciones | ✓ | ✓ | ✓ |
| `seguimiento:registrar` | Mediciones, avance real, nivel observado de los criterios, evaluaciones del diagnóstico | ✓ | ✓ | ✓ |
| `historial:leer` | Historial de cambios | ✓ | ✓ | ✓ |
| `plan:editar` | Plan de acción, metas de los indicadores, proyectos, riesgos, escenarios, datos del tablero | ✓ | ✓ | |
| `tablero:crear` | Crear, copiar e importar tableros | ✓ | ✓ | |
| `gobierno:editar` | Parámetros del modelo, pesos, metas y riesgos de madurez, reemplazar todo el contenido | ✓ | | |
| `tablero:eliminar` | Eliminar tableros | ✓ | | |
| `seguridad:leer` | Eventos de seguridad: accesos, bloqueos, usuarios | ✓ | | |
| `usuarios:administrar` | Crear usuarios, cambiar roles, desactivar, restablecer contraseñas | ✓ | | |

De las 61 rutas, 3 son públicas (salud del servicio, iniciar y cerrar sesión), 3 piden
solo una sesión (quién soy, cambiar la contraseña propia, ver los roles), y el resto un
permiso: el analista puede usar 32, el gerente 45 y el CIO las 55.

### Permisos por campo

Dos rutas exigen un permiso mayor según los campos que se envían:

| Ruta | Campo | Quién |
| --- | --- | --- |
| `PATCH /acciones/:codigo` | `avanceReal` | Los tres roles |
| | fechas, fase, responsable y los demás | CIO y gerente |
| `PATCH /criterios/:codigo` | `nivelActual`, `evidencia` | Los tres roles |
| | `accionesIds`, `vinculoSupuesto` | CIO y gerente |
| | `nivelMeta`, `riesgo`, `principioIso`, `nombre` | Solo el CIO |

Si el analista envía `{ "avanceReal": 40, "fin": 12 }`, recibe 403 con el detalle del
campo que no puede cambiar, y no se guarda nada: ni siquiera el avance.

### Dónde vive la política

Toda la política está en un solo archivo, `apps/api/src/seguridad/politica.ts`, una
línea por ruta. Así se revisa de un vistazo. La aplicación la aplica en tres momentos:

1. **Al arrancar**: cada ruta busca su regla. Una ruta sin regla impide que la
   aplicación arranque. No hay forma de dejar una ruta abierta por olvido: es
   *denegar por defecto*. Una prueba quita una regla y comprueba que la aplicación no
   arranca.
2. **Al llegar la petición** (`onRequest`), antes de leer el cuerpo: sesión válida,
   contraseña temporal pendiente y permiso del rol. Quien no tiene permiso recibe 403
   aunque su cuerpo sea inválido; no aprende nada del esquema.
3. **Después de validar el cuerpo** (`preHandler`): los permisos por campo.

La documentación de `/docs` muestra en cada ruta qué permiso pide y qué roles lo tienen;
se genera de la misma política.

## Modelo de datos

La migración `002_usuarios_y_auditoria.sql` agrega tres tablas.

```mermaid
erDiagram
  usuario ||--o{ sesion : "abre"
  usuario ||--o{ auditoria : "hace"
  tablero ||..o{ auditoria : "sin clave foránea"
  usuario {
    uuid id PK
    text correo UK "en minúsculas"
    text nombre
    text rol "cio, gerente o analista"
    text clave_hash "scrypt"
    boolean activo
    boolean debe_cambiar_clave
    smallint intentos_fallidos
    timestamptz bloqueado_hasta
  }
  sesion {
    char64 token_hash PK "SHA-256 del token"
    uuid usuario_id FK
    timestamptz expira_en "8 h sin uso"
    timestamptz vence_en "24 h como máximo"
  }
  auditoria {
    bigint id PK
    timestamptz ocurrido_en
    uuid usuario_id FK
    text usuario_nombre "copia"
    text usuario_rol "copia"
    uuid tablero_id
    text tablero_nombre "copia"
    text tipo "cambio o seguridad"
    text resumen
    jsonb cambios "antes y después"
    integer revision
  }
```

Decisiones del esquema:

- **Los usuarios no se borran, se desactivan.** La clave foránea de `auditoria` hacia
  `usuario` no tiene cascada: la base rechaza borrar a alguien con historial.
- **El historial guarda copias** del nombre y el rol de la persona y del nombre del
  tablero. Si a alguien le cambian el rol, sus cambios anteriores siguen diciendo con
  qué rol los hizo. Si se elimina un tablero, su historial sigue legible; por eso
  `tablero_id` no tiene clave foránea.
- **El historial no se puede alterar.** Dos disparadores (`auditoria_inmutable` y
  `auditoria_sin_vaciar`) rechazan `update`, `delete` y `truncate` sobre `auditoria`,
  también desde SQL directo. Solo se pueden agregar filas.
- Las restricciones validan el formato del correo (en minúsculas), el rol y que la
  contraseña guardada tenga el formato de scrypt.

## Autenticación

```mermaid
sequenceDiagram
  participant C as Cliente
  participant A as API
  participant B as Base
  C->>A: POST /auth/sesion { correo, clave }
  A->>B: usuario por correo
  A->>A: scrypt(clave) y comparación en tiempo constante
  A->>B: guarda SHA-256(token), vence en 8 h (máximo 24 h)
  A-->>C: token + cookie httpOnly, SameSite=Strict
  C->>A: GET /tableros/… (cookie o Authorization: Bearer)
  A->>B: sesión vigente y rol actual del usuario
  A->>A: ¿el rol tiene el permiso de la ruta?
  A-->>C: 200, o 401 sin sesión, o 403 sin permiso
```

### Contraseñas

- Se guardan con **scrypt** (N = 32 768, r = 8, p = 1, sal aleatoria de 16 bytes, clave
  de 32 bytes): `scrypt$32768$8$1$<sal>$<hash>`. scrypt es lento a propósito y usa
  32 MB de memoria por cálculo, lo que encarece probar millones de contraseñas, incluso
  con tarjetas gráficas. Viene con Node: no hay que instalar nada.
- Se comparan con `timingSafeEqual`, que tarda lo mismo acierte o no.
- Si el correo no existe, igual se calcula un scrypt contra un hash señuelo. Así la
  respuesta tarda lo mismo y no revela qué correos están registrados. El mensaje
  también es el mismo: «El correo o la contraseña no son correctos».
- **Política**: al menos 10 caracteres, letras y números, que no sea una contraseña
  común (`password123`, `tecnificate123`…) y que no contenga el correo. Los mensajes
  dicen qué falta.
- **Contraseñas temporales**: el CIO crea usuarios y restablece contraseñas con una
  temporal (generada al azar si no la escribe, del estilo `k7Pm-Q2xd-Ws9a-Hn3B`).
  Con ella la persona solo puede ver su sesión y cambiarla; cualquier otra ruta
  responde 403 hasta que lo haga.

### Sesiones

- El token es un valor aleatorio de 256 bits. La base guarda su SHA-256: quien lea la
  tabla `sesion` no puede usar las sesiones (amenaza A4).
- Vence tras **8 horas sin uso** y, en todo caso, a las **24 horas**.
- Viaja en una cookie `httpOnly` (JavaScript no la puede leer, lo que protege de un
  script malicioso), `SameSite=Strict` (otro sitio no puede usarla) y `Secure` cuando
  la conexión es HTTPS. También se devuelve en el cuerpo, para clientes como Postman o
  scripts, que la envían en `Authorization: Bearer`.
- **Se puede revocar**: cerrar sesión la borra de la base; cambiar la contraseña cierra
  las demás sesiones de esa persona; desactivar a alguien o restablecer su contraseña
  cierra todas las suyas.
- El rol se lee de la base en cada petición: un cambio de rol rige desde la siguiente,
  sin que la persona tenga que volver a entrar.

**¿Por qué no JWT?** Un JWT es válido hasta que vence; para revocarlo antes hay que
mantener una lista en la base, y entonces ya no ahorra la consulta. Con una sesión en
la base, cerrar sesión o desactivar a alguien surte efecto de inmediato.

### Bloqueos

| Control | Regla | Contra qué |
| --- | --- | --- |
| Por cuenta | 5 contraseñas equivocadas seguidas bloquean la cuenta 15 minutos. Un acierto reinicia la cuenta. El CIO puede desbloquear al restablecer la contraseña. | Probar muchas contraseñas contra un correo |
| Por IP | 20 intentos fallidos en 15 minutos desde la misma IP responden 429 | Probar pocas contraseñas contra muchos correos |

Equivocarse con la contraseña actual al cambiarla también cuenta como intento fallido:
una sesión robada no sirve para adivinar la contraseña.

### Otras protecciones

- Cabeceras en las respuestas de la API: `Cache-Control: no-store` (los datos de una
  sesión no quedan en cachés), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`
  y una política de contenido que impide incrustar la API en otra página.
- La API solo acepta cuerpos JSON. Un formulario de otro sitio no puede enviar JSON sin
  permiso del navegador, y la cookie `SameSite=Strict` no viaja desde otro sitio: entre
  las dos cosas, no hace falta un token anti-CSRF.

## Historial de cambios

### Cómo se registra

Toda modificación de un tablero pasa por `modificarTablero` (`repos/cambios.ts`), que
dentro de una sola transacción:

1. bloquea la fila del tablero y comprueba la revisión (como en la fase 2);
2. toma una **foto** del tablero completo;
3. aplica el cambio;
4. toma otra foto y calcula las **diferencias** campo por campo;
5. sube la revisión y guarda una entrada en `auditoria` con el autor, el rol, la IP,
   la ruta usada, un resumen legible y la lista de diferencias.

Con este diseño ninguna ruta tiene que contar lo que hizo: no se puede olvidar un campo
ni registrar algo que al final no se guardó. Si cualquier paso falla, no queda ni el
cambio ni su registro. Una prueba lanza diez ediciones simultáneas y comprueba que
queda una sola entrada, la del cambio que ganó.

Cada diferencia tiene esta forma:

```json
{
  "entidad": "medicion",
  "id": "F1/4",
  "etiqueta": "Medición de F1, mes 4",
  "campo": "valor",
  "antes": 72,
  "despues": 68
}
```

El cálculo entra en los objetos (`fases.2`, `proyectos.PY3`) y en las listas de valores
simples (`puntajes[4]`, `impactos[1]`): cambiar un puntaje del diagnóstico es una
diferencia, no cuarenta. Una entidad nueva o eliminada aparece completa en `despues` o
en `antes`. Por encima de 300 diferencias (por ejemplo, al reemplazar todo el
contenido) el detalle se recorta y la última entrada dice cuántas se omitieron.

### Qué más se registra

| Evento | Tipo |
| --- | --- |
| Crear, copiar, importar y eliminar tableros | cambio |
| Iniciar y cerrar sesión, intentos fallidos, bloqueos | seguridad |
| Cambiar la contraseña propia | seguridad |
| Crear usuarios, cambiar nombre, rol o estado, restablecer contraseñas | seguridad |

Al **eliminar un tablero**, la entrada guarda una copia completa de su contenido. Para
recuperarlo basta con enviarla a `POST /tableros/importar`; una prueba lo hace y
compara el resultado con el original.

### Cómo se consulta

- `GET /tableros/:id/historial`: los cambios de un tablero, del más reciente al más
  antiguo. Filtros: `usuario`, `entidad` (por ejemplo `medicion`), `limite` y `antesDe`
  para pedir la página siguiente.
- `GET /historial`: todo, incluidos los tableros eliminados. Los eventos de seguridad
  (`tipo=seguridad`) y las direcciones IP solo los ve el CIO.

## Primer arranque

Si la base no tiene usuarios, la API crea un CIO:

- Con `ADMIN_CORREO` y `ADMIN_CLAVE`, usa esos datos.
- Sin `ADMIN_CLAVE`, genera una contraseña temporal y la escribe **una sola vez** en el
  registro del servidor. Al entrar, el sistema pide cambiarla.

Para presentar el proyecto en clase hay un usuario de demostración por rol:

```bash
npm run db:demo
```

| Correo | Rol |
| --- | --- |
| `cio@tecnificate.demo` | CIO |
| `gerente@tecnificate.demo` | Gerente |
| `analista@tecnificate.demo` | Analista |

Los tres usan la contraseña `Tablero-Demo-2026`. También se crean al arrancar con
`USUARIOS_DEMO=true`. Son solo para la demostración: no los use con datos reales.

## Rutas nuevas

| Método | Ruta | Quién | Qué hace |
| --- | --- | --- | --- |
| POST | `/auth/sesion` | Público | Inicia sesión |
| DELETE | `/auth/sesion` | Público | Cierra la sesión |
| GET | `/auth/yo` | Con sesión | Usuario, rol y permisos |
| PUT | `/auth/clave` | Con sesión | Cambia la contraseña propia |
| GET | `/auth/roles` | Con sesión | Roles y permisos |
| GET | `/usuarios` | CIO | Lista los usuarios |
| POST | `/usuarios` | CIO | Crea un usuario con contraseña temporal |
| GET | `/usuarios/:id` | CIO | Un usuario |
| PATCH | `/usuarios/:id` | CIO | Nombre, rol o estado |
| POST | `/usuarios/:id/clave` | CIO | Restablece la contraseña |
| GET | `/tableros/:id/historial` | Todos | Historial de un tablero |
| GET | `/historial` | Todos (seguridad: CIO) | Historial completo |

Códigos de error nuevos: `401 no-autenticado`, `403 prohibido` y
`429 demasiados-intentos` (con la cabecera `Retry-After`).

En `/docs`, inicie sesión con `POST /auth/sesion`, copie el `token` y péguelo en el
botón **Authorize**. Las peticiones de `apps/api/ejemplos.http` ya lo hacen solas.

## Cómo se probó

| Prueba | Qué comprueba |
| --- | --- |
| `sesion.test.ts` (16) | Inicio de sesión, cookie y Bearer, mismos mensajes para correo inexistente y contraseña equivocada, hash del token y de la contraseña, vencimiento a las 8 y a las 24 horas, cierre, bloqueo por cuenta y por IP, contraseña temporal, cabeceras |
| `permisos.test.ts` (68) | Cada una de las 61 rutas con cada rol y sin sesión, frente a la política; que la política y las rutas coinciden; que una ruta sin regla no arranca; permisos por campo; cambio de rol en caliente |
| `usuarios.test.ts` (10) | Crear, editar, desactivar y restablecer; política de contraseñas; nunca quedar sin un CIO activo |
| `historial.test.ts` (17) | Autor, rol, antes y después de cada cambio; nada registrado si el cambio falla; concurrencia; paginación y filtros; quién ve qué; recuperar un tablero eliminado; inmutabilidad desde SQL; recorte de cambios grandes |
| `migracion.test.ts` (1) | Una base de la fase 2 con datos se actualiza a la 002 sin perder nada |
| `servidor.test.ts` | El servidor real crea el CIO con contraseña temporal, exige cambiarla y conserva usuarios e historial al reiniciar |

Las 208 pruebas de la API pasan con PGlite (PostgreSQL 18.6), con PostgreSQL 17.11
nativo y con PostgreSQL 16 nativo, estos dos con 10 conexiones simultáneas.

**Prueba de mutación.** Para saber si las pruebas detectan fallas de seguridad, se
dañó a propósito cada control, uno a la vez, y se corrieron las pruebas:

| Control dañado | Pruebas que fallaron |
| --- | --- |
| Quitar la revisión de permisos por rol | 27 |
| Quitar los permisos por campo | 2 |
| Guardar el token sin hash | 1 |
| Quitar el bloqueo por intentos | 2 |
| Quitar los disparadores que protegen el historial | 1 |
| Registrar el historial sin calcular las diferencias | 5 |

Todas las mutaciones se detectaron. Con el código restaurado, todo vuelve a pasar.

## Lo que esta fase no cubre

- **HTTPS.** La API no cifra la conexión por sí misma. En producción va detrás de un
  proxy (Nginx, Caddy o el balanceador de la nube) que pone el certificado; la cookie se
  marca `Secure` sola cuando la conexión es HTTPS.
- **El límite por IP vive en memoria.** Con varias copias de la API, cada una lleva su
  propia cuenta. El bloqueo por cuenta sí está en la base y vale para todas.
- **Un bloqueo revela que la cuenta existe.** A cambio, la persona sabe por qué no
  puede entrar. Es un compromiso entre seguridad y facilidad de uso.
- **Sin segundo factor ni recuperación por correo.** Si alguien olvida la contraseña,
  el CIO la restablece.
- **No se registran las lecturas**, solo los cambios y los eventos de seguridad.
- **La hora del historial** es la del servidor de base de datos (`now()`), no la de la
  API: la aplicación no puede falsearla.

## Preguntas que puede hacer el profesor

**¿Por qué tres roles y no más?**
Porque son los tres papeles que separa ISO/IEC 38500: quien gobierna (evalúa y
dirige), quien gestiona y quien monitorea. Agregar un rol es agregar una entrada en
`permisos.ts`; las rutas no cambian, porque piden permisos y no roles.

**¿Por qué las rutas piden permisos y no roles?**
Si una ruta dijera «solo CIO y gerente», al agregar un rol habría que revisar todas las
rutas. Con permisos, la ruta dice qué necesita (`plan:editar`) y la matriz dice qué rol
lo tiene. Es el modelo RBAC (control de acceso basado en roles).

**¿Cómo sabe que ninguna ruta quedó sin protección?**
Por dos lados. La aplicación no arranca si una ruta no tiene regla en la política. Y
la prueba `permisos.test.ts` recorre la política completa: llama cada ruta sin sesión y
con cada rol, y comprueba que la respuesta coincide con la regla.

**¿Qué pasa si alguien roba la base de datos?**
No obtiene contraseñas: obtiene hashes scrypt con sal, que hay que atacar uno por uno y
de forma lenta. Tampoco obtiene sesiones utilizables: la tabla tiene el SHA-256 de cada
token, no el token.

**¿Por qué scrypt y no SHA-256 para las contraseñas?**
SHA-256 es rápido: una tarjeta gráfica prueba miles de millones por segundo. scrypt es
lento y necesita mucha memoria por intento, lo que hace caro el ataque por fuerza bruta.
Para el token sí basta SHA-256: tiene 256 bits al azar, no se puede adivinar.

**¿El administrador puede borrar lo que hizo?**
No. Los disparadores de la base rechazan modificar o borrar el historial, sin importar
quién lo intente ni desde dónde. Ni siquiera el CIO desde la API, que no tiene ninguna
ruta para hacerlo.

**¿Cómo se relaciona el historial con la concurrencia de la fase 2?**
Se registran en la misma transacción. La entrada del historial lleva la revisión que
dejó el cambio, así que se puede saber qué versión del tablero produjo cada cambio, y
quién estaba editando cuando otra persona recibió un 412.

**¿Qué pasa si se elimina el único CIO?**
No se puede: la API rechaza quitarle el rol o desactivar al último CIO activo con un
409, porque sin él nadie podría administrar los accesos. La comprobación bloquea las
filas de los CIO, así que dos cambios simultáneos tampoco lo logran.

**¿Por qué el analista no puede borrar un riesgo pero sí una medición?**
Porque registrar y corregir mediciones es monitorear, su función. Decidir qué riesgos
gestiona el plan es gestión. Y si borra una medición, el historial guarda cuál era y
quién la borró.
