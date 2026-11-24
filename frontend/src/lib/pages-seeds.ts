/**
 * Semillas institucionales exactas para las 5 páginas públicas administrables
 * del Storefront ZAVEN / ZEZ Anomaly (034-storefront-pages-cms).
 *
 * Sirve como respaldo modular sin regresiones en SSG/cliente (FR-011, FR-014)
 * y como estado inicial aislado del Modo Demostración.
 */
import type {
  StorefrontPageKey,
  StorefrontPageOut,
  StorefrontPagePayloadMap,
  StorefrontPagesResponse,
} from '../types/pages';

export const DEFAULT_OFFICIAL_WHATSAPP_PHONE = '573009876543';

export const INITIAL_PAGES_CONTENT: StorefrontPagePayloadMap = {
  nosotros: {
    seo: {
      title: 'Manifiesto y Confección Ética | ZAVEN',
      description:
        'Conoce la filosofía de ZAVEN: camisetas pesadas de 240g, ilustraciones originales de autor y confección ética en talleres colombianos.',
    },
    hero: {
      tag: 'Manifiesto de Marca',
      title: 'No viniste a vestir igual',
      lead: 'ZAVEN nace como una respuesta al ruido y a la uniformidad masiva. Creemos en prendas con peso real, ilustraciones con discurso y respeto absoluto por quienes las confeccionan.',
    },
    story: {
      title: 'El Peso del Carácter',
      paragraphs: [
        'En un mercado inundado de telas ultraligeras y prendas descartables, decidimos construir camisetas con presencia física. Nuestro tejido principal es un algodón peinado de **240 gramos por metro cuadrado**: denso, con caída limpia y diseñado para conservar su silueta tras incontables usos y lavados.',
        'No creemos en la ropa que se deforma en la primera postura. El grosor de nuestro tejido no es un capricho técnico; es el lienzo necesario para que el arte y el corte respiren con solidez.',
      ],
      feature_card: {
        metric: '240g',
        label: 'Algodón Estructurado',
        description:
          'Tejido de alto gramaje con cuello reforzado de 3 cm que no se vence con el tiempo.',
      },
    },
    ethics: {
      tag: 'Impacto Local',
      title: 'Confección 100% Colombiana',
      subtitle:
        'Cada camiseta ZAVEN es cortada, armada y estampada en Colombia por manos expertas, bajo condiciones de trabajo justas y transparentes.',
      pillars: [
        {
          id: 'pillar-1',
          title: 'Talleres Éticos',
          description:
            'Trabajamos de manera directa con pequeños talleres de confección y patronaje en Colombia, garantizando pagos justos y un entorno laboral seguro y digno.',
        },
        {
          id: 'pillar-2',
          title: 'Arte Gráfico de Autor',
          description:
            'Nuestras ilustraciones son piezas de autor desarrolladas internamente. No usamos plantillas de banco ni repetición de logotipos; cada diseño encierra una narrativa visual propia.',
        },
        {
          id: 'pillar-3',
          title: 'Producción Antipolución',
          description:
            'Operamos bajo un modelo de drops de lotes acotados. Producir únicamente la cantidad estimada evita el sobreinventario textil y el desperdicio característico de la moda rápida.',
        },
      ],
    },
    manifesto: {
      quote:
        '"La ropa no debería ser un uniforme impuesto por el algoritmo. Cada prenda que llevas es una declaración silenciosa de tu propia identidad."',
      author: '— Colectivo Creativo ZAVEN',
    },
    cta: {
      title: 'Descubre el Drop Vigente',
      description:
        'Explora nuestra colección activa y asegura tu prenda antes de que se agote la tirada.',
      primary_button: {
        label: 'Ver Catálogo',
        destination: '/colecciones',
      },
      secondary_button: {
        label: 'Hablar con Nosotros',
        destination: '/contacto',
      },
    },
  },

  contacto: {
    seo: {
      title: 'Contacto y Canales Oficiales | ZAVEN',
      description:
        'Comunícate con el equipo de ZAVEN. Atención personalizada por WhatsApp y correo electrónico para compras asistidas y soporte.',
    },
    header: {
      tag: 'Atención Directa',
      title: 'Canales de Contacto',
      lead: 'Creemos en una comunicación humana y sin fricción. Estamos disponibles para resolver cualquier duda sobre nuestras prendas, tallas, envíos o compras asistidas.',
    },
    whatsapp: {
      badge: 'Canal Principal',
      title: 'WhatsApp Oficial',
      description:
        'Atención ágil e inmediata para consultas de inventario, asesoría de calce y compras directas por transferencia o Nequi.',
      phone_label: 'Línea de Atención:',
      phone_display: '+57 300 987 6543',
      phone_e164: DEFAULT_OFFICIAL_WHATSAPP_PHONE,
      schedule_label: 'Horario:',
      schedule_value: 'Lunes a Sábado: 9:00 AM – 7:00 PM (COT)',
      response_time_label: 'Tiempo de respuesta habitual:',
      response_time_value: 'Menos de 15 minutos en horario hábil',
      prefilled_message:
        'Hola equipo ZAVEN, deseo consultar información sobre sus productos y próximos lanzamientos.',
      button_label: 'Iniciar Conversación por WhatsApp',
    },
    secondary_channels: [
      {
        id: 'channel-support',
        title: 'Soporte y Consultas',
        description:
          'Para inquietudes sobre pedidos en curso, facturación o solicitudes generales.',
        email_label: 'Correo institucional:',
        email: 'contacto@zaven.co',
        response_time_label: 'Respuesta estimada:',
        response_time_value: 'Dentro de las siguientes 24 horas hábiles',
        shortcut_label: null,
        shortcut_destination: null,
      },
      {
        id: 'channel-privacy',
        title: 'Habeas Data & Privacidad',
        description:
          'Para ejercer tus derechos de actualización o supresión de datos bajo la Ley 1581 de 2012.',
        email_label: 'Canal de privacidad:',
        email: 'privacidad@zaven.co',
        response_time_label: null,
        response_time_value: null,
        shortcut_label: 'Consultar Política de Privacidad →',
        shortcut_destination: '/politica-de-privacidad',
      },
    ],
    info_card: {
      visible: true,
      title: 'Origen de la Marca',
      text: 'Diseño y confección en Colombia. Todos los despachos nacionales se originan desde territorio colombiano.',
    },
  },

  preguntas_frecuentes: {
    seo: {
      title: 'Preguntas Frecuentes | ZAVEN',
      description:
        'Resuelve tus dudas sobre compras asistidas por WhatsApp, envíos nacionales en Colombia, guía de tallas, cuidados y garantías de ZAVEN.',
    },
    header: {
      tag: 'Centro de Ayuda',
      title: 'Preguntas Frecuentes',
      lead: 'Encuentra respuestas claras y detalladas sobre cómo operamos, el cuidado de nuestras camisetas pesadas y la compra asistida.',
    },
    categories: [
      {
        id: 'cat-envios',
        name: 'Envíos y Entregas',
        anchor_id: null,
        items: [
          {
            id: 'faq-envios-1',
            question: '¿A qué lugares de Colombia realizan envíos?',
            answer:
              'Realizamos envíos a todo el territorio nacional colombiano a través de empresas de mensajería certificadas (Coordinadora, Envía o Servientrega). Llegamos a ciudades principales, intermedias y municipios con cobertura terrestre.',
          },
          {
            id: 'faq-envios-2',
            question: '¿Cuáles son los tiempos estimados de entrega?',
            answer:
              'En ciudades principales (Bogotá, Medellín, Cali, Barranquilla, Bucaramanga) el tiempo de entrega habitual es de 2 a 4 días hábiles una vez confirmado el despacho. Para otros municipios y trayectos especiales, el tiempo oscila entre 4 y 7 días hábiles.',
          },
          {
            id: 'faq-envios-3',
            question: '¿Cómo recibo el número de guía para rastrear mi paquete?',
            answer:
              'Una vez tu pedido sea entregado a la transportadora, te compartiremos directamente por WhatsApp el número de guía y el enlace de rastreo en tiempo real.',
          },
        ],
      },
      {
        id: 'cat-compra-asistida',
        name: 'Compra Asistida por WhatsApp',
        anchor_id: null,
        items: [
          {
            id: 'faq-compra-1',
            question: '¿Cómo funciona la compra asistida?',
            answer:
              "En ZAVEN la compra es asistida y personalizada. Al seleccionar tu talla y color en el catálogo, haces clic en 'Pedir por WhatsApp'. Se abrirá una conversación con un mensaje precargado con la referencia exacta. Un asesor de nuestro equipo confirmará el inventario en tiempo real, tomará tus datos de envío y te facilitará el medio de pago que prefieras.",
          },
          {
            id: 'faq-compra-2',
            question: '¿Qué medios de pago aceptan?',
            answer:
              'Aceptamos transferencias directas a través de Bancolombia, Nequi, Daviplata, pasarela PSE y tarjetas de crédito o débito a solicitud.',
          },
          {
            id: 'faq-compra-3',
            question: '¿Es seguro comprar a través de WhatsApp?',
            answer:
              'Totalmente. Nuestro canal de WhatsApp es verificado y oficial (+57 300 987 6543). Todas las transacciones se realizan mediante canales bancarios colombianos certificados y te expedimos tu comprobante de compra inmediatamente.',
          },
        ],
      },
      {
        id: 'cat-tallas',
        name: 'Tallas, Calce y Anatomía',
        anchor_id: null,
        items: [
          {
            id: 'faq-tallas-1',
            question: '¿Cuál es la diferencia entre el corte Oversize y el Regular?',
            answer:
              'El corte Regular ofrece una silueta clásica y entallada al hombro con un largo estándar. El corte Oversize presenta hombros caídos deliberados, mangas más amplias y un torso de mayor amplitud para un estilo urbano y relajado. Ambas opciones están confeccionadas en nuestro tejido pesado de 240 gramos.',
          },
          {
            id: 'faq-tallas-2',
            question: '¿Cómo elijo mi talla correcta?',
            answer:
              "En cada ficha de producto encuentras el botón 'Guía de Medidas'. Te recomendamos medir una camiseta que uses frecuentemente extendida sobre una superficie plana (ancho de pecho de sisa a sisa y largo total) y comparar con nuestra tabla en centímetros.",
          },
        ],
      },
      {
        id: 'cat-cuidados',
        name: 'Cuidados de la Prenda',
        anchor_id: 'cuidados',
        items: [
          {
            id: 'faq-cuidados-1',
            question: '¿Cómo debo lavar mi camiseta ZAVEN para que conserve su color y textura?',
            answer:
              'Recomendamos lavar la prenda siempre al revés, con agua fría y detergente suave. Evita el uso de blanqueadores o productos abrasivos. No retorcer con fuerza.',
          },
          {
            id: 'faq-cuidados-2',
            question: '¿Se puede usar secadora o plancha?',
            answer:
              'Sugerimos secar la prenda a la sombra colgada en gancho para mantener la estructura del cuello de 3 cm. No utilices secadora con calor alto, ya que el algodón puro puede encoger levemente. Para planchar, hazlo siempre al revés y jamás apliques calor directo sobre la ilustración.',
          },
        ],
      },
      {
        id: 'cat-garantias',
        name: 'Garantías y Cambios',
        anchor_id: null,
        items: [
          {
            id: 'faq-garantias-1',
            question: '¿Qué hago si necesito cambiar mi camiseta por otra talla?',
            answer:
              'Dispones de hasta 30 días calendario tras recibir tu pedido para solicitar cambio por talla, sujeto a disponibilidad en inventario. La prenda debe encontrarse sin uso, sin lavar y con sus etiquetas y empaques originales intactos.',
          },
          {
            id: 'faq-garantias-2',
            question: '¿Cómo opera el Derecho de Retracto?',
            answer:
              'Conforme al Artículo 47 de la Ley 1480 de 2011 (Estatuto del Consumidor), tienes derecho a retractarte de tu compra dentro de los 5 días hábiles siguientes a la entrega de la prenda, devolviéndola en el mismo estado en que la recibiste. Coordinamos la devolución a través de nuestro WhatsApp.',
          },
        ],
      },
    ],
    cta: {
      title: '¿No encontraste lo que buscabas?',
      description: 'Escríbenos directamente y te asesoramos de inmediato.',
      button_label: 'Hablar con un Asesor',
      whatsapp_message:
        'Hola equipo ZAVEN, tengo una duda que no encontré en las preguntas frecuentes.',
    },
  },

  politica_de_privacidad: {
    seo: {
      title: 'Política de Tratamiento de Datos Personales | ZAVEN',
      description:
        'Política de Privacidad y Tratamiento de Datos Personales de ZAVEN conforme a la Ley Estatutaria 1581 de 2012 de Habeas Data en Colombia.',
    },
    header: {
      tag: 'Marco Legal Colombiano',
      title: 'Política de Tratamiento de Datos Personales',
      last_updated_date: '2026-10-30',
      legal_note: 'Conforme a la Ley 1581 de 2012 y Decreto 1377 de 2013',
    },
    sections: [
      {
        id: 'priv-1',
        title: 'Identificación del Responsable del Tratamiento',
        anchor_id: null,
        is_protected: false,
        paragraphs: [
          '**ZAVEN** (en adelante "ZAVEN"), marca colombiana de indumentaria textil con operaciones en el territorio nacional de Colombia, es la responsable del tratamiento de los datos personales suministrados por los titulares a través de este sitio web, formularios de captación y canales de mensajería asistida.',
        ],
        items: [
          {
            id: 'priv-1-item-1',
            label: 'Canal de Privacidad:',
            content: '[privacidad@zaven.co](mailto:privacidad@zaven.co)',
          },
          {
            id: 'priv-1-item-2',
            label: 'Atención al Cliente:',
            content: '[contacto@zaven.co](mailto:contacto@zaven.co)',
          },
          {
            id: 'priv-1-item-3',
            label: 'Línea Oficial:',
            content: '+57 300 987 6543',
          },
          {
            id: 'priv-1-item-4',
            label: 'Jurisdicción:',
            content: 'República de Colombia',
          },
        ],
      },
      {
        id: 'priv-2',
        title: 'Marco Normativo Aplicable',
        anchor_id: null,
        is_protected: false,
        paragraphs: [
          'Esta política se formula y ejecuta en estricto cumplimiento del Artículo 15 de la Constitución Política de Colombia, la **Ley Estatutaria 1581 de 2012** (Régimen General de Protección de Datos Personales), el **Decreto 1377 de 2013** (compilado en el Decreto Único Reglamentario 1074 de 2015) y demás normas concordantes.',
        ],
        items: [],
      },
      {
        id: 'priv-3',
        title: 'Finalidades del Tratamiento de Datos',
        anchor_id: null,
        is_protected: false,
        paragraphs: [
          'Los datos recolectados voluntariamente mediante nuestros formularios o canales de atención son tratados con las siguientes finalidades:',
        ],
        items: [
          {
            id: 'priv-3-item-1',
            label: 'Acceso Anticipado y Lanzamientos (Doble Opt-In):',
            content:
              'Enviar comunicaciones por correo electrónico notificando la liberación de nuevos drops, disponibilidad de colecciones de unidades limitadas y contenidos editoriales de la marca, mediando confirmación explícita del titular.',
          },
          {
            id: 'priv-3-item-2',
            label: 'Gestión de Compra Asistida:',
            content:
              'Tramitar pedidos iniciados en WhatsApp, coordinar despachos con transportadoras nacionales y emitir la documentación de compraventa.',
          },
          {
            id: 'priv-3-item-3',
            label: 'Soporte y Postventa:',
            content:
              'Responder inquietudes, gestionar garantías y procesar cambios conforme a la Ley 1480 de 2011.',
          },
        ],
      },
      {
        id: 'priv-4',
        title: 'Analítica Web, Cookies y Etiquetas de Terceros',
        anchor_id: null,
        is_protected: false,
        paragraphs: [
          'ZAVEN prioriza la navegación rápida, accesible y respetuosa de la intimidad. No comercializamos bases de datos ni compartimos perfiles de clientes con terceros para intermediación publicitaria.',
          'En nuestro sitio web empleamos herramientas de medición con salvaguardas técnicas específicas:',
        ],
        items: [
          {
            id: 'priv-4-item-1',
            label: 'Google Analytics 4:',
            content:
              'Empleado para métricas agregadas de tráfico y usabilidad con anonimización de dirección IP forzada (`anonymize_ip: true`). La carga del script se difiere hasta que el usuario realiza su primera interacción real, preservando el ancho de banda y la privacidad.',
          },
          {
            id: 'priv-4-item-2',
            label: 'Meta Pixel:',
            content:
              'Configurado en modalidad diferida para la atribución de visitas y optimización técnica de campañas sin rastreo persistente ni cruce indebido de identidades.',
          },
        ],
      },
      {
        id: 'priv-5',
        title: 'Derechos de los Titulares (Habeas Data)',
        anchor_id: null,
        is_protected: false,
        paragraphs: [
          'Conforme al Artículo 8 de la Ley 1581 de 2012, el titular de los datos personales tiene derecho a:',
        ],
        items: [
          {
            id: 'priv-5-item-1',
            label: 'Conocer:',
            content:
              'Acceder a sus datos personales que hayan sido objeto de tratamiento por parte de ZAVEN.',
          },
          {
            id: 'priv-5-item-2',
            label: 'Actualizar y Rectificar:',
            content:
              'Solicitar la corrección de datos parciales, inexactos, incompletos o fraccionados.',
          },
          {
            id: 'priv-5-item-3',
            label: 'Revocar y Suprimir:',
            content:
              'Revocar la autorización otorgada o solicitar la supresión de sus datos cuando considere que en el tratamiento no se respetan los principios legales o una vez cumplida la finalidad para la cual fueron solicitados. Cada correo de nuestros drops contiene además un enlace de desuscripción automática e inmediata en un solo clic.',
          },
          {
            id: 'priv-5-item-4',
            label: 'Presentar Quejas:',
            content:
              'Acudir ante la Superintendencia de Industria y Comercio (SIC) por infracciones a la normatividad de protección de datos.',
          },
        ],
      },
      {
        id: 'priv-6',
        title: 'Procedimiento para Consultas y Reclamos',
        anchor_id: null,
        is_protected: false,
        paragraphs: [
          'Para ejercer sus derechos de Habeas Data, el titular o sus causahabientes pueden remitir una solicitud escrita al correo electrónico [privacidad@zaven.co](mailto:privacidad@zaven.co) indicando su nombre completo, número de identificación y descripción clara de la petición.',
          'Las consultas serán atendidas en un término máximo de diez (10) días hábiles, y los reclamos en un término de quince (15) días hábiles conforme a los plazos previstos en la Ley 1581 de 2012.',
        ],
        items: [],
      },
      {
        id: 'priv-7',
        title: 'Vigencia de las Bases de Datos',
        anchor_id: null,
        is_protected: false,
        paragraphs: [
          'Los datos personales se conservarán durante el tiempo necesario para cumplir las finalidades descritas o hasta que el titular revoque formalmente su autorización, siempre que no subsista un deber legal o contractual de custodia.',
        ],
        items: [],
      },
    ],
  },

  terminos_y_condiciones: {
    seo: {
      title: 'Términos y Condiciones de Compra | ZAVEN',
      description:
        'Términos y condiciones de compraventa, derecho de retracto, garantías y reversión de pago de ZAVEN conforme a la Ley 1480 de 2011 de Colombia.',
    },
    header: {
      tag: 'Estatuto del Consumidor (Ley 1480)',
      title: 'Términos y Condiciones de Compra',
      last_updated_date: '2026-10-30',
      legal_note: 'Aplicable a transacciones en la República de Colombia',
    },
    sections: [
      {
        id: 'terms-1',
        title: 'Generalidades y Aceptación',
        anchor_id: null,
        is_protected: false,
        paragraphs: [
          'El presente documento regula los términos y condiciones bajo los cuales los usuarios acceden, exploran el catálogo y adquieren prendas textiles producidas y comercializadas por **ZAVEN** en Colombia. Al realizar una solicitud de compra a través de nuestro sitio web o de nuestra línea asistida de WhatsApp, el cliente declara conocer y aceptar plenamente estas estipulaciones en concordancia con el **Estatuto del Consumidor (Ley 1480 de 2011)**.',
        ],
        items: [],
      },
      {
        id: 'terms-2',
        title: 'Naturaleza de los Productos y Drops Limitados',
        anchor_id: null,
        is_protected: false,
        paragraphs: [
          'ZAVEN diseña y confecciona camisetas de autor de alto gramaje (240g) bajo el formato de **drops de lotes limitados**. Por tratarse de tiradas exclusivas:',
        ],
        items: [
          {
            id: 'terms-2-item-1',
            label: null,
            content:
              'La exhibición de una prenda en el catálogo no garantiza disponibilidad perpetua de inventario; el stock se confirma en tiempo real al interactuar con el canal de atención.',
          },
          {
            id: 'terms-2-item-2',
            label: null,
            content:
              'En caso de agotarse una talla o color, el cliente puede inscribirse al aviso de restock o futuros drops, sin que ello genere una obligación contractual vinculante para ZAVEN de reedición del modelo exacto.',
          },
        ],
      },
      {
        id: 'terms-3',
        title: 'Proceso de Compra Asistida por WhatsApp',
        anchor_id: null,
        is_protected: false,
        paragraphs: [
          'Para garantizar un trato personalizado y evitar discrepancias en la selección de cortes y tallas, nuestro modelo de venta opera mediante **compra asistida**:',
        ],
        items: [
          {
            id: 'terms-3-item-1',
            label: null,
            content:
              'El usuario selecciona su combinación de corte, talla y color en el catálogo web y presiona el enlace canónico hacia WhatsApp.',
          },
          {
            id: 'terms-3-item-2',
            label: null,
            content:
              'Un asesor de ZAVEN confirma el stock físico, valida la dirección de destino y provee los datos de pago oficiales (cuentas institucionales Bancolombia, Nequi, Daviplata o botón PSE).',
          },
          {
            id: 'terms-3-item-3',
            label: null,
            content:
              'El perfeccionamiento del contrato de compraventa ocurre cuando el pago es verificado y ZAVEN emite la confirmación del pedido junto con la respectiva guía de despacho.',
          },
        ],
      },
      {
        id: 'terms-4',
        title: 'Precios, Envíos y Entregas',
        anchor_id: null,
        is_protected: false,
        paragraphs: [
          'Todos los precios mostrados en el catálogo están expresados en pesos colombianos (COP) e incluyen los impuestos de ley aplicables. El costo del flete de envío se informa de manera clara y transparente antes de la confirmación del pago.',
          'Los despachos se efectúan a través de empresas transportadoras legalmente constituidas en Colombia. Los tiempos estimados de entrega son:',
        ],
        items: [
          {
            id: 'terms-4-item-1',
            label: 'Ciudades Principales:',
            content:
              'De 2 a 4 días hábiles contados a partir del siguiente día hábil a la entrega a la transportadora.',
          },
          {
            id: 'terms-4-item-2',
            label: 'Municipios y Trayectos Especiales:',
            content: 'De 4 a 7 días hábiles.',
          },
        ],
      },
      {
        id: 'terms-retracto',
        title: 'Derecho de Retracto (Artículo 47, Ley 1480 de 2011)',
        anchor_id: 'retracto',
        is_protected: true,
        paragraphs: [
          'Tratándose de ventas a distancia y comercio electrónico, el consumidor tiene la facultad de ejercer el **derecho de retracto** dentro de los **cinco (5) días hábiles** siguientes a la fecha en que recibió el producto.',
        ],
        items: [
          {
            id: 'terms-retracto-item-1',
            label: 'Condiciones del Producto:',
            content:
              'La prenda debe ser devuelta en las mismas condiciones en que fue recibida: sin usar, sin lavar, sin olores externos, con sus etiquetas adheridas y en su empaque original.',
          },
          {
            id: 'terms-retracto-item-2',
            label: 'Costos de Transporte:',
            content:
              'Conforme al Artículo 47 de la Ley 1480, los costos de flete por devolución corren por cuenta del consumidor.',
          },
          {
            id: 'terms-retracto-item-3',
            label: 'Devolución del Dinero:',
            content:
              'Verificado el estado de la prenda recibida, ZAVEN reembolsará el dinero pagado por la prenda en un término máximo de treinta (30) días calendario.',
          },
        ],
      },
      {
        id: 'terms-6',
        title: 'Garantía Legal y Defectos de Fabricación',
        anchor_id: null,
        is_protected: false,
        paragraphs: [
          'Nuestras camisetas cuentan con una garantía legal de **treinta (30) días calendario** a partir de la entrega, cubriendo defectos de confección (costuras zafadas, desunión de piezas) y defectos evidentes de adherencia en la estampación o teñido.',
          '**Exclusiones de Garantía:** No se reconocerá garantía ante el deterioro derivado del uso indebido, lavado con agua caliente o cloro, retorcimiento excesivo, quemaduras por plancha aplicada directamente sobre la ilustración o desgaste natural del tejido.',
        ],
        items: [],
      },
      {
        id: 'terms-7',
        title: 'Reversión del Pago (Artículo 51, Ley 1480 de 2011)',
        anchor_id: null,
        is_protected: false,
        paragraphs: [
          'Cuando la compra se haya efectuado mediante mecanismos de comercio electrónico con tarjetas de crédito o débito, el consumidor podrá solicitar la reversión del pago en los términos del Decreto 587 de 2016 en los siguientes casos: fraude imputable a un tercero, operación no solicitada, producto no recibido dentro del término pactado o producto entregado con defectos que no corresponda a lo solicitado.',
        ],
        items: [],
      },
      {
        id: 'terms-8',
        title: 'Canales para PQRS y Notificaciones',
        anchor_id: null,
        is_protected: false,
        paragraphs: [
          'Para tramitar cualquier petición, queja, reclamo o solicitud de garantía (PQRS), el cliente puede comunicarse al correo [contacto@zaven.co](mailto:contacto@zaven.co) o a nuestra línea de WhatsApp +57 300 987 6543.',
        ],
        items: [],
      },
    ],
  },
};

