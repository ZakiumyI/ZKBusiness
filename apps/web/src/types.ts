export interface Empresa {
  id: string;
  rut: number;
  dv: string;
  razonSocial: string;
  sector: string | null;
  tieneBloqueBancario: boolean;
  presentacionResultado: 'funcion' | 'naturaleza';
  esBanco?: boolean;
}

export interface ReportePeriodo {
  id: string;
  fechaCierre: string;
  anio: number;
  trimestre: number;
  periodicidad: string;
}

export interface IconoUsuario {
  clave: string;
  familia: string;
  nombre: string;
  subtitulo: string | null;
  archivo: string;
  nivel: number;
  totalNiveles: number;
  color: string;
  desbloqueado: boolean;
  rareza: number;
}
export interface EmpresaDetalle extends Empresa {
  reportes: ReportePeriodo[];
}

export interface AnalisisResp {
  empresa: string;
  arquetipo: { tieneBloqueBancario: boolean; presentacionResultado: string };
  periodo: { fechaCierre: string; periodicidad: string };
  indicadores: Record<string, number>;
  na: Record<string, string[]>;
}

export interface PrecioPunto {
  fecha: string;
  cierre: number;
}

export interface PrecioUltimo {
  fecha: string;
  cierre: number;
  cierreAnterior: number | null;
  variacion: number | null;
  variacionPct: number | null;
}

export interface IndicadorMeta {
  clave: string;
  nombre: string;
  familia: string;
  latex: string;
  dependencia: 'fundamental' | 'precio';
  descripcion: string | null;
  nota: string | null;
}

export interface Usuario {
  id: string;
  email: string;
  nombre: string | null;
  apellido: string | null;
  apodo: string | null;
  icono: string | null;
  pais: string | null;
  fechaNacimiento: string | null;
  edad: number | null;
  rol: string | null;
  conocimiento: string | null;
}

export interface DatosRegistro {
  email: string; password: string;
  nombre: string; apellido: string; pais: string;
  fecha_nacimiento: string; apodo: string;
  rol?: string; conocimiento?: string;
}

export interface AuthResp {
  token: string;
  usuario: Usuario;
}

export interface Seguidas {
  empresas: { id: string; razonSocial: string; sector: string | null }[];
  rubros: string[];
}

export interface ResumenItem {
  id: string;
  razonSocial: string;
  sector: string | null;
  cierre: number | null;
  varDiaPct: number | null;
  varTrimestrePct: number | null;
}

export interface PosicionCartera {
  empresaId: string;
  razonSocial: string;
  cantidad: number;
  precioActual: number | null;
  valor: number;
  costo: number;
  ganancia: number | null;
  gananciaPct: number | null;
}

export interface Cartera {
  modo: 'inicial' | 'inicial_mensual';
  capitalInicial: number;
  aporteMensual: number;
  inicio: string;
  efectivo: number;
  aportado: number;
  valorPosiciones: number;
  valorTotal: number;
  valorLiquidacion: number;
  dividendosRecibidos: number;
  ganancia: number;
  gananciaPct: number | null;
  posiciones: PosicionCartera[];
}

export interface SerieItem {
  fecha: string;
  anio: number;
  trimestre: number;
  indicadores: Record<string, number>;
  na: Record<string, string[]>;
}

export interface NoticiaItem {
  id: string;
  empresaId: string;
  razonSocial: string;
  sector: string | null;
  fuente: string;
  fecha: string;
  titulo: string;
  url: string;
  seguida: boolean;
  rubroSeguido: boolean;
  guardada: boolean;
  carpetaId?: string | null;
  categoria?: string;
  resumen?: string | null;
  imagen?: string | null;
}

export interface PuntajePunto {
  fecha: string;
  puntos: number;
  rendimientoPct: number | null;
}

export interface Puntaje {
  puntos: number;
  exp: number;
  nivel: number;
  expInicio: number;
  expSiguiente: number;
  progreso: number;
  habilidad: number;
  rendimientoPct: number | null;
  stats: EstadisticasJugador;
  historia: PuntajePunto[];
}

export interface EstadisticasJugador {
  ventasGanadoras: number;
  ventasPerdedoras: number;
  winRate: number | null;
  diasConectado: number;
  noticiasLeidas: number;
}

export interface RankingEntrada {
  posicion: number;
  usuarioId: string;
  apodo: string;
  icono: string | null;
  exp: number;
  nivel: number;
  habilidad: number;
  rendimiento: number | null;
}
export interface Ranking {
  por: 'nivel' | 'habilidad' | 'rendimiento';
  total: number;
  top: RankingEntrada[];
  yo: (RankingEntrada & { percentil: number }) | null;
}

export interface Estadisticas {
  inversion: number;
  mejorRendimiento: number | null;
  juegaDesde: string | null;
  miembroDesde: string | null;
  torneos: number;
}

export interface HistoriaPunto {
  fecha: string;
  valorActivos: number;
  efectivo: number;
  valorTotal: number;
  aportado: number;
}
export interface ResumenEmpresa {
  empresaId: string;
  razonSocial: string;
  sector: string | null;
  ganancia: number;
}
export interface Historia {
  serie: HistoriaPunto[];
  resumen: ResumenEmpresa[];
}
export interface EmpresaHistoriaPunto {
  fecha: string;
  ganancia: number;
  valor: number;
  invertido: number;
}

export interface Dividendo {
  fecha: string;
  monto: number;
}
export interface DividendosResp {
  dividendos: Dividendo[];
  montoTtm: number;
  yieldTtm: number | null;
}

