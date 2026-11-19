# Manual de usuario

Este manual explica cómo usar el tablero de gobierno de TI de TECNIFICATE S.A.S. en el
día a día. Está ordenado por tareas: primero lo que todos hacen y después lo propio de
cada rol.

## Entrar

![Pantalla de entrada](capturas/01-entrada.png)

Escriba su correo y su contraseña. En la instalación de clase, la pantalla ofrece los
tres usuarios de demostración con un clic (contraseña `Tablero-Demo-2026`).

- **La primera vez** que entra con una contraseña temporal, la aplicación le pide
  cambiarla antes de seguir. La nueva debe tener al menos 10 caracteres, letras y
  números.
- **Tras cinco intentos fallidos**, la cuenta se bloquea 15 minutos. El CIO puede
  restablecerle la contraseña antes si hace falta.
- **La sesión se cierra sola** tras 8 horas sin uso y, en todo caso, a las 24 horas.
  Para cerrarla antes: su nombre, arriba a la derecha, y **Cerrar sesión**.

Cada persona tiene uno de tres roles:

| Rol | Para quién | Qué hace |
| --- | --- | --- |
| Analista | Quien mide | Registra las mediciones, el avance de las acciones y las evaluaciones de madurez |
| Gerente | Quien gestiona el plan | Lo del analista, y además ajusta metas, fechas, responsables, proyectos, riesgos y escenarios |
| CIO | Quien gobierna | Lo del gerente, y además fija pesos y parámetros del modelo, administra los usuarios y elimina tableros |

Si un botón o un campo no aparece o está deshabilitado, es porque su rol no lo puede
cambiar. La aplicación dice quién sí puede.

## La pantalla

![Resumen en el mes 12 con el escenario pesimista](capturas/02-resumen-pesimista-mes-12.png)

**Barra superior**: el tablero que está viendo (si hay más de uno), **Informe PDF**, el
tema claro u oscuro, y su nombre con el menú de cuenta, historial y usuarios.

**Pestañas**: Resumen, Scorecard BSC, Madurez, Portafolio, Riesgos y brechas, Contexto,
y aparte Datos e Historial.

**Riel de tiempo**: debajo de las pestañas. Define el **corte**, es decir, el momento y
el supuesto con que se calcula todo lo que ve.

- El **mes** del plan, de 0 a 36. Se mueve con el deslizador, con las flechas, con el
  botón de reproducir (avanza solo) o haciendo clic en cualquier gráfico. La barra de
  colores muestra las cuatro fases del plan y la marca de hoy.
- El **ciclo**: mensual, trimestral, cuatrimestral o semestral. Cambia los puntos de
  los gráficos y el período de comparación de «Qué cambió».
- El **escenario**: Plan, Pesimista, Optimista o uno guardado por el equipo.

Mover el corte no cambia ningún dato: solo cambia lo que se calcula. El corte queda en
la dirección de la página, así que si copia el enlace y lo envía, la otra persona ve lo
mismo que usted.

### El simulador

![Simulador abierto](capturas/04-simulador.png)

El botón **Simular** del riel abre siete controles: ritmo de ejecución, retraso,
efectividad, sobrecosto, exigencia de las metas, fases y proyectos financiados. Todo el
tablero se recalcula al moverlos y muestra la diferencia frente al plan.

Simular no guarda nada y lo puede hacer cualquier rol. El gerente y el CIO pueden
**Guardar como escenario** para que todo el equipo lo encuentre en «Escenarios
guardados». **Volver al escenario elegido** deshace la simulación.

## Tareas de todos

### Ver cómo va el plan

Empiece por **Resumen**: seis datos clave, las alertas para la dirección, la salud de
cada perspectiva del BSC, la trayectoria y los próximos hitos. Cada alerta dice qué
pasa y qué hacer.

Para el detalle de un indicador, vaya a **Scorecard BSC** y haga clic en él: verá su
ficha, su trayectoria y sus mediciones.

### Descargar el informe en PDF

![Primera página del informe](capturas/09-informe-pdf.png)

**Informe PDF**, en la barra superior, descarga el informe del corte que tiene en
pantalla, con la simulación si la hay. Trae portada, resumen, Balanced Scorecard,
madurez, portafolio, plan de acción, riesgos y una sección de rendición de cuentas con
los últimos cambios y quién los hizo. Sirve para un comité o para adjuntar a un acta.

Antes de descargarlo, elija el mes, el ciclo y el escenario que quiere mostrar.

### Revisar el historial

![Historial de cambios](capturas/05-historial.png)

La pestaña **Historial** muestra cada cambio del tablero: quién lo hizo, con qué rol,
cuándo, y el valor de antes y de después. Se puede filtrar por tipo de dato o ver solo
sus cambios. Nadie puede borrar ni editar el historial. El de todos los tableros está
en el menú de su nombre → Historial de la aplicación.

### Si aparece un aviso

| Aviso | Qué pasó | Qué hacer |
| --- | --- | --- |
| «Otra persona actualizó el tablero» | Alguien guardó un cambio mientras usted miraba | Nada: los cálculos ya lo incluyen |
| «Otra persona cambió el tablero mientras usted editaba» | Usted y otra persona guardaron casi a la vez; el suyo no se guardó para no pisar el del otro | Revise el dato y vuelva a guardar |
| «Su rol (…) no permite esta operación» | La acción es de otro rol | Pídasela a quien el aviso indica |
| La pantalla vuelve a la entrada | La sesión venció | Entre de nuevo |