const DEMO_REVISION_IDS: Record<StorefrontPageKey, string> = {
  nosotros: '00000000-0000-4000-8000-000000000101',
  contacto: '00000000-0000-4000-8000-000000000102',
  preguntas_frecuentes: '00000000-0000-4000-8000-000000000103',
  politica_de_privacidad: '00000000-0000-4000-8000-000000000104',
  terminos_y_condiciones: '00000000-0000-4000-8000-000000000105',
};

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function getInitialPageContent<K extends StorefrontPageKey>(
  pageKey: K
): StorefrontPagePayloadMap[K] {
  return deepClone(INITIAL_PAGES_CONTENT[pageKey]);
}

export function buildInitialStorefrontPagesSettings(): StorefrontPagesResponse {
  const now = new Date().toISOString();
  const makeEntry = <K extends StorefrontPageKey>(key: K): StorefrontPageOut<K> => ({
    page_key: key,
    draft_payload: deepClone(INITIAL_PAGES_CONTENT[key]),
    published_payload: deepClone(INITIAL_PAGES_CONTENT[key]),
    has_pending_draft: false,
    revision_id: DEMO_REVISION_IDS[key],
    published_at: now,
    published_by: 'system:seed',
    updated_at: now,
    updated_by: 'system:seed',
  });

  return {
    pages: {
      nosotros: makeEntry('nosotros'),
      contacto: makeEntry('contacto'),
      preguntas_frecuentes: makeEntry('preguntas_frecuentes'),
      politica_de_privacidad: makeEntry('politica_de_privacidad'),
      terminos_y_condiciones: makeEntry('terminos_y_condiciones'),
    },
    has_any_pending_draft: false,
  };
}
