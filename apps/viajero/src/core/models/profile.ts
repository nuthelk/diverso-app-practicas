import { DocumentType, enumFromDb, UserRole, valuesOf, VerificationStatus } from './enums';
import { asDoubleOr, type Row, asString, asStringOr, asStringOrNull } from './row';
import { todayInBogota } from '../utils/bogota-time';
import { tryParseDate } from '../utils/dates';

export interface ProfileData {
  id: string;
  role: UserRole;
  name: string;
  phone?: string | null;
  emergencyPhone?: string | null;
  createdAt?: Date | null;
  birthDate?: Date | null;
  documentType?: DocumentType | null;
  documentNumber?: string | null;
  photoPath?: string | null;
}

/** Texto no vacío (sin contar espacios). */
const filled = (v: string | null): boolean => v !== null && v.trim() !== '';

/** Fecha leída con `tryParseDate`; null si falta o no es una fecha. */
const dateOrNull = (v: unknown): Date | null => (v == null ? null : tryParseDate(String(v)));

/**
 * Tabla `profiles`. Las columnas del viajero (`fecha_nacimiento`, `tipo_documento`,
 * `numero_documento`, `foto_path`) llegan con la migración 0019 (D-f, T19) y `celular_emergencia` con
 * la 0030: son opcionales al leer, así la fila de antes (`id, rol, nombre, telefono, created_at`)
 * sigue sirviendo.
 */
export class Profile {
  readonly id: string;
  readonly role: UserRole;
  readonly name: string;
  readonly phone: string | null;
  /** Celular de contacto de emergencia del viajero (colombiano de 10 dígitos o internacional con `+`). */
  readonly emergencyPhone: string | null;
  /** Alta de la cuenta («Viajero desde noviembre de 2026»). */
  readonly createdAt: Date | null;
  /** Medianoche local del día de nacimiento. */
  readonly birthDate: Date | null;
  readonly documentType: DocumentType | null;
  readonly documentNumber: string | null;
  /**
   * Objeto del bucket privado `profile-photos`: `<id>/avatar` (0020, uno por viajero, se pisa) o, en
   * cuentas que no cambiaron la foto desde 0019, `<id>/<timestamp>.<ext>`; null sin foto.
   */
  readonly photoPath: string | null;

  constructor(d: ProfileData) {
    this.id = d.id;
    this.role = d.role;
    this.name = d.name;
    this.phone = d.phone ?? null;
    this.emergencyPhone = d.emergencyPhone ?? null;
    this.createdAt = d.createdAt ?? null;
    this.birthDate = d.birthDate ?? null;
    this.documentType = d.documentType ?? null;
    this.documentNumber = d.documentNumber ?? null;
    this.photoPath = d.photoPath ?? null;
  }

  /**
   * Tiene lo que piden las agencias para el seguro y la lista de viajeros (los cinco campos de
   * «Completa tus datos», con el contacto de emergencia). Sin esto no se puede pagar (OK-8); la foto
   * no cuenta.
   */
  get hasTravelerDetails(): boolean {
    return (
      this.birthDate !== null &&
      this.documentType !== null &&
      filled(this.documentNumber) &&
      filled(this.phone) &&
      filled(this.emergencyPhone)
    );
  }

  static fromMap(map: Row): Profile {
    return new Profile({
      id: asString(map['id']),
      role: enumFromDb(valuesOf(UserRole), map['rol'] as string | null) ?? UserRole.traveler,
      name: asStringOr(map['nombre'], ''),
      phone: asStringOrNull(map['telefono']),
      emergencyPhone: asStringOrNull(map['celular_emergencia']),
      createdAt: dateOrNull(map['created_at']),
      birthDate: dateOrNull(map['fecha_nacimiento']),
      documentType: enumFromDb(valuesOf(DocumentType), map['tipo_documento'] as string | null),
      documentNumber: asStringOrNull(map['numero_documento']),
      photoPath: asStringOrNull(map['foto_path']),
    });
  }
}

export interface AgencyData {
  id: string;
  name: string;
  rntNumber: string;
  commercialRegistration: string;
  verificationStatus: VerificationStatus;
  ownerUserId?: string | null;
  description?: string;
  city?: string;
  phone?: string | null;
  email?: string | null;
  whatsapp?: string | null;
  logoUrl?: string | null;
  commissionPct?: number;
  rntValidUntil?: Date | null;
}

/** Tabla `agencies` (llega embebida en `Plan` como `agencies(*)`). */
export class Agency {
  readonly id: string;
  readonly ownerUserId: string | null;
  readonly name: string;
  readonly description: string;
  readonly rntNumber: string;
  readonly commercialRegistration: string;
  readonly city: string;
  readonly phone: string | null;
  readonly email: string | null;
  readonly whatsapp: string | null;
  readonly logoUrl: string | null;
  readonly verificationStatus: VerificationStatus;
  readonly commissionPct: number;
  /** Fecha (medianoche local) hasta la que el RNT está vigente (renovación anual). */
  readonly rntValidUntil: Date | null;

  constructor(d: AgencyData) {
    this.id = d.id;
    this.ownerUserId = d.ownerUserId ?? null;
    this.name = d.name;
    this.description = d.description ?? '';
    this.rntNumber = d.rntNumber;
    this.commercialRegistration = d.commercialRegistration;
    this.city = d.city ?? 'Medellín';
    this.phone = d.phone ?? null;
    this.email = d.email ?? null;
    this.whatsapp = d.whatsapp ?? null;
    this.logoUrl = d.logoUrl ?? null;
    this.verificationStatus = d.verificationStatus;
    this.commissionPct = d.commissionPct ?? 12;
    this.rntValidUntil = d.rntValidUntil ?? null;
  }

  /**
   * Verificada y con RNT vigente (hasta hoy inclusive): solo así puede vender en la plataforma. «Hoy»
   * es la fecha de Bogotá, no la del teléfono (la insignia «Verificada RNT» no cambia con su zona).
   */
  get isVerified(): boolean {
    if (this.verificationStatus !== VerificationStatus.verified) return false;
    const v = this.rntValidUntil;
    if (v === null) return false;
    return v.getTime() >= todayInBogota().getTime();
  }

  static fromMap(map: Row): Agency {
    const rnt = map['rnt_vigente_hasta'];
    return new Agency({
      id: asString(map['id']),
      ownerUserId: asStringOrNull(map['owner_user_id']),
      name: asString(map['nombre']),
      description: asStringOr(map['descripcion'], ''),
      rntNumber: asString(map['numero_rnt']),
      commercialRegistration: asStringOr(map['matricula_camara_comercio'], ''),
      city: asStringOr(map['ciudad'], 'Medellín'),
      phone: asStringOrNull(map['telefono']),
      email: asStringOrNull(map['email']),
      whatsapp: asStringOrNull(map['whatsapp']),
      logoUrl: asStringOrNull(map['logo_url']),
      verificationStatus:
        enumFromDb(valuesOf(VerificationStatus), map['estado_verificacion'] as string | null) ??
        VerificationStatus.pending,
      commissionPct: asDoubleOr(map['comision_pct'], 12),
      rntValidUntil: rnt == null ? null : tryParseDate(String(rnt)),
    });
  }
}
