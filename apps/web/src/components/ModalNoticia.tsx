import { ExternalLink } from 'lucide-react';
import { api } from '../api';
import { IconoEmpresa } from './IconoEmpresa';

interface NoticiaModal {
  id: string;
  fuente: string;
  categoria?: string;
  fecha: string;
  titulo: string;
  resumen: string | null;
  imagen?: string | null;
  url: string;
  razonSocial?: string | null;
  sector?: string | null;
}

export function ModalNoticia({ noticia, onClose }: { noticia: NoticiaModal; onClose: () => void }) {
  const esEmpresa = !!noticia.razonSocial;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-5" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-steel-800 bg-graphite-900 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        {noticia.imagen && (
          <img src={noticia.imagen} alt="" className="h-48 w-full rounded-t-2xl object-cover"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
        )}
        <div className="p-5">
          <div className="mb-3 flex items-center gap-2 text-xs">
            {esEmpresa ? (
              <>
                <IconoEmpresa nombre={noticia.razonSocial!} sector={noticia.sector} size={24} />
                <span className="font-medium text-ink">{noticia.razonSocial}</span>
              </>
            ) : (
              <span className="font-medium text-ink">{noticia.fuente}</span>
            )}
            {noticia.categoria && noticia.categoria !== 'empresa' && (
              <span className={'rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wide ' + (noticia.categoria === 'internacional' ? 'bg-accent/10 text-accent' : 'bg-steel-800 text-ink-muted')}>
                {noticia.categoria}
              </span>
            )}
            <span className="ml-auto text-ink-faint">{noticia.fecha}</span>
          </div>

          <h2 className="mb-3 font-display text-lg font-semibold leading-snug text-ink">{noticia.titulo}</h2>
          {noticia.resumen
            ? <p className="mb-5 text-sm leading-relaxed text-ink-muted">{noticia.resumen}</p>
            : esEmpresa && <p className="mb-5 text-sm italic leading-relaxed text-ink-faint">Este hecho esencial no tiene resumen disponible. Ábrelo para leer el documento oficial.</p>}

          <a href={noticia.url} target="_blank" rel="noopener noreferrer"
            onClick={() => { api.leerNoticia(noticia.id).catch(() => {}); }}
            className="flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-graphite-950 hover:opacity-90">
            <ExternalLink size={15} /> {esEmpresa ? 'Ver documento oficial (CMF)' : `Leer la nota completa en ${noticia.fuente}`}
          </a>
          <p className="mt-3 text-center text-[11px] text-ink-faint">
            {esEmpresa
              ? 'Resumen extraído del documento. El original está en la CMF.'
              : 'Mostramos el resumen del propio medio. El artículo completo está en su sitio.'}
          </p>
        </div>
      </div>
    </div>
  );
}
