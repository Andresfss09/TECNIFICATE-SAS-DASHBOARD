# Fase 5 · Informe en PDF e importación desde Excel

Esta fase conecta el tablero con dos formas de trabajo que la empresa ya usa:

- **El informe en PDF**, para llevar a un comité, adjuntar a un acta o enviar a quien
  no entra a la aplicación.
- **La importación desde Excel**, para las áreas que ya registran sus datos en hojas
  de cálculo.

Las dos pasan por la API, con los mismos permisos y el mismo historial que el resto.

## Informe de gobierno de TI en PDF

![Primera página del informe](capturas/09-informe-pdf.png)

En cualquier vista, el botón **Informe PDF** de la barra superior descarga el informe
del corte que se está viendo: el mismo mes, ciclo y escenario, e incluso los ajustes
del simulador. Si alguien está simulando «retraso de 3 meses sin la fase 4», el informe
lo dice en la portada y muestra esos números.

Hay un ejemplo en [`ejemplos/informe-mes-12-pesimista.pdf`](ejemplos/informe-mes-12-pesimista.pdf).

### Qué contiene

| Sección | Contenido |
| --- | --- |
| Portada | Tablero y revisión, corte, escenario con sus parámetros, ciclo, quién lo generó y cuándo |
| Resumen | El estado en una frase, seis datos clave (con la diferencia frente al plan si el escenario no es el plan) y las alertas para la dirección |
| Balanced Scorecard | Salud por perspectiva, los 14 indicadores con su valor, meta, avance y semáforo, y la trayectoria de los cuatro índices |
| Madurez | Nivel general, dimensiones, los seis principios de ISO/IEC 38500, las brechas prioritarias y el diagnóstico BSC por elemento |
| Portafolio | Inversión y beneficio acumulados, priorización Cassidy y proyectos |
| Plan de acción y riesgos | Avance de cada acción frente al plan, riesgos con su zona y causas críticas con su objetivo de COBIT 2019 |
| Rendición de cuentas | Qué cambió en el período, próximos hitos y los últimos cambios del historial, con quién los hizo |

La última sección existe por el diagnóstico: Responsabilidad es el principio de ISO/IEC
38500 más bajo del caso. El informe no solo dice cómo va el plan, también quién movió
los datos.

### Cómo se genera

```mermaid
flowchart LR
  Q["GET /informe.pdf<br>?mes=12&escenario=pes<br>&retraso=3&sinFases=4"] --> T["Tablero, escenario<br>e historial"]
  T --> M["Modelo del informe<br>(motor de cálculo)"]
  M --> P["Dibujo con pdfkit<br>texto, tablas, gráficos vectoriales"]
  P --> F["PDF de 6 a 8 páginas"]
```

1. **El modelo**: con el motor se calculan todos los números del informe, como datos
   simples (`reportes/modelo.ts`). Es el mismo motor que usa la interfaz, así que el
   informe y la pantalla nunca difieren.
2. **El dibujo**: `reportes/pdf.ts` presenta ese modelo con pdfkit. Los gráficos son
   vectoriales (se ven nítidos al ampliar o imprimir) y la tipografía es la misma de la
   interfaz, incluida en el proyecto.

Separar el modelo del dibujo permite probar los números sin abrir el PDF: las pruebas
comparan el modelo con lo que devuelve el motor.

Generar un informe no cambia nada: no sube la revisión ni deja entradas en el
historial. Lo puede descargar cualquier rol con sesión.

## Importación desde Excel

![Vista previa de una importación con un error y un aviso](capturas/08-importar-excel.png)

### El flujo

1. En **Datos**, el analista descarga la plantilla
   ([ejemplo](ejemplos/plantilla-mediciones.xlsx)). Trae:
   - **Instrucciones**: cómo llenarla y qué no se hace desde ahí.
   - **Mediciones**: las que ya existen, con una lista desplegable de indicadores y
     validación del mes (0 a 36) y del valor.
   - **Acciones**: las 13 acciones con su avance real actual, editable de 0 a 100.
   - **Indicadores**: referencia con objetivo, unidad, línea base y meta.
2. La llena en Excel (o en LibreOffice o Google Sheets, exportando a .xlsx).
3. La sube. La API la revisa fila por fila y responde una **vista previa**: qué
   mediciones son nuevas, cuáles reemplazan otra, qué avances cambian, qué queda igual,
   y los errores con hoja, celda y motivo (`Mediciones A5 · El indicador P9 no existe`).
4. Si no hay errores, **Aplicar** guarda todo en una sola transacción.

### Reglas

| Regla | Por qué |
| --- | --- |
| Con un solo error no se guarda nada | Nunca queda una importación a medias que haya que adivinar cómo terminar |
| Una celda de avance vacía deja el avance como está | Borrar una celda por error no debe borrar un dato |
| Las mediciones que no estén en el archivo no se borran | Borrar es una decisión que se toma en la aplicación, una por una |
| Las fechas, fases y responsables se ignoran con un aviso | Los cambia el gerente o el CIO; el analista importa seguimiento, igual que en la API |
| Se aceptan `70,5` y `70.5`, y `1.234,5` | Así escriben los números en Colombia |
| Las celdas con fórmula usan su resultado | La plantilla puede tener cálculos propios |
| Un indicador repetido en el mismo mes es un error | No hay forma de saber cuál de los dos es el bueno |

