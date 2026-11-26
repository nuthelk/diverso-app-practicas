import Logo from '@/shared/ui/Logo';
import Notice from '@/shared/ui/Notice';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { DOCUMENTS, LEGAL_VERSION, type LegalDocument } from '../model/legal';
import { useLegalBack } from '../hooks/useLegalBack';

export default function LegalPage({ doc }: { doc: string }) {
  const legalDoc: LegalDocument | undefined = DOCUMENTS[doc as LegalDocument['id']];
  const goBack = useLegalBack();

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-linea bg-niebla/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4 sm:px-6">
          <Logo size={28} className="text-helecho" />
          <span className="text-destacado font-bold">
            <span className="max-sm:hidden">Diverso&nbsp;·&nbsp;</span>Documentos legales
          </span>
          <div className="flex-1"></div>
          <button type="button" className="btn btn-secundario whitespace-nowrap" onClick={goBack}>
            <Icon path={ICONS.back} className="size-4" />
            Volver
          </button>
        </div>
      </header>

      <article className="mx-auto max-w-3xl px-5 py-10 sm:px-6">
        {!legalDoc ? (
          <>
            <h1 className="text-pagina">No encontramos ese documento</h1>
            <p className="mt-2 text-cuerpo text-tinta-2">Estos son los documentos legales de Diverso:</p>
            <ul className="mt-4 space-y-2 text-cuerpo">
              {Object.values(DOCUMENTS).map((d) => (
                <li key={d.id}>
                  <a className="enlace" href={'#/legal/' + d.id}>
                    {d.title}
                  </a>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <p className="etiqueta-seccion">VERSIÓN {LEGAL_VERSION.toUpperCase()}</p>
            <h1 className="mt-2 text-pagina text-balance">{legalDoc.title}</h1>
            <p className="mt-3 text-destacado text-tinta-2">{legalDoc.summary}</p>

            {/* Es un pendiente del equipo (revisión de un abogado antes del lanzamiento), no información para quien lee el documento. */}
            {import.meta.env.DEV && (
              <div className="mt-6">
                <Notice role="note">
                  Solo en desarrollo. Borrador para el piloto académico: debe revisarlo un abogado y completarse con los datos
                  del responsable antes del lanzamiento comercial.
                </Notice>
              </div>
            )}

            {legalDoc.sections.map((s) => (
              <section key={s.title} className="mt-9 border-t border-linea pt-6">
                <h2 className="text-seccion">{s.title}</h2>
                {s.paragraphs.map((p, i) => (
                  <p key={i} className="mt-3 text-cuerpo leading-relaxed text-tinta">
                    {p}
                  </p>
                ))}
              </section>
            ))}
          </>
        )}
      </article>
    </div>
  );
}