## Tareas del analista

### Registrar una medición

1. **Scorecard BSC** → clic en el indicador.
2. **Registrar medición**: el mes y el valor, y una nota si quiere explicar el dato.
3. Para cambiar una medición ya registrada, use **Corregir** en su fila.

Los indicadores que se calculan solos (como la relación beneficio/costo) no tienen ese
botón.

### Actualizar el avance de una acción

1. **Portafolio** → en el plan de acción, clic en la acción.
2. Escriba el **Avance real (%)** al día de hoy. Si lo deja vacío, el tablero usa el
   avance que supone el escenario.

### Cargar muchos datos desde Excel

![Vista previa de una importación](capturas/08-importar-excel.png)

Cuando tiene varias mediciones o avances, es más rápido con la plantilla:

1. **Datos** → **Descargar plantilla (.xlsx)**. Trae las mediciones y los avances
   actuales, y listas desplegables para no escribir mal un indicador.
2. Llene las hojas **Mediciones** y **Acciones** en Excel, LibreOffice o Google Sheets
   (guarde como .xlsx).
3. **Subir el Excel lleno…**. La aplicación muestra qué es nuevo, qué reemplaza un dato
   y qué queda igual, sin guardar nada todavía.
4. Si hay errores, la lista dice la hoja, la celda y el motivo. Corrija el archivo y
   súbalo de nuevo: con un solo error no se guarda nada.
5. **Aplicar** guarda todo de una vez y queda una sola entrada en el historial.

Las fechas, fases y responsables de la hoja Acciones son solo de consulta: si los
cambia, la vista previa le avisa que se ignoran. Las mediciones que borre de la hoja
no se borran del tablero.

### Registrar una evaluación de madurez

1. **Madurez** → elija en el riel el mes de la evaluación. Si ese mes no tiene una,
   el mapa de calor muestra una proyección.
2. **Registrar evaluación del mes N** la guarda, con la proyección como punto de
   partida.
3. Haga clic en una celda del mapa de calor para calificar ese enunciado de 0 a 10.

En **Editar criterio** puede registrar el nivel observado y la evidencia de cada
criterio.

## Tareas del gerente

Todo lo del analista, y además:

| Para | Dónde |
| --- | --- |
| Ajustar la meta o el plazo de un indicador | Scorecard BSC → indicador → **Ajustar meta** |
| Cambiar fechas, fase o responsable de una acción | Portafolio → clic en la acción |
| Cambiar costo, beneficio o cronograma de un proyecto | Portafolio → Proyectos → **Editar** |
| Agregar, ajustar o quitar un riesgo | Riesgos y brechas → **Agregar riesgo**, o **Ajustar** y **Quitar** en su fila |
| Vincular acciones a un criterio de madurez | Madurez → **Editar criterio** |
| Guardar un escenario para el equipo | Simulador → **Guardar como escenario** |
| Crear un tablero nuevo o una copia | Datos → **Tablero nuevo desde el caso base** o **Copiar este tablero** |
| Traer un respaldo como tablero nuevo | Datos → **Importar un archivo…** → **Crear tablero nuevo** |

## Tareas del CIO

Todo lo del gerente, y además:

| Para | Dónde |
| --- | --- |
| Cambiar el peso de las perspectivas del BSC | Scorecard BSC → **Cambiar pesos** |
| Cambiar el peso de los objetivos en la priorización Cassidy | Portafolio → priorización Cassidy → **Cambiar pesos** |
| Fijar metas, riesgo y principio ISO de los criterios | Madurez → **Editar criterio** |
| Cambiar los umbrales del semáforo y los supuestos | Datos → **Guardar parámetros** |
| Reemplazar todo el contenido con un respaldo | Datos → **Importar un archivo…** → **Reemplazar este tablero** |
| Eliminar un tablero | Datos → **Eliminar este tablero…** (queda una copia en el historial) |
| Crear usuarios y cambiar roles | Menú de su nombre → Usuarios y roles → **Agregar usuario** |
| Restablecer una contraseña | Usuarios y roles → **Restablecer contraseña** (la aplicación muestra una temporal) |
| Desactivar a alguien | Usuarios y roles: su sesión se cierra de inmediato |
| Ver inicios de sesión, bloqueos y cambios de usuarios | Menú de su nombre → Historial de la aplicación → **Seguridad** |

La aplicación no deja desactivar ni quitar el rol al último CIO activo, para que el
tablero nunca quede sin quien lo gobierne.

## Respaldos

En **Datos** hay tres descargas:

- **Descargar respaldo (JSON)**: el tablero completo, para guardarlo o traerlo de
  nuevo con «Importar un archivo…».
- **Descargar indicadores (CSV para Excel)**: el corte actual en una tabla.
- **Descargar para el tablero HTML**: el formato del tablero original de la clase.

## En el teléfono

![El tablero en un teléfono](capturas/07-telefono.png)

La aplicación se adapta a pantallas pequeñas: las pestañas se desplazan de lado y las
tarjetas se apilan. Para editar mucho es más cómodo un computador.
