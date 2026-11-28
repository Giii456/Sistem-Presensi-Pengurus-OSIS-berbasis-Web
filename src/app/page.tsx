'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  fetchPengurusOsisList,
  fetchAllKegiatan,
  fetchActiveKegiatanToday,
  fetchPresensiKegiatan,
} from '@/lib/dataStore';
import { Kegiatan, PengurusOsis } from '@/types/database';
import FaceScanner from '@/components/FaceScanner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Camera,
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  Users,
  ShieldCheck,
  Cpu,
  Database,
  ArrowRight,
  Sparkles,
  CalendarX,
  RefreshCw,
  Info,
} from 'lucide-react';

export default function HomePage() {
  const [pengurusList, setPengurusList] = useState<PengurusOsis[]>([]);
  const [kegiatanList, setKegiatanList] = useState<Kegiatan[]>([]);
  const [activeKegiatanToday, setActiveKegiatanToday] = useState<Kegiatan | null>(null);
  const [todayAttendanceCount, setTodayAttendanceCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [pengurus, kegiatan, activeToday] = await Promise.all([
        fetchPengurusOsisList(),
        fetchAllKegiatan(),
        fetchActiveKegiatanToday(),
      ]);

      setPengurusList(pengurus);
      setKegiatanList(kegiatan);
      setActiveKegiatanToday(activeToday);

      if (activeToday) {
        try {
          const logs = await fetchPresensiKegiatan({ kegiatan_id: activeToday.id });
          setTodayAttendanceCount(logs.length);
        } catch {
          setTodayAttendanceCount(0);
        }
      }
    } catch (err) {
      console.error('Error saat memuat data beranda:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();

    const interval = setInterval(() => {
      loadData();
    }, 30000);

    const handleSync = () => {
      loadData();
    };
    window.addEventListener('pengurus_biometrics_updated', handleSync);
    window.addEventListener('storage', handleSync);

    return () => {
      clearInterval(interval);
      window.removeEventListener('pengurus_biometrics_updated', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, [loadData]);

  const totalPengurus = pengurusList.length;
  const pengurusWithFace = pengurusList.filter((p) => {
    if (!p.face_descriptor) return false;
    if (typeof p.face_descriptor === 'string') {
      try {
        const parsed = JSON.parse(p.face_descriptor);
        return Array.isArray(parsed) && parsed.length > 0;
      } catch {
        return false;
      }
    }
    return (
      Array.isArray(p.face_descriptor) ||
      (typeof p.face_descriptor === 'object' && (p.face_descriptor as any) instanceof Float32Array)
    ) && (p.face_descriptor as any).length > 0;
  }).length;

  const todayStr = new Date().toISOString().slice(0, 10);
  const upcomingActivities = kegiatanList
    .filter((k) => k.tanggal >= todayStr && k.status !== 'selesai' && k.status !== 'Selesai')
    .slice(0, 4);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50/50 dark:bg-slate-950">
      <section className="relative overflow-hidden bg-gradient-to-b from-blue-50/70 via-white to-slate-50 dark:from-slate-900 dark:via-slate-900/90 dark:to-slate-950 py-16 sm:py-20 border-b border-slate-200/70 dark:border-slate-800">
        <div className="container mx-auto max-w-6xl px-4 sm:px-6 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/90 px-4 py-1.5 text-xs font-semibold text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300 mb-6 shadow-sm">
            <span className="flex h-2 w-2 rounded-full bg-blue-600 animate-pulse" />
            <span>Sistem Presensi Biometrik Wajah OSIS</span>
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl md:text-6xl dark:text-white leading-tight">
            Presensi Presisi &amp; Otomatis
            <span className="block text-blue-600 dark:text-blue-400 mt-2">
              Berbasis AI Face Recognition
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
            Pencatatan absensi rapat dan kegiatan pengurus OSIS real-time menggunakan inferensi neural network 128-dimensi langsung di browser, cepat, aman, dan bebas titip absen.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {activeKegiatanToday ? (
              <a
                href="#absen"
                className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-md hover:bg-emerald-700 transition-all hover:shadow-lg shadow-emerald-500/20 gap-2"
              >
                <Camera className="h-4 w-4" />
                <span>Absen Kehadiran Sekarang</span>
              </a>
            ) : (
              <a
                href="#kegiatan"
                className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-md hover:bg-blue-700 transition-all hover:shadow-lg shadow-blue-500/20 gap-2"
              >
                <Calendar className="h-4 w-4" />
                <span>Lihat Jadwal Kegiatan</span>
              </a>
            )}

            <Link
              href="/admin/dashboard"
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-all gap-2"
            >
              <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Portal Administrator</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="container mx-auto max-w-6xl px-4 sm:px-6 -mt-8 z-10">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-slate-200/80 shadow-md bg-white dark:border-slate-800 dark:bg-slate-900">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Total Pengurus
                </span>
                <div className="h-8 w-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center dark:bg-blue-950 dark:text-blue-400">
                  <Users className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                {isLoading ? '...' : totalPengurus}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">Anggota OSIS terdaftar</p>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-md bg-white dark:border-slate-800 dark:bg-slate-900">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Wajah Terdaftar
                </span>
                <div className="h-8 w-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center dark:bg-emerald-950 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 text-2xl font-black text-emerald-600 dark:text-emerald-400">
                {isLoading ? '...' : `${pengurusWithFace} / ${totalPengurus}`}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">Siap scan biometrik</p>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-md bg-white dark:border-slate-800 dark:bg-slate-900">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Kegiatan Hari Ini
                </span>
                <div className="h-8 w-8 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center dark:bg-purple-950 dark:text-purple-400">
                  <Calendar className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                {isLoading ? '...' : activeKegiatanToday ? '1 Aktif' : 'Tidak Ada'}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {activeKegiatanToday ? activeKegiatanToday.nama_kegiatan : 'Tidak ada sesi rapat'}
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-md bg-white dark:border-slate-800 dark:bg-slate-900">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Status Absen
                </span>
                <div
                  className={`h-8 w-8 rounded-lg flex items-center justify-center ${
                    activeKegiatanToday
                      ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400'
                      : 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                  }`}
                >
                  <Camera className="h-4 w-4" />
                </div>
              </div>
              <div
                className={`mt-2 text-2xl font-black ${
                  activeKegiatanToday
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500'
                }`}
              >
                {activeKegiatanToday ? 'Terbuka' : 'Ditutup'}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {activeKegiatanToday ? `${todayAttendanceCount} pengurus hadir` : 'Otomatis via jadwal'}
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="container mx-auto max-w-6xl px-4 sm:px-6 py-10">
        {isLoading ? (
          <div className="py-12 text-center text-slate-400">
            <RefreshCw className="h-7 w-7 animate-spin mx-auto text-blue-600 mb-2" />
            <p className="text-xs">Memeriksa jadwal kegiatan aktif hari ini...</p>
          </div>
        ) : activeKegiatanToday ? (
          <div id="absen" className="scroll-mt-20 max-w-md mx-auto">
            <div className="overflow-hidden rounded-2xl border border-blue-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
              <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 px-4 py-3 sm:px-5 sm:py-3.5 text-white flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/25 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200 border border-emerald-400/30 mb-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                    <span>Sesi Absen Berlangsung</span>
                  </div>
                  <h2 className="text-base sm:text-lg font-bold tracking-tight truncate">
                    {activeKegiatanToday.nama_kegiatan}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-blue-100">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {activeKegiatanToday.jam_mulai.slice(0, 5)} - {activeKegiatanToday.jam_selesai.slice(0, 5)} WIB
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {activeKegiatanToday.lokasi || 'Ruang OSIS'}
                    </span>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <Badge className="bg-white/20 text-white backdrop-blur-sm px-2.5 py-1 text-xs font-semibold">
                    {todayAttendanceCount} Hadir
                  </Badge>
                </div>
              </div>

              <div className="p-3.5 sm:p-5 flex flex-col items-center justify-center">
                <FaceScanner
                  dataPengurus={pengurusList}
                  activeKegiatanId={activeKegiatanToday.id}
                  activeKegiatanName={activeKegiatanToday.nama_kegiatan}
                  onPresensiSuccess={() => {
                    setTodayAttendanceCount((prev) => prev + 1);
                  }}
                />
              </div>
            </div>
          </div>
        ) : (
          <div id="absen-info">
            <Card className="border-amber-200/80 bg-gradient-to-r from-amber-50/70 via-orange-50/40 to-yellow-50/60 dark:border-amber-900/50 dark:bg-slate-900 shadow-sm">
              <CardContent className="p-6 sm:p-8 flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-400 shadow-inner">
                  <CalendarX className="h-7 w-7" />
                </div>
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 dark:bg-amber-950/60 px-3 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    <Info className="h-3 w-3" />
                    <span>Informasi Presensi Wajah</span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    Tidak ada jadwal kegiatan aktif untuk saat ini
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                    Kamera modul &quot;Absen&quot; dinonaktifkan sementara dan akan otomatis aktif ketika terdapat jadwal rapat atau kegiatan resmi OSIS yang sedang berlangsung hari ini.
                  </p>
                  <p className="text-xs text-slate-400 pt-1">
                    Pengurus OSIS dapat memeriksa agenda kegiatan mendatang pada daftar jadwal di bawah.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </section>

      <section id="kegiatan" className="container mx-auto max-w-6xl px-4 sm:px-6 py-6 scroll-mt-20">
        <div className="flex items-center justify-between mb-4 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <Calendar className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              Agenda &amp; Jadwal Kegiatan OSIS
            </h2>
          </div>

          <Badge variant="outline" className="text-xs text-slate-500 font-normal">
            Hanya Baca (Kelola via Admin)
          </Badge>
        </div>

        {upcomingActivities.length === 0 ? (
          <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
            <CardContent className="p-8 text-center text-slate-400 text-xs">
              <Calendar className="h-8 w-8 mx-auto mb-2 text-slate-300" />
              <p className="font-semibold text-slate-700 dark:text-slate-300">
                Belum ada jadwal kegiatan mendatang
              </p>
              <p className="text-slate-400 mt-0.5">
                Administrator akan menerbitkan agenda rapat dan kegiatan berikutnya melalui dashboard admin.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {upcomingActivities.map((k) => {
              const isToday = k.tanggal === todayStr;
              const isLive = k.status === 'Berlangsung' || k.status === 'aktif';

              return (
                <Card
                  key={k.id}
                  className={`border-slate-200/80 shadow-sm transition-all hover:shadow-md dark:border-slate-800 ${
                    isLive ? 'ring-2 ring-emerald-500/50 bg-emerald-50/20 dark:bg-emerald-950/20' : ''
                  }`}
                >
                  <CardHeader className="p-4 pb-2">
                    <div className="flex items-center justify-between">
                      <Badge
                        variant={isLive ? 'success' : isToday ? 'default' : 'outline'}
                        className="text-[10px] py-0.5"
                      >
                        {isLive ? 'Berlangsung' : isToday ? 'Hari Ini' : 'Akan Datang'}
                      </Badge>

                      <span className="text-[11px] font-mono text-slate-400">
                        {k.jam_mulai.slice(0, 5)} WIB
                      </span>
                    </div>

                    <CardTitle className="text-sm font-bold mt-2 truncate text-slate-900 dark:text-white" title={k.nama_kegiatan}>
                      {k.nama_kegiatan}
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="p-4 pt-1 space-y-1.5 text-xs text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        {new Date(k.tanggal + 'T00:00:00').toLocaleDateString('id-ID', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      <span className="truncate">{k.lokasi || 'Ruang OSIS'}</span>
                    </div>

                    {k.deskripsi && (
                      <p className="text-[11px] text-slate-400 line-clamp-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                        {k.deskripsi}
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <section className="container mx-auto max-w-6xl px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400 mb-4">
              <Cpu className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Client-Side AI Inference</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Inferensi biometrik berjalan langsung di browser pengguna menggunakan model neural network TinyFaceDetector dan ResNet-34 tanpa membebani server backend.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400 mb-4">
              <Database className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Supabase Cloud Database</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Penyimpanan cloud PostgreSQL dengan enkripsi, dukungan batch upsert data Excel, dan relasi multi-kegiatan presensi real-time.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-100 text-purple-600 dark:bg-purple-950 dark:text-purple-400 mb-4">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Anti-Titip Absen &amp; Cooldown</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Validasi kecocokan vektor biometrik dengan jarak Euclidean (&gt;85% akurasi) dan perlindungan cooldown timer guna mencegah absensi ganda.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
