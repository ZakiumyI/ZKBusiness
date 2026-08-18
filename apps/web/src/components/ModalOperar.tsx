import { useState } from 'react';
import { api } from '../api';
import { fmtPeso } from '../format';

interface EmpresaNeg { id: string; razonSocial: string; cierre: number }
interface PosVender { empresaId: string; razonSocial: string; precioActual: number; cantidad: number }

export function ModalOperar({ evento,
  tipo, empresas, efectivo, posicion, onClose, onDone,
}: {
  evento?: string;
  tipo: 'comprar' | 'vender';
  empresas?: EmpresaNeg[];
  efectivo?: number;
  posicion?: PosVender;
  onClose: () => void;
  onDone: () => void;
}) {
  const [empresaId, setEmpresaId] = useState(
    tipo === 'vender' ? posicion!.empresaId : empresas?.[0]?.id ?? '',
  );
  const [cantidad, setCantidad] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const q = Number(cantidad) || 0;
  const cierre = tipo === 'vender'
    ? posicion!.precioActual
    : empresas?.find((e) => e.id === empresaId)?.cierre ?? 0;
  const precio = cierre * (tipo === 'comprar' ? 1.005 : 0.995); // spread sintético
  const monto = q * precio;

  const maxVender = posicion?.cantidad ?? 0;
  const excedeEfectivo = tipo === 'comprar' && monto > (efectivo ?? 0);
  const excedePosicion = tipo === 'vender' && q > maxVender;
  const invalido = q <= 0 || excedeEfectivo || excedePosicion;

  const confirmar = async () => {
    setError(null);
    setCargando(true);
    try {
      if (tipo === 'comprar') await api.comprar(empresaId, q, evento);
      else await api.vender(empresaId, q, evento);
      onDone();
      onClose();
    } catch {
      setError('No se pudo completar la operación.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl border border-steel-800 bg-graphite-900 p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between">
          <h3 className="font-display text-lg font-semibold capitalize">{tipo}</h3>
          <button onClick={onClose} className="text-ink-faint hover:text-ink" aria-label="Cerrar">✕</button>
        </div>

        {tipo === 'comprar' ? (
          <label className="mb-3 block">
            <span className="mb-1 block text-xs text-ink-faint">Empresa</span>
            <select
              value={empresaId}
              onChange={(e) => setEmpresaId(e.target.value)}
              className="w-full rounded-lg border border-steel-800 bg-graphite-950 px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            >
              {empresas?.map((e) => (
                <option key={e.id} value={e.id}>{e.razonSocial} · {fmtPeso(e.cierre)}</option>
              ))}
            </select>
          </label>
        ) : (
          <div className="mb-3">
            <div className="text-sm font-medium text-ink">{posicion!.razonSocial}</div>
            <div className="text-xs text-ink-faint">tienes {maxVender} · cierre {fmtPeso(precio)}</div>
          </div>
        )}

        <label className="mb-4 block">
          <span className="mb-1 block text-xs text-ink-faint">Cantidad de acciones</span>
          <input
            value={cantidad}
            onChange={(e) => setCantidad(e.target.value.replace(/[^0-9.]/g, ''))}
            inputMode="decimal"
            placeholder="0"
            className="w-full rounded-lg border border-steel-800 bg-graphite-950 px-3 py-2.5 font-mono text-sm text-ink tnum focus:border-accent focus:outline-none"
          />
        </label>

        <div className="mb-1 flex items-center justify-between rounded-lg border border-steel-800 bg-graphite-950 px-3 py-2.5">
          <span className="text-xs text-ink-faint">{tipo === 'comprar' ? 'Costo estimado' : 'Recibes'}</span>
          <span className="font-mono text-sm text-ink tnum">{fmtPeso(monto)}</span>
        </div>
        <p className="mb-4 text-[11px] text-ink-faint">Incluye spread sintético de 0,5% sobre el cierre.</p>

        {excedeEfectivo && <p className="mb-3 text-xs text-down">Supera tu efectivo ({fmtPeso(efectivo ?? 0)}).</p>}
        {excedePosicion && <p className="mb-3 text-xs text-down">No tienes esa cantidad (máx {maxVender}).</p>}
        {error && <p className="mb-3 text-xs text-down">{error}</p>}

        <button
          onClick={confirmar}
          disabled={invalido || cargando}
          className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-graphite-950 transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          {cargando ? '…' : `Confirmar ${tipo}`}
        </button>
      </div>
    </div>
  );
}
