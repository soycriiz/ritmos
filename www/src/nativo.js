// Puente con Android (Capacitor). En navegador todo cae a la versión web.

import { sumarDias, diasEntre, hoyISO } from './logica.js';

export const esNativo = () => Boolean(window.Capacitor?.isNativePlatform?.());

async function notificaciones() {
  if (!esNativo()) return null;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  return LocalNotifications;
}

function fechaHora(fechaISO, hh, mm) {
  const [y, m, d] = fechaISO.split('-').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

export async function pedirPermiso() {
  const LN = await notificaciones();
  if (!LN) return false;
  try {
    let p = await LN.checkPermissions();
    if (p.display !== 'granted') p = await LN.requestPermissions();
    return p.display === 'granted';
  } catch {
    return false;
  }
}

// Programa 14 días de avisos con el contenido real de cada día.
// Un aviso solo existe si ese día hay algo que toca en su grupo.
export async function programarAvisos(datos) {
  const LN = await notificaciones();
  if (!LN) return;
  try {
    const p = await LN.checkPermissions();
    if (p.display !== 'granted') return;

    await LN.createChannel({
      id: 'ritmos',
      name: 'Ritmos',
      description: 'Lo que toca hoy',
      importance: 3,
      visibility: 1,
      vibration: true
    });

    const pend = await LN.getPending();
    const viejas = (pend.notifications || [])
      .filter((n) => n.id >= 10000 && n.id < 20000)
      .map((n) => ({ id: n.id }));
    if (viejas.length) await LN.cancel({ notifications: viejas });

    const hoy = hoyISO();
    const lista = [];
    (datos.ajustes.avisos || []).forEach((av, idx) => {
      if (!av.activo) return;
      const [hh, mm] = String(av.hora || '20:00').split(':').map(Number);
      for (let i = 0; i < 14; i++) {
        const fecha = sumarDias(hoy, i);
        const items = datos.ritmos.filter(
          (r) =>
            !r.archivado &&
            r.ultima &&
            (av.grupos || []).includes(r.grupo) &&
            diasEntre(r.ultima, fecha) === r.cada
        );
        if (!items.length) continue;
        const at = fechaHora(fecha, hh, mm);
        if (at.getTime() <= Date.now() + 60000) continue;
        const nombres = items.slice(0, 4).map((r) => r.titulo);
        const extra = items.length > 4 ? ` y ${items.length - 4} más` : '';
        lista.push({
          id: 10000 + i * 10 + idx,
          title: av.nombre || 'Ritmos',
          body: nombres.join(' · ') + extra,
          schedule: { at, allowWhileIdle: true },
          channelId: 'ritmos'
        });
      }
    });
    if (lista.length) await LN.schedule({ notifications: lista });
  } catch (e) {
    console.warn('No se pudieron programar los avisos', e);
  }
}

export async function probarAviso() {
  const LN = await notificaciones();
  if (!LN) return false;
  const ok = await pedirPermiso();
  if (!ok) return false;
  try {
    await LN.schedule({
      notifications: [
        {
          id: 19999,
          title: 'Ritmos',
          body: 'Así se va a ver el aviso. Toca para abrir.',
          schedule: { at: new Date(Date.now() + 10000), allowWhileIdle: true },
          channelId: 'ritmos'
        }
      ]
    });
    return true;
  } catch {
    return false;
  }
}

export async function exportarJSON(nombre, texto) {
  if (esNativo()) {
    try {
      const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
      const res = await Filesystem.writeFile({
        path: nombre,
        data: texto,
        directory: Directory.Cache,
        encoding: Encoding.UTF8
      });
      const { Share } = await import('@capacitor/share');
      await Share.share({
        title: 'Respaldo de Ritmos',
        url: res.uri,
        dialogTitle: 'Guardar o compartir'
      });
      return;
    } catch (e) {
      console.warn('Exportación nativa falló, se usa descarga web', e);
    }
  }
  const blob = new Blob([texto], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
