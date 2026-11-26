const DEMO_PASSWORD = 'demo1234';
const DEMO_ACCOUNTS = [
  { label: 'Agencia verificada', email: 'graffiti@demo.com' },
  { label: 'En verificación', email: 'patrimonio@demo.com' },
  { label: 'Admin', email: 'admin@demo.com' },
];

/** Cuentas de demostración del login: la página solo las dibuja con `import.meta.env.DEV`, nunca en el build publicado. */
export default function DemoAccounts({ onSelect }: { onSelect: (email: string, password: string) => void }) {
  return (
    <section className="mt-8 border-t border-linea pt-5" aria-labelledby="demo-title">
      <h2 id="demo-title" className="etiqueta-seccion">
        Cuentas de demostración
      </h2>
      <p className="mt-1 text-detalle text-tinta-2">
        Solo en desarrollo. Contraseña de todas: <span className="font-bold text-tinta">{DEMO_PASSWORD}</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {DEMO_ACCOUNTS.map((c) => (
          <button key={c.email} type="button" className="chip" onClick={() => onSelect(c.email, DEMO_PASSWORD)}>
            {c.label}
          </button>
        ))}
      </div>
    </section>
  );
}
