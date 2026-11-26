import { supabase } from '@/shared/api/supabase';
import type { Agency } from '../model/agency';
import type { SavableAgencyDetails } from '../model/agency-details';
import { LOGO_BUCKET, logoPath, newLogoPath, validateLogo } from '../model/logo';

/** Datos de la agencia de la sesión: perfil, registro y logo. */

export async function myAgency(): Promise<Agency | null> {
  const uid = (await supabase.auth.getUser()).data.user?.id;
  if (!uid) return null;
  const { data, error } = await supabase
    .from('agencies')
    .select('*')
    .eq('owner_user_id', uid)
    .maybeSingle();
  if (error) throw error;
  return (data as Agency | null) ?? null;
}

export async function registerAgency(details: {
  nombre: string;
  numero_rnt: string;
  matricula_camara_comercio: string;
  ciudad: string;
  telefono: string;
  email: string;
  whatsapp: string;
  descripcion: string;
}): Promise<void> {
  const uid = (await supabase.auth.getUser()).data.user?.id;
  const { error } = await supabase.from('agencies').insert({
    owner_user_id: uid,
    ...details,
    // estado_verificacion queda 'pendiente' por la política RLS
  });
  if (error) throw error;
}

/**
 * Edita los datos de contacto de la agencia. Escribe solo estas seis columnas, una por una: el RNT y la matrícula no se
 * editan aquí (cambiarlos obliga a re-verificar) y la base ignora estado, comisión y vigencia si los manda la dueña.
 */
export async function updateAgencyDetails(agencyId: string, details: SavableAgencyDetails): Promise<void> {
  const { nombre, descripcion, ciudad, telefono, email, whatsapp } = details;
  const { error } = await supabase
    .from('agencies')
    .update({ nombre, descripcion, ciudad, telefono, email, whatsapp })
    .eq('id', agencyId);
  if (error) throw error;
}

/* Logo de la agencia (bucket público `agency-logos`, carpeta `<agency_id>/`) ----- */

type AgencyWithLogo = Pick<Agency, 'id' | 'logo_url'>;

/** Borrar el objeto viejo es limpieza: si falla, el logo nuevo igual quedó guardado. */
async function deleteLogoObject(path: string | null): Promise<void> {
  if (!path) return;
  try {
    await supabase.storage.from(LOGO_BUCKET).remove([path]);
  } catch {
    /* queda un archivo huérfano en la carpeta de la agencia; no afecta al logo vigente */
  }
}

/** Sube un logo con nombre único, lo fija en `agencies.logo_url` y borra el anterior. Devuelve la URL pública. */
export async function uploadLogo(agency: AgencyWithLogo, file: File): Promise<string> {
  const problem = validateLogo(file);
  if (problem) throw new Error(problem);

  const bucket = supabase.storage.from(LOGO_BUCKET);
  const path = newLogoPath(agency.id, file.type);
  const { error: uploadError } = await bucket.upload(path, file, {
    contentType: file.type,
    cacheControl: '31536000', // el nombre cambia en cada subida: se puede cachear un año
    upsert: false,
  });
  if (uploadError) throw uploadError;

  const url = bucket.getPublicUrl(path).data.publicUrl;
  const { error } = await supabase.from('agencies').update({ logo_url: url }).eq('id', agency.id);
  if (error) {
    await deleteLogoObject(path);
    throw error;
  }
  await deleteLogoObject(logoPath(agency.logo_url, agency.id));
  return url;
}

/** Quita el logo: primero deja de apuntar a él y luego borra el objeto. */
export async function removeLogo(agency: AgencyWithLogo): Promise<void> {
  const { error } = await supabase.from('agencies').update({ logo_url: null }).eq('id', agency.id);
  if (error) throw error;
  await deleteLogoObject(logoPath(agency.logo_url, agency.id));
}
