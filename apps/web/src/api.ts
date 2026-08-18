import type {
  Empresa, EmpresaDetalle, AnalisisResp, PrecioPunto, PrecioUltimo, IndicadorMeta,
  Usuario, AuthResp, Seguidas, ResumenItem, Cartera, SerieItem, NoticiaItem, Puntaje, Estadisticas, DividendosResp, DatosRegistro, BancoResp,
  Carpeta, CarpetasResp, MacroNoticia, Ranking, Mision, EventoResumen, T2Data, PrediccionT2Item, ResultadosT2, ResultadosT1, T3Data, ResultadosT3, ImpulsoEstado, ImpulsoRanking,
  Historia, EmpresaHistoriaPunto, IconoUsuario,
} from './types';

const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '/api';
const TOKEN_KEY = 'zkb_token';

let token: string | null = localStorage.getItem(TOKEN_KEY);
export function getToken(): string | null { return token; }
export function setToken(t: string | null): void {
  token = t;
  if (t) localStorage.setItem(TOKEN_KEY, t);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  data: { error?: string; necesitaVerificar?: boolean; email?: string } | null;
  constructor(status: number, data: ApiError['data'], path: string) {
    super(data?.error || `${status} en ${path}`);
    this.status = status; this.data = data;
  }
}

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const r = await fetch(BASE + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) {
    let data: ApiError['data'] = null;
    try { data = await r.json(); } catch { /* sin cuerpo */ }
    if (r.status === 401) setToken(null);
    throw new ApiError(r.status, data, path);
  }
  if (r.status === 204) return undefined as T;
  return r.json() as Promise<T>;
}

