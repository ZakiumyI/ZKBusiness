import { ListaEmpresas } from './ListaEmpresas';
import { FichaEmpresa } from './FichaEmpresa';
import type { IndicadorMeta } from '../types';

export function Explorar({
  id, onOpen, onBack, metaMap,
}: {
  id: string | null;
  onOpen: (id: string) => void;
  onBack: () => void;
  metaMap: Map<string, IndicadorMeta>;
}) {
  return id === null ? (
    <ListaEmpresas onSelect={onOpen} />
  ) : (
    <FichaEmpresa id={id} metaMap={metaMap} onBack={onBack} />
  );
}
