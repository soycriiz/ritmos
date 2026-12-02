// Puente con Android (Capacitor). En navegador todo cae a la versión web.

import { Capacitor } from '@capacitor/core';
import { sumarDias, diasEntre, hoyISO } from './logica.js';

// Se apoya en el puente nativo (androidBridge) y no solo en window.Capacitor.
export const esNativo = () => Capacitor.isNativePlatform() || Boolean(window.androidBridge);

async function notificaciones() {
  if (!esNativo()) return null;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  return LocalNotifications;
}

function fechaHora(fechaISO, hh, mm) {
  const [y, m, d] = fechaISO.split('-').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

async function crearCanal(LN) {
  try {
    await LN.createChannel({
      id: 'ritmos',
      name: 'Ritmos',
      description: 'Lo que toca hoy',
      importance: 3,
      visibility: 1,
      vibration: true
    });
  } catch {
    // si el canal ya existe, Android lo ignora
  }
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

    await crearCanal(LN);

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
  if (!LN) return { ok: false, error: 'Sin puente nativo' };
  try {
    let p = await LN.checkPermissions();
    if (p.display !== 'granted') p = await LN.requestPermissions();
    if (p.display !== 'granted') return { ok: false, error: 'Notificaciones bloqueadas' };

    try {
      const x = await LN.checkExactNotificationSetting();
      if (x && x.exact_alarm === 'denied') {
        return { ok: false, error: 'Alarmas exactas denegadas', necesitaAlarmas: true };
      }
    } catch {
      // en Android viejo no existe este ajuste
    }

    await crearCanal(LN);
    const at = new Date(Date.now() + 15000);
    const tarea = LN.schedule({
      notifications: [
        {
          id: 19999,
          title: 'Ritmos',
          body: 'Así se va a ver el aviso. Toca para abrir.',
          schedule: { at, allowWhileIdle: true },
          channelId: 'ritmos'
        }
      ]
    });
    const res = await Promise.race([
      tarea.then(() => ({ ok: true })),
      new Promise((r) => setTimeout(() => r({ ok: false, error: 'El sistema no respondió' }), 8000))
    ]);
    if (!res.ok) return res;
    const pend = await LN.getPending();
    const enCola = (pend.notifications || []).filter((n) => n.id === 19999).length;
    return { ok: true, enCola };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
}

export async function diagnostico() {
  const LN = await notificaciones();
  const plataforma = Capacitor.getPlatform() || (window.androidBridge ? 'android' : 'web');
  const r = {
    nativo: Boolean(LN),
    puente: Boolean(window.Capacitor || window.androidBridge),
    plataforma,
    permiso: null,
    exactas: null,
    canal: null,
    pendientes: 0,
    proxima: null,
    error: null
  };
  if (!LN) return r;
  try {
    const p = await LN.checkPermissions();
    r.permiso = p.display;
  } catch (e) {
    r.error = String((e && e.message) || e);
  }
  try {
    const x = await LN.checkExactNotificationSetting();
    r.exactas = x.exact_alarm;
  } catch {
    r.exactas = 'no disponible';
  }
  try {
    const ch = await LN.listChannels();
    const canal = (ch.channels || []).find((c) => c.id === 'ritmos');
    r.canal = canal ? canal.importance : null;
  } catch {
    r.canal = null;
  }
  try {
    const p = await LN.getPending();
    const lista = p.notifications || [];
    r.pendientes = lista.length;
    const fechas = lista
      .map((n) => n.schedule && n.schedule.at)
      .filter(Boolean)
      .sort();
    r.proxima = fechas[0] || null;
  } catch {
    r.pendientes = 0;
  }
  return r;
}

export async function abrirAjusteAlarmas() {
  const LN = await notificaciones();
  if (!LN) return null;
  try {
    const r = await LN.changeExactNotificationSetting();
    return r.exact_alarm;
  } catch {
    return null;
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
