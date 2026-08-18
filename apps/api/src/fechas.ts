// Utilidades de fecha en hora LOCAL del proceso.
// En producción, ejecutar la API con TZ=America/Santiago para que "hoy" y
// "esta semana" se calculen en horario chileno (no UTC).

// Fecha local en formato YYYY-MM-DD.
export function hoyISO(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Lunes de la semana vigente (YYYY-MM-DD), con un corte horario opcional.
// horaCorte=2 => la "semana" cambia el lunes a las 02:00 local.
export function lunesSemana(horaCorte = 0, ref: Date = new Date()): string {
  const ahora = new Date(ref.getTime() - horaCorte * 3600 * 1000);
  const dow = ahora.getDay();            // 0=domingo..6=sábado
  const desdeLunes = (dow + 6) % 7;      // días transcurridos desde el lunes
  const lunes = new Date(ahora);
  lunes.setDate(ahora.getDate() - desdeLunes);
  return hoyISO(lunes);
}
