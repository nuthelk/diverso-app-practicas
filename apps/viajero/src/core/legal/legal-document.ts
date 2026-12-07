/**
 * Documentos legales de Diverso (mismo texto que el panel web,
 * `apps/panel/src/features/legal/model/legal.ts`; los tests del panel comparan ambos).
 *
 * BORRADOR: base técnica para el piloto. Antes del lanzamiento debe revisarlo un abogado y
 * completarse con los datos del responsable. Cambiar el contenido de fondo exige subir
 * [LEGAL_VERSION] aquí, en el panel y en la función SQL `version_documentos_legales()`: si no
 * coinciden, `registrar_consentimiento` falla con `VERSION_DESACTUALIZADA` y el registro no guarda
 * consentimientos (sin error).
 */

export const LEGAL_VERSION = 'v4-2026-12';

export interface LegalSection {
  readonly title: string;
  readonly paragraphs: readonly string[];
}

export interface LegalDocumentData {
  /** `privacidad`, `terminos-viajeros`, `terminos-agencias` (ojo: el consentimiento en BD es `tratamiento_datos`). */
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly sections: readonly LegalSection[];
}

const section = (title: string, paragraphs: string[]): LegalSection => ({ title, paragraphs });

export const privacyPolicy: LegalDocumentData = {
  id: 'privacidad',
  title: 'Política de tratamiento de datos personales',
  summary:
    'Cómo Diverso recolecta, usa y protege tus datos conforme a la Ley 1581 de 2012 y sus decretos reglamentarios.',
  sections: [
    section('1. Responsable', [
      'Diverso App, plataforma de intermediación turística en etapa de piloto académico, es responsable del tratamiento de los datos que recolecta. Canal de atención: [correo de atención de datos personales por definir].',
    ]),
    section('2. Datos que tratamos', [
      'Viajeros: nombre, correo electrónico, teléfono, reservas, pagos (sin datos de tarjeta, que procesa directamente la pasarela certificada) y reseñas.',
      'Viajeros, para poder pagar una reserva: fecha de nacimiento y tipo y número de documento de identidad (cédula de ciudadanía, cédula de extranjería, tarjeta de identidad, pasaporte o permiso por protección temporal). Si quieres, también una foto de perfil.',
      'Acompañantes: si reservas para varias personas, te pedimos de cada acompañante el nombre completo, la fecha de nacimiento, el tipo y número de documento, el celular (opcional para menores de edad) y un celular de contacto de emergencia. También te pedimos un celular de contacto de emergencia tuyo.',
      'Agencias: razón social, número de Registro Nacional de Turismo (RNT), matrícula mercantil, datos de contacto y ventas realizadas en la plataforma.',
      'No solicitamos datos sensibles: la foto de perfil es opcional y no se usa para identificarte de forma biométrica.',
      'Si eres menor de edad, necesitas la autorización de tu madre, tu padre o tu representante legal para usar Diverso, y tus datos se tratan solo en tu interés superior (artículo 7 de la Ley 1581 de 2012).',
      'Los datos de niñas, niños y adolescentes se tratan respetando sus derechos prevalentes (Ley 1581, art. 7): solo pedimos los indispensables para el viaje y el seguro.',
    ]),
    section('3. Finalidades', [
      'Gestionar la cuenta, las reservas, los pagos, las cancelaciones y los reembolsos.',
      'Compartir con la agencia que presta el servicio los datos estrictamente necesarios para atender la reserva (nombre, número de personas, fecha y contacto).',
      'Que la agencia que presta el servicio tome el seguro de viaje y arme la lista de viajeros de la salida con tu nombre, tu fecha de nacimiento y tu documento. Por eso estos datos son obligatorios para pagar una reserva.',
      'Mostrar tu foto de perfil en tu cuenta.',
      'Verificar la formalidad de las agencias (RNT y matrícula mercantil) y prevenir fraudes.',
      'Atender peticiones, quejas y reclamos, y cumplir obligaciones legales, contables y tributarias.',
    ]),
    section('4. Quién ve tus datos', [
      'Tu foto de perfil solo la ves tú en tu cuenta. Tu fecha de nacimiento, tu documento y tu contacto de emergencia los ves tú y, como se explica abajo, la agencia de tus propias salidas; otros viajeros no pueden consultarlos.',
      'La agencia que presta el servicio ve la fecha de nacimiento, el documento, el celular y el contacto de emergencia de los viajeros de sus propias salidas, incluidos tus acompañantes, solo para el seguro y la lista de viajeros, y deja de verlos 30 días después del viaje. La foto de perfil no se comparte con las agencias.',
      'El equipo de Diverso solo consulta estos datos para atender tus solicitudes o cuando una autoridad competente lo pida. No los vendemos ni los usamos para publicidad.',
    ]),
    section('5. Derechos del titular', [
      'Conocer, actualizar y rectificar tus datos; solicitar prueba de la autorización otorgada; ser informado sobre el uso que se les ha dado; presentar quejas ante la Superintendencia de Industria y Comercio; revocar la autorización o solicitar la supresión cuando no exista un deber legal o contractual de conservarlos; y acceder gratuitamente a tus datos.',
      'Tu foto la cambias o la quitas desde tu perfil. Para actualizar o rectificar tu fecha de nacimiento o tu documento, escribe a [correo de atención de datos personales por definir].',
    ]),
    section('6. Consultas y reclamos', [
      'Escribe a [correo de atención de datos personales por definir]. Las consultas se responden en un máximo de diez (10) días hábiles y los reclamos en un máximo de quince (15) días hábiles, en los términos de los artículos 14 y 15 de la Ley 1581 de 2012.',
    ]),
    section('7. Seguridad y conservación', [
      'Los datos se almacenan con control de acceso por rol y cifrado en tránsito (HTTPS/TLS). Se conservan mientras la cuenta esté activa y durante el tiempo que exijan las obligaciones legales.',
      'La foto de perfil se guarda en un almacenamiento privado: solo tu cuenta puede verla, y cada enlace para mostrarla vence en una hora. Si la cambias o la quitas, la anterior se borra.',
      'La fecha de nacimiento y el documento se conservan mientras tu cuenta esté activa. Si pides su supresión, los eliminamos, salvo los que debamos conservar por una reserva ya hecha o por una obligación legal.',
    ]),
    section('8. Autorización y vigencia', [
      'Al ingresar los datos de tus acompañantes declaras que te autorizaron a compartirlos con Diverso y con la agencia que presta el servicio, o que eres su madre, padre o representante legal si son menores de edad. Los usamos solo para atender la reserva, el seguro de viaje y la lista de viajeros.',
      'Al marcar la casilla de autorización otorgas tu consentimiento previo, expreso e informado. Diverso conserva la prueba (fecha y versión del documento). Si esta política cambia de fondo, te pediremos aceptarla de nuevo. Versión v4-2026-12.',
    ]),
  ],
};