export interface Carpeta {
  id: string;
  nombre: string;
  cuenta: number;
}
export interface CarpetasResp {
  total: number;
  carpetas: Carpeta[];
}

export interface MacroNoticia {
  id: string;
  fuente: string;
  categoria: string;
  fecha: string;
  titulo: string;
  resumen: string | null;
  imagen: string | null;
  url: string;
  guardada: boolean;
}

export interface Mision {
  clave: string;
  titulo: string;
  descripcion: string | null;
  tipo: 'fija' | 'semanal' | 'temporal';
  categoria: string | null;
  objetivo: number;
  valor: number;
  progreso: number;
  recompensa: number;
  cumplida: boolean;
  canjeada: boolean;
  fin: string | null;
}

export interface EventoResumen {
  clave: string;
  tipo: number;
  tipoNombre: string;
  nombre: string;
  descripcion: string | null;
  historia: string | null;
  config: Record<string, unknown>;
  inicio: string;
  cierre: string;
  resultados: string;
  estado: 'proximo' | 'en_curso' | 'cerrado' | 'finalizado' | 'archivado';
  diasRestantes: number;
  participando: boolean;
}

export interface EmpresaT2 {
  empresaId: string;
  rut: number;
  razonSocial: string;
  sector: string | null;
  cierreActual: number | null;
  cierreInicio: number | null;
}
export interface PrediccionT2Item { empresaId: string; unidad: string; valor: number; direccion: string }
export interface T2Data {
  clave: string;
  nombre: string;
  historia: string | null;
  estado: EventoResumen['estado'];
  editable: boolean;
  fechaInicio: string;
  fechaObjetivo: string;
  conMagnitud: boolean;
  empresas: EmpresaT2[];
  prediccion: { orden: PrediccionT2Item[] } | null;
}

export interface ResultadoEmpresaYo { nombre: string; posPred: number; posReal: number | null; dirOK: boolean; errAbs: number | null; experto: boolean; tuDir: string; tuValor: number; tuUnidad: string; variacionReal: number | null }
export interface ResultadosT2 {
  listo: boolean;
  disponibleEl?: string;
  motivo?: string;
  total?: number;
  fechaInicio?: string;
  fechaObjetivo?: string;
  rankingReal?: { empresaId: string; nombre: string; variacion: number }[];
  ligaExpertos?: { apodo: string; icono: string | null; total: number }[];
  expertosEmpresa?: { nombre: string; jugadores: string[] }[];
  top?: { posicion: number; apodo: string; icono: string | null; total: number; ordenPerfecto: boolean }[];
  yo?: { posicion: number; total: number; ptsOrden: number; ptsMag: number; bonus: number; ordenPerfecto: boolean; porEmpresa: ResultadoEmpresaYo[] } | null;
}

export interface InversionDetalle { nombre: string; cantidad: number; valor: number; costo: number }
export interface ResultadosT1 {
  listo: boolean;
  disponibleEl?: string;
  total?: number;
  top?: { posicion: number; apodo: string; icono: string | null; capital: number; gain: number }[];
  yo?: { posicion: number; capital: number; efectivo: number; aportado: number; gain: number; detalle: InversionDetalle[] } | null;
}

export interface IndicadorT3 { clave: string; etiqueta: string; valorActual: number | null }
export interface EmpresaT3 { empresaId: string; razonSocial: string; sector: string | null; indicadores: IndicadorT3[] }
export interface T3Data {
  clave: string;
  nombre: string;
  historia: string | null;
  estado: EventoResumen['estado'];
  editable: boolean;
  fechaObjetivo: string;
  empresas: EmpresaT3[];
  prediccion: { empresas: Record<string, Record<string, string>> } | null;
}

export interface ResultadoIndT3 { indicador: string; tuDir: string | null; dirReal: string; ok: boolean }
export interface ResultadosT3 {
  listo: boolean;
  disponibleEl?: string;
  total?: number;
  top?: { posicion: number; apodo: string; icono: string | null; puntaje: number; aciertos: number; totalInd: number; perfecto: boolean }[];
  yo?: { posicion: number; puntaje: number; aciertos: number; totalInd: number; perfecto: boolean; desglose: { nombre: string; indicadores: ResultadoIndT3[] }[] } | null;
}

export interface ImpulsoEstado {
  saldo: number;
  maximo: number;
  bonoSemanal?: boolean;
  ronda: {
    fecha: string;
    empresa: { empresaId: string; razonSocial: string; sector: string | null } | null;
    precioRef: number;
    miApuesta: { direccion: string; monto: number } | null;
  } | null;
  ultimo: { razonSocial: string; fecha: string; direccion: string; monto: number; pago: number; resultado: string; acierto: boolean; expGanado: number; habCambio: number } | null;
}

export interface ImpulsoRankEntrada { posicion: number; apodo: string; icono: string | null; valor: number }
export interface ImpulsoRankLista { top: ImpulsoRankEntrada[]; yo: { posicion: number; valor: number } | null }
export interface ImpulsoRanking { total: number; actual: ImpulsoRankLista; historico: ImpulsoRankLista }


export interface BancoResp {
  disponible: boolean;
  periodo?: { anio: number; mes: number };
  grupos?: { grupo: string; items: { clave: string; nombre: string; unidad: 'monto' | 'pct'; valor: number }[] }[];
  fuente?: string;
  fuenteUrl?: string;
}
