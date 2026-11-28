'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  fetchAllPengurus,
  computeDailyAttendance,
  fetchAllPresensiLogs,
  LocalPresensiLog,
  fetchAllKegiatan,
} from '@/lib/dataStore';
import { UserProfile, UserRole, Kegiatan } from '@/types/database';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Users,
  Camera,
  ClipboardList,
  ShieldCheck,
  UserPlus,
  Scan,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  XCircle,
  Clock,
  IdCard,
  UserCog,
  RefreshCw,
  Calendar,
  MapPin,
  Layers,
} from 'lucide-react';
import Link from 'next/link';

export default function DashboardOverviewPage() {
  const [profile, setProfile] = useState<UserProfile | null>({
    id: 'admin',
    user_id: 'admin',
    nama: 'Admin OSIS IP3A',
    email: 'osisip3a@gmail.com',
    role: 'super_admin',
    pengurus_id: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    pengurus: null,
  });
  const [role, setRole] = useState<UserRole>('super_admin');
  const [stats, setStats] = useState({
    totalPengurus: 0,
    pengurusWithFace: 0,
    todayAttendance: 0,
    todayAbsent: 0,
  });
  const [kegiatanStats, setKegiatanStats] = useState({
    total: 0,
    aktif: 0,
    hariIni: 0,
    mendatang: 0,
  });
  const [upcomingKegiatan, setUpcomingKegiatan] = useState<Kegiatan[]>([]);
  const [userTodayLog, setUserTodayLog] = useState<LocalPresensiLog | null>(null);
  const [userTotalAttendance, setUserTotalAttendance] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        let currentRole: UserRole = 'super_admin';
        let currentProfile: UserProfile = {
          id: 'admin',
          user_id: 'admin',
          nama: 'Admin OSIS IP3A',
          email: 'osisip3a@gmail.com',
          role: 'super_admin',
          pengurus_id: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          pengurus: null,
        };

        try {
          const {
            data: { user },
          } = await supabase.auth.getUser();

          if (user) {
            const { data: profileData } = await supabase
              .from('user_profiles')
              .select('*, pengurus(*)')
              .eq('user_id', user.id)
              .single();

            if (profileData) {
              currentProfile = profileData as UserProfile;
              currentRole = profileData.role;
            }
          }
        } catch {
        }

        setProfile(currentProfile);
        setRole(currentRole);

        const allKegiatan = await fetchAllKegiatan();
        const todayStr = new Date().toISOString().slice(0, 10);

        setKegiatanStats({
          total: allKegiatan.length,
          aktif: allKegiatan.filter((k) => k.status === 'aktif').length,
          hariIni: allKegiatan.filter((k) => k.tanggal === todayStr).length,
          mendatang: allKegiatan.filter((k) => k.tanggal >= todayStr && k.status !== 'selesai').length,
        });

        const upcoming = allKegiatan
          .filter((k) => k.tanggal >= todayStr && k.status !== 'selesai')
          .slice(0, 3);
        setUpcomingKegiatan(upcoming);

        const pengurusList = await fetchAllPengurus();
        const withFace = pengurusList.filter(
          (p) => p.face_descriptors && p.face_descriptors.length > 0
        ).length;

        const daily = await computeDailyAttendance(new Date());

        setStats({
          totalPengurus: pengurusList.length,
          pengurusWithFace: withFace,
          todayAttendance: daily.summary.hadir,
          todayAbsent: daily.summary.tidakHadir,
        });
      } catch (err) {
        console.error('Error load dashboard data:', err);
      } finally {
        setIsLoading(false);
      }
    }

    loadDashboardData();
  }, []);

  const getRoleBadge = (_userRole?: UserRole) => {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/20 px-3 py-1 text-xs font-semibold text-blue-200 border border-blue-400/30">
        <ShieldCheck className="h-3.5 w-3.5 text-blue-300" />
        <span>Sistem Presensi OSIS</span>
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="container mx-auto max-w-7xl px-4 py-16 flex flex-col items-center justify-center text-slate-500">
        <RefreshCw className="h-8 w-8 animate-spin text-blue-600 mb-3" />
        <p className="text-sm font-medium">Memuat portal dashboard...</p>
      </div>
    );
  }

  if (role === 'user') {
    return (
      <div className="container mx-auto max-w-5xl px-4 sm:px-6 py-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 p-6 sm:p-8 text-white shadow-xl mb-8">
          <div className="relative z-10 max-w-2xl space-y-2">
            <div>{getRoleBadge(role)}</div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Halo, {profile?.pengurus?.nama_lengkap || profile?.nama}!
            </h1>
            <p className="text-sm sm:text-base text-emerald-100">
              {profile?.pengurus
                ? `Jabatan: ${profile.pengurus.jabatan} (NIS: ${profile.pengurus.nis})`
                : 'Selamat datang di Portal Presensi Pengurus OSIS.'}
            </p>
          </div>
          <div className="absolute -right-10 -bottom-10 h-64 w-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="md:col-span-2 border-slate-200/80 shadow-md dark:border-slate-800">
            <CardHeader>
              <CardTitle className="text-lg">Status Presensi Hari Ini</CardTitle>
              <CardDescription className="text-xs">
                Verifikasi kehadiran melalui pemindai wajah real-time
              </CardDescription>
            </CardHeader>
            <CardContent>
              {userTodayLog ? (
                <div className="flex items-center space-x-4 rounded-2xl bg-emerald-50 p-4 border border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-900/50">
                  <div className="h-12 w-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-md">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-emerald-900 dark:text-emerald-200">
                      Sudah Hadir
                    </h4>
                    <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5">
                      Tercatat pukul{' '}
                      <span className="font-semibold font-mono">
                        {new Date(userTodayLog.waktu_presensi).toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>{' '}
                      (Akurasi Biometrik: {(userTodayLog.confidence_score * 100).toFixed(0)}%)
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-amber-50 p-4 border border-amber-200 dark:bg-amber-950/40 dark:border-amber-900/50">
                  <div className="flex items-center space-x-3">
                    <div className="h-10 w-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-md">
                      <Clock className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                        Belum Presensi Hari Ini
                      </h4>
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        Harap lakukan pemindaian wajah di kamera scanner
                      </p>
                    </div>
                  </div>
                  <Link href="/dashboard/scanner">
                    <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-sm">
                      <Camera className="h-4 w-4" />
                      Scan Wajah Sekarang
                    </Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-md dark:border-slate-800">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold text-slate-500 uppercase tracking-wider">
                Total Kehadiran
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-black text-slate-900 dark:text-white">
                {userTotalAttendance}
              </div>
              <p className="text-xs text-slate-500 mt-1">Sesi rapat &amp; kegiatan OSIS</p>

              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <Link href="/dashboard/profile">
                  <Button variant="outline" size="sm" className="w-full text-xs gap-1.5">
                    <IdCard className="h-3.5 w-3.5" />
                    Buka Profil Saya
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              <Calendar className="h-5 w-5 text-blue-600" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Kegiatan OSIS Mendatang
              </h2>
            </div>
            <Link href="/dashboard/kegiatan">
              <Button variant="ghost" size="sm" className="text-xs text-blue-600 hover:text-blue-700 gap-1">
                Lihat Semua Jadwal
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>

          {upcomingKegiatan.length === 0 ? (
            <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
              <CardContent className="p-6 text-center text-slate-500 text-xs">
                Tidak ada agenda kegiatan mendatang yang dijadwalkan dalam waktu dekat.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {upcomingKegiatan.map((item) => (
                <Card key={item.id} className="border-slate-200/80 shadow-sm hover:shadow-md transition-shadow dark:border-slate-800">
                  <CardHeader className="p-4 pb-2">
                    <div className="flex items-center justify-between">
                      <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 text-[10px]">
                        {item.status === 'aktif' ? 'Aktif' : 'Terjadwal'}
                      </Badge>
                      <span className="text-[11px] text-slate-400 font-mono">
                        {item.jam_mulai.slice(0, 5)} WIB
                      </span>
                    </div>
                    <CardTitle className="text-sm font-bold mt-2 truncate">
                      {item.nama_kegiatan}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-1 space-y-1.5 text-xs text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        {new Date(item.tanggal + 'T00:00:00').toLocaleDateString('id-ID', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                        })}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      <span className="truncate">{item.lokasi || 'Ruang OSIS'}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-7xl px-4 sm:px-6 py-8">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 p-6 sm:p-10 text-white shadow-xl mb-8">
        <div className="relative z-10 max-w-2xl space-y-2">
          <div>{getRoleBadge()}</div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            Portal Utama Presensi OSIS
          </h1>
          <p className="text-sm sm:text-base text-blue-100 leading-relaxed">
            Selamat datang di Sistem Presensi Biometrik OSIS. Pantau dan kelola data pengurus, jadwal kegiatan rapat, scanner wajah real-time, dan rekapitulasi presensi secara menyeluruh.
          </p>
        </div>
        <div className="absolute -right-10 -bottom-10 h-64 w-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
      </div>

      <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-3">
        Ringkasan Kehadiran Hari Ini
      </h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
        <Card className="border-slate-200/80 shadow-sm hover:shadow-md transition-shadow dark:border-slate-800">
          <CardContent className="p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Total Pengurus
              </span>
              <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center dark:bg-blue-950 dark:text-blue-400">
                <Users className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {stats.totalPengurus}
            </div>
            <p className="mt-1 text-xs text-slate-500">Anggota aktif terdaftar</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-sm hover:shadow-md transition-shadow dark:border-slate-800">
          <CardContent className="p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Biometrik Wajah
              </span>
              <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center dark:bg-emerald-950 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {stats.pengurusWithFace}
            </div>
            <p className="mt-1 text-xs text-slate-500">Pengurus siap dipindai</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-sm hover:shadow-md transition-shadow dark:border-slate-800">
          <CardContent className="p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Hadir Hari Ini
              </span>
              <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center dark:bg-purple-950 dark:text-purple-400">
                <Sparkles className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {stats.todayAttendance}
            </div>
            <p className="mt-1 text-xs text-slate-500">Tervalidasi via scanner</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-sm hover:shadow-md transition-shadow dark:border-slate-800">
          <CardContent className="p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Belum Presensi
              </span>
              <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center dark:bg-rose-950 dark:text-rose-400">
                <XCircle className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {stats.todayAbsent}
            </div>
            <p className="mt-1 text-xs text-rose-500 font-medium">Otomatis tidak hadir</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider">
          Agenda &amp; Jadwal Kegiatan OSIS
        </h2>
        <Link href="/dashboard/kegiatan">
          <Button variant="ghost" size="sm" className="text-xs text-blue-600 hover:text-blue-700 gap-1">
            Buka Manajemen Kegiatan
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-10">
        <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
          <CardContent className="p-4 sm:p-5">
            <div className="text-xs font-semibold text-slate-500">Total Kegiatan</div>
            <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
              {kegiatanStats.total}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">Semua agenda terdaftar</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
          <CardContent className="p-4 sm:p-5">
            <div className="text-xs font-semibold text-slate-500">Kegiatan Aktif</div>
            <div className="mt-2 text-2xl font-black text-emerald-600 dark:text-emerald-400">
              {kegiatanStats.aktif}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">Dapat digunakan scanner</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
          <CardContent className="p-4 sm:p-5">
            <div className="text-xs font-semibold text-slate-500">Kegiatan Hari Ini</div>
            <div className="mt-2 text-2xl font-black text-amber-600 dark:text-amber-400">
              {kegiatanStats.hariIni}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">Jadwal tanggal hari ini</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
          <CardContent className="p-4 sm:p-5">
            <div className="text-xs font-semibold text-slate-500">Kegiatan Mendatang</div>
            <div className="mt-2 text-2xl font-black text-purple-600 dark:text-purple-400">
              {kegiatanStats.mendatang}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">Agenda berikutnya</p>
          </CardContent>
        </Card>
      </div>

      <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4">
        Modul Utama Sistem
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="border-slate-200/80 shadow-md hover:shadow-lg transition-all flex flex-col justify-between dark:border-slate-800">
          <CardHeader>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400 mb-2">
              <UserPlus className="h-6 w-6" />
            </div>
            <CardTitle className="text-lg">Data Pengurus</CardTitle>
            <CardDescription className="text-xs">
              Pendaftaran anggota, perekaman vektor wajah 128 dimensi, dan kelola profil.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <Link href="/dashboard/pengurus">
              <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white gap-2">
                Buka Pengurus
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-md hover:shadow-lg transition-all flex flex-col justify-between dark:border-slate-800">
          <CardHeader>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400 mb-2">
              <Scan className="h-6 w-6" />
            </div>
            <CardTitle className="text-lg">Scanner Real-Time</CardTitle>
            <CardDescription className="text-xs">
              Pemindai wajah otomatis dengan deteksi bounding box dan cooldown timer.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <Link href="/dashboard/scanner">
              <Button className="w-full bg-emerald-600 hover:bg-emerald-700 text-white gap-2">
                Jalankan Scanner
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-md hover:shadow-lg transition-all flex flex-col justify-between dark:border-slate-800">
          <CardHeader>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400 mb-2">
              <Calendar className="h-6 w-6" />
            </div>
            <CardTitle className="text-lg">Kegiatan OSIS</CardTitle>
            <CardDescription className="text-xs">
              Jadwal agenda rapat, jam toleransi keterlambatan, dan status kegiatan.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <Link href="/dashboard/kegiatan">
              <Button className="w-full bg-indigo-600 hover:bg-indigo-700 text-white gap-2">
                Kelola Kegiatan
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-md hover:shadow-lg transition-all flex flex-col justify-between dark:border-slate-800">
          <CardHeader>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-100 text-purple-600 dark:bg-purple-950 dark:text-purple-400 mb-2">
              <ClipboardList className="h-6 w-6" />
            </div>
            <CardTitle className="text-lg">Rekap Presensi</CardTitle>
            <CardDescription className="text-xs">
              Log kehadiran live WebSocket, deteksi alpa harian, dan ekspor CSV.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <Link href="/dashboard/rekap">
              <Button className="w-full bg-purple-600 hover:bg-purple-700 text-white gap-2">
                Lihat Rekap
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
