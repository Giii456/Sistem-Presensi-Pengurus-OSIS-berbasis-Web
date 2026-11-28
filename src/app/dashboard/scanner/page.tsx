'use client';

import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import FaceScanner from '@/components/FaceScanner';
import { fetchAllKegiatan, fetchPresensiKegiatan, fetchPengurusOsisList } from '@/lib/dataStore';
import { Kegiatan, PresensiKegiatan, PengurusOsis } from '@/types/database';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import {
  Camera,
  Users,
  CheckCircle2,
  Clock,
  RefreshCw,
  Sparkles,
  ClipboardList,
  Calendar,
  MapPin,
  Flame,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';

interface PresensiDisplayItem {
  id: string | number;
  pengurus_id: string;
  waktu_presensi: string;
  status_kehadiran: string;
  confidence_score: number;
  kegiatan_nama?: string;
  pengurus?: {
    nama_lengkap?: string;
    nama?: string;
    jabatan: string;
    nis: string;
  };
}

function ScannerPresensiContent() {
  const searchParams = useSearchParams();
  const urlKegiatanId = searchParams?.get('kegiatanId') || '';

  const [kegiatanList, setKegiatanList] = useState<Kegiatan[]>([]);
  const [pengurusList, setPengurusList] = useState<PengurusOsis[]>([]);
  const [selectedKegiatanId, setSelectedKegiatanId] = useState<string>(urlKegiatanId);
  const [recentLogs, setRecentLogs] = useState<PresensiDisplayItem[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(true);
  const [sessionCount, setSessionCount] = useState<number>(0);

  const loadKegiatanList = useCallback(async () => {
    try {
      const data = await fetchAllKegiatan();
      setKegiatanList(data);

      if (!urlKegiatanId && data.length > 0) {
        const ongoing = data.find(
          (k) => k.status === 'Berlangsung' || k.status === 'aktif'
        );
        if (ongoing) {
          setSelectedKegiatanId(ongoing.id);
        } else {
          setSelectedKegiatanId(data[0].id);
        }
      }
    } catch (err) {
      console.error('Error load kegiatan for scanner:', err);
    }
  }, [urlKegiatanId]);

  useEffect(() => {
    loadKegiatanList();
    fetchPengurusOsisList().then(setPengurusList).catch(console.error);
  }, [loadKegiatanList]);

  useEffect(() => {
    if (urlKegiatanId) {
      setSelectedKegiatanId(urlKegiatanId);
    }
  }, [urlKegiatanId]);

  const currentKegiatan = useMemo(() => {
    return kegiatanList.find((k) => k.id === selectedKegiatanId) || null;
  }, [kegiatanList, selectedKegiatanId]);

  const fetchRecentLogs = useCallback(async () => {
    setIsLoadingLogs(true);
    try {
      if (selectedKegiatanId) {
        const logs = await fetchPresensiKegiatan({ kegiatan_id: selectedKegiatanId });
        const formatted: PresensiDisplayItem[] = logs.map((l) => ({
          id: l.id,
          pengurus_id: l.pengurus_id,
          waktu_presensi: l.waktu_hadir,
          status_kehadiran: l.status_kehadiran,
          confidence_score: l.face_similarity || 0.9,
          kegiatan_nama: l.kegiatan?.nama_kegiatan,
          pengurus: l.pengurus
            ? {
                nama_lengkap: l.pengurus.nama,
                nama: l.pengurus.nama,
                jabatan: l.pengurus.jabatan,
                nis: l.pengurus.nis,
              }
            : undefined,
        }));
        setRecentLogs(formatted);
        setSessionCount(formatted.length);
      } else {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const allLogs = await import('@/lib/dataStore').then((m) => m.fetchAllPresensiLogs(50));
        const todayLogs = allLogs.filter(
          (l) => new Date(l.waktu_presensi).getTime() >= todayStart.getTime()
        );
        setRecentLogs(todayLogs as unknown as PresensiDisplayItem[]);
        setSessionCount(todayLogs.length);
      }
    } catch (err) {
      console.error('Error saat fetch presensi logs:', err);
    } finally {
      setIsLoadingLogs(false);
    }
  }, [selectedKegiatanId]);

  useEffect(() => {
    fetchRecentLogs();
  }, [fetchRecentLogs]);

  const handleNewPresensi = (newLog: any) => {
    const item: PresensiDisplayItem = {
      id: newLog.id || Date.now(),
      pengurus_id: newLog.pengurus_id,
      waktu_presensi: newLog.waktu_presensi || new Date().toISOString(),
      status_kehadiran: newLog.status_kehadiran || 'Hadir',
      confidence_score: newLog.confidence_score || 0.9,
      kegiatan_nama: currentKegiatan?.nama_kegiatan || newLog.kegiatan_nama,
      pengurus: newLog.pengurus,
    };

    setRecentLogs((prev) => [item, ...prev.filter((i) => i.id !== item.id)]);
    setSessionCount((prev) => prev + 1);
  };

  return (
    <div className="container mx-auto max-w-7xl px-4 sm:px-6 py-8">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 mb-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Live Biometric Scanner Presensi
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Scanner Presensi Wajah OSIS
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Arahkan wajah ke kamera depan untuk inferensi biometrik otomatis dan pencatatan presensi per kegiatan.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/admin/rekap">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <ClipboardList className="h-4 w-4" />
              Rekap Absensi
            </Button>
          </Link>
          <Link href="/admin/kegiatan">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <Calendar className="h-4 w-4" />
              Kelola Kegiatan
            </Button>
          </Link>
        </div>
      </div>

      <Card className="mb-6 border-slate-200/90 shadow-md dark:border-slate-800 bg-gradient-to-r from-blue-50/60 via-indigo-50/40 to-slate-50 dark:from-slate-900 dark:via-blue-950/20 dark:to-slate-900">
        <CardContent className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <Label htmlFor="select-kegiatan" className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-blue-600" />
              <span>Pilih Sesi Kegiatan Hari Ini:</span>
            </Label>
            <p className="text-xs text-slate-500">
              Absensi yang tervalidasi akan langsung ditautkan ke kegiatan yang sedang dipilih.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="w-full sm:w-80">
              <Select
                id="select-kegiatan"
                value={selectedKegiatanId}
                onChange={(e) => setSelectedKegiatanId(e.target.value)}
                className="h-10 text-xs font-semibold bg-white dark:bg-slate-950 border-blue-200 dark:border-blue-900 shadow-sm"
              >
                {kegiatanList.length === 0 && (
                  <option value="">Belum Ada Kegiatan Terjadwal</option>
                )}
                {kegiatanList.map((keg) => {
                  const statusLabel =
                    keg.status === 'Berlangsung' || keg.status === 'aktif'
                      ? '🔴 BERLANGSUNG'
                      : keg.status;
                  return (
                    <option key={keg.id} value={keg.id}>
                      {keg.nama_kegiatan} ({keg.tanggal} • {statusLabel})
                    </option>
                  );
                })}
              </Select>
            </div>

            {currentKegiatan && (
              <Badge
                className={`text-xs px-3 py-1 font-semibold ${
                  currentKegiatan.status === 'Berlangsung' || currentKegiatan.status === 'aktif'
                    ? 'bg-emerald-600 text-white animate-pulse'
                    : 'bg-blue-600 text-white'
                }`}
              >
                {currentKegiatan.status}
              </Badge>
            )}
          </div>
        </CardContent>

        {currentKegiatan && (
          <div className="px-5 py-3 border-t border-slate-200/60 dark:border-slate-800/80 bg-white/50 dark:bg-slate-950/40 flex flex-wrap items-center justify-between text-xs text-slate-600 dark:text-slate-300 gap-3">
            <div className="flex items-center gap-4 flex-wrap">
              <span className="font-bold text-slate-900 dark:text-white">
                {currentKegiatan.nama_kegiatan}
              </span>
              <div className="flex items-center gap-1 text-slate-500">
                <Clock className="h-3.5 w-3.5" />
                <span>
                  {currentKegiatan.jam_mulai.slice(0, 5)} - {currentKegiatan.jam_selesai.slice(0, 5)} WIB
                </span>
              </div>
              <div className="flex items-center gap-1 text-slate-500">
                <MapPin className="h-3.5 w-3.5" />
                <span>{currentKegiatan.lokasi || 'Ruang OSIS'}</span>
              </div>
            </div>

            <div className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              {sessionCount} Pengurus Telah Hadir
            </div>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <Card className="border-slate-200/80 shadow-md dark:border-slate-800">
            <CardHeader className="bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
                    <Camera className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base sm:text-lg">Kamera Pemindai Wajah</CardTitle>
                    <CardDescription className="text-xs">
                      Deteksi biometrik 128-dimensi secara kontinu (Client-Side AI Inference).
                    </CardDescription>
                  </div>
                </div>

                <Badge variant="outline" className="text-xs bg-white dark:bg-slate-900">
                  Threshold: 85%
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="p-4 sm:p-6">
              <FaceScanner
                dataPengurus={pengurusList}
                onPresensiSuccess={handleNewPresensi}
                activeKegiatanId={selectedKegiatanId || null}
                activeKegiatanName={currentKegiatan?.nama_kegiatan || null}
              />
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <Card className="p-4 border-slate-200/80 shadow-sm dark:border-slate-800">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Presensi Sesi Ini
              </span>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900 dark:text-white">
                  {sessionCount}
                </span>
                <span className="text-xs text-emerald-600 font-semibold">Tercatat</span>
              </div>
            </Card>

            <Card className="p-4 border-slate-200/80 shadow-sm dark:border-slate-800">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Proteksi Cooldown
              </span>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900 dark:text-white">
                  10s
                </span>
                <span className="text-xs text-blue-600 font-semibold">Anti-Dobel</span>
              </div>
            </Card>
          </div>

          <Card className="border-slate-200/80 shadow-md dark:border-slate-800">
            <CardHeader className="bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <CardTitle className="text-sm sm:text-base">Presensi Terkini</CardTitle>
                    <CardDescription className="text-xs">
                      {currentKegiatan ? currentKegiatan.nama_kegiatan : 'Pengurus yang baru saja hadir'}
                    </CardDescription>
                  </div>
                </div>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={fetchRecentLogs}
                  disabled={isLoadingLogs}
                  className="h-8 w-8"
                  title="Perbarui riwayat"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLoadingLogs ? 'animate-spin' : ''}`} />
                </Button>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {isLoadingLogs ? (
                <div className="flex flex-col items-center justify-center py-12 text-center text-slate-400">
                  <RefreshCw className="h-6 w-6 animate-spin text-blue-600 mb-2" />
                  <p className="text-xs">Memuat riwayat kehadiran kegiatan...</p>
                </div>
              ) : recentLogs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center text-slate-400 px-4">
                  <Clock className="h-8 w-8 text-slate-400 mb-2" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Belum Ada Presensi pada Sesi Ini
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-xs">
                    Wajah pengurus yang cocok dengan memori biometrik akan otomatis tercatat ke database kegiatan di sini.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[480px] overflow-y-auto">
                  {recentLogs.map((log) => {
                    const timeFormatted = new Date(log.waktu_presensi).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    });
                    const scoreFormatted = Math.round(log.confidence_score * 100);
                    const nama = log.pengurus?.nama_lengkap || log.pengurus?.nama || 'Pengurus OSIS';

                    return (
                      <div
                        key={log.id}
                        className="flex items-center justify-between p-3.5 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            <CheckCircle2 className="h-5 w-5" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                              {nama}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {log.pengurus?.jabatan || 'Anggota'} • NIS: {log.pengurus?.nis || '-'}
                            </p>
                            {log.kegiatan_nama && (
                              <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                                Agenda: {log.kegiatan_nama}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="text-right">
                          <Badge variant="success" className="text-[11px] font-mono py-0.5">
                            {scoreFormatted}%
                          </Badge>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {timeFormatted} WIB
                          </div>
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
    </div>
  );
}

export default function ScannerPresensiPage() {
  return (
    <Suspense
      fallback={
        <div className="container mx-auto max-w-7xl px-4 py-20 text-center text-slate-400">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto text-blue-600 mb-3" />
          <p className="text-sm font-semibold">Memuat scanner presensi...</p>
        </div>
      }
    >
      <ScannerPresensiContent />
    </Suspense>
  );
}
