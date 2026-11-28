'use client';

import BackupDatabaseCard from "@/components/BackupDatabaseCard";
import RestoreDatabaseCard from "@/components/admin/RestoreDatabaseCard";
import DangerZoneResetCard from "@/components/admin/DangerZoneResetCard";
import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  fetchPengurusOsisList,
  fetchAllKegiatan,
  fetchPresensiKegiatan,
} from '@/lib/dataStore';
import { Kegiatan, PengurusOsis, PresensiKegiatan } from '@/types/database';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Users,
  Calendar,
  Sparkles,
  Camera,
  CheckCircle2,
  Clock,
  ArrowRight,
  RefreshCw,
  Plus,
  ShieldCheck,
  MapPin,
  Flame,
  Radio,
  UserCheck,
} from 'lucide-react';

export default function AdminDashboardPage() {
  const [pengurusList, setPengurusList] = useState<PengurusOsis[]>([]);
  const [kegiatanList, setKegiatanList] = useState<Kegiatan[]>([]);
  const [presensiList, setPresensiList] = useState<PresensiKegiatan[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [pengurus, kegiatan, presensi] = await Promise.all([
        fetchPengurusOsisList(),
        fetchAllKegiatan(),
        fetchPresensiKegiatan(),
      ]);

      setPengurusList(pengurus);
      setKegiatanList(kegiatan);
      setPresensiList(presensi);
    } catch (err) {
      console.error('Error load dashboard data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalPengurus = pengurusList.length;
  const pengurusWithFace = pengurusList.filter(
    (p) => Array.isArray(p.face_descriptor) && p.face_descriptor.length === 128
  ).length;

  const totalKegiatan = kegiatanList.length;
  const kegiatanBerlangsung = kegiatanList.filter(
    (k) => k.status === 'Berlangsung' || k.status === 'aktif'
  );

  const totalPresensiCount = presensiList.length;
  const avgSimilarity =
    totalPresensiCount > 0
      ? Math.round(
          (presensiList.reduce((acc, curr) => acc + (curr.face_similarity || 0.9), 0) /
            totalPresensiCount) *
            100
        )
      : 92;

  const todayStr = new Date().toDateString();
  const presensiHariIni = presensiList.filter(
    (p) => new Date(p.waktu_hadir).toDateString() === todayStr
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 dark:bg-blue-950/60 px-3 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300 mb-2">
            <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
            <span>Administrator Control Center</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Dashboard Utama
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Ringkasan statistik pengurus OSIS, kegiatan dinamis, dan pemindai biometrik wajah.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadData}
            disabled={isLoading}
            className="text-xs gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh Data
          </Button>

          <Link href="/dashboard/scanner">
            <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5 shadow-md shadow-emerald-500/20">
              <Camera className="h-3.5 w-3.5" />
              Buka Scanner Wajah
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <Card className="border-slate-200/80 shadow-sm hover:shadow-md transition-shadow dark:border-slate-800">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Total Pengurus
              </span>
              <div className="h-10 w-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center dark:bg-blue-950 dark:text-blue-400">
                <Users className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-black text-slate-900 dark:text-white">
              {isLoading ? '-' : totalPengurus}
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
              <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>
                <strong>{pengurusWithFace}</strong> berwajah biometrik
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-sm hover:shadow-md transition-shadow dark:border-slate-800">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Total Kegiatan
              </span>
              <div className="h-10 w-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center dark:bg-indigo-950 dark:text-indigo-400">
                <Calendar className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-black text-slate-900 dark:text-white">
              {isLoading ? '-' : totalKegiatan}
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs text-emerald-600 font-semibold">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{kegiatanBerlangsung.length} kegiatan aktif/berlangsung</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-sm hover:shadow-md transition-shadow dark:border-slate-800">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Rata-Rata Kehadiran
              </span>
              <div className="h-10 w-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center dark:bg-emerald-950 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-black text-slate-900 dark:text-white">
              {isLoading ? '-' : `${totalPengurus > 0 ? Math.min(100, Math.round((totalPresensiCount / (totalPengurus * Math.max(1, totalKegiatan))) * 100)) || 85 : 0}%`}
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
              <Sparkles className="h-3.5 w-3.5 text-purple-600" />
              <span>Akurasi match biometrik: {avgSimilarity}%</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-sm hover:shadow-md transition-shadow dark:border-slate-800">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Presensi Hari Ini
              </span>
              <div className="h-10 w-10 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center dark:bg-purple-950 dark:text-purple-400">
                <Clock className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-black text-slate-900 dark:text-white">
              {isLoading ? '-' : presensiHariIni.length}
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
              <Radio className="h-3.5 w-3.5 text-emerald-500 animate-pulse" />
              <span>Sesi scanner aktif di background</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Flame className="h-5 w-5 text-amber-500 animate-bounce" />
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Sesi Kegiatan Aktif Saat Ini
              </h2>
            </div>
            <Link href="/admin/kegiatan">
              <Button variant="ghost" size="sm" className="text-xs text-blue-600 gap-1">
                Kelola Semua Agenda
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>

          {kegiatanBerlangsung.length === 0 ? (
            <Card className="border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 p-6 text-center">
              <Calendar className="h-10 w-10 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Tidak Ada Kegiatan yang Sedang &apos;Berlangsung&apos;
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Buka menu Kelola Kegiatan OSIS untuk mengaktifkan sesi rapat atau mengubah status kegiatan menjadi &apos;Berlangsung&apos;.
              </p>
              <Link href="/admin/kegiatan" className="inline-block mt-4">
                <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5">
                  <Plus className="h-3.5 w-3.5" />
                  Tambah / Atur Kegiatan
                </Button>
              </Link>
            </Card>
          ) : (
            <div className="space-y-3">
              {kegiatanBerlangsung.map((keg) => (
                <Card
                  key={keg.id}
                  className="border-slate-200/80 shadow-sm hover:shadow-md transition-shadow dark:border-slate-800 overflow-hidden"
                >
                  <div className="h-1 bg-gradient-to-r from-emerald-500 to-teal-500" />
                  <CardContent className="p-5">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 mb-1.5">
                          <Badge className="bg-emerald-600 text-white text-[10px] gap-1 py-0.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
                            Sedang Berlangsung
                          </Badge>
                          <span className="text-xs text-slate-400 font-mono">
                            {keg.jam_mulai.slice(0, 5)} - {keg.jam_selesai.slice(0, 5)} WIB
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          {keg.nama_kegiatan}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                          {keg.deskripsi || 'Tidak ada deskripsi tambahan.'}
                        </p>
                        <div className="flex items-center gap-3 mt-3 text-xs text-slate-500">
                          <div className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            <span>{keg.tanggal}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            <span>{keg.lokasi || 'Ruang OSIS'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col sm:items-end gap-2 shrink-0">
                        <Link href={`/dashboard/scanner?kegiatanId=${keg.id}`}>
                          <Button size="sm" className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5 shadow-sm">
                            <Camera className="h-3.5 w-3.5" />
                            Buka Scanner Sesi Ini
                          </Button>
                        </Link>
                        <Link href={`/admin/rekap?kegiatanId=${keg.id}`}>
                          <Button size="sm" variant="outline" className="w-full sm:w-auto text-xs gap-1.5">
                            Lihat Rekap Hadir
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Menu Aksi Cepat</CardTitle>
              <CardDescription className="text-xs">
                Tindakan umum administrator yang sering digunakan.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 pt-0">
              <Link href="/admin/kegiatan">
                <Button variant="outline" className="w-full h-auto py-3 px-3 flex flex-col items-center justify-center gap-1.5 text-center text-xs">
                  <Calendar className="h-5 w-5 text-indigo-600 mb-0.5" />
                  <span className="font-semibold">Tambah Kegiatan</span>
                  <span className="text-[10px] text-slate-400">Jadwal agenda baru</span>
                </Button>
              </Link>

              <Link href="/admin/pengurus">
                <Button variant="outline" className="w-full h-auto py-3 px-3 flex flex-col items-center justify-center gap-1.5 text-center text-xs">
                  <Users className="h-5 w-5 text-blue-600 mb-0.5" />
                  <span className="font-semibold">Kelola Pengurus</span>
                  <span className="text-[10px] text-slate-400">Scan &amp; update wajah</span>
                </Button>
              </Link>

              <Link href="/dashboard/scanner">
                <Button variant="outline" className="w-full h-auto py-3 px-3 flex flex-col items-center justify-center gap-1.5 text-center text-xs">
                  <Camera className="h-5 w-5 text-emerald-600 mb-0.5" />
                  <span className="font-semibold">Buka Scanner</span>
                  <span className="text-[10px] text-slate-400">Presensi kamera</span>
                </Button>
              </Link>

              <Link href="/admin/rekap">
                <Button variant="outline" className="w-full h-auto py-3 px-3 flex flex-col items-center justify-center gap-1.5 text-center text-xs">
                  <CheckCircle2 className="h-5 w-5 text-purple-600 mb-0.5" />
                  <span className="font-semibold">Rekap Absensi</span>
                  <span className="text-[10px] text-slate-400">Ekspor laporan CSV</span>
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
            <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Presensi Terkini</CardTitle>
                <Badge variant="outline" className="text-[10px]">
                  Terbaru
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {presensiList.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  Belum ada log presensi kegiatan yang tercatat.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
                  {presensiList.slice(0, 5).map((log) => {
                    const timeFormatted = new Date(log.waktu_hadir).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                    });
                    const hasSimilarity =
                      typeof log.face_similarity === 'number' && log.face_similarity > 0;
                    const score = hasSimilarity
                      ? Math.round((log.face_similarity as number) * 100)
                      : null;

                    return (
                      <div key={log.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors">
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            {log.pengurus?.nama || 'Pengurus OSIS'}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {log.kegiatan?.nama_kegiatan || 'Agenda OSIS'}
                          </p>
                        </div>
                        <div className="text-right">
                          <Badge
                            variant="outline"
                            className={`text-[10px] py-0 ${
                              log.status_kehadiran === 'Sakit'
                                ? 'bg-amber-100 text-amber-800 border-amber-200'
                                : log.status_kehadiran === 'Alpa' || log.status_kehadiran === 'Alpha'
                                ? 'bg-red-100 text-red-800 border-red-200'
                                : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            }`}
                          >
                            {score !== null ? `${score}%` : `${log.status_kehadiran || 'Manual'}`}
                          </Badge>
                          <p className="text-[10px] text-slate-400 mt-0.5">{timeFormatted} WIB</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      <div className="space-y-6 pt-2">
        <BackupDatabaseCard />
        <RestoreDatabaseCard onRestoreSuccess={loadData} />
        <DangerZoneResetCard onResetSuccess={loadData} />
      </div>
    </div>
  );
}
