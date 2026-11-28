'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import {
  fetchAllPresensiLogs,
  computeDailyAttendance,
  LocalPresensiLog,
  DailyAttendanceRecord,
  isSupabaseConfigured,
} from '@/lib/dataStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Download,
  Search,
  RefreshCw,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Users,
  Camera,
  Radio,
  Sparkles,
  Calendar,
  ListFilter,
  Layers,
} from 'lucide-react';
import Link from 'next/link';

export default function DashboardRekapPage() {
  const [activeTab, setActiveTab] = useState<'realtime' | 'daily'>('realtime');
  const [logs, setLogs] = useState<LocalPresensiLog[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRealtimeActive, setIsRealtimeActive] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [dateFilter, setDateFilter] = useState<'today' | 'week' | 'month' | 'all'>('all');
  const [liveToast, setLiveToast] = useState<string | null>(null);

  const [dailyData, setDailyData] = useState<{
    records: DailyAttendanceRecord[];
    summary: {
      total: number;
      hadir: number;
      tidakHadir: number;
      izin: number;
      sakit: number;
      persentaseKehadiran: number;
    };
  }>({
    records: [],
    summary: {
      total: 0,
      hadir: 0,
      tidakHadir: 0,
      izin: 0,
      sakit: 0,
      persentaseKehadiran: 0,
    },
  });
  const [selectedDailyDate, setSelectedDailyDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );

  const fetchLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const allLogs = await fetchAllPresensiLogs(200);

      let filtered = allLogs;
      if (dateFilter === 'today') {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        filtered = allLogs.filter((l) => new Date(l.waktu_presensi).getTime() >= today.getTime());
      } else if (dateFilter === 'week') {
        const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        filtered = allLogs.filter((l) => new Date(l.waktu_presensi).getTime() >= weekAgo.getTime());
      } else if (dateFilter === 'month') {
        const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        filtered = allLogs.filter((l) => new Date(l.waktu_presensi).getTime() >= monthAgo.getTime());
      }

      setLogs(filtered);

      const targetDate = new Date(selectedDailyDate);
      const computed = await computeDailyAttendance(targetDate);
      setDailyData(computed);
    } catch (err) {
      console.error('Error saat fetch rekap:', err);
    } finally {
      setIsLoading(false);
    }
  }, [dateFilter, selectedDailyDate]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setIsRealtimeActive(true);
      return;
    }

    const channel = supabase
      .channel('realtime_presensi_rekap')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'presensi_log',
        },
        async (payload) => {
          try {
            const { data: newRecord } = await supabase
              .from('presensi_log')
              .select('*, pengurus(id, nis, nama_lengkap, jabatan)')
              .eq('id', payload.new.id)
              .single();

            if (newRecord) {
              const formatted = newRecord as unknown as LocalPresensiLog;
              setLogs((prev) => [formatted, ...prev.filter((p) => p.id !== formatted.id)]);

              const nama = formatted.pengurus?.nama_lengkap || 'Pengurus';
              setLiveToast(`Presensi Baru: ${nama} (${formatted.pengurus?.jabatan || 'OSIS'}) berhasil absen via scanner.`);
              setTimeout(() => {
                setLiveToast(null);
              }, 6000);

              computeDailyAttendance(new Date(selectedDailyDate)).then(setDailyData);
            }
          } catch (e) {
            console.warn('Error fetching new realtime row:', e);
          }
        }
      )
      .subscribe((status) => {
        setIsRealtimeActive(status === 'SUBSCRIBED');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedDailyDate]);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const q = searchQuery.toLowerCase();
      const nama = log.pengurus?.nama_lengkap?.toLowerCase() || '';
      const nis = log.pengurus?.nis?.toLowerCase() || '';
      const jabatan = log.pengurus?.jabatan?.toLowerCase() || '';
      return nama.includes(q) || nis.includes(q) || jabatan.includes(q);
    });
  }, [logs, searchQuery]);

  const filteredDailyRecords = useMemo(() => {
    return dailyData.records.filter((rec) => {
      const q = searchQuery.toLowerCase();
      return (
        rec.nama.toLowerCase().includes(q) ||
        rec.nis.toLowerCase().includes(q) ||
        rec.jabatan.toLowerCase().includes(q) ||
        rec.status.toLowerCase().includes(q)
      );
    });
  }, [dailyData.records, searchQuery]);

  const stats = useMemo(() => {
    const totalHadir = logs.length;
    const today = new Date().toDateString();
    const todayLogs = logs.filter(
      (l) => new Date(l.waktu_presensi).toDateString() === today
    );

    const avgConfidence =
      totalHadir > 0
        ? Math.round(
            (logs.reduce((acc, curr) => acc + curr.confidence_score, 0) / totalHadir) * 100
          )
        : 0;

    const uniquePengurusIds = new Set(logs.map((l) => l.pengurus_id)).size;

    return {
      totalHadir,
      todayHadir: todayLogs.length,
      avgConfidence,
      uniquePengurus: uniquePengurusIds,
    };
  }, [logs]);

  const handleExportCSV = () => {
    if (activeTab === 'realtime') {
      if (filteredLogs.length === 0) {
        alert('Tidak ada data presensi untuk diekspor.');
        return;
      }

      const headers = [
        'No',
        'NIS',
        'Nama Lengkap',
        'Jabatan',
        'Waktu Presensi',
        'Status Kehadiran',
        'Akurasi Match (%)',
      ];

      const rows = filteredLogs.map((log, index) => {
        const dateFormatted = new Date(log.waktu_presensi).toLocaleString('id-ID', {
          timeZone: 'Asia/Jakarta',
        });
        const score = Math.round(log.confidence_score * 100);

        return [
          index + 1,
          `"${log.pengurus?.nis || '-'}"`,
          `"${log.pengurus?.nama_lengkap || '-'}"`,
          `"${log.pengurus?.jabatan || '-'}"`,
          `"${dateFormatted} WIB"`,
          `"${log.status_kehadiran}"`,
          `"${score}%"`,
        ].join(',');
      });

      const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.setAttribute('download', `log_presensi_realtime_${selectedDailyDate}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } else {
      if (filteredDailyRecords.length === 0) {
        alert('Tidak ada data rekap pengurus untuk diekspor.');
        return;
      }

      const headers = [
        'No',
        'NIS',
        'Nama Lengkap',
        'Jabatan',
        'Status Kehadiran',
        'Waktu Presensi',
        'Akurasi Wajah (%)',
      ];

      const rows = filteredDailyRecords.map((rec, index) => {
        const timeStr = rec.waktuPresensi
          ? `${new Date(rec.waktuPresensi).toLocaleTimeString('id-ID')} WIB`
          : '-';
        const scoreStr = rec.confidenceScore ? `${Math.round(rec.confidenceScore * 100)}%` : '-';

        return [
          index + 1,
          `"${rec.nis}"`,
          `"${rec.nama}"`,
          `"${rec.jabatan}"`,
          `"${rec.status}"`,
          `"${timeStr}"`,
          `"${scoreStr}"`,
        ].join(',');
      });

      const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.setAttribute('download', `rekap_harian_pengurus_${selectedDailyDate}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="container mx-auto max-w-7xl px-4 sm:px-6 py-8">
      {liveToast && (
        <div className="mb-6 flex items-center justify-between rounded-xl border border-emerald-500/80 bg-emerald-500/10 px-4 py-3 text-emerald-800 dark:text-emerald-300 backdrop-blur-md shadow-sm animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="h-4 w-4 text-emerald-500 animate-pulse" />
            <span>{liveToast}</span>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setLiveToast(null)}
            className="h-6 text-xs hover:bg-emerald-500/20"
          >
            Tutup
          </Button>
        </div>
      )}

      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300 mb-2">
            <Radio
              className={`h-3 w-3 ${
                isRealtimeActive ? 'text-emerald-500 animate-pulse' : 'text-slate-400'
              }`}
            />
            {isRealtimeActive ? 'Presensi Sinkron & Terhubung' : 'Menghubungkan...'}
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Dashboard Rekapitulasi Presensi
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Log riwayat kehadiran pengurus OSIS real-time dengan akurasi pengenalan biometrik dan rekap status otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link href="/dashboard/scanner">
            <Button variant="outline" className="gap-2">
              <Camera className="h-4 w-4 text-blue-500" />
              Buka Scanner
            </Button>
          </Link>
          <Button
            onClick={handleExportCSV}
            disabled={activeTab === 'realtime' ? filteredLogs.length === 0 : filteredDailyRecords.length === 0}
            className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
          >
            <Download className="h-4 w-4" />
            Ekspor CSV ({activeTab === 'realtime' ? 'Log Scanner' : 'Rekap Harian'})
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-6 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit">
        <Button
          variant={activeTab === 'realtime' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('realtime')}
          className={`gap-2 rounded-lg text-xs font-semibold ${
            activeTab === 'realtime' ? 'bg-white text-blue-600 shadow-sm dark:bg-slate-900 dark:text-white' : ''
          }`}
        >
          <Layers className="h-4 w-4" />
          Log Presensi Real-Time ({filteredLogs.length})
        </Button>
        <Button
          variant={activeTab === 'daily' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('daily')}
          className={`gap-2 rounded-lg text-xs font-semibold ${
            activeTab === 'daily' ? 'bg-white text-blue-600 shadow-sm dark:bg-slate-900 dark:text-white' : ''
          }`}
        >
          <Calendar className="h-4 w-4" />
          Rekap Harian Pengurus (Termasuk Yang Tidak Hadir)
        </Button>
      </div>

      {activeTab === 'realtime' ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Hadir Hari Ini
                </span>
                <div className="h-8 w-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center dark:bg-emerald-950 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                {stats.todayHadir}
              </div>
              <span className="text-[11px] text-slate-500">Sesi scanning aktif</span>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total Log Presensi
                </span>
                <div className="h-8 w-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center dark:bg-blue-950 dark:text-blue-400">
                  <Clock className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                {stats.totalHadir}
              </div>
              <span className="text-[11px] text-slate-500">Sepanjang periode</span>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Rata-rata Akurasi
                </span>
                <div className="h-8 w-8 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center dark:bg-purple-950 dark:text-purple-400">
                  <Sparkles className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                {stats.avgConfidence}%
              </div>
              <span className="text-[11px] text-emerald-600 font-medium">Validasi biometrik AI</span>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Pengurus Terdata
                </span>
                <div className="h-8 w-8 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center dark:bg-amber-950 dark:text-amber-400">
                  <Users className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                {stats.uniquePengurus}
              </div>
              <span className="text-[11px] text-slate-500">Individu unik hadir</span>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Total Pengurus Aktif</span>
                <Users className="h-4 w-4 text-blue-600" />
              </div>
              <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                {dailyData.summary.total}
              </div>
              <span className="text-[11px] text-slate-500">Anggota OSIS</span>
            </CardContent>
          </Card>

          <Card className="border-emerald-200 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Tercatat Hadir</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-2xl font-black text-emerald-800 dark:text-emerald-200">
                {dailyData.summary.hadir}
              </div>
              <span className="text-[11px] text-emerald-600 font-semibold">
                {dailyData.summary.persentaseKehadiran}% Tingkat Kehadiran
              </span>
            </CardContent>
          </Card>

          <Card className="border-red-200 bg-red-50/40 dark:bg-red-950/20 shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-red-700 dark:text-red-300">Belum / Tidak Hadir</span>
                <XCircle className="h-4 w-4 text-red-600" />
              </div>
              <div className="mt-2 text-2xl font-black text-red-800 dark:text-red-200">
                {dailyData.summary.tidakHadir}
              </div>
              <span className="text-[11px] text-red-600 font-semibold">Otomatis Alpa</span>
            </CardContent>
          </Card>

          <Card className="border-amber-200 bg-amber-50/40 dark:bg-amber-950/20 shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-amber-700 dark:text-amber-300">Izin / Sakit</span>
                <AlertCircle className="h-4 w-4 text-amber-600" />
              </div>
              <div className="mt-2 text-2xl font-black text-amber-800 dark:text-amber-200">
                {dailyData.summary.izin + dailyData.summary.sakit}
              </div>
              <span className="text-[11px] text-amber-600">Dispensasi</span>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'realtime' && (
        <Card className="border-slate-200/80 shadow-md dark:border-slate-800">
          <CardHeader className="bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 py-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <CardTitle className="text-lg">Riwayat Pemindaian Wajah Real-Time</CardTitle>
                <CardDescription className="text-xs">
                  Daftar stempel waktu setiap pengurus yang berhasil dipindai oleh scanner kamera.
                </CardDescription>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Cari nama, NIS, atau jabatan..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 h-9 text-xs"
                  />
                </div>

                <div className="w-36">
                  <Select
                    value={dateFilter}
                    onChange={(e) =>
                      setDateFilter(e.target.value as 'today' | 'week' | 'month' | 'all')
                    }
                    className="h-9 text-xs"
                  >
                    <option value="today">Hari Ini</option>
                    <option value="week">7 Hari Terakhir</option>
                    <option value="month">30 Hari Terakhir</option>
                    <option value="all">Semua Waktu</option>
                  </Select>
                </div>

                <Button
                  variant="outline"
                  size="icon"
                  onClick={fetchLogs}
                  disabled={isLoading}
                  className="h-9 w-9"
                  title="Refresh tabel"
                >
                  <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-20 text-center text-slate-500">
                <RefreshCw className="h-8 w-8 animate-spin text-blue-600 mb-3" />
                <p className="text-sm font-medium">Memuat riwayat presensi...</p>
              </div>
            ) : filteredLogs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center text-slate-400 px-4">
                <Clock className="h-10 w-10 text-slate-400 mb-3" />
                <p className="text-base font-semibold text-slate-700 dark:text-slate-300">
                  {searchQuery ? 'Tidak Ada Data Sesuai Pencarian' : 'Belum Ada Riwayat Presensi'}
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">
                  {searchQuery
                    ? 'Coba ganti kata kunci pencarian Anda.'
                    : 'Buka Scanner Presensi untuk mulai mencatat absensi biometrik wajah.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-white dark:bg-slate-950">
                    <TableRow>
                      <TableHead className="w-[60px] text-center">No</TableHead>
                      <TableHead className="w-[120px]">NIS</TableHead>
                      <TableHead>Nama Pengurus</TableHead>
                      <TableHead>Jabatan</TableHead>
                      <TableHead>Waktu Presensi</TableHead>
                      <TableHead className="text-center">Status</TableHead>
                      <TableHead className="text-right">Akurasi Match</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLogs.map((log, index) => {
                      const score = Math.round(log.confidence_score * 100);
                      const formattedDate = new Date(log.waktu_presensi).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      });

                      return (
                        <TableRow key={log.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-900/60">
                          <TableCell className="text-center font-mono text-xs text-slate-400">
                            {index + 1}
                          </TableCell>
                          <TableCell className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {log.pengurus?.nis || '-'}
                          </TableCell>
                          <TableCell className="font-bold text-slate-900 dark:text-white">
                            {log.pengurus?.nama_lengkap || 'Pengurus OSIS'}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600 dark:text-slate-400">
                            {log.pengurus?.jabatan || '-'}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600 dark:text-slate-300 font-mono">
                            {formattedDate} WIB
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant="success" className="text-xs py-0.5">
                              {log.status_kehadiran}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge
                              variant={score >= 90 ? 'success' : 'secondary'}
                              className="font-mono text-xs"
                            >
                              {score}%
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'daily' && (
        <Card className="border-slate-200/80 shadow-md dark:border-slate-800">
          <CardHeader className="bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 py-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <CardTitle className="text-lg">Rekap Status Kehadiran Pengurus</CardTitle>
                <CardDescription className="text-xs">
                  Status otomatis: Pengurus yang belum memindai wajah pada hari ini tercatat <strong>Tidak Hadir (Alpa)</strong>.
                </CardDescription>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-slate-500">Tanggal:</span>
                  <Input
                    type="date"
                    value={selectedDailyDate}
                    onChange={(e) => setSelectedDailyDate(e.target.value)}
                    className="h-9 text-xs w-40"
                  />
                </div>

                <div className="relative w-full sm:w-56">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Cari pengurus..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 h-9 text-xs"
                  />
                </div>

                <Button
                  variant="outline"
                  size="icon"
                  onClick={fetchLogs}
                  disabled={isLoading}
                  className="h-9 w-9"
                  title="Perbarui Rekap"
                >
                  <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-20 text-center text-slate-500">
                <RefreshCw className="h-8 w-8 animate-spin text-blue-600 mb-3" />
                <p className="text-sm font-medium">Menghitung status kehadiran pengurus...</p>
              </div>
            ) : filteredDailyRecords.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center text-slate-400 px-4">
                <Users className="h-10 w-10 text-slate-400 mb-3" />
                <p className="text-base font-semibold text-slate-700 dark:text-slate-300">
                  Belum Ada Pengurus Terdaftar
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">
                  Daftarkan pengurus OSIS di halaman Kelola Pengurus untuk mulai melihat rekap harian.
                </p>
                <Link href="/dashboard/pengurus" className="mt-4">
                  <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white">
                    Daftarkan Pengurus
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-white dark:bg-slate-950">
                    <TableRow>
                      <TableHead className="w-[60px] text-center">No</TableHead>
                      <TableHead className="w-[120px]">NIS</TableHead>
                      <TableHead>Nama Pengurus</TableHead>
                      <TableHead>Jabatan</TableHead>
                      <TableHead className="text-center">Status Kehadiran</TableHead>
                      <TableHead>Waktu Masuk</TableHead>
                      <TableHead className="text-right">Akurasi Scanner</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredDailyRecords.map((rec, index) => {
                      const isHadir = rec.status === 'Hadir';
                      const isTidakHadir = rec.status === 'Tidak Hadir';

                      return (
                        <TableRow key={rec.pengurusId} className="hover:bg-slate-50/80 dark:hover:bg-slate-900/60">
                          <TableCell className="text-center font-mono text-xs text-slate-400">
                            {index + 1}
                          </TableCell>
                          <TableCell className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {rec.nis}
                          </TableCell>
                          <TableCell className="font-bold text-slate-900 dark:text-white">
                            {rec.nama}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600 dark:text-slate-400">
                            {rec.jabatan}
                          </TableCell>
                          <TableCell className="text-center">
                            {isHadir ? (
                              <Badge variant="success" className="gap-1 text-xs py-0.5">
                                <CheckCircle2 className="h-3 w-3" />
                                Hadir
                              </Badge>
                            ) : isTidakHadir ? (
                              <Badge variant="destructive" className="gap-1 text-xs py-0.5">
                                <XCircle className="h-3 w-3" />
                                Tidak Hadir (Alpa)
                              </Badge>
                            ) : (
                              <Badge variant="warning" className="gap-1 text-xs py-0.5">
                                <AlertCircle className="h-3 w-3" />
                                {rec.status}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600 dark:text-slate-300 font-mono">
                            {rec.waktuPresensi
                              ? `${new Date(rec.waktuPresensi).toLocaleTimeString('id-ID')} WIB`
                              : '-'}
                          </TableCell>
                          <TableCell className="text-right">
                            {rec.confidenceScore ? (
                              <Badge variant="secondary" className="font-mono text-xs">
                                {Math.round(rec.confidenceScore * 100)}%
                              </Badge>
                            ) : (
                              <span className="text-xs text-slate-400">-</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
