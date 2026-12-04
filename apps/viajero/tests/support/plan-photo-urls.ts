/**
 * Una foto de plan como la sube el panel al bucket público `plan-photos`: la principal (la que guarda
 * la base) y su copia liviana para tarjetas (`-640`, deducida de la principal). Las de otros hosts
 * (`https://fotos.test/...`, las de picsum del seed) no tienen copia.
 */
const OBJECT = 'https://demo.supabase.co/storage/v1/object/public/plan-photos/ag-1/6f1c8f2e-3a5b-4c7d-9e0f-1a2b3c4d5e6f';

export const BUCKET_PHOTO = `${OBJECT}.webp`;
export const BUCKET_CARD_PHOTO = `${OBJECT}-640.webp`;