export const travelerTerms: LegalDocumentData = {
  id: 'terminos-viajeros',
  title: 'Términos y condiciones para viajeros',
  summary: 'Reglas para reservar planes en Diverso.',
  sections: [
    section('1. Qué es Diverso', [
      'Diverso es una plataforma de intermediación que conecta a viajeros con agencias turísticas de Antioquia verificadas por su Registro Nacional de Turismo y su matrícula mercantil. El servicio turístico lo presta la agencia.',
    ]),
    section('2. Precio y reserva', [
      'El precio mostrado en la ficha es el precio final por persona. La reserva queda confirmada cuando se aprueba el pago; las reservas sin pagar se liberan a los 30 minutos.',
    ]),
    section('3. Cancelaciones', [
      'Cada plan muestra su política de cancelación antes del pago. Las cancelaciones y reembolsos se rigen por esa política y por el Estatuto del Consumidor (Ley 1480 de 2011).',
    ]),
    section('4. Reseñas', [
      'Solo puede reseñar quien compró y viajó en el plan. Las reseñas deben ser respetuosas y basadas en la experiencia real.',
    ]),
    section('5. Pagos en modo de prueba', [
      'Durante el modo de prueba, los pagos se hacen con Wompi en su entorno de pruebas (tarjeta, PSE, Nequi, Daviplata o Bancolombia con datos de prueba) y no se cobra dinero real; los reembolsos por cancelación también son de prueba. Cuando Diverso opere con pagos reales se avisará y se actualizará este documento.',
    ]),
  ],
};

export const agencyTerms: LegalDocumentData = {
  id: 'terminos-agencias',
  title: 'Términos y condiciones para agencias',
  summary: 'Reglas para publicar y vender planes en Diverso.',
  sections: [
    section('1. Requisitos para vender', [
      'La agencia debe contar con Registro Nacional de Turismo vigente y matrícula mercantil activa. Diverso verifica ambos antes de habilitar la publicación de planes.',
      'El RNT debe renovarse cada año. Si vence, los planes dejan de mostrarse y no reciben reservas hasta que el equipo Diverso registre la nueva vigencia.',
      'Si la agencia modifica su número de RNT o su matrícula, la cuenta vuelve a verificación y sus planes se ocultan hasta completarla.',
    ]),
    section('2. Publicación de planes', [
      'Cada plan debe mostrar el precio final por persona, lo que incluye, el itinerario, el punto de encuentro y la política de cancelación. No se permiten cargos adicionales fuera de la ficha.',
      'La agencia es responsable de la veracidad de la información publicada y de mantener actualizados los cupos.',
    ]),
    section('3. Comisión y pagos', [
      'Diverso cobra una comisión por venta efectiva (12 % por defecto), que se descuenta del valor pagado por el viajero. El uso básico de la plataforma no tiene costo fijo.',
      'Durante el modo de prueba, los cobros a los viajeros se procesan con Wompi en su entorno de pruebas (sandbox) y no se cobra dinero real. La liquidación semanal y los anticipos a las agencias se registran como «Dispersión de prueba»: ese registro no mueve dinero real. Cuando Diverso opere con pagos reales se avisará a las agencias y se actualizará este documento.',
    ]),
    section('4. Prestación del servicio', [
      'La agencia presta el servicio turístico como responsable directa frente al viajero y debe cumplir el Estatuto del Consumidor (Ley 1480 de 2011) y la normativa turística vigente.',
    ]),
    section('5. Datos de los viajeros', [
      'La agencia solo puede usar los datos de los viajeros para prestar el servicio reservado, conforme a la Ley 1581 de 2012. Está prohibido usarlos para otros fines sin autorización del titular.',
    ]),
    section('6. Suspensión', [
      'Diverso puede suspender la publicación de planes ante información falsa, RNT vencido o quejas reiteradas debidamente soportadas.',
    ]),
  ],
};

export const LegalDocument = {
  all: [privacyPolicy, travelerTerms, agencyTerms] as readonly LegalDocumentData[],

  /** El documento con ese id, o null. */
  byId(id: string): LegalDocumentData | null {
    return LegalDocument.all.find((d) => d.id === id) ?? null;
  },
};
