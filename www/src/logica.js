// Lógica pura de Ritmos: fechas locales y estado de cada ritmo.

export const GRUPOS = {
  casa: 'Casa',
  cuidarme: 'Cuidarme',
  hacer: 'Quiero hacer'
};

export const ORDEN_GRUPOS = ['cuidarme', 'casa', 'hacer'];

export function iso(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

export function hoyISO() {
  return iso(new Date());
}

export function parseISO(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y || 1970, (m || 1) - 1, d || 1);
}

// Días de calendario entre dos fechas ISO (negativo si `b` es anterior a `a`).
export function diasEntre(a, b) {
  const A = parseISO(a);
  const B = parseISO(b);
  return Math.round((B - A) / 86400000);
}

export function sumarDias(fechaISO, n) {
  const d = parseISO(fechaISO);
  d.setDate(d.getDate() + n);
  return iso(d);
}

// Estado de un ritmo.
// claves: sin-registro | al-dia | casi | toca
export function estado(r, hoy = hoyISO()) {
  if (!r.ultima) {
    return { clave: 'sin-registro', chip: 'sin fecha', detalle: 'sin fecha', dias: null, faltan: null };
  }
  const dias = diasEntre(r.ultima, hoy);
  const faltan = r.cada - dias;
  let clave, chip;
  if (faltan > 1) {
    clave = 'al-dia';
    chip = faltan === 2 ? 'en 2 días' : `en ${faltan} días`;
  } else if (faltan === 1) {
    clave = 'casi';
    chip = 'mañana';
  } else {
    clave = 'toca';
    chip = dias === r.cada ? 'hoy' : 'te toca';
  }
  const detalle = dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`;
  return { clave, chip, detalle, dias, faltan };
}

export function formatoFechaCorta(fechaISO) {
  const d = parseISO(fechaISO);
  return new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'short' })
    .format(d)
    .replace('.', '');
}

export function formatoFechaLarga(d = new Date()) {
  return new Intl.DateTimeFormat('es-CL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  }).format(d);
}

// Ritmos que se cumplen justo ese día (no arrastra los atrasados: eso se
// resuelve en la app, no en el aviso).
export function tocanExacto(ritmos, fecha) {
  return ritmos.filter(
    (r) => !r.archivado && r.ultima && diasEntre(r.ultima, fecha) === r.cada
  );
}

export function avisosDeFecha(datos, fecha) {
  const salida = [];
  for (const av of datos.ajustes.avisos || []) {
    if (!av.activo) continue;
    const items = tocanExacto(datos.ritmos, fecha).filter((r) =>
      (av.grupos || []).includes(r.grupo)
    );
    if (items.length) salida.push({ aviso: av, items });
  }
  return salida;
}
