import { X } from 'lucide-react';

export function Terminos({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-5" onClick={onClose}>
      <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl border border-steel-800 bg-graphite-900" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-steel-800 px-5 py-3.5">
          <h2 className="font-display text-base font-semibold text-ink">Términos y condiciones</h2>
          <button onClick={onClose} className="text-ink-faint hover:text-ink"><X size={18} /></button>
        </div>
        <div className="space-y-3 overflow-y-auto px-5 py-4 text-sm leading-relaxed text-ink-muted">
          <p><b className="text-ink">1. Naturaleza del servicio.</b> ZKBusiness (ZKB) es una herramienta <b>educativa y de simulación</b>. Todas las operaciones, carteras, montos y resultados son <b>ficticios</b>: se usan datos de mercado reales solo con fines didácticos, pero <b>no existe dinero real</b> ni transacciones reales de ningún tipo.</p>
          <p><b className="text-ink">2. No es asesoría financiera.</b> ZKB <b>no</b> entrega recomendaciones de inversión ni asesoría financiera, legal o tributaria. Nada dentro de la app constituye una sugerencia de compra o venta de instrumentos reales. Las decisiones de inversión reales son de exclusiva responsabilidad del usuario.</p>
          <p><b className="text-ink">3. Exención de responsabilidad.</b> El uso de ZKB es bajo tu propio riesgo. En la máxima medida permitida por la ley, ZKB y sus creadores <b>no serán responsables</b> por pérdidas, daños o decisiones tomadas a partir de la información mostrada, la cual puede contener errores, retrasos o imprecisiones.</p>
          <p><b className="text-ink">4. Datos y estadísticas.</b> Registramos datos de tu cuenta y de tu actividad de juego. Estas <b>estadísticas se utilizan de forma agregada para mejorar la aplicación</b> y personalizar tu experiencia. No vendemos tus datos personales.</p>
          <p><b className="text-ink">5. Uso apropiado.</b> Te comprometes a no usar apodos ofensivos ni a hacer un uso indebido de la plataforma. Podemos suspender cuentas que incumplan estas condiciones.</p>
          <p className="text-xs text-ink-faint">Al crear tu cuenta aceptas estos términos. Podemos actualizarlos; te avisaremos de cambios relevantes.</p>
        </div>
        <div className="border-t border-steel-800 px-5 py-3">
          <button onClick={onClose} className="w-full rounded-lg bg-accent py-2.5 text-sm font-medium text-graphite-950 hover:opacity-90">Entendido</button>
        </div>
      </div>
    </div>
  );
}