Importar pide el permiso `seguimiento:registrar`, el mismo de registrar una medición a
mano: lo tienen los tres roles. Usa la revisión del tablero (`If-Match`) como cualquier
otro cambio: si otra persona guardó algo entre la vista previa y la aplicación, la API
responde 412 y no se pisa nada. Queda **una entrada en el historial** con todos los
cambios, con el nombre de quien subió el archivo.

### Seguridad del archivo

- **El archivo viaja dentro de un JSON**, codificado en base64, no como formulario. Así
  la API sigue aceptando solo JSON, que es parte de su defensa contra peticiones
  enviadas desde otros sitios (fase 3).
- **Bombas zip**: un .xlsx es un archivo zip, y uno malicioso puede pesar 100 kB y
  ocupar gigas al descomprimirse. Antes de abrirlo, la API lee el índice del zip sin
  descomprimir nada y rechaza el archivo si declara más de 40 MB o más de 300 partes.
  Una prueba sube 60 MB de ceros comprimidos en 60 kB y comprueba el rechazo.
- **Límites**: 1,5 MB por archivo y 5000 filas por hoja.
- **Celdas**: todo lo que se lee de una celda se valida (indicador conocido, mes entero
  en rango, número finito, nota de hasta 2000 caracteres) antes de llegar a la base.

## Rutas nuevas

| Método | Ruta | Permiso | Qué hace |
| --- | --- | --- | --- |
| GET | `/tableros/:id/informe.pdf` | `tablero:leer` | Informe del corte; acepta `mes`, `ciclo`, `escenario` y los ajustes `ritmo`, `retraso`, `efectividad`, `sobrecosto`, `exigencia`, `sinFases`, `sinProyectos` |
| GET | `/tableros/:id/plantilla.xlsx` | `tablero:leer` | Plantilla con los datos actuales |
| POST | `/tableros/:id/importar-excel` | `seguimiento:registrar` | `{ archivo, confirmar }`: vista previa o aplicación |

## Dependencias nuevas

| Paquete | Para qué | Nota |
| --- | --- | --- |
| pdfkit 0.20 | Dibujar el PDF | Sin navegador ni servicios externos |
| exceljs 4.4 | Leer y escribir .xlsx | Su dependencia `uuid` se fuerza a la versión 11 (en `overrides` del `package.json`) para cerrar un aviso de seguridad |
| fflate 0.8.3 | Revisar el zip antes de abrirlo | También forzada a 0.8.3, que corrige un fallo con archivos zip mal formados |
| @fontsource/instrument-sans | La tipografía del PDF | La misma de la interfaz |

`npm audit` no reporta vulnerabilidades.

## Cómo se probó

| Prueba | Qué comprueba |
| --- | --- |
| `informe.test.ts` (9) | Los números del modelo son los del motor; diferencias frente al plan; parámetros de la simulación en la portada; el PDF es válido y tiene sus páginas y metadatos; ajustes mal escritos dan 400; cualquier rol lo descarga; no cambia el historial |
| `excel.test.ts` (11) | Hojas, validaciones y datos de la plantilla; vista previa sin guardar; aplicación con una entrada en el historial; errores por fila sin guardar nada; avisos de columnas de consulta; nada que cambiar no toca el tablero; 412 con revisión vieja; archivos que no son Excel, sin las hojas o bombas zip; números a la colombiana y fórmulas |
| `archivos.test.ts` (3) | La dirección del informe lleva el corte y solo los ajustes que cambian |
| `archivos.e2e.ts` (3) | En Chromium: descargar el informe con la simulación activa; descargar la plantilla, llenarla, ver los errores, corregir, aplicar y verlo en el historial |

Además:

- El informe de ejemplo se revisó página por página convertido en imagen, y pasa la
  revisión estructural de `qpdf` con las fuentes incrustadas (el texto se puede
  seleccionar y buscar).
- Una plantilla llenada, abierta y vuelta a guardar con LibreOffice Calc da la misma
  vista previa que la original y conserva sus listas desplegables. No se probó con
  Microsoft Excel.

## Preguntas que puede hacer el profesor

**¿Por qué el PDF lo genera la API y no el navegador?**
Para que sea igual sin importar el navegador o el equipo, para que se pueda pedir con
un enlace (por ejemplo, desde una tarea programada que lo envíe cada mes) y porque el
historial está en el servidor.

**¿Por qué no se imprime la página web a PDF?**
Una página está pensada para la pantalla: se mueve, tiene menús y depende del ancho.
El informe tiene otro orden, de lectura de arriba abajo, con portada y numeración, y
dice quién lo generó y con qué escenario.

**¿Qué pasa si suben un Excel con un error en una fila de doscientas?**
No se guarda nada, y la vista previa dice cuál es la fila, la columna y el problema.
Se corrige y se vuelve a subir. Las otras 199 no quedan guardadas a medias.

**¿Un analista puede cambiar fechas del plan con el Excel?**
No. La importación solo aplica mediciones y avances reales, lo mismo que su rol puede
hacer en la aplicación. Si cambia las fechas en la hoja, la vista previa le avisa que
se ignoran.

**¿Por qué no CSV en vez de Excel?**
El CSV se sigue ofreciendo para exportar los indicadores. Para registrar datos, el
Excel permite listas desplegables, validación de celdas e instrucciones en el mismo
archivo, y es lo que las áreas ya usan.
