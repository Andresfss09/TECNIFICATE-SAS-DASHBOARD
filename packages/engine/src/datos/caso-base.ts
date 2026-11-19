/**
 * Datos del caso TECNIFICATE S.A.S. en la línea base (mes 0).
 *
 * Archivo generado por tools/generar-datos.ts a partir de legacy/tablero-cio-tecnificate.html.
 * Para cambiar los datos del caso, edítelos aquí y ejecute las pruebas; la migración ya se hizo.
 */
import type { Tablero } from '../tipos.js';

export const CASO_BASE: Tablero = {
  "version": 2,
  "meta": {
    "inicio": "2026-11",
    "mesActual": null,
    "horizonte": 36
  },
  "parametros": {
    "umbralNormal": 90,
    "umbralModerado": 60,
    "efectoCausal": 30,
    "objetivoEnunciado": 8,
    "simularLineasBase": true,
    "lente": "ritmo",
    "exigenciaMetas": 100,
    "accionMedicion": "I-04"
  },
  "pesos": {
    "F": 25,
    "C": 25,
    "P": 25,
    "A": 25
  },
  "indicadores": [
    {
      "id": "F1",
      "perspectiva": "F",
      "objetivo": "Reducir pérdidas por reprocesos y tareas manuales",
      "indicador": "% del tiempo operativo en tareas repetitivas",
      "formula": "Horas en reprocesos y tareas manuales ÷ horas operativas × 100",
      "frecuencia": "Mensual",
      "fuente": "Registro de horas por tarea (ERP)",
      "responsable": "Gerencia",
      "lineaBase": 80,
      "meta": 40,
      "plazoMeses": 12,
      "unidad": " %",
      "decimales": 0,
      "iniciativa": "Proyecto 2 (ERP) · DO6 · DA6",
      "causa": "C1, C3",
      "impulsores": [
        {
          "accionId": "I-11",
          "peso": 70
        },
        {
          "accionId": "I-06",
          "peso": 30
        }
      ]
    },
    {
      "id": "F2",
      "perspectiva": "F",
      "objetivo": "Asegurar el retorno del portafolio de TI",
      "indicador": "Relación beneficio/costo del PETI",
      "formula": "Beneficios cuantificados ÷ costos ejecutados",
      "frecuencia": "Semestral",
      "fuente": "Contabilidad y seguimiento del PETI",
      "responsable": "Gerencia",
      "lineaBase": 1.29,
      "meta": 1.29,
      "plazoMeses": 36,
      "unidad": "",
      "decimales": 2,
      "iniciativa": "Seguimiento costo-beneficio del PETI",
      "causa": "C1",
      "impulsores": [],
      "calculo": "bc",
      "nota": "1,29 es el valor estimado del PETI; la meta es sostenerlo con datos reales."
    },
    {
      "id": "F3",
      "perspectiva": "F",
      "objetivo": "Crecer en ingresos internacionales (SaaS)",
      "indicador": "% de ingresos fuera de Colombia",
      "formula": "Ingresos del exterior ÷ ingresos totales × 100",
      "frecuencia": "Trimestral",
      "fuente": "Facturación",
      "responsable": "Comercial",
      "lineaBase": null,
      "meta": 15,
      "plazoMeses": 24,
      "unidad": " %",
      "decimales": 1,
      "iniciativa": "FO1 · FO2 (fase 4)",
      "causa": "C2",
      "impulsores": [
        {
          "accionId": "I-13",
          "peso": 100
        }
      ],
      "simulacion": {
        "base": 0,
        "relativa": true
      },
      "metaTexto": "+15 % en 24 meses",
      "textoRelativo": "frente a la línea base"
    },
    {
      "id": "C1",
      "perspectiva": "C",
      "objetivo": "Retener clientes",
      "indicador": "Tasa anual de deserción",
      "formula": "Clientes que cancelan en el año ÷ clientes al inicio del año × 100",
      "frecuencia": "Trimestral (acumulado)",
      "fuente": "Facturación y CRM",
      "responsable": "Comercial y soporte",
      "lineaBase": 20,
      "meta": 10,
      "plazoMeses": 12,
      "unidad": " %",
      "decimales": 1,
      "iniciativa": "Proyecto 1 (comunicación y soporte) · FA1",
      "causa": "C1",
      "impulsores": [
        {
          "accionId": "I-03",
          "peso": 50
        },
        {
          "accionId": "I-01",
          "peso": 50
        }
      ]
    },
    {
      "id": "C2",
      "perspectiva": "C",
      "objetivo": "Convertir usuarios gratuitos en Premium",
      "indicador": "% de conversión Free → Premium",
      "formula": "Usuarios que pasan a Premium ÷ usuarios Free activos × 100",
      "frecuencia": "Mensual",
      "fuente": "Portal tecnificate.net y CRM",
      "responsable": "Comercial",
      "lineaBase": null,
      "meta": null,
      "plazoMeses": 12,
      "unidad": " %",
      "decimales": 1,
      "iniciativa": "Proyecto 3 (CRM) · FO4",
      "causa": "C1",
      "impulsores": [
        {
          "accionId": "I-10",
          "peso": 100
        }
      ],
      "simulacion": {
        "base": 3
      },
      "metaTexto": "Por fijar"
    },
    {
      "id": "C3",
      "perspectiva": "C",
      "objetivo": "Fortalecer alianzas institucionales y con partners",
      "indicador": "Partners con metas compartidas firmadas",
      "formula": "Partners con acuerdo de metas (de los 5 activos)",
      "frecuencia": "Semestral",
      "fuente": "Acuerdos del programa de partners",
      "responsable": "Gerencia",
      "lineaBase": 0,
      "meta": 5,
      "plazoMeses": 12,
      "unidad": " de 5",
      "decimales": 0,
      "iniciativa": "FO6 · programa de partners",
      "causa": "C2",
      "impulsores": []
    },
    {
      "id": "P1",
      "perspectiva": "P",
      "objetivo": "Estabilizar las entregas de software",
      "indicador": "Errores en producción por versión",
      "formula": "Bugs reportados en los 30 días siguientes ÷ versiones publicadas",
      "frecuencia": "Por versión",
      "fuente": "Mesa de ayuda y repositorio de código",
      "responsable": "Desarrollo",
      "lineaBase": null,
      "meta": -60,
      "plazoMeses": 12,
      "unidad": " %",
      "decimales": 0,
      "iniciativa": "DA1 · DO1 · DA7 (fase 1)",
      "causa": "C2",
      "impulsores": [
        {
          "accionId": "I-01",
          "peso": 60
        },
        {
          "accionId": "I-02",
          "peso": 40
        }
      ],
      "simulacion": {
        "base": 0,
        "relativa": true
      },
      "metaTexto": "−60 %",
      "textoRelativo": "frente a la línea base"
    },
    {
      "id": "P2",
      "perspectiva": "P",
      "objetivo": "Atender a tiempo al cliente",
      "indicador": "% de tickets resueltos dentro del SLA",
      "formula": "Tickets en SLA ÷ tickets cerrados × 100",
      "frecuencia": "Mensual",
      "fuente": "Mesa de ayuda (tickets)",
      "responsable": "Soporte",
      "lineaBase": null,
      "meta": 90,
      "plazoMeses": 12,
      "unidad": " %",
      "decimales": 0,
      "iniciativa": "Mesa de ayuda ITIL · FA4",
      "causa": "C2",
      "impulsores": [
        {
          "accionId": "I-03",
          "peso": 100
        }
      ],
      "simulacion": {
        "base": 55
      },
      "metaTexto": "≥ 90 %"
    },
    {
      "id": "P3",
      "perspectiva": "P",
      "objetivo": "Medir: calendario y tablero de KPI",
      "indicador": "% de objetivos con KPI, meta y responsable",
      "formula": "Objetivos con ficha completa ÷ 14 × 100",
      "frecuencia": "Mensual",
      "fuente": "Tablero BSC",
      "responsable": "Gerencia (dueño del BSC)",
      "lineaBase": 0,
      "meta": 100,
      "plazoMeses": 12,
      "unidad": " %",
      "decimales": 0,
      "iniciativa": "Calendario de medición · MEA01",
      "causa": "C1",
      "impulsores": [
        {
          "accionId": "I-04",
          "peso": 100
        }
      ]
    },
    {
      "id": "P4",
      "perspectiva": "P",
      "objetivo": "Desplegar gobierno y arquitectura",
      "indicador": "% de procesos clave caracterizados (SIPOC)",
      "formula": "Procesos caracterizados ÷ procesos clave × 100",
      "frecuencia": "Trimestral",
      "fuente": "Mapa de procesos y BPM",
      "responsable": "Gerencia y desarrollo",
      "lineaBase": 0,
      "meta": 100,
      "plazoMeses": 12,
      "unidad": " %",
      "decimales": 0,
      "iniciativa": "DA2 · DO2 · DO3 · EDM01 · APO03",
      "causa": "C2",
      "impulsores": [
        {
          "accionId": "I-06",
          "peso": 60
        },
        {
          "accionId": "I-07",
          "peso": 40
        }
      ]
    },
    {
      "id": "P5",
      "perspectiva": "P",
      "objetivo": "Integrar áreas en el ERP y reportes",
      "indicador": "Áreas con reportes generados desde el ERP",
      "formula": "N.º de áreas con reportes del ERP (de 4)",
      "frecuencia": "Trimestral",
      "fuente": "ERP",
      "responsable": "Desarrollo",
      "lineaBase": 0,
      "meta": 4,
      "plazoMeses": 12,
      "unidad": " de 4",
      "decimales": 0,
      "iniciativa": "Proyecto 2 (ERP) · APO14 · BAI03",
      "causa": "C3",
      "impulsores": [
        {
          "accionId": "I-11",
          "peso": 100
        }
      ]
    },
    {
      "id": "A1",
      "perspectiva": "A",
      "objetivo": "Retener el conocimiento técnico",
      "indicador": "Sobrecosto por fuga de conocimiento",
      "formula": "Sobrecosto atribuible a pérdida de conocimiento ÷ costo presupuestado × 100",
      "frecuencia": "Semestral",
      "fuente": "Costeo de proyectos",
      "responsable": "Gerencia",
      "lineaBase": 25,
      "meta": 10,
      "plazoMeses": 12,
      "unidad": " %",
      "decimales": 1,
      "iniciativa": "DO4 · DA4 · DO8 · BAI08",
      "causa": "C4",
      "impulsores": [
        {
          "accionId": "I-05",
          "peso": 50
        },
        {
          "accionId": "I-09",
          "peso": 50
        }
      ]
    },
    {
      "id": "A2",
      "perspectiva": "A",
      "objetivo": "Desarrollar talento con planes de carrera",
      "indicador": "Horas de capacitación por persona al año",
      "formula": "Horas de capacitación ÷ número de personas",
      "frecuencia": "Trimestral",
      "fuente": "Registro de capacitación",
      "responsable": "Gerencia",
      "lineaBase": null,
      "meta": 40,
      "plazoMeses": 12,
      "unidad": " h",
      "decimales": 0,
      "iniciativa": "DO1 · planes de carrera · APO07",
      "causa": "C4",
      "impulsores": [
        {
          "accionId": "I-09",
          "peso": 100
        }
      ],
      "simulacion": {
        "base": 12
      },
      "metaTexto": "40 h"
    },
    {
      "id": "A3",
      "perspectiva": "A",
      "objetivo": "Adoptar open source y tecnologías de bajo costo",
      "indicador": "% de componentes open source o de bajo costo",
      "formula": "Componentes libres o de bajo costo ÷ componentes del stack × 100",
      "frecuencia": "Semestral",
      "fuente": "Inventario tecnológico",
      "responsable": "Desarrollo",
      "lineaBase": null,
      "meta": 60,
      "plazoMeses": 18,
      "unidad": " %",
      "decimales": 0,
      "iniciativa": "FO3 · DO3 · DO4",
      "causa": "C4",
      "impulsores": [
        {
          "accionId": "I-06",
          "peso": 40
        },
        {
          "accionId": "I-10",
          "peso": 40
        },
        {
          "accionId": "I-05",
          "peso": 20
        }
      ],
      "simulacion": {
        "base": 40
      },
      "metaTexto": "≥ 60 % en 18 meses"
    }
  ],
  "mediciones": [],
  "acciones": [
    {
      "id": "I-01",
      "nombre": "Proceso formal de pruebas, validación y despliegue controlado",
      "fase": 1,
      "criterioId": "C05",
      "responsable": "Desarrollo",
      "lider": "Santiago Balanta",
      "inicio": 1,
      "fin": 3,
      "indicadorSeguimiento": "Errores en producción por versión",
      "avanceReal": null
    },
    {
      "id": "I-02",
      "nombre": "Política de control de cambios y ventanas de despliegue",
      "fase": 1,
      "criterioId": "C04",
      "responsable": "Desarrollo",
      "lider": "Martín Murillo",
      "inicio": 1,
      "fin": 2,
      "indicadorSeguimiento": "Cambios sin control formal",
      "avanceReal": null
    },
    {
      "id": "I-03",
      "nombre": "Mesa de servicio con gestión de incidentes y SLA (ITIL)",
      "fase": 1,
      "criterioId": "C03",
      "responsable": "Soporte",
      "lider": "Martín Murillo",
      "inicio": 1,
      "fin": 3,
      "indicadorSeguimiento": "Tiempo de respuesta a incidentes",
      "avanceReal": null
    },
    {
      "id": "I-04",
      "nombre": "Definir KPI del BSC y medir la línea base en tres meses",
      "fase": 1,
      "criterioId": "C17",
      "responsable": "Gerencia",
      "lider": "Andrés Sarria",
      "inicio": 1,
      "fin": 3,
      "indicadorSeguimiento": "Puntaje del diagnóstico BSC",
      "avanceReal": null
    },
    {
      "id": "I-05",
      "nombre": "Repositorio central de documentación y conocimiento",
      "fase": 2,
      "criterioId": "C08",
      "responsable": "Desarrollo",
      "lider": "Esteban Soscue",
      "inicio": 4,
      "fin": 6,
      "indicadorSeguimiento": "Documentos técnicos centralizados",
      "avanceReal": null
    },
    {
      "id": "I-06",
      "nombre": "Modelar procesos clave con BPM de código abierto",
      "fase": 2,
      "criterioId": "C07",
      "responsable": "Gerencia y desarrollo",
      "lider": "Brayan Noguera",
      "inicio": 4,
      "fin": 8,
      "indicadorSeguimiento": "Procesos modelados y supervisados",
      "avanceReal": null
    },
    {
      "id": "I-07",
      "nombre": "Formalizar arquitectura empresarial y aprobar el PETI",
      "fase": 2,
      "criterioId": "C02",
      "responsable": "Gerencia",
      "lider": "Diego Vélez",
      "inicio": 2,
      "fin": 6,
      "indicadorSeguimiento": "PETI aprobado por la dirección",
      "avanceReal": null
    },
    {
      "id": "I-08",
      "nombre": "Plan de seguridad, respaldo y control de datos de clientes",
      "fase": 2,
      "criterioId": "C13",
      "responsable": "Soporte",
      "lider": "Martín Murillo",
      "inicio": 4,
      "fin": 8,
      "indicadorSeguimiento": "Incidentes de seguridad y respaldos",
      "avanceReal": null
    },
    {
      "id": "I-09",
      "nombre": "Plan de retención de talento y documentación cruzada",
      "fase": 2,
      "criterioId": "C16",
      "responsable": "Gerencia",
      "lider": "Diego Vélez",
      "inicio": 4,
      "fin": 9,
      "indicadorSeguimiento": "Sobrecosto por fuga de conocimiento",
      "avanceReal": null
    },
    {
      "id": "I-10",
      "nombre": "Implementar CRM de bajo costo o libre",
      "fase": 3,
      "criterioId": "C11",
      "responsable": "Comercial",
      "lider": "Diego Vélez",
      "inicio": 7,
      "fin": 12,
      "indicadorSeguimiento": "Conversión de Free a Premium",
      "avanceReal": null
    },
    {
      "id": "I-11",
      "nombre": "Integrar áreas en el ERP propio (reportes y tickets)",
      "fase": 3,
      "criterioId": "C09",
      "responsable": "Desarrollo",
      "lider": "Santiago Balanta",
      "inicio": 9,
      "fin": 18,
      "indicadorSeguimiento": "Tareas manuales eliminadas",
      "avanceReal": null
    },
    {
      "id": "I-12",
      "nombre": "Plan de continuidad del negocio y gestión de riesgos",
      "fase": 3,
      "criterioId": "C14",
      "responsable": "Gerencia",
      "lider": "Andrés Sarria",
      "inicio": 10,
      "fin": 14,
      "indicadorSeguimiento": "Riesgos con plan de respuesta",
      "avanceReal": null
    },
    {
      "id": "I-13",
      "nombre": "Expandir catálogo SaaS y modelo freeware a más pymes",
      "fase": 4,
      "criterioId": "C10",
      "responsable": "Comercial",
      "lider": "Diego Vélez",
      "inicio": 19,
      "fin": 36,
      "indicadorSeguimiento": "Usuarios activos de la plataforma",
      "avanceReal": null
    }
  ],
  "proyectos": [
    {
      "id": "PY1",
      "nombre": "Comunicación y soporte técnico",
      "corto": "Comunicación",
      "costo": 800,
      "beneficio": 1374.28,
      "inicio": 1,
      "fin": 8,
      "descripcion": "Chat interno y externo, agentes conversacionales y base de conocimiento.",
      "impactos": [
        8,
        4,
        10,
        8,
        2
      ]
    },
    {
      "id": "PY2",
      "nombre": "Mejoramiento de la plataforma ERP",
      "corto": "ERP",
      "costo": 1500,
      "beneficio": 1513.94,
      "inicio": 5,
      "fin": 24,
      "descripcion": "Corregir errores y agregar módulos de proyectos, proveedores, RR. HH., conocimiento, tickets y reportes.",
      "impactos": [
        8,
        2,
        4,
        10,
        4
      ]
    },
    {
      "id": "PY3",
      "nombre": "Implementación de CRM",
      "corto": "CRM",
      "costo": 1000,
      "beneficio": 1379.47,
      "inicio": 21,
      "fin": 36,
      "descripcion": "Administrar la cartera de clientes, integrado con el ERP.",
      "impactos": [
        2,
        6,
        2,
        6,
        2
      ]
    }
  ],
  "objetivos": [
    {
      "nombre": "Calidad y seguridad en producción, despliegue y soporte",
      "corto": "Calidad",
      "peso": 8
    },
    {
      "nombre": "Reconocimiento nacional e internacional",
      "corto": "Reconocimiento",
      "peso": 7
    },
    {
      "nombre": "Experiencia del cliente con sistemas fáciles de usar",
      "corto": "Experiencia",
      "peso": 10
    },
    {
      "nombre": "Alianzas estratégicas de largo plazo",
      "corto": "Alianzas",
      "peso": 6
    },
    {
      "nombre": "Innovación con metodologías eficientes",
      "corto": "Innovación",
      "peso": 9
    }
  ],
  "criterios": [
    {
      "id": "C01",
      "dimension": "Estrategia de TI",
      "nombre": "Visión y objetivos de TI alineados con la empresa",
      "nivelActual": 2,
      "nivelMeta": 4,
      "riesgo": 2,
      "principioIso": "EST",
      "accionesIds": [
        "I-07"
      ],
      "vinculoSupuesto": true,
      "evidencia": "La visión de TI tenía horizonte 2025, ya vencido. El PETI no tiene aprobación formal."
    },
    {
      "id": "C02",
      "dimension": "Estrategia de TI",
      "nombre": "Arquitectura empresarial y planeación estratégica",
      "nivelActual": 1,
      "nivelMeta": 4,
      "riesgo": 2,
      "principioIso": "EST",
      "accionesIds": [
        "I-07"
      ],
      "vinculoSupuesto": false,
      "evidencia": "No hay marco formal de arquitectura empresarial ni planeación estratégica de TI (D2)."
    },
    {
      "id": "C03",
      "dimension": "Gobierno y servicios de TI",
      "nombre": "Gestión de incidentes y mesa de servicio",
      "nivelActual": 2,
      "nivelMeta": 4,
      "riesgo": 2,
      "principioIso": "REN",
      "accionesIds": [
        "I-03"
      ],
      "vinculoSupuesto": false,
      "evidencia": "Hay mesa de ayuda, pero la atención es reactiva y sin gestión formal de tickets."
    },
    {
      "id": "C04",
      "dimension": "Gobierno y servicios de TI",
      "nombre": "Gestión de cambios y despliegues",
      "nivelActual": 1,
      "nivelMeta": 4,
      "riesgo": 3,
      "principioIso": "RES",
      "accionesIds": [
        "I-02"
      ],
      "vinculoSupuesto": false,
      "evidencia": "Versiones Alpha y Beta pasan a producción con errores; no hay control formal de cambios (D1)."
    },
    {
      "id": "C05",
      "dimension": "Calidad y desarrollo",
      "nombre": "Pruebas, validación y despliegue controlado",
      "nivelActual": 1,
      "nivelMeta": 4,
      "riesgo": 3,
      "principioIso": "REN",
      "accionesIds": [
        "I-01"
      ],
      "vinculoSupuesto": false,
      "evidencia": "Bugs en producción que causan deserción de clientes y daño reputacional (D1, A1)."
    },
    {
      "id": "C06",
      "dimension": "Calidad y desarrollo",
      "nombre": "Automatización y control de reprocesos",
      "nivelActual": 1,
      "nivelMeta": 3,
      "riesgo": 2,
      "principioIso": "REN",
      "accionesIds": [
        "I-11"
      ],
      "vinculoSupuesto": true,
      "evidencia": "Hasta el 80 % del tiempo operativo se pierde en reprocesos y tareas manuales (D6)."
    },
    {
      "id": "C07",
      "dimension": "Procesos e información",
      "nombre": "Modelado y control de procesos (BPM)",
      "nivelActual": 1,
      "nivelMeta": 4,
      "riesgo": 2,
      "principioIso": "ADQ",
      "accionesIds": [
        "I-06"
      ],
      "vinculoSupuesto": false,
      "evidencia": "No hay herramientas para modelar ni supervisar los flujos de trabajo (D3)."
    },
    {
      "id": "C08",
      "dimension": "Procesos e información",
      "nombre": "Gestión del conocimiento y documentación",
      "nivelActual": 2,
      "nivelMeta": 4,
      "riesgo": 2,
      "principioIso": "HUM",
      "accionesIds": [
        "I-05"
      ],
      "vinculoSupuesto": false,
      "evidencia": "La documentación técnica no está centralizada; el saber se pierde con la rotación (D4)."
    },
    {
      "id": "C09",
      "dimension": "Procesos e información",
      "nombre": "Sistemas de información integrados (ERP y CRM)",
      "nivelActual": 2,
      "nivelMeta": 4,
      "riesgo": 1,
      "principioIso": "ADQ",
      "accionesIds": [
        "I-11"
      ],
      "vinculoSupuesto": false,
      "evidencia": "ERP modular propio (F3) con módulos por integrar; no hay conexión con un CRM."
    },
    {
      "id": "C10",
      "dimension": "Servicios digitales y clientes",
      "nombre": "Oferta de servicios digitales (SaaS)",
      "nivelActual": 3,
      "nivelMeta": 4,
      "riesgo": 1,
      "principioIso": "EST",
      "accionesIds": [
        "I-13"
      ],
      "vinculoSupuesto": false,
      "evidencia": "Aplicaciones SaaS multiplataforma y plan freemium (F2, O2)."
    },
    {
      "id": "C11",
      "dimension": "Servicios digitales y clientes",
      "nombre": "Gestión de clientes y oportunidades (CRM)",
      "nivelActual": 1,
      "nivelMeta": 4,
      "riesgo": 3,
      "principioIso": "ADQ",
      "accionesIds": [
        "I-10"
      ],
      "vinculoSupuesto": false,
      "evidencia": "No hay seguimiento de la cartera ni de oportunidades comerciales (D5)."
    },
    {
      "id": "C12",
      "dimension": "Servicios digitales y clientes",
      "nombre": "Experiencia de usuario y soporte posventa",
      "nivelActual": 2,
      "nivelMeta": 4,
      "riesgo": 2,
      "principioIso": "REN",
      "accionesIds": [
        "I-03",
        "I-10"
      ],
      "vinculoSupuesto": true,
      "evidencia": "Hay videotutoriales y soporte (F4), pero se pierde el 20 % de los clientes cada año."
    },
    {
      "id": "C13",
      "dimension": "Seguridad y riesgos",
      "nombre": "Protección de datos y seguridad de la información",
      "nivelActual": 2,
      "nivelMeta": 4,
      "riesgo": 3,
      "principioIso": "CON",
      "accionesIds": [
        "I-08"
      ],
      "vinculoSupuesto": false,
      "evidencia": "Riesgo de pérdida o robo de datos de clientes; sin controles formales documentados (A2, A4)."
    },
    {
      "id": "C14",
      "dimension": "Seguridad y riesgos",
      "nombre": "Gestión de riesgos y continuidad del negocio",
      "nivelActual": 1,
      "nivelMeta": 3,
      "riesgo": 2,
      "principioIso": "CON",
      "accionesIds": [
        "I-12"
      ],
      "vinculoSupuesto": false,
      "evidencia": "El PETI identifica riesgos del plan, pero no hay plan de continuidad del negocio (A7)."
    },
    {
      "id": "C15",
      "dimension": "Talento y cultura",
      "nombre": "Competencias y capacitación del equipo",
      "nivelActual": 3,
      "nivelMeta": 4,
      "riesgo": 1,
      "principioIso": "HUM",
      "accionesIds": [
        "I-09"
      ],
      "vinculoSupuesto": true,
      "evidencia": "Equipo de 10 personas comprometido y en capacitación constante (F5, O5)."
    },
    {
      "id": "C16",
      "dimension": "Talento y cultura",
      "nombre": "Retención de talento y fuga de conocimiento",
      "nivelActual": 2,
      "nivelMeta": 4,
      "riesgo": 2,
      "principioIso": "HUM",
      "accionesIds": [
        "I-09"
      ],
      "vinculoSupuesto": false,
      "evidencia": "Rotación y fuga de conocimiento; sobrecosto del 25 % (A3, A6)."
    },
    {
      "id": "C17",
      "dimension": "Medición del desempeño",
      "nombre": "Indicadores y medición del desempeño (BSC)",
      "nivelActual": 1,
      "nivelMeta": 3,
      "riesgo": 3,
      "principioIso": "RES",
      "accionesIds": [
        "I-04"
      ],
      "vinculoSupuesto": false,
      "evidencia": "Diagnóstico BSC en 153/400; no hay KPI definidos para los objetivos."
    }
  ],
  "evaluaciones": [
    {
      "nombre": "Eval 1",
      "fecha": "2026-10-22",
      "mes": 0,
      "puntajes": [
        7,
        5,
        5,
        4,
        5,
        7,
        3,
        7,
        8,
        6,
        3,
        2,
        5,
        5,
        6,
        2,
        1,
        3,
        7,
        6,
        5,
        2,
        1,
        3,
        6,
        2,
        3,
        3,
        2,
        2,
        1,
        2,
        3,
        2,
        3,
        4,
        3,
        2,
        1,
        6
      ]
    }
  ],
  "riesgos": [
    {
      "nombre": "Incumplimiento de empleados o proveedores",
      "respuesta": "Pólizas",
      "probabilidad": 3,
      "impacto": 3
    },
    {
      "nombre": "Retrasos en la implementación",
      "respuesta": "Metodología SCRUM",
      "probabilidad": 2,
      "impacto": 3
    },
    {
      "nombre": "Despido o renuncia",
      "respuesta": "Documentación de procesos",
      "probabilidad": 1,
      "impacto": 2
    },
    {
      "nombre": "Nuevos requerimientos",
      "respuesta": "Modificar cronograma",
      "probabilidad": 3,
      "impacto": 3
    },
    {
      "nombre": "Desfinanciamiento",
      "respuesta": "Informar a gerencia",
      "probabilidad": 3,
      "impacto": 3
    }
  ]
};
