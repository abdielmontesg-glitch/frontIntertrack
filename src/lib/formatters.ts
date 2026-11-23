/**
 * Helper de formateo de horas para campos PostgreSQL @db.Time y Strings ISO
 */

/**
 * Convierte un string de fecha/hora de la BD (ej. "1970-01-01T08:00:00.000Z", "08:00:00", "08:00")
 * en un formato limpio "HH:mm" apto para inputs HTML `<input type="time" />` y visualización.
 */
export function formatTime(timeStr?: string | null, fallback = '08:00'): string {
  if (!timeStr) return fallback;
  if (typeof timeStr !== 'string') return fallback;

  // Si viene en formato ISO (ej. "1970-01-01T08:00:00.000Z")
  if (timeStr.includes('T')) {
    const afterT = timeStr.split('T')[1];
    return afterT.slice(0, 5); // "08:00"
  }

  // Si viene como "08:00:00" o "08:00"
  const parts = timeStr.trim().split(':');
  if (parts.length >= 2) {
    const h = parts[0].padStart(2, '0');
    const m = parts[1].padStart(2, '0');
    return `${h}:${m}`;
  }

  return timeStr.slice(0, 5);
}

/**
 * Normaliza un string "HH:mm" a "HH:mm:ss" para enviar al backend y almacenarse en @db.Time
 */
export function toBackendTime(timeStr?: string | null, fallback = '08:00:00'): string {
  if (!timeStr) return fallback;
  let clean = timeStr.trim();
  if (clean.includes('T')) {
    clean = clean.split('T')[1].replace('Z', '');
  }
  const parts = clean.split(':');
  const h = (parts[0] || '08').padStart(2, '0');
  const m = (parts[1] || '00').padStart(2, '0');
  const s = (parts[2] || '00').padStart(2, '0');
  return `${h}:${m}:${s}`;
}
