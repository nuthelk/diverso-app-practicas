/**
 * Documentos legales de Diverso (mismo texto que la app móvil).
 *
 * BORRADOR: redactado como base técnica para el MVP. Antes del lanzamiento
 * debe revisarlo un abogado y completarse con los datos del responsable
 * (razón social, NIT, domicilio y canal de atención).
 *
 * Cambiar el contenido de fondo exige subir LEGAL_VERSION aquí, en la app
 * móvil y en la función SQL version_documentos_legales(): los usuarios
 * deberán aceptar de nuevo.
 */
export const LEGAL_VERSION = 'v4-2026-12';

export type ConsentType = 'tratamiento_datos' | 'terminos_viajero' | 'terminos_agencia';

export interface Section {
  title: string;
  paragraphs: string[];
}

export interface LegalDocument {
  id: 'privacidad' | 'terminos-agencias' | 'terminos-viajeros';
  title: string;
  summary: string;
  sections: Section[];
}

const CONTACT = '[correo de atención de datos personales por definir]';

export const PRIVACY_POLICY: LegalDocument = {
  id: 'privacidad',
  title: 'Política de tratamiento de datos personales',
  summary:
    'Cómo Diverso recolecta, usa y protege tus datos conforme a la Ley 1581 de 2012 y sus decretos reglamentarios.',
  sections: [
    {
      title: '1. Responsable',
      paragraphs: [
        `Diverso App, plataforma de intermediación turística en etapa de piloto académico, es responsable del tratamiento de los datos que recolecta. Canal de atención: ${CONTACT}.`,
      ],
    },
    {
      title: '2. Datos que tratamos',
      paragraphs: [
        'Viajeros: nombre, correo electrónico, teléfono, reservas, pagos (sin datos de tarjeta, que procesa directamente la pasarela certificada) y reseñas.',
        'Viajeros, para poder pagar una reserva: fecha de nacimiento y tipo y número de documento de identidad (cédula de ciudadanía, cédula de extranjería, tarjeta de identidad, pasaporte o permiso por protección temporal). Si quieres, también una foto de perfil.',
        'Acompañantes: si reservas para varias personas, te pedimos de cada acompañante el nombre completo, la fecha de nacimiento, el tipo y número de documento, el celular (opcional para menores de edad) y un celular de contacto de emergencia. También te pedimos un celular de contacto de emergencia tuyo.',
        'Agencias: razón social, número de Registro Nacional de Turismo (RNT), matrícula mercantil, datos de contacto y ventas realizadas en la plataforma.',
        'No solicitamos datos sensibles: la foto de perfil es opcional y no se usa para identificarte de forma biométrica.',
        'Si eres menor de edad, necesitas la autorización de tu madre, tu padre o tu representante legal para usar Diverso, y tus datos se tratan solo en tu interés superior (artículo 7 de la Ley 1581 de 2012).',
        'Los datos de niñas, niños y adolescentes se tratan respetando sus derechos prevalentes (Ley 1581, art. 7): solo pedimos los indispensables para el viaje y el seguro.',
      ],
    },
    {
      title: '3. Finalidades',
      paragraphs: [
        'Gestionar la cuenta, las reservas, los pagos, las cancelaciones y los reembolsos.',
        'Compartir con la agencia que presta el servicio los datos estrictamente necesarios para atender la reserva (nombre, número de personas, fecha y contacto).',
        'Que la agencia que presta el servicio tome el seguro de viaje y arme la lista de viajeros de la salida con tu nombre, tu fecha de nacimiento y tu documento. Por eso estos datos son obligatorios para pagar una reserva.',
        'Mostrar tu foto de perfil en tu cuenta.',
        'Verificar la formalidad de las agencias (RNT y matrícula mercantil) y prevenir fraudes.',
        'Atender peticiones, quejas y reclamos, y cumplir obligaciones legales, contables y tributarias.',
      ],
    },
    {
      title: '4. Quién ve tus datos',
      paragraphs: [
        'Tu foto de perfil solo la ves tú en tu cuenta. Tu fecha de nacimiento, tu documento y tu contacto de emergencia los ves tú y, como se explica abajo, la agencia de tus propias salidas; otros viajeros no pueden consultarlos.',
        'La agencia que presta el servicio ve la fecha de nacimiento, el documento, el celular y el contacto de emergencia de los viajeros de sus propias salidas, incluidos tus acompañantes, solo para el seguro y la lista de viajeros, y deja de verlos 30 días después del viaje. La foto de perfil no se comparte con las agencias.',
        'El equipo de Diverso solo consulta estos datos para atender tus solicitudes o cuando una autoridad competente lo pida. No los vendemos ni los usamos para publicidad.',
      ],
    },
    {
      title: '5. Derechos del titular',
      paragraphs: [
        'Conocer, actualizar y rectificar tus datos; solicitar prueba de la autorización otorgada; ser informado sobre el uso que se les ha dado; presentar quejas ante la Superintendencia de Industria y Comercio; revocar la autorización o solicitar la supresión cuando no exista un deber legal o contractual de conservarlos; y acceder gratuitamente a tus datos.',
        `Tu foto la cambias o la quitas desde tu perfil. Para actualizar o rectificar tu fecha de nacimiento o tu documento, escribe a ${CONTACT}.`,
      ],
    },
    {
      title: '6. Consultas y reclamos',
      paragraphs: [
        `Escribe a ${CONTACT}. Las consultas se responden en un máximo de diez (10) días hábiles y los reclamos en un máximo de quince (15) días hábiles, en los términos de los artículos 14 y 15 de la Ley 1581 de 2012.`,
      ],
    },
    {
      title: '7. Seguridad y conservación',
      paragraphs: [
        'Los datos se almacenan con control de acceso por rol y cifrado en tránsito (HTTPS/TLS). Se conservan mientras la cuenta esté activa y durante el tiempo que exijan las obligaciones legales.',
        'La foto de perfil se guarda en un almacenamiento privado: solo tu cuenta puede verla, y cada enlace para mostrarla vence en una hora. Si la cambias o la quitas, la anterior se borra.',
        'La fecha de nacimiento y el documento se conservan mientras tu cuenta esté activa. Si pides su supresión, los eliminamos, salvo los que debamos conservar por una reserva ya hecha o por una obligación legal.',
      ],
    },
    {
      title: '8. Autorización y vigencia',
      paragraphs: [
        'Al ingresar los datos de tus acompañantes declaras que te autorizaron a compartirlos con Diverso y con la agencia que presta el servicio, o que eres su madre, padre o representante legal si son menores de edad. Los usamos solo para atender la reserva, el seguro de viaje y la lista de viajeros.',
        `Al marcar la casilla de autorización otorgas tu consentimiento previo, expreso e informado. Diverso conserva la prueba (fecha y versión del documento). Si esta política cambia de fondo, te pediremos aceptarla de nuevo. Versión ${LEGAL_VERSION}.`,
      ],
    },
  ],
};