export const api = {
  // auth
  register: (datos: DatosRegistro) => req<{ necesitaVerificar: boolean; email: string }>('POST', '/auth/register', datos),
  verificar: (email: string, codigo: string) => req<{ token: string; usuario: Usuario }>('POST', '/auth/verificar', { email, codigo }),
  reenviarCodigo: (email: string) => req<{ ok: boolean }>('POST', '/auth/reenviar', { email }),
  indicadoresBanco: (id: string) => req<BancoResp>('GET', `/empresas/${id}/banco`),
  checkApodo: (valor: string) => req<{ disponible: boolean; motivo?: string }>('GET', `/auth/apodo?valor=${encodeURIComponent(valor)}`),
  login: (email: string, password: string) =>
    req<AuthResp>('POST', '/auth/login', { email, password }),
  me: () => req<Usuario>('GET', '/me'),
  actualizarPerfil: (datos: Partial<Pick<Usuario, 'nombre' | 'apellido' | 'apodo' | 'icono' | 'pais' | 'rol' | 'conocimiento'>>) =>
    req<Usuario>('PATCH', '/me/perfil', datos),
  seguidas: () => req<Seguidas>('GET', '/me/seguidas'),
  seguirEmpresa: (id: string) => req<void>('POST', `/me/seguir/empresa/${id}`),
  dejarEmpresa: (id: string) => req<void>('DELETE', `/me/seguir/empresa/${id}`),
  seguirRubro: (sector: string) => req<void>('POST', `/me/seguir/rubro/${encodeURIComponent(sector)}`),
  dejarRubro: (sector: string) => req<void>('DELETE', `/me/seguir/rubro/${encodeURIComponent(sector)}`),

  // datos
  resumen: () => req<ResumenItem[]>('GET', '/resumen'),
  empresas: (sector?: string) =>
    req<Empresa[]>('GET', `/empresas${sector ? `?sector=${encodeURIComponent(sector)}` : ''}`),
  sectores: () => req<string[]>('GET', '/empresas/sectores'),
  empresa: (id: string) => req<EmpresaDetalle>('GET', `/empresas/${id}`),
  indicadores: (reporteId: string) => req<AnalisisResp>('GET', `/reportes/${reporteId}/indicadores`),
  precios: (id: string, desde?: string) =>
    req<PrecioPunto[]>('GET', `/empresas/${id}/precios${desde ? `?desde=${desde}` : ''}`),
  precioUltimo: (id: string) => req<PrecioUltimo>('GET', `/empresas/${id}/precios/ultimo`),
  catalogoIndicadores: () => req<IndicadorMeta[]>('GET', '/catalogo/indicadores'),
  serie: (id: string) => req<SerieItem[]>('GET', `/empresas/${id}/serie`),
  dividendos: (id: string) => req<DividendosResp>('GET', `/empresas/${id}/dividendos`),
  noticias: () => req<NoticiaItem[]>('GET', '/noticias'),
  noticiasMacro: (categoria?: string) => req<MacroNoticia[]>('GET', `/noticias/macro${categoria ? `?categoria=${categoria}` : ''}`),
  guardarNoticia: (id: string, carpetaId?: string | null) => req<void>('POST', `/noticias/${id}/guardar`, carpetaId ? { carpetaId } : {}),
  guardadas: (carpeta?: string) => req<NoticiaItem[]>('GET', `/noticias/guardadas${carpeta ? `?carpeta=${carpeta}` : ''}`),
  carpetas: () => req<CarpetasResp>('GET', '/noticias/carpetas'),
  crearCarpeta: (nombre: string) => req<Carpeta>('POST', '/noticias/carpetas', { nombre }),
  borrarCarpeta: (id: string) => req<void>('DELETE', `/noticias/carpetas/${id}`),
  quitarNoticia: (id: string) => req<void>('DELETE', `/noticias/${id}/guardar`),
  puntaje: () => req<Puntaje>('GET', '/puntaje'),
  ranking: (por: 'nivel' | 'habilidad' | 'rendimiento') => req<Ranking>('GET', `/puntaje/ranking?por=${por}`),
  misiones: () => req<Mision[]>('GET', '/misiones'),
  iconos: () => req<IconoUsuario[]>('GET', '/iconos'),
  eventos: () => req<EventoResumen[]>('GET', '/eventos'),
  canjearMision: (clave: string) => req<{ canjeada: boolean; recompensa?: number }>('POST', `/misiones/${clave}/canjear`),
  leerNoticia: (id: string) => req<{ otorgado: number }>('POST', `/puntaje/leer/${id}`),
  estadisticas: () => req<Estadisticas>('GET', '/me/estadisticas'),
  actualizarEmail: (email: string, password: string) => req<{ email: string }>('PATCH', '/me/email', { email, password }),
  actualizarPassword: (actual: string, nueva: string) => req<{ ok: boolean }>('PATCH', '/me/password', { actual, nueva }),
  historia: () => req<Historia>('GET', '/historia'),
  historiaEmpresa: (id: string) => req<{ serie: EmpresaHistoriaPunto[] }>('GET', `/historia/${id}`),

  // juego
  cartera: async (evento?: string): Promise<Cartera | null> => {
    try { return await req<Cartera>('GET', `/juego/cartera${evento ? `?evento=${evento}` : ''}`); }
    catch { return null; } // 404 = aún no tiene cartera
  },
  crearCartera: (modo: string, capitalInicial: number, aporteMensual?: number) =>
    req<{ id: string }>('POST', '/juego/cartera', { modo, capitalInicial, aporteMensual }),
  comprar: (empresaId: string, cantidad: number, evento?: string) =>
    req<{ precio: number; monto: number }>('POST', `/juego/comprar${evento ? `?evento=${evento}` : ''}`, { empresaId, cantidad }),
  vender: (empresaId: string, cantidad: number, evento?: string) =>
    req<{ precio: number; monto: number }>('POST', `/juego/vender${evento ? `?evento=${evento}` : ''}`, { empresaId, cantidad }),
  capital: (monto: number, evento?: string) =>
    req<{ efectivo: number }>('POST', `/juego/capital${evento ? `?evento=${evento}` : ''}`, { monto }),
  unirseEvento: (clave: string) =>
    req<{ carteraId: string; yaInscrito?: boolean }>('POST', `/eventos/${clave}/unirse`),
  eventoT2: (clave: string) => req<T2Data>('GET', `/eventos/${clave}/t2`),
  guardarT2: (clave: string, orden: PrediccionT2Item[]) => req<{ guardado: boolean }>('POST', `/eventos/${clave}/t2`, { orden }),
  resultadosT2: (clave: string) => req<ResultadosT2>('GET', `/eventos/${clave}/resultados`),
  resultadosT1: (clave: string) => req<ResultadosT1>('GET', `/eventos/${clave}/resultado-t1`),
  eventoT3: (clave: string) => req<T3Data>('GET', `/eventos/${clave}/t3`),
  impulsos: () => req<ImpulsoEstado>('GET', '/impulsos'),
  apostarImpulso: (direccion: 'sube' | 'baja', monto: number) => req<{ saldo: number }>('POST', '/impulsos/apostar', { direccion, monto }),
  impulsoRanking: () => req<ImpulsoRanking>('GET', '/impulsos/ranking'),
  historialImpulsos: (dias: number) => req<{ momento: string; saldo: number }[]>('GET', `/impulsos/historial?dias=${dias}`),
  guardarT3: (clave: string, empresas: Record<string, Record<string, string>>) => req<{ guardado: boolean }>('POST', `/eventos/${clave}/t3`, { empresas }),
  resultadosT3: (clave: string) => req<ResultadosT3>('GET', `/eventos/${clave}/resultado-t3`),
};
