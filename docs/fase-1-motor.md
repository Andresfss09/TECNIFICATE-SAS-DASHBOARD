# Fase 1 · Motor de cálculo

## Qué es

El motor es la parte del sistema que convierte los datos de la empresa en el tablero.
Recibe dos cosas y devuelve una:

```
calcular(tablero, escenario)  →  resultado
```

- **Tablero**: indicadores, acciones, proyectos, criterios de madurez, evaluaciones,
  riesgos y parámetros. Es lo que el usuario edita.
- **Escenario**: los supuestos de ejecución (ritmo, retraso, efectividad, sobrecosto,
  fases y proyectos financiados).
- **Resultado**: una serie mensual, del mes 0 al 36, para cada cosa que el tablero
  muestra.

Todo lo demás (alertas, brechas, lectura ISO 38500, cadena de valor, Cassidy) se
calcula a partir del resultado con funciones pequeñas.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `tipos.ts` | El modelo de datos y la forma del resultado |
| `avance.ts` | Curva de avance de una acción o proyecto |
| `calcular.ts` | El cálculo principal, en nueve pasos numerados |
| `derivados.ts` | Brechas, estado de acciones, Cassidy, ISO 38500, cadena de valor |
| `alertas.ts` | Alertas para la dirección, cambios frente al ciclo anterior e hitos |
| `formato.ts` | Números, fechas, unidades y exportación a CSV |
| `normalizar.ts` | Recorta cada dato a su rango válido |
| `escenarios.ts` | Escenarios plan, pesimista y optimista |
| `legacy.ts` | Lee y escribe el formato del tablero HTML |
| `datos/` | El caso TECNIFICATE y su contenido de referencia |

## Cómo calcula

**1. Avance de una acción.** Crece en línea recta de 0 a 1 entre su inicio y su fin.
El escenario corre el inicio (retraso) y cambia la duración (ritmo). Si la acción
tiene avance real registrado, la curva pasa por ese punto en el mes actual.

**2. Progreso de un indicador.** Combina dos fuentes:

```
progreso = (1 − λ) × efectividad × avance ponderado de sus acciones
         + λ × promedio del progreso de los objetivos que lo alimentan en el mapa
```

λ es el efecto causa-efecto (30 % por defecto). Las perspectivas se calculan de
abajo hacia arriba: aprendizaje, procesos, clientes y finanzas.

**3. Valor de un indicador.**

```
valor = línea base + (meta − línea base) × progreso
```

Una medición real reemplaza al valor de su mes; los meses siguientes conservan la
diferencia frente al modelo. Si el indicador no tenía línea base, la primera
medición la define y el avance se cuenta desde ese mes.

**4. Semáforo.** Compara el avance logrado con el esperado al corte (mes ÷ plazo de
la meta): normal desde el 90 %, moderado desde el 60 %, crítico por debajo. Los dos
umbrales son parámetros.

**5. Indicadores sin línea base.** Quedan «por medir» hasta que termina la acción de
medición (I-04). Desde ahí usan una línea base de demostración, marcada como simulada.

**6. Madurez.** Cada criterio sube de su nivel actual a su meta en proporción al
avance de sus acciones.

**7. Diagnóstico BSC.** Cada enunciado sube hacia 8 de 10 según las acciones
asociadas a su elemento, partiendo de la última evaluación registrada.

**8. Presupuesto.** Costo esperado = costo × avance del plan original. Costo
ejecutado = costo × avance del escenario × (1 + sobrecosto). Beneficio = beneficio ×
avance × efectividad. Beneficio/costo = beneficio ÷ costo ejecutado.

## Pruebas

Se corren con `npm test`. Son 87 pruebas en diez archivos.

| Archivo | Qué comprueba |
| --- | --- |
| `paridad.test.ts` | Que el motor da lo mismo que el tablero HTML |
| `linea-base.test.ts` | Las cifras de los entregables: 1,65 de madurez, 153/400, US$ 3.300, B/C 1,29, Cassidy 258-214-132 |
| `avance.test.ts` | La curva de avance, con retraso, ritmo y avance real |
| `escenarios.test.ts` | Que el pesimista nunca supera al plan; efectos de sobrecosto, efectividad y fases sin financiar |
| `mediciones.test.ts` | Cómo una medición real cambia la proyección |
| `derivados.test.ts` | Brechas, ISO 38500, cadena de valor, causas críticas |
| `alertas.test.ts` | Qué alertas salen en cada situación y con qué texto |
| `formato.test.ts` | Números, fechas, unidades y CSV |
| `normalizar.test.ts` | Limpieza de datos, y que el motor no modifica lo que recibe |
| `legacy.test.ts` | Conversión con el formato del HTML e integridad de los datos del caso |

