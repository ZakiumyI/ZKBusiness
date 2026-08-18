import { inicialesDe, colorDe, logoUrlDe } from '../empresaIcono';

export function IconoEmpresa({
  nombre, sector, ticker, size = 36,
}: {
  nombre: string;
  sector?: string | null;
  ticker?: string | null;
  size?: number;
}) {
  const url = logoUrlDe(ticker);
  if (url) {
    return <img src={url} alt={nombre} width={size} height={size} className="shrink-0 rounded-lg object-cover" />;
  }
  const { bg, fg } = colorDe(sector || nombre);
  return (
    <div
      className="grid shrink-0 place-items-center rounded-lg font-semibold"
      style={{ width: size, height: size, background: bg, color: fg, fontSize: Math.round(size * 0.36) }}
      title={nombre}
    >
      {inicialesDe(nombre)}
    </div>
  );
}
