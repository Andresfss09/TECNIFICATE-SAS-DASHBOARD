# Cambios por versión

## 1.0.1 · Publicación en internet

**Nuevo**

- `TRUST_PROXY=true` para publicar la aplicación detrás de un proxy con HTTPS, como el
  de Render: la API toma la IP real de cada visita (para el límite de intentos y el
  historial) y marca la cookie de sesión como Secure.
- El README explica cómo publicarla gratis en Render desde GitHub.
- PGlite arranca con 16 MB de búfer compartido en vez de 128: abrir la base pasa de
  unos 290 a unos 165 MB, y la aplicación completa cabe en los 512 MB del plan gratuito
  de Render (unos 320 MB como máximo en la prueba).
- En Render, si la base PGlite no viene creada desde la compilación, el registro lo dice
  antes de que crearla agote la memoria.

**Corregido**

- `.gitignore` y `.dockerignore` excluían también `packages/engine/src/datos`, que tiene
  los datos del caso: un repositorio subido a GitHub o una imagen de Docker quedaban sin
  ellos y no compilaban. Ahora solo excluyen las bases locales de PGlite.
- El archivo `.env` no se leía, aunque `.env.example` decía que bastaba con copiarlo.
  Ahora la API y las tareas de base de datos lo leen; las variables del sistema tienen
  prioridad.

## 1.0.0 · Fase 5: informe, Excel y documentación final

**Nuevo**

- Informe de gobierno de TI en PDF (`GET /tableros/:id/informe.pdf`) con el corte, el
  escenario y la simulación de quien lo descarga: portada, resumen, Balanced
  Scorecard, madurez, portafolio, plan de acción, riesgos y rendición de cuentas.
- Botón **Informe PDF** en la barra superior de la interfaz.
- Plantilla de Excel con los datos actuales, listas desplegables y validación de celdas
  (`GET /tableros/:id/plantilla.xlsx`).
- Importación de mediciones y avances desde Excel con vista previa, errores por celda
  y aplicación en una sola transacción (`POST /tableros/:id/importar-excel`).
- Manual de usuario, documento final con guion de sustentación, este archivo.
- Ejemplos generados por la aplicación en `docs/ejemplos/`.

**Seguridad**

- El Excel se revisa contra bombas zip antes de abrirse (40 MB descomprimidos, 300
  partes, 5000 filas).
- `uuid` se fuerza a 11.1.1 y `fflate` a 0.8.3 para cerrar avisos de seguridad de
  dependencias indirectas. `npm audit`: sin vulnerabilidades.

**Corregido**

- Si PostgreSQL cerraba una conexión del pool (un reinicio del servidor de base de
  datos, un administrador que la termina, una caída de la red), la API se detenía.
  Ahora lo registra como advertencia y abre otra conexión cuando hace falta. Lo
  encontró la verificación final contra PostgreSQL 16; una prueba nueva corta la red a
  propósito.

**Cambios**

- En Datos, la tarjeta del respaldo en JSON se llama ahora «Respaldo del tablero» y
  la importación desde Excel aparece aparte, para los tres roles.
- La API pasa a la versión 1.0.0 (`/api/v1`, sin cambios incompatibles).

## 0.4.0 · Fase 4: interfaz web

- Aplicación en React 19 con las vistas del tablero sustentado: Resumen, Scorecard
  BSC, Madurez, Portafolio, Riesgos y brechas, Contexto, Datos e Historial.
- El motor calcula en el navegador: mover el corte o el simulador no hace peticiones.
- El corte viaja en la dirección (`?mes=12&esc=pes&ciclo=3`).
- Edición según el rol, con los campos que no le corresponden deshabilitados y
  explicados.
- Aviso de cambios de otras personas (consulta cada 15 segundos) y manejo del 412.
- Administración de usuarios, cambio de contraseña e historial con filtros.
- Tema claro y oscuro, diseño para teléfono, gráficos con vista de tabla.
- La API sirve la interfaz compilada con su política de contenido.
- Pruebas en Chromium por rol con Playwright y capturas para la documentación.

## 0.3.0 · Fase 3: usuarios, roles e historial

- Roles CIO, gerente y analista con permisos por ruta y por campo, en una política
  única que se niega por defecto.
- Contraseñas con scrypt, sesiones en la base guardadas como hash, cookie httpOnly y
  SameSite=Strict o cabecera Bearer.
- Bloqueo de la cuenta tras cinco intentos y límite por dirección IP.
- Historial de cada cambio con autor, rol, antes y después, calculado por diferencias
  en la misma transacción y protegido por disparadores.
- Recuperación de un tablero eliminado desde el historial.
- Migración 002, que actualiza una base de la fase 2 sin perder datos.

## 0.2.0 · Fase 2: base de datos y API

- Esquema PostgreSQL con restricciones de dominio para las 9 entidades del modelo.
- PGlite en desarrollo y pruebas; `pg` en producción.
- API REST con Fastify y Zod, mensajes en español y documentación OpenAPI en `/docs`.
- Concurrencia optimista con `ETag` e `If-Match`.
- Escenarios guardados, simulación, alertas e importación y exportación del formato
  del tablero HTML.

## 0.1.0 · Fase 1: motor de cálculo

- El cálculo del tablero HTML como paquete TypeScript sin dependencias.
- Paridad exacta con el tablero HTML en el caso base y en 300 casos aleatorios.
- Escenarios plan, pesimista y optimista; formato de números colombiano propio.
