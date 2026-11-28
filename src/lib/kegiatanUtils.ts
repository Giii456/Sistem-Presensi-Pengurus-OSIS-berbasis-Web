import { Kegiatan } from '@/types/database';

export type DynamicKegiatanStatus = 'Akan Datang' | 'Berlangsung' | 'Selesai';

export function parseKegiatanDateTime(tanggal: string, jam: string): Date {
  if (!tanggal) return new Date();

  const [yearStr, monthStr, dayStr] = tanggal.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const day = parseInt(dayStr, 10);

  const cleanJam = (jam || '00:00').slice(0, 8);
  const timeParts = cleanJam.split(':');
  const hours = parseInt(timeParts[0] || '0', 10);
  const minutes = parseInt(timeParts[1] || '0', 10);
  const seconds = parseInt(timeParts[2] || '0', 10);

  return new Date(year, (month || 1) - 1, day || 1, hours, minutes, seconds, 0);
}

export function getEventStatus(
  event:
    | Pick<Kegiatan, 'tanggal' | 'jam_mulai' | 'jam_selesai'>
    | {
        tanggal: string;
        jam_mulai: string;
        jam_selesai: string;
      },
  currentTime: number = Date.now()
): DynamicKegiatanStatus {
  if (!event || !event.tanggal || !event.jam_mulai || !event.jam_selesai) {
    return 'Akan Datang';
  }

  const startMs = parseKegiatanDateTime(event.tanggal, event.jam_mulai).getTime();
  const endMs = parseKegiatanDateTime(event.tanggal, event.jam_selesai).getTime();

  if (currentTime < startMs) {
    return 'Akan Datang';
  } else if (currentTime >= startMs && currentTime <= endMs) {
    return 'Berlangsung';
  } else {
    return 'Selesai';
  }
}

export function isEventActiveNow(
  event:
    | Pick<Kegiatan, 'tanggal' | 'jam_mulai' | 'jam_selesai'>
    | {
        tanggal: string;
        jam_mulai: string;
        jam_selesai: string;
      },
  currentTime: number = Date.now()
): boolean {
  return getEventStatus(event, currentTime) === 'Berlangsung';
}