### La prueba de paridad

Es la más importante. El archivo `tools/legacy.ts` abre el HTML original, toma su
código JavaScript y lo ejecuta dentro de Node, sin navegador. La prueba calcula cada
caso con los dos motores y compara:

- todas las series, mes a mes, con una tolerancia de una milmillonésima;
- los textos de alertas, cambios e hitos en doce cortes;
- conteos, brechas, cadena de valor, estado de acciones, Cassidy y el CSV.

Se hace con el caso base (tres escenarios por cuatro ciclos) y con 300 casos
aleatorios que cambian datos, plan, mediciones, evaluaciones y escenario. La semilla
es fija, así que siempre son los mismos 300 casos.

Para confirmar que la prueba sí detecta errores, se introdujeron seis fallos a
propósito en el motor (por ejemplo, multiplicar un término por 1,000001). Detectó
cinco. El sexto no cambiaba ningún resultado, así que no era un error real.

### Cobertura

Las pruebas ejecutan el 100 % de las líneas de cálculo (`calcular`, `avance`,
`alertas`, `derivados`, `formato`, `normalizar`, `escenarios`). Se mide con
`npm run coverage --workspace @tecnificate/engine`.

## Diferencias con el tablero HTML

Los números son los mismos. Cambia lo siguiente, a propósito:

| Diferencia | Motivo |
| --- | --- |
| Los campos tienen nombres completos (`lineaBase` en vez de `base`, `impulsores` en vez de `drv`) | El código y la futura base de datos se leen sin diccionario. `legacy.ts` convierte en ambos sentidos. |
| La alerta de beneficio/costo lee la meta del indicador | En el HTML el texto decía siempre «1,29», aunque se cambiara la meta. |
| El mes actual se puede inyectar (`opciones.ahora`) | Las pruebas no dependen de la fecha en que se corran. |
| Un tablero sin evaluaciones no rompe el cálculo | El HTML fallaba; el motor devuelve el diagnóstico en cero. |
| Las alertas llevan un código (`bc-negativo`, `sin-accion`…) | La API y la interfaz pueden filtrarlas sin depender del texto. |

## Preguntas que puede hacer el profesor

**¿Por qué separar el motor de la interfaz?**
Porque las reglas del negocio quedan en un solo lugar, con pruebas, y se usan igual
en el servidor y en el navegador. Cambiar la pantalla no puede dañar un cálculo.

**¿Cómo saben que el motor nuevo calcula bien?**
Por dos vías. Las cifras de la línea base coinciden con los entregables. Y la prueba
de paridad lo compara contra el tablero que ya se sustentó en 300 casos distintos.

**¿Qué es una función pura y por qué importa aquí?**
Es una función cuyo resultado depende solo de sus argumentos y que no modifica nada
fuera de ella. Importa porque se puede probar sin montar nada, se puede ejecutar en
cualquier parte y dos usuarios con los mismos datos ven siempre lo mismo.

**¿Los datos proyectados son reales?**
No. Solo el mes 0 sale de los entregables. Lo demás es una proyección del modelo
con supuestos declarados: la curva lineal de avance, el 30 % de efecto causal, las
líneas base de demostración y la meta de 8 sobre 10 por enunciado. Todos son
parámetros que se pueden cambiar.

**¿Por qué TypeScript y no JavaScript?**
El modelo tiene nueve entidades relacionadas. Con tipos, el compilador avisa si se
usa un campo que no existe o un valor que puede ser nulo. El proyecto compila en modo
estricto y sin errores.

**¿Qué pasa si alguien carga datos inválidos?**
`normalizar` recorta cada valor a su rango (meses 1 a 36, niveles 0 a 5, riesgos
1 a 3, puntajes 0 a 10) y ordena inicio y fin. Devuelve una copia y no rechaza el
archivo. En la fase 2 la API añadirá validación con mensajes de error.
