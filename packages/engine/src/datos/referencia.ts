/**
 * Contenido fijo del caso: mapa estratégico, enunciados del diagnóstico, DOFA, Porter, cadena de valor y CEIPA.
 *
 * Archivo generado por tools/generar-datos.ts a partir de legacy/tablero-cio-tecnificate.html.
 * Para cambiar los datos del caso, edítelos aquí y ejecute las pruebas; la migración ya se hizo.
 */
import type { Referencia } from '../tipos.js';

export const REFERENCIA: Referencia = {
  "perspectivas": {
    "F": "Finanzas",
    "C": "Clientes",
    "P": "Procesos internos",
    "A": "Aprendizaje y crecimiento"
  },
  "relaciones": [
    [
      "A1",
      "P1"
    ],
    [
      "A2",
      "P2"
    ],
    [
      "A3",
      "P5"
    ],
    [
      "P1",
      "C1"
    ],
    [
      "P2",
      "C1"
    ],
    [
      "P3",
      "C2"
    ],
    [
      "P4",
      "C3"
    ],
    [
      "C1",
      "F1"
    ],
    [
      "C2",
      "F2"
    ],
    [
      "C2",
      "F3"
    ],
    [
      "C3",
      "F3"
    ]
  ],
  "fases": [
    "",
    "Estabilizar",
    "Formalizar",
    "Vender mejor",
    "Expandir"
  ],
  "niveles": [
    "Inexistente",
    "Inicial",
    "En desarrollo",
    "Definido",
    "Gestionado",
    "Optimizado"
  ],
  "nivelesDescripcion": [
    "No hay práctica, proceso ni herramienta.",
    "Acciones aisladas y reactivas; dependen de personas concretas.",
    "Prácticas parciales o informales; sin documentar ni medir.",
    "Procesos documentados y aplicados, con medición limitada.",
    "Procesos medidos, controlados y mejorados con indicadores.",
    "Mejora continua e integración con la estrategia."
  ],
  "principiosIso": {
    "RES": {
      "nombre": "Responsabilidad",
      "descripcion": "Cada persona y grupo entiende y acepta su responsabilidad sobre la TI."
    },
    "EST": {
      "nombre": "Estrategia",
      "descripcion": "La estrategia del negocio considera las capacidades actuales y futuras de la TI."
    },
    "ADQ": {
      "nombre": "Adquisición",
      "descripcion": "Las inversiones en TI se hacen por razones válidas y con análisis transparente."
    },
    "REN": {
      "nombre": "Rendimiento",
      "descripcion": "La TI da el servicio, el nivel y la calidad que el negocio necesita."
    },
    "CON": {
      "nombre": "Conformidad",
      "descripcion": "La TI cumple la legislación, las normas y las políticas internas."
    },
    "HUM": {
      "nombre": "Comportamiento humano",
      "descripcion": "Las políticas y decisiones de TI respetan a las personas que participan."
    }
  },
  "elementosBsc": [
    {
      "nombre": "Enfoque estratégico",
      "resumen": "Sabe para quién trabaja y qué ofrece, pero no monitorea competidores, tendencias ni satisfacción.",
      "enunciados": [
        {
          "titulo": "Segmentos objetivo de clientes claros",
          "justificacion": "Cinco segmentos definidos en el lienzo.",
          "accion": "Priorizar los segmentos y medir cuántos clientes e ingresos aporta cada uno.",
          "pregunta": "¿Conocemos claramente cuáles son los segmentos targets de clientes, en los cuales se deben enfocar los esfuerzos de la organización?"
        },
        {
          "titulo": "Necesidades de clientes por segmento",
          "justificacion": "Requerimientos proyecto a proyecto, sin estudios de mercado ni CRM (D5).",
          "accion": "Hacer estudios de mercado o encuestas por segmento y registrar las necesidades en un CRM.",
          "pregunta": "¿Tenemos un claro conociendo de las necesidades de los clientes y el mercado, para cada uno de dichos segmentos targets?"
        },
        {
          "titulo": "Ventajas competitivas desde la satisfacción del cliente",
          "justificacion": "No se mide la satisfacción y se pierde el 20 % de clientes al año.",
          "accion": "Medir la satisfacción (encuestas, NPS) y registrar por qué se va cada cliente perdido.",
          "pregunta": "¿Conocemos nuestros puntos de ventaja o desventaja competitiva desde la perspectiva de satisfacción de los clientes y el mercado?"
        },
        {
          "titulo": "Monitoreo periódico de competidores",
          "justificacion": "Benchmarking puntual (Q10, Zeti, Gnosoft), no periódico.",
          "accion": "Repetir el benchmarking cada semestre e incluir precios, servicios y tiempos de respuesta.",
          "pregunta": "¿Monitoreamos periódicamente las capacidades de nuestros competidores claves?"
        },
        {
          "titulo": "Necesidades de los empleados",
          "justificacion": "Se aplicó la encuesta EFQM, pero no hay planes de carrera.",
          "accion": "Crear planes de carrera, incentivos de permanencia y una medición periódica del clima laboral.",
          "pregunta": "¿Conocemos claramente las necesidades de nuestros empleados?"
        },
        {
          "titulo": "Expectativas de los accionistas",
          "justificacion": "Empresa dirigida por su fundador: expectativas conocidas, no formalizadas.",
          "accion": "Formalizar las metas de la propiedad: rentabilidad esperada, crecimiento y reinversión.",
          "pregunta": "Comprendemos qué es lo que esperan nuestros accionistas?"
        },
        {
          "titulo": "Herramientas para detectar tendencias",
          "justificacion": "Sin vigilancia tecnológica ni análisis PESTEL periódico.",
          "accion": "Adoptar vigilancia tecnológica y un análisis PESTEL periódico, por ejemplo cada semestre.",
          "pregunta": "¿Mantenemos herramientas y metodologías que nos permiten determinar las principales tendencias (impulsores y bloqueadores) que afectarán el sector y el país (tecnológicas, económicas, sociales, culturales, demográficas, políticas, etc.)?"
        },
        {
          "titulo": "Retos estratégicos identificados",
          "justificacion": "Retos identificados: 80 % de reprocesos, 20 % de deserción y 25 % de sobrecosto.",
          "accion": "Actualizar la visión vencida y que la dirección priorice formalmente los retos con metas.",
          "pregunta": "¿Tenemos claramente identificados los principales retos estratégicos de la organización?"
        },
        {
          "titulo": "Propuesta de valor diferenciada",
          "justificacion": "Propuesta clara: SaaS asequible, plan gratuito, soporte y videotutoriales.",
          "accion": "Validar la propuesta con los clientes, midiendo su satisfacción y la conversión de Free a Premium.",
          "pregunta": "¿Tenemos claramente identificada la propuesta de valor diferenciada que le proveeremos a los clientes"
        },
        {
          "titulo": "Modelo de negocio graficado y comunicado",
          "justificacion": "Modelo graficado en el lienzo, pero no comunicado al equipo.",
          "accion": "Socializar el lienzo con todo el equipo y usarlo en la inducción del personal nuevo.",
          "pregunta": "¿Tenemos claramente identificado, graficado y comunicado el modelo de negocios que tendremos para entregar consistentemente dicha propuesta de valor para los clientes?"
        }
      ]
    },
    {
      "nombre": "Traslado hacia el BSC",
      "resumen": "Tiene proyectos y cronograma, pero no mapa estratégico, KPI ni metas por objetivo.",
      "enunciados": [
        {
          "titulo": "Desempeño de procesos",
          "justificacion": "Solo hay cifras globales; sin indicadores por proceso ni BPM (D3).",
          "accion": "Definir indicadores por proceso (tiempos, errores, retrabajo) y modelarlos en una herramienta BPM.",
          "pregunta": "¿Tenemos información sobre el desempeño de nuestros procesos, tanto claves, como de apoyo?"
        },
        {
          "titulo": "Desempeño de proveedores y socios",
          "justificacion": "No se mide a los 5 partners ni a los proveedores cloud.",
          "accion": "Medir a partners y proveedores con indicadores de ventas, disponibilidad y cumplimiento.",
          "pregunta": "¿Poseemos datos sobre el desempeño de nuestros proveedores y socios claves?"
        },
        {
          "titulo": "Benchmarking",
          "justificacion": "Un benchmarking con tres competidores, hecho una sola vez.",
          "accion": "Hacer benchmarking periódico que incluya procesos, precios y satisfacción, no solo tecnología.",
          "pregunta": "¿Realizamos análisis comparativos de benchmarking para identificar nuestra posición competitiva?"
        },
        {
          "titulo": "DOFA basada en datos de desempeño",
          "justificacion": "DOFA completa (29 estrategias), pero sin datos de desempeño.",
          "accion": "Construir la DOFA a partir de datos de desempeño de procesos, socios y benchmarking.",
          "pregunta": "¿Tenemos claramente identificadas nuestras principales fortalezas, oportunidades, debilidades y amenazas (DOFA) a través del análisis del desempeño de nuestros procesos (11), el desempeño de nuestros proveedores y socios claves (12) y la información comparativa de benchmarking (13)?"
        },
        {
          "titulo": "Visión, misión y valores documentados",
          "justificacion": "Misión y visión documentadas; la visión 2025 ya está vencida.",
          "accion": "Actualizar la visión con un nuevo horizonte y declarar explícitamente los valores.",
          "pregunta": "¿Tenemos claramente definidas y documentadas la visión, misión y valores centrales de la organización?"
        },
        {
          "titulo": "Mapa estratégico",
          "justificacion": "No hay mapa estratégico; la estrategia pasa directo a proyectos.",
          "accion": "Elaborar el mapa estratégico con las cuatro perspectivas y sus relaciones causa-efecto; el documento ya propone uno en la Figura 9.",
          "pregunta": "¿Los principales retos estratégicos, la propuesta de valor diferenciada que le proveeremos a los clientes y el modelo de negocios para entregar consistentemente dicha propuesta de valor, la visión y misión, son trasladados al mapa estratégico?"
        },
        {
          "titulo": "KPI por objetivo con definición operativa",
          "justificacion": "Los cinco objetivos estratégicos no tienen KPI.",
          "accion": "Asignar a cada objetivo un KPI con fórmula, frecuencia, fuente de datos y responsable.",
          "pregunta": "¿Para cada uno de los objetivos estratégicos, definimos un grupo de indicadores claves del desempeño, con una clara definición operativa que incluye: frecuencia de medición, fuente de captura de datos, responsables, etc.?"
        },
        {
          "titulo": "Metas de corto y largo plazo por KPI",
          "justificacion": "Metas sueltas (−80 % de reprocesos, −60 % de errores) sin KPI formal.",
          "accion": "Asociar cada meta a un KPI con línea base y plazos de corto y largo plazo.",
          "pregunta": "¿Para cada uno de los indicadores claves del desempeño, describimos metas de corto y largo plazo?"
        },
        {
          "titulo": "Iniciativas y proyectos",
          "justificacion": "El PETI define 3 proyectos priorizados y 4 fases.",
          "accion": "Conectar cada proyecto del PETI con la meta y el indicador que pretende mover.",
          "pregunta": "¿Tenemos identificadas inductores, iniciativas y proyectos concretos de cómo vamos a conseguir dichas metas?"
        },
        {
          "titulo": "Cronogramas con recursos y responsables",
          "justificacion": "Cronograma de 36 meses y costos; faltan responsables.",
          "accion": "Asignar un responsable a cada iniciativa y fijar fechas exactas de inicio y entrega.",
          "pregunta": "¿Para cada una de las iniciativas planteadas, tenemos descritos cronogramas de implementación, con fechas, recursos y responsables identificados?"
        }
      ]
    },
    {
      "nombre": "Sincronización y despliegue",
      "resumen": "La cadena de valor está identificada, pero sus procesos no tienen KPI ni despliegue, y el ERP no integra las áreas.",
      "enunciados": [
        {
          "titulo": "Procesos de la cadena de valor documentados",
          "justificacion": "Cadena de valor identificada, pero procesos no documentados.",
          "accion": "Documentar cada proceso con procedimientos, manuales y responsables en la base de conocimiento.",
          "pregunta": "¿Tenemos una clara determinación y documentación de los procesos que componen nuestra cadena de valor (procesos claves y de apoyo)?"
        },
        {
          "titulo": "Relaciones cliente-proveedor (SIPOC)",
          "justificacion": "No hay caracterizaciones de proceso ni SIPOC.",
          "accion": "Caracterizar cada proceso con SIPOC: proveedores, entradas, actividades, salidas, clientes y requisitos.",
          "pregunta": "¿Tenemos definidos y documentados las relaciones cliente-proveedor de nuestros procesos de la cadena de valor, en cuanto a: entradas, proveedores, actividades, salidas, clientes y sus requisitos?"
        },
        {
          "titulo": "KPI de procesos claves",
          "justificacion": "Ningún proceso clave tiene KPI.",
          "accion": "Definir KPI de eficiencia, calidad e impacto para cada proceso clave.",
          "pregunta": "¿Para los procesos claves de la cadena de valor tenemos identificados un conjunto de KPIs en cuento a: eficiencia, calidad, impacto, etc.?"
        },
        {
          "titulo": "Objetivos, metas, KPI e iniciativas por proceso",
          "justificacion": "Problema y solución por eslabón, sin metas ni KPI.",
          "accion": "Completar la matriz de la cadena de valor con objetivos, metas y KPI por eslabón.",
          "pregunta": "¿Para cada uno de los procesos de la cadena de valor, tenemos identificados: objetivos, metas, KPIs e iniciativas?"
        },
        {
          "titulo": "Priorización alineada con la organización",
          "justificacion": "El método Cassidy priorizó los proyectos según los objetivos.",
          "accion": "Extender la priorización de Cassidy a los objetivos e indicadores de cada proceso, no solo a los proyectos.",
          "pregunta": "¿Los objetivos, metas, indicadores e iniciativas de los procesos de la cadena de valor, son adecuadamente priorizados con los de la organización?"
        },
        {
          "titulo": "Sincronización entre procesos",
          "justificacion": "El ERP no comunica las áreas entre sí.",
          "accion": "Integrar las áreas en el ERP para que la información fluya sin reprocesos (Proyecto 2 del PETI).",
          "pregunta": "¿Los objetivos, metas, indicadores e iniciativas de los procesos de la cadena de valor, son adecuadamente sincronizados “entre sí”, de manera de garantizarse coordinación y flujo continuo?"
        },
        {
          "titulo": "Sincronización con socios",
          "justificacion": "Programa de partners sin metas compartidas.",
          "accion": "Fijar metas compartidas con partners y proveedores e incluirlas en los acuerdos.",
          "pregunta": "¿Los objetivos, metas, indicadores e iniciativas de la organización están adecuadamente sincronizados con el trabajo y la estrategia de nuestros proveedores, distribuidores y socios claves (en el caso se requiera)?"
        },
        {
          "titulo": "Presupuesto ligado a objetivos",
          "justificacion": "El PETI está costeado, pero la inversión 2015–2019 se hizo sin plan.",
          "accion": "Elaborar un presupuesto anual atado a los objetivos y metas del BSC.",
          "pregunta": "¿Nuestros presupuestos están directamente relacionados con el apoyo de los objetivos, metas, indicadores e iniciativas definidas a nivel de la organización y procesos?"
        },
        {
          "titulo": "Despliegue en cascada",
          "justificacion": "No hay despliegue en cascada; la dirección asigna tareas directamente.",
          "accion": "Desplegar los objetivos en cascada hacia áreas y personas, con metas por rol.",
          "pregunta": "¿Los objetivos, metas, indicadores e iniciativas de los mandos medios y supervisores son definidos a través de un proceso de cascada (causa-efecto) de desde el nivel gerencial?"
        },
        {
          "titulo": "Trabajo diario alineado",
          "justificacion": "El 80 % del tiempo se va en tareas repetitivas y reprocesos.",
          "accion": "Reducir el tiempo en tareas repetitivas con automatización y procesos estandarizados.",
          "pregunta": "¿Tenemos claramente alineado las actividades y funciones claves de nuestro trabajo diario con los objetivos, metas, indicadores e iniciativas de la organización?"
        }
      ]
    },
    {
      "nombre": "Cultura de ejecución",
      "resumen": "No hay calendario de medición, revisión de metas ni conexión del talento con la estrategia.",
      "enunciados": [
        {
          "titulo": "Calendario de mediciones",
          "justificacion": "No hay calendario de medición ni tablero de indicadores.",
          "accion": "Crear un calendario de medición y un tablero de indicadores con frecuencias definidas.",
          "pregunta": "¿Tenemos un calendario de mediciones, que nos permite monitorear y documentar sistemáticamente los indicadores claves del desempeño?"
        },
        {
          "titulo": "Revisión de metas y análisis de causas",
          "justificacion": "Sin análisis de causa raíz; los errores se corrigen cuando aparecen.",
          "accion": "Revisar las metas periódicamente y analizar la causa raíz de cada desviación.",
          "pregunta": "¿Tenemos un sistema de evaluación, control, determinación de causas y refinamiento de las principales metas de la organización y de nuestros procesos?"
        },
        {
          "titulo": "Sistemas de información con datos para control",
          "justificacion": "El ERP no tiene módulo de reportes (Proyecto 2 del PETI).",
          "accion": "Agregar el módulo de reportes del ERP para tener datos de control al día.",
          "pregunta": "¿Los actuales sistemas de información (software y hardware) nos proveen los datos y estadísticas necesarios para controlar objetivos, metas, indicadores, iniciativas y recursos?"
        },
        {
          "titulo": "Metas personales",
          "justificacion": "No hay metas individuales formales.",
          "accion": "Fijar metas individuales ligadas a los objetivos de cada área.",
          "pregunta": "¿Contamos con un sistema de evaluación, control, determinación de causas y refinamiento de mis principales metas personales?"
        },
        {
          "titulo": "Acciones correctivas",
          "justificacion": "Corrección reactiva de bugs, sin acciones planificadas.",
          "accion": "Definir acciones correctivas planificadas cuando un indicador se desvíe de la meta.",
          "pregunta": "¿Acciones correctivas son definidas e implementadas cuando el desempeño de los procesos, estrategia y personales no están de acuerdo a las metas trazadas?"
        },
        {
          "titulo": "Coaching y retroalimentación",
          "justificacion": "Seguimiento informal; en EFQM, el 60 % percibe un liderazgo activo.",
          "accion": "Sistematizar el seguimiento con reuniones periódicas de retroalimentación y registro del desempeño.",
          "pregunta": "¿Nuestros jefes y supervisores mantienen procesos de seguimiento, coaching y retroalimentación sistematizadas de nuestro desempeño?"
        },
        {
          "titulo": "Competencias por puesto",
          "justificacion": "Roles sin perfiles de competencias.",
          "accion": "Elaborar perfiles de competencias para cada puesto.",
          "pregunta": "¿Se cuenta con una clara definición de las competencias gerenciales y los conocimientos específicos de un puesto de trabajo, para apoyar el logro de la estrategia, los objetivos y las metas a todo nivel?"
        },
        {
          "titulo": "Recursos humanos conectados con la estrategia",
          "justificacion": "Sin planes de carrera ni incentivos; hay fuga de conocimiento (A3, D4).",
          "accion": "Crear planes de carrera, incentivos de permanencia y capacitación ligada a la estrategia.",
          "pregunta": "¿Los procesos de recursos humanos (selección, evaluación, capacitación, carrera, remuneración, etc.) están claramente conectados con los objetivos, metas e iniciativas de la organización, los procesos y las individuales?"
        },
        {
          "titulo": "Compensación ligada al BSC",
          "justificacion": "La organización no tiene BSC.",
          "accion": "Implementar el BSC y ligar la evaluación del desempeño y la compensación a sus metas.",
          "pregunta": "¿La evaluación del desempeño y mi compensación están claramente conectadas con los objetivos, metas e iniciativas claves del BSC?"
        },
        {
          "titulo": "Líderes comunican la visión",
          "justificacion": "En EFQM, el 60 % dice que liderazgo y estrategia se cumplen siempre.",
          "accion": "Actualizar la visión y reforzarla de forma sistemática con todo el equipo, no solo con una parte.",
          "pregunta": "¿Los líderes de alto nivel, comunican la visión, estrategia y objetivos y la refuerzan continuamente para apoyar el logro de una cultura de ejecución?"
        }
      ]
    }
  ],
  "impulsoresBsc": [
    [
      "I-07",
      "I-10",
      "I-13"
    ],
    [
      "I-04",
      "I-07",
      "I-06",
      "I-11"
    ],
    [
      "I-06",
      "I-07",
      "I-11",
      "I-02"
    ],
    [
      "I-04",
      "I-09",
      "I-03",
      "I-11",
      "I-12"
    ]
  ],
  "nivelesBsc": [
    {
      "desde": 0,
      "nombre": "Crítico"
    },
    {
      "desde": 41,
      "nombre": "En desarrollo"
    },
    {
      "desde": 61,
      "nombre": "Adecuado"
    },
    {
      "desde": 81,
      "nombre": "Excelencia"
    }
  ],
  "causas": [
    {
      "id": "C1",
      "nombre": "No hay sistema de medición del desempeño",
      "enunciados": [
        [
          17,
          1
        ],
        [
          23,
          1
        ],
        [
          31,
          1
        ]
      ],
      "cobit": "MEA01 · EDM02",
      "indicadores": [
        "F1",
        "F2",
        "C1",
        "C2",
        "P3"
      ]
    },
    {
      "id": "C2",
      "nombre": "Sin gobierno de TI ni arquitectura empresarial",
      "enunciados": [
        [
          16,
          2
        ],
        [
          29,
          2
        ]
      ],
      "cobit": "EDM01 · APO02 · APO03",
      "indicadores": [
        "F3",
        "C3",
        "P1",
        "P2",
        "P4"
      ]
    },
    {
      "id": "C3",
      "nombre": "Sistemas de información fragmentados",
      "enunciados": [
        [
          26,
          2
        ],
        [
          33,
          3
        ]
      ],
      "cobit": "APO14 · BAI03",
      "indicadores": [
        "F1",
        "P5"
      ]
    },
    {
      "id": "C4",
      "nombre": "Talento desconectado de la estrategia",
      "enunciados": [
        [
          38,
          2
        ],
        [
          39,
          1
        ]
      ],
      "cobit": "APO07 · BAI08",
      "indicadores": [
        "A1",
        "A2",
        "A3"
      ]
    }
  ],
  "ceipa": {
    "dimensiones": [
      {
        "nombre": "Visión Estratégica",
        "nivel": 2
      },
      {
        "nombre": "Capacidad Digital",
        "nivel": 1
      },
      {
        "nombre": "Dirección y Evaluación Digital",
        "nivel": 2
      },
      {
        "nombre": "Portafolio Digital",
        "nivel": 3
      }
    ],
    "subdimensiones": [
      {
        "dimension": "Visión Estratégica",
        "nombre": "Estrategia digital",
        "nivel": 2
      },
      {
        "dimension": "Visión Estratégica",
        "nombre": "Liderazgo",
        "nivel": 2
      },
      {
        "dimension": "Visión Estratégica",
        "nombre": "Cultura",
        "nivel": 2
      },
      {
        "dimension": "Capacidad Digital",
        "nombre": "Financiación e inversión",
        "nivel": 2
      },
      {
        "dimension": "Capacidad Digital",
        "nombre": "Capacidad operativa",
        "nivel": 2
      },
      {
        "dimension": "Capacidad Digital",
        "nombre": "Procesos inteligentes",
        "nivel": 1
      },
      {
        "dimension": "Capacidad Digital",
        "nombre": "Capacidad tecnológica",
        "nivel": 2
      },
      {
        "dimension": "Dirección y Evaluación Digital",
        "nombre": "Gobernanza estratégica",
        "nivel": 2
      },
      {
        "dimension": "Dirección y Evaluación Digital",
        "nombre": "Indicadores digitales",
        "nivel": 1
      },
      {
        "dimension": "Portafolio Digital",
        "nombre": "Capacidad comercial",
        "nivel": 1
      },
      {
        "dimension": "Portafolio Digital",
        "nombre": "Productos y servicios digitales",
        "nivel": 4
      }
    ],
    "niveles": [
      "",
      "Inicial",
      "Básico",
      "Intermedio",
      "Avanzado",
      "Excelencia"
    ],
    "acciones": [
      {
        "dimension": "Visión Estratégica",
        "subdimension": "Estrategia digital",
        "item": "Se hace seguimiento y evaluación de la estrategia de transformación digital.",
        "urgencia": 3,
        "accion": "Definir indicadores clave para medir el progreso de la estrategia de transformación digital."
      },
      {
        "dimension": "Visión Estratégica",
        "subdimension": "Estrategia digital",
        "item": "Se cuenta con una estrategia explícita de transformación digital documentada y comunicada.",
        "urgencia": 2,
        "accion": "Diseñar e implementar un plan de comunicación que informe a todos los niveles de la organización sobre la estrategia digital y sus objetivos."
      },
      {
        "dimension": "Visión Estratégica",
        "subdimension": "Estrategia digital",
        "item": "Se está implementando activamente la estrategia de transformación digital con acciones concretas.",
        "urgencia": 2,
        "accion": "Crear un plan detallado de implementación de la estrategia digital que incluya cronogramas, recursos, hitos y responsabilidades."
      },
      {
        "dimension": "Visión Estratégica",
        "subdimension": "Liderazgo",
        "item": "Se cuenta con un rol o persona competente para liderar la transformación digital.",
        "urgencia": 3,
        "accion": "Designar a una persona dentro de la organización o contratar a un externo como líder de transformación digital, con experiencia demostrada en implementar cambios digitales en organizaciones similares."
      },
      {
        "dimension": "Visión Estratégica",
        "subdimension": "Liderazgo",
        "item": "Los líderes y/o dueños guian de manera activa a los diferentes equipos y/o personas a través del cambio y la adopción de tecnologías digitales.",
        "urgencia": 2,
        "accion": "Implementar canales de comunicación y colaboración digital que permitan a los directivos guiar y coordinar a los equipos de manera fluida durante el proceso de transformación digital."
      },
      {
        "dimension": "Visión Estratégica",
        "subdimension": "Liderazgo",
        "item": "Los líderes y/o dueños están genuinamente comprometidos con la estrategia de transformación digital.",
        "urgencia": 2,
        "accion": "Vincular el desempeño y evaluación de los directivos a los indicadores clave relacionados con la transformación digital."
      },
      {
        "dimension": "Visión Estratégica",
        "subdimension": "Cultura",
        "item": "Se gestiona de manera efectiva la resistencia al cambio en la organización.",
        "urgencia": 3,
        "accion": "Realizar un diagnóstico para identificar las principales fuentes de resistencia al cambio en la organización."
      },
      {
        "dimension": "Visión Estratégica",
        "subdimension": "Cultura",
        "item": "Se promueve activamente la adopción y uso de tecnologías digitales entre los colaboradores.",
        "urgencia": 2,
        "accion": "Implementar programas de capacitación en el uso de tecnologías digitales relevantes para diferentes áreas de la organización."
      },
      {
        "dimension": "Visión Estratégica",
        "subdimension": "Cultura",
        "item": "Las personas muestran una actitud favorable y receptiva hacia la transformación digital.",
        "urgencia": 1,
        "accion": "Identificar y formar embajadores digitales en diferentes áreas de la organización, que motiven y apoyen a sus colegas en la adopción de nuevas tecnologías y en la transición digital."
      },
      {
        "dimension": "Capacidad Digital",
        "subdimension": "Financiación e inversión",
        "item": "Se realiza seguimiento y control riguroso a las inversiones en transformación digital.",
        "urgencia": 3,
        "accion": "Establecer un sistema de seguimiento de las inversiones en transformación digital."
      },
      {
        "dimension": "Capacidad Digital",
        "subdimension": "Financiación e inversión",
        "item": "Se cuenta con un presupuesto para invertir en iniciativas de transformación digital.",
        "urgencia": 3,
        "accion": "Asignar un presupuesto inicial específico para la transformación digital, priorizando inversiones críticas que generen un alto impacto a corto plazo."
      },
      {
        "dimension": "Capacidad Digital",
        "subdimension": "Financiación e inversión",
        "item": "Se realizan inversiones efectivas en transformación digital (tecnología, capacitación, consultoría, etc.).",
        "urgencia": 2,
        "accion": "Elaborar un plan detallado de inversiones digitales para el mediano plazo."
      },
      {
        "dimension": "Capacidad Digital",
        "subdimension": "Capacidad operativa",
        "item": "Es eficiente el uso de los recursos disponibles para el cumplimiento de las iniciativas de la transformación digital.",
        "urgencia": 3,
        "accion": "Evaluar cómo se están utilizando actualmente los recursos disponibles para la transformación digital."
      },
      {
        "dimension": "Capacidad Digital",
        "subdimension": "Capacidad operativa",
        "item": "Se asignan de manera oportuna recursos clave (humanos, físicos, tecnológicos, intangibles) para las iniciativas de la transformación digital.",
        "urgencia": 3,
        "accion": "Hacer una evaluación de los recursos clave necesarios para las iniciativas de transformación digital y realizar acciones para el cierre de las brechas identificadas."
      },
      {
        "dimension": "Capacidad Digital",
        "subdimension": "Capacidad operativa",
        "item": "Se cuenta con recursos tecnológicos para soportar las iniciativas de transformación digital (equipos, tecnologías, softwares, entre otros).",
        "urgencia": 2,
        "accion": "Desarrollar un plan de actualización y mantenimiento de recursos tecnológicos."
      },
      {
        "dimension": "Capacidad Digital",
        "subdimension": "Procesos Inteligentes",
        "item": "Se utilizan datos e información para mejorar continuamente los procesos.",
        "urgencia": 3,
        "accion": "Implementar herramientas básicas de análisis de datos que puedan proporcionar información inmediata sobre los procesos críticos de la organización."
      },
      {
        "dimension": "Capacidad Digital",
        "subdimension": "Procesos Inteligentes",
        "item": "Los procesos de la organización están optimizados mediante tecnologías digitales.",
        "urgencia": 3,
        "accion": "Realizar una evaluación para identificar los procesos críticos que aún no están soportados por tecnologías digitales y que tienen un impacto significativo en la operación."
      },
      {
        "dimension": "Capacidad Digital",
        "subdimension": "Procesos Inteligentes",
        "item": "Los procesos cuentan con una infraestructura tecnológica integrada - interoperabilidad (equipos, sistemas de información, comunicación y operación).",
        "urgencia": 3,
        "accion": "Identificar brechas críticas en la infraestructura tecnológica actual que afecten la integración de equipos, sistemas de información, comunicación y operación."
      },
      {
        "dimension": "Capacidad Digital",
        "subdimension": "Capacidad Tecnológica",
        "item": "Se evalúa el impacto de las tecnologías digitales en a la estrategia de transformación digital.",
        "urgencia": 3,
        "accion": "Medir el impacto de las tecnologías digitales actuales en el modelo de negocio y la propuesta de valor."
      },
      {
        "dimension": "Capacidad Digital",
        "subdimension": "Capacidad Tecnológica",
        "item": "Se dispone de tecnologías digitales que contribuyan a la estrategia de transformación digital (inteligencia artificial, internet de las cosas, analítica de datos, etc.).",
        "urgencia": 3,
        "accion": "Identificar las tecnologías digitales más críticas que puedan aportar valor inmediato a la organización y su propuesta de valor."
      },
      {
        "dimension": "Capacidad Digital",
        "subdimension": "Capacidad Tecnológica",
        "item": "Se cuenta con estrategias de exploración y adopción de nuevas tecnologías digitales.",
        "urgencia": 2,
        "accion": "Crear un plan para la exploración y adopción de nuevas tecnologías digitales que incluya la definición de un proceso de evaluación, la identificación de áreas clave y la planificación de pruebas piloto."
      },
      {
        "dimension": "Dirección y Evaluación Digital",
        "subdimension": "Gobernanza Estratégica",
        "item": "Existen políticas y marcos normativos para apoyar la transformación digital.",
        "urgencia": 3,
        "accion": "Redactar una política digital básica que aborde los aspectos fundamentales de la transformación digital en la organización."
      },
      {
        "dimension": "Dirección y Evaluación Digital",
        "subdimension": "Gobernanza Estratégica",
        "item": "Se tiene una estructura y roles definidos que permiten impulsar la transformación digital.",
        "urgencia": 3,
        "accion": "Establecer un comité de transformación digital integrado por miembros clave de diferentes áreas funcionales para coordinar y supervisar las iniciativas de transformación digital."
      },
      {
        "dimension": "Dirección y Evaluación Digital",
        "subdimension": "Gobernanza Estratégica",
        "item": "Existen procedimientos que permiten priorizar iniciativas para la transformación digital según su nivel de importancia.",
        "urgencia": 2,
        "accion": "Integrar la participación de los principales stakeholders en el proceso de priorización y selección de las iniciativas de transformación digital."
      },
      {
        "dimension": "Dirección y Evaluación Digital",
        "subdimension": "Indicadores Digitales",
        "item": "Se mide o se intenta medir el progreso y los resultados de la transformación digital.",
        "urgencia": 3,
        "accion": "Definir un conjunto de indicadores clave de desempeño básicos que sean relevantes para medir el progreso de la transformación digital."
      },
      {
        "dimension": "Dirección y Evaluación Digital",
        "subdimension": "Indicadores Digitales",
        "item": "Se han definido mecanismos de seguimiento y evaluación de los indicadores relacionados con la transformación digital.",
        "urgencia": 3,
        "accion": "Establecer un protocolo de monitoreo para los indicadores de transformación digital."
      },
      {
        "dimension": "Dirección y Evaluación Digital",
        "subdimension": "Indicadores Digitales",
        "item": "Los resultados de los indicadores de la transformación digital contribuyen a la toma de decisiones estratégicas de la organización.",
        "urgencia": 3,
        "accion": "Comenzar a incluir los resultados de los indicadores de transformación digital en las reuniones de toma de decisiones estratégicas."
      },
      {
        "dimension": "Portafolio Digital",
        "subdimension": "Capacidad comercial",
        "item": "Se responde rápidamente cuando los clientes tienen nuevas necesidades o solicitudes.",
        "urgencia": 3,
        "accion": "Introducir un sistema que permita a los clientes hacer solicitudes, recibir respuestas rápidas y seguir el estado de sus consultas o problemas."
      },
      {
        "dimension": "Portafolio Digital",
        "subdimension": "Capacidad comercial",
        "item": "Las iniciativas de la transformación digital contribuyen a mejorar la experiencia del cliente.",
        "urgencia": 3,
        "accion": "Realizar una encuesta o utilizar datos actuales de retroalimentación de clientes para identificar áreas específicas donde la experiencia puede ser mejorada de inmediato."
      },
      {
        "dimension": "Portafolio Digital",
        "subdimension": "Capacidad comercial",
        "item": "Se cuenta con presencia digital activa (sitio web, plataformas digitales) y canales digitales funcionales.",
        "urgencia": 2,
        "accion": "Implementar estrategias para expandir y mejorar los canales digitales."
      },
      {
        "dimension": "Portafolio Digital",
        "subdimension": "Productos y servicios digitales",
        "item": "Existe una oferta clara y diferenciada de productos o servicios digitales para los clientes o usuarios.",
        "urgencia": 2,
        "accion": "Realizar una investigación para identificar oportunidades de nuevos productos y servicios digitales que puedan ser desarrollados."
      },
      {
        "dimension": "Portafolio Digital",
        "subdimension": "Productos y servicios digitales",
        "item": "El uso y adopción de tecnologías digitales ha permitido el desarrollo de nuevos productos y servicios.",
        "urgencia": 2,
        "accion": "Crear un portafolio de proyectos de innovación que utilicen tecnologías digitales para el desarrollo de nuevos productos y servicios."
      },
      {
        "dimension": "Portafolio Digital",
        "subdimension": "Productos y servicios digitales",
        "item": "Se ofrecen productos o servicios en formato digital que antes eran principalmente presenciales o físicos.",
        "urgencia": 1,
        "accion": "Establecer un sistema de gestión de innovación que se enfoque en la identificación continua de oportunidades para digitalizar productos y servicios físicos."
      }
    ]
  },
  "porter": [
    {
      "fuerza": "Rivalidad entre competidores",
      "nivel": 3,
      "detalle": "6.805 empresas activas en Colombia"
    },
    {
      "fuerza": "Poder de los clientes",
      "nivel": 3,
      "detalle": "Muchas opciones nacionales y SaaS globales"
    },
    {
      "fuerza": "Amenaza de nuevos competidores",
      "nivel": 3,
      "detalle": "575 startups nuevas (2023–2025)"
    },
    {
      "fuerza": "Amenaza de sustitutos",
      "nivel": 3,
      "detalle": "Apps gratuitas, Excel, procesos manuales"
    },
    {
      "fuerza": "Poder de los proveedores",
      "nivel": 1,
      "detalle": "Abundan alternativas open source"
    }
  ],
  "cadena": [
    {
      "nombre": "Infraestructura de la empresa",
      "tipo": "apoyo",
      "estadoBase": "crit",
      "criterios": [
        "C01",
        "C02",
        "C17"
      ],
      "detalle": "Sin arquitectura empresarial ni planeación formal (D2)."
    },
    {
      "nombre": "Gestión de recursos humanos",
      "tipo": "apoyo",
      "estadoBase": "reg",
      "criterios": [
        "C15",
        "C16"
      ],
      "detalle": "Equipo comprometido, pero con fuga de conocimiento (A3, A6)."
    },
    {
      "nombre": "Desarrollo de tecnología",
      "tipo": "apoyo",
      "estadoBase": "crit",
      "criterios": [
        "C07",
        "C08",
        "C09"
      ],
      "detalle": "ERP propio y SaaS (F2, F3); sin gestión del conocimiento ni BPM (D3, D4)."
    },
    {
      "nombre": "Compras y aprovisionamiento",
      "tipo": "apoyo",
      "estadoBase": "ok",
      "criterios": [],
      "detalle": "Código abierto y nube económica (O3): estructura de costos liviana."
    },
    {
      "nombre": "Logística de entrada",
      "tipo": "primaria",
      "estadoBase": "reg",
      "criterios": [
        "C07"
      ],
      "detalle": "Levantamiento de requerimientos sin procesos estandarizados (D3)."
    },
    {
      "nombre": "Operaciones (desarrollo y QA)",
      "tipo": "primaria",
      "estadoBase": "crit",
      "criterios": [
        "C04",
        "C05",
        "C06"
      ],
      "detalle": "Versiones con errores en producción (D1) y 80 % de reprocesos (D6)."
    },
    {
      "nombre": "Logística de salida (SaaS)",
      "tipo": "primaria",
      "estadoBase": "ok",
      "criterios": [
        "C10"
      ],
      "detalle": "Despliegue ágil en la nube, multiplataforma (F2)."
    },
    {
      "nombre": "Marketing y ventas",
      "tipo": "primaria",
      "estadoBase": "crit",
      "criterios": [
        "C11"
      ],
      "detalle": "Sin seguimiento comercial ni CRM (D5)."
    },
    {
      "nombre": "Servicio posventa",
      "tipo": "primaria",
      "estadoBase": "reg",
      "criterios": [
        "C03",
        "C12"
      ],
      "detalle": "Atención reactiva, sin gestión formal de tickets."
    }
  ],
  "dofa": {
    "D": [
      {
        "id": "D1",
        "titulo": "Actualizaciones con errores y bugs en producción",
        "detalle": "Inestabilidad técnica al publicar cambios en las aplicaciones activas."
      },
      {
        "id": "D2",
        "titulo": "Ausencia de arquitectura empresarial y planeación estratégica",
        "detalle": "No hay un marco formal que guíe la evolución tecnológica según el negocio."
      },
      {
        "id": "D3",
        "titulo": "Falta de software especializado (BPM) para procesos clave",
        "detalle": "No hay herramientas para modelar y supervisar los flujos de trabajo."
      },
      {
        "id": "D4",
        "titulo": "Carencia en la gestión del conocimiento",
        "detalle": "La documentación no está centralizada; el saber técnico se pierde con la rotación."
      },
      {
        "id": "D5",
        "titulo": "Sin herramienta de seguimiento de clientes (CRM)",
        "detalle": "No hay sistema para administrar la cartera y las oportunidades comerciales."
      },
      {
        "id": "D6",
        "titulo": "Reprocesos y tareas repetitivas (hasta el 80 % del tiempo)",
        "detalle": "Trabajo manual que absorbe la mayor parte del tiempo operativo."
      }
    ],
    "O": [
      {
        "id": "O1",
        "titulo": "Alcance internacional (worldwide)",
        "detalle": "Se puede vender software en cualquier país a través de internet."
      },
      {
        "id": "O2",
        "titulo": "Atracción con modelo freeware",
        "detalle": "Licencias gratuitas para atraer usuarios, monetizadas con publicidad."
      },
      {
        "id": "O3",
        "titulo": "Tecnologías de bajo costo",
        "detalle": "Software libre, código abierto y nube económica disponibles."
      },
      {
        "id": "O4",
        "titulo": "Confianza institucional",
        "detalle": "Apertura de clientes e instituciones públicas y privadas a proyectos tecnológicos."
      },
      {
        "id": "O5",
        "titulo": "Disposición al aprendizaje y estándares",
        "detalle": "Disposición del equipo a capacitarse y adoptar buenas prácticas."
      }
    ],
    "F": [
      {
        "id": "F1",
        "titulo": "5 años de experiencia en desarrollo y soporte",
        "detalle": "Estabilidad técnica y trayectoria entregando servicios."
      },
      {
        "id": "F2",
        "titulo": "Aplicaciones multiplataforma bajo modelo SaaS",
        "detalle": "Soluciones accesibles desde la web."
      },
      {
        "id": "F3",
        "titulo": "ERP modular propio",
        "detalle": "Plataforma administrativa desarrollada internamente (in-house)."
      },
      {
        "id": "F4",
        "titulo": "Cursos y materiales de capacitación",
        "detalle": "Videotutoriales y guías para los clientes finales."
      },
      {
        "id": "F5",
        "titulo": "Equipo comprometido y en capacitación constante",
        "detalle": "Personal dispuesto a aprender nuevas metodologías."
      },
      {
        "id": "F6",
        "titulo": "Responsabilidad social corporativa",
        "detalle": "Software asequible para pymes con baja capacidad económica."
      }
    ],
    "A": [
      {
        "id": "A1",
        "titulo": "Pérdida de clientes y daño reputacional",
        "detalle": "Deserción de usuarios por fallas, bugs e inestabilidad."
      },
      {
        "id": "A2",
        "titulo": "Riesgos legales y demandas",
        "detalle": "Incumplimiento de términos del servicio o pérdida de información de clientes."
      },
      {
        "id": "A3",
        "titulo": "Fuga de conocimiento y dependencia de terceros",
        "detalle": "Renuncia o incumplimiento de empleados clave o proveedores."
      },
      {
        "id": "A4",
        "titulo": "Vulnerabilidad de activos",
        "detalle": "Robo o compromiso de activos tecnológicos e información."
      },
      {
        "id": "A5",
        "titulo": "Pérdida financiera por reprocesos o marketing fallido",
        "detalle": "Dinero perdido en campañas de bajo retorno o corrigiendo errores."
      },
      {
        "id": "A6",
        "titulo": "Mercado laboral muy competitivo",
        "detalle": "Competencia por talento técnico, salarios e incentivos."
      },
      {
        "id": "A7",
        "titulo": "Riesgo para la continuidad del negocio",
        "detalle": "Ineficiencias internas sumadas a las exigencias del mercado."
      }
    ]
  },
  "estrategias": [
    {
      "id": "FO1",
      "tipo": "FO",
      "texto": "Expandir los servicios a nivel internacional aprovechando los 5 años de experiencia.",
      "factores": [
        "F1",
        "O1"
      ]
    },
    {
      "id": "FO2",
      "tipo": "FO",
      "texto": "Llevar las aplicaciones SaaS multiplataforma a mercados internacionales por canales de internet.",
      "factores": [
        "F2",
        "O1"
      ]
    },
    {
      "id": "FO3",
      "tipo": "FO",
      "texto": "Ampliar el ERP propio con herramientas de código abierto y bajo costo.",
      "factores": [
        "F3",
        "O3"
      ]
    },
    {
      "id": "FO4",
      "tipo": "FO",
      "texto": "Usar videotutoriales y guías para facilitar la adopción de las apps gratuitas y monetizar con publicidad.",
      "factores": [
        "F4",
        "O2"
      ]
    },
    {
      "id": "FO5",
      "tipo": "FO",
      "texto": "Aprovechar el compromiso del equipo para aplicar buenas prácticas y mejorar la calidad.",
      "factores": [
        "F5",
        "O5"
      ]
    },
    {
      "id": "FO6",
      "tipo": "FO",
      "texto": "Usar la RSC y la confianza institucional para crear alianzas que acerquen tecnología asequible a pymes.",
      "factores": [
        "F6",
        "O4"
      ]
    },
    {
      "id": "DO1",
      "tipo": "DO",
      "texto": "Capacitar al equipo en buenas prácticas de desarrollo, pruebas y despliegue para reducir bugs.",
      "factores": [
        "D1",
        "O5"
      ]
    },
    {
      "id": "DO2",
      "tipo": "DO",
      "texto": "Adoptar estándares para establecer arquitectura empresarial y planeación estratégica.",
      "factores": [
        "D2",
        "O5"
      ]
    },
    {
      "id": "DO3",
      "tipo": "DO",
      "texto": "Implementar herramientas BPM de código abierto o bajo costo para modelar y supervisar procesos.",
      "factores": [
        "D3",
        "O3"
      ]
    },
    {
      "id": "DO4",
      "tipo": "DO",
      "texto": "Implementar una plataforma centralizada de gestión del conocimiento de bajo costo.",
      "factores": [
        "D4",
        "O3"
      ]
    },
    {
      "id": "DO5",
      "tipo": "DO",
      "texto": "Implementar un CRM de bajo costo o libre para seguimiento comercial y gestión de cartera.",
      "factores": [
        "D5",
        "O3"
      ]
    },
    {
      "id": "DO6",
      "tipo": "DO",
      "texto": "Automatizar tareas repetitivas con herramientas libres para liberar tiempo operativo.",
      "factores": [
        "D6",
        "O3"
      ]
    },
    {
      "id": "DO7",
      "tipo": "DO",
      "texto": "Aprovechar la confianza de clientes e instituciones para impulsar la mejora organizacional.",
      "factores": [
        "D2",
        "O4"
      ]
    },
    {
      "id": "DO8",
      "tipo": "DO",
      "texto": "Crear procedimientos de documentación, transferencia de conocimiento y capacitación interna.",
      "factores": [
        "D4",
        "O5"
      ]
    },
    {
      "id": "FA1",
      "tipo": "FA",
      "texto": "Usar la experiencia para fortalecer pruebas, mantenimiento y atención de incidentes.",
      "factores": [
        "F1",
        "A1"
      ]
    },
    {
      "id": "FA2",
      "tipo": "FA",
      "texto": "Fortalecer seguridad, disponibilidad y protección de datos del SaaS y revisar términos del servicio.",
      "factores": [
        "F2",
        "A2"
      ]
    },
    {
      "id": "FA3",
      "tipo": "FA",
      "texto": "Usar el conocimiento del ERP para controles de acceso, respaldos y protección de activos.",
      "factores": [
        "F3",
        "A4"
      ]
    },
    {
      "id": "FA4",
      "tipo": "FA",
      "texto": "Usar videotutoriales y guías para reducir errores de usuario y mejorar la satisfacción.",
      "factores": [
        "F4",
        "A1"
      ]
    },
    {
      "id": "FA5",
      "tipo": "FA",
      "texto": "Promover documentación y capacitación cruzada para reducir dependencia de personas o proveedores.",
      "factores": [
        "F5",
        "A3"
      ]
    },
    {
      "id": "FA6",
      "tipo": "FA",
      "texto": "Usar la RSC y el compromiso con pymes para diferenciarse de la competencia.",
      "factores": [
        "F6",
        "A6"
      ]
    },
    {
      "id": "FA7",
      "tipo": "FA",
      "texto": "Estandarizar las actividades críticas para mejorar tiempos de respuesta y continuidad.",
      "factores": [
        "F1",
        "A7"
      ]
    },
    {
      "id": "DA1",
      "tipo": "DA",
      "texto": "Proceso formal de pruebas, validación y despliegue controlado de actualizaciones.",
      "factores": [
        "D1",
        "A1"
      ]
    },
    {
      "id": "DA2",
      "tipo": "DA",
      "texto": "Marco de arquitectura empresarial y planeación que identifique riesgos y prioridades.",
      "factores": [
        "D2",
        "A7"
      ]
    },
    {
      "id": "DA3",
      "tipo": "DA",
      "texto": "Herramientas BPM para estandarizar procesos y bajar costos de ineficiencia.",
      "factores": [
        "D3",
        "A5"
      ]
    },
    {
      "id": "DA4",
      "tipo": "DA",
      "texto": "Centralizar documentación y transferencia de conocimiento ante salidas de personal.",
      "factores": [
        "D4",
        "A3"
      ]
    },
    {
      "id": "DA5",
      "tipo": "DA",
      "texto": "CRM para seguir clientes y medir campañas, evitando marketing poco efectivo.",
      "factores": [
        "D5",
        "A5"
      ]
    },
    {
      "id": "DA6",
      "tipo": "DA",
      "texto": "Priorizar y automatizar tareas repetitivas para proteger la continuidad.",
      "factores": [
        "D6",
        "A7"
      ]
    },
    {
      "id": "DA7",
      "tipo": "DA",
      "texto": "Fortalecer control de cambios, pruebas de seguridad y respaldo y recuperación.",
      "factores": [
        "D1",
        "A2"
      ]
    },
    {
      "id": "DA8",
      "tipo": "DA",
      "texto": "Políticas de documentación, permisos y protección contra acceso no autorizado.",
      "factores": [
        "D4",
        "A4"
      ]
    }
  ],
  "inversion": [
    {
      "rubro": "Desarrollo",
      "valor": 12837000
    },
    {
      "rubro": "Inventario",
      "valor": 9494093
    },
    {
      "rubro": "Soporte",
      "valor": 8290000
    },
    {
      "rubro": "Tecnología",
      "valor": 3625695
    }
  ],
  "benchmark": [
    [
      "Infraestructura",
      "Nube pública",
      "Nube privada",
      "Nube híbrida",
      "Nube pública"
    ],
    [
      "Sistema operativo",
      "Linux",
      "Linux",
      "Linux",
      "FreeBSD"
    ],
    [
      "Base de datos",
      "MySQL",
      "MySQL y NoSQL",
      "MySQL y PostgreSQL",
      "DynamoDB"
    ],
    [
      "Desarrollo",
      "React JS, PHP",
      "React JS, Python",
      "Python, Node.js",
      "Python, Java"
    ],
    [
      "Plataformas",
      "Navegador",
      "Multiplataforma",
      "Multiplataforma",
      "Multiplataforma"
    ]
  ],
  "empresa": {
    "ficha": [
      [
        "Ubicación",
        "Girardot, Cundinamarca"
      ],
      [
        "Fundación",
        "2014; formalizada en 2016"
      ],
      [
        "Sector",
        "Software y servicios de TI"
      ],
      [
        "Personal",
        "10 empleados, 5 en TI"
      ],
      [
        "Productos",
        "Apolo Académico, Apolo II Mobile, Portal ERP, AulaCloud"
      ]
    ],
    "mision": "Proporcionar soluciones informáticas de calidad, innovadoras, eficientes, seguras y asequibles para pymes de los sectores público y privado.",
    "vision": "Ser referente latinoamericano en software SaaS y a la medida para pymes, reconocido por su estabilidad, seguridad y compromiso social hacia 2031 (propuesta)."
  },
  "fuentes": [
    {
      "nombre": "Diagnóstico BSC de gobierno de TI",
      "fecha": "22 oct 2026",
      "detalle": "40 enunciados, causas críticas y COBIT 2019"
    },
    {
      "nombre": "Mapa estratégico de TI (BSC)",
      "fecha": "28 oct 2026",
      "detalle": "14 objetivos, indicadores, metas y relaciones causa-efecto"
    },
    {
      "nombre": "Modelo de madurez digital del equipo",
      "fecha": "4 nov 2026",
      "detalle": "17 criterios, brechas, plan de 13 acciones"
    },
    {
      "nombre": "Resultado de madurez digital (CEIPA)",
      "fecha": "4 nov 2026",
      "detalle": "4 dimensiones, 11 subdimensiones, 33 acciones"
    },
    {
      "nombre": "DOFA, Porter, cadena de valor y lienzo",
      "fecha": "14 y 21 oct 2026",
      "detalle": "Contexto estratégico"
    },
    {
      "nombre": "Bojacá Marín (2020), PETI de TECNIFICATE, U. EAN",
      "fecha": "Tesis",
      "detalle": "Cifras del caso, 3 proyectos, Cassidy, costos y riesgos"
    }
  ]
};