export const AGENCY_TERMS: LegalDocument = {
  id: 'terminos-agencias',
  title: 'Términos y condiciones para agencias',
  summary: 'Reglas para publicar y vender planes en Diverso.',
  sections: [
    {
      title: '1. Requisitos para vender',
      paragraphs: [
        'La agencia debe contar con Registro Nacional de Turismo vigente y matrícula mercantil activa. Diverso verifica ambos antes de habilitar la publicación de planes.',
        'El RNT debe renovarse cada año. Si vence, los planes dejan de mostrarse y no reciben reservas hasta que el equipo Diverso registre la nueva vigencia.',
        'Si la agencia modifica su número de RNT o su matrícula, la cuenta vuelve a verificación y sus planes se ocultan hasta completarla.',
      ],
    },
    {
      title: '2. Publicación de planes',
      paragraphs: [
        'Cada plan debe mostrar el precio final por persona, lo que incluye, el itinerario, el punto de encuentro y la política de cancelación. No se permiten cargos adicionales fuera de la ficha.',
        'La agencia es responsable de la veracidad de la información publicada y de mantener actualizados los cupos.',
      ],
    },
    {
      title: '3. Comisión y pagos',
      paragraphs: [
        'Diverso cobra una comisión por venta efectiva (12 % por defecto), que se descuenta del valor pagado por el viajero. El uso básico de la plataforma no tiene costo fijo.',
        'Durante el modo de prueba, los cobros a los viajeros se procesan con Wompi en su entorno de pruebas (sandbox) y no se cobra dinero real. La liquidación semanal y los anticipos a las agencias se registran como «Dispersión de prueba»: ese registro no mueve dinero real. Cuando Diverso opere con pagos reales se avisará a las agencias y se actualizará este documento.',
      ],
    },
    {
      title: '4. Prestación del servicio',
      paragraphs: [
        'La agencia presta el servicio turístico como responsable directa frente al viajero y debe cumplir el Estatuto del Consumidor (Ley 1480 de 2011) y la normativa turística vigente.',
      ],
    },
    {
      title: '5. Datos de los viajeros',
      paragraphs: [
        'La agencia solo puede usar los datos de los viajeros para prestar el servicio reservado, conforme a la Ley 1581 de 2012. Está prohibido usarlos para otros fines sin autorización del titular.',
      ],
    },
    {
      title: '6. Suspensión',
      paragraphs: [
        'Diverso puede suspender la publicación de planes ante información falsa, RNT vencido o quejas reiteradas debidamente soportadas.',
      ],
    },
  ],
};

export const TRAVELER_TERMS: LegalDocument = {
  id: 'terminos-viajeros',
  title: 'Términos y condiciones para viajeros',
  summary: 'Reglas para reservar planes en Diverso.',
  sections: [
    {
      title: '1. Qué es Diverso',
      paragraphs: [
        'Diverso es una plataforma de intermediación que conecta a viajeros con agencias turísticas de Antioquia verificadas por su Registro Nacional de Turismo y su matrícula mercantil. El servicio turístico lo presta la agencia.',
      ],
    },
    {
      title: '2. Precio y reserva',
      paragraphs: [
        'El precio mostrado en la ficha es el precio final por persona. La reserva queda confirmada cuando se aprueba el pago; las reservas sin pagar se liberan a los 30 minutos.',
      ],
    },
    {
      title: '3. Cancelaciones',
      paragraphs: [
        'Cada plan muestra su política de cancelación antes del pago. Las cancelaciones y reembolsos se rigen por esa política y por el Estatuto del Consumidor (Ley 1480 de 2011).',
      ],
    },
    {
      title: '4. Reseñas',
      paragraphs: [
        'Solo puede reseñar quien compró y viajó en el plan. Las reseñas deben ser respetuosas y basadas en la experiencia real.',
      ],
    },
    {
      title: '5. Pagos en modo de prueba',
      paragraphs: [
        'Durante el modo de prueba, los pagos se hacen con Wompi en su entorno de pruebas (tarjeta, PSE, Nequi, Daviplata o Bancolombia con datos de prueba) y no se cobra dinero real; los reembolsos por cancelación también son de prueba. Cuando Diverso opere con pagos reales se avisará y se actualizará este documento.',
      ],
    },
  ],
};

export const DOCUMENTS: Record<LegalDocument['id'], LegalDocument> = {
  privacidad: PRIVACY_POLICY,
  'terminos-agencias': AGENCY_TERMS,
  'terminos-viajeros': TRAVELER_TERMS,
};
