'use client';

import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import {
  isSupabaseConfigured,
  fetchAllKegiatan,
  fetchPresensiKegiatan,
  getAdminSession,
} from '@/lib/dataStore';
import { exportBackupExcel, exportBackupPDF } from '@/lib/export';
import { Kegiatan } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  ClipboardList,
  Download,
  Printer,
  Search,
  Filter,
  RefreshCw,
  CheckCircle2,
  Calendar,
  Clock,
  Users,
  Radio,
  FileSpreadsheet,
  FileText,
  ClipboardEdit,
  Thermometer,
  XCircle,
} from 'lucide-react';

export interface RekapPresensiItem {
  id: string;
  kegiatan_id: string;
  pengurus_id: string;
  waktu_hadir: string;
  status_kehadiran: string;
  face_similarity?: number | null;
  keterangan?: string | null;
  catatan?: string | null;
  created_at?: string;
  pengurus?: {
    id: string;
    nama: string;
    nis: string;
    jabatan: string;
  } | null;
  kegiatan?: {
    id: string;
    nama_kegiatan: string;
    tanggal: string;
    jam_mulai?: string;
    jam_selesai?: string;
    lokasi?: string;
  } | null;
}

function AdminRekapContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialKegiatanId = searchParams?.get('kegiatanId') || 'all';

  const [kegiatanList, setKegiatanList] = useState<Kegiatan[]>([]);
  const [selectedKegiatanId, setSelectedKegiatanId] = useState<string>(initialKegiatanId);
  const [presensiList, setPresensiList] = useState<RekapPresensiItem[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLive, setIsLive] = useState<boolean>(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [isAdminVerified, setIsAdminVerified] = useState<boolean>(false);
  const [exportingType, setExportingType] = useState<'xlsx' | 'pdf' | null>(null);

  useEffect(() => {
    let active = true;
    async function checkAdmin() {
      try {
        const res = await fetch('/api/admin/me');
        if (res.ok) {
          const data = await res.json();
          if (active && data?.authenticated) {
            setIsAdminVerified(true);
            return;
          }
        }
      } catch {
      }
      const localAdmin = getAdminSession();
      if (
        active &&
        localAdmin &&
        (localAdmin.role === 'admin' || localAdmin.role === 'super_admin')
      ) {
        setIsAdminVerified(true);
      }
    }
    checkAdmin();
    return () => {
      active = false;
    };
  }, []);

  const fetchKegiatanList = useCallback(async () => {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('kegiatan')
          .select('id, nama_kegiatan, tanggal, jam_mulai, jam_selesai, status')
          .order('tanggal', { ascending: false });

        if (!error && data) {
          setKegiatanList(data as Kegiatan[]);
          return;
        }
      } catch (err) {
        console.warn('Gagal memuat kegiatan dari Supabase, beralih ke fallback:', err);
      }
    }
    const fallback = await fetchAllKegiatan();
    setKegiatanList(fallback);
  }, []);

  const fetchRekapData = useCallback(async () => {
    setIsLoading(true);
    try {
      if (isSupabaseConfigured()) {
        let query = supabase
          .from('presensi_kegiatan')
          .select(`
            *,
            pengurus:pengurus_osis (
              id,
              nama,
              nis,
              jabatan
            ),
            kegiatan:kegiatan (
              id,
              nama_kegiatan,
              tanggal,
              jam_mulai,
              jam_selesai,
              lokasi
            )
          `)
          .order('waktu_hadir', { ascending: false });

        if (selectedKegiatanId !== 'all') {
          query = query.eq('kegiatan_id', selectedKegiatanId);
        }

        const { data, error } = await query;
        if (!error && data) {
          setPresensiList(data as unknown as RekapPresensiItem[]);
          setLastUpdated(new Date());
          return;
        }
        if (error) {
          console.warn('Query presensi_kegiatan Supabase mengembalikan error:', error);
        }
      }

      const fallbackData = await fetchPresensiKegiatan({
        kegiatan_id: selectedKegiatanId !== 'all' ? selectedKegiatanId : undefined,
      });
      setPresensiList(fallbackData as unknown as RekapPresensiItem[]);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Error saat fetch rekap presensi:', err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedKegiatanId]);

  useEffect(() => {
    fetchKegiatanList();
  }, [fetchKegiatanList]);

  useEffect(() => {
    fetchRekapData();
  }, [fetchRekapData]);

  useEffect(() => {
    const kid = searchParams?.get('kegiatanId');
    if (kid && kid !== selectedKegiatanId) {
      setSelectedKegiatanId(kid);
    }
  }, [searchParams, selectedKegiatanId]);

  useEffect(() => {
    if (!isSupabaseConfigured() || !supabase) return;

    const channel = supabase
      .channel('admin_rekap_presensi_realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'presensi_kegiatan',
        },
        (payload) => {
          console.log('[Realtime] Data presensi baru terdeteksi:', payload);
          fetchRekapData();
          router.refresh();
        }
      )
      .subscribe((status) => {
        setIsLive(status === 'SUBSCRIBED');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchRekapData, router]);

  const filteredPresensi = useMemo(() => {
    return presensiList.filter((item) => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      const nama = item.pengurus?.nama?.toLowerCase() || '';
      const nis = item.pengurus?.nis?.toLowerCase() || '';
      const jabatan = item.pengurus?.jabatan?.toLowerCase() || '';
      const kegiatan = item.kegiatan?.nama_kegiatan?.toLowerCase() || '';
      return nama.includes(q) || nis.includes(q) || jabatan.includes(q) || kegiatan.includes(q);
    });
  }, [presensiList, searchQuery]);

  const currentKegiatan = useMemo(() => {
    return kegiatanList.find((k) => k.id === selectedKegiatanId);
  }, [kegiatanList, selectedKegiatanId]);

  const handleExportCSV = () => {
    if (filteredPresensi.length === 0) {
      alert('Tidak ada data presensi untuk diekspor.');
      return;
    }

    const headers = [
      'No',
      'Tanggal Kegiatan',
      'Nama Kegiatan',
      'NIS',
      'Nama Pengurus',
      'Jabatan',
      'Jam Hadir',
      'Status Kehadiran',
      'Akurasi Biometrik',
    ];

    const rows = filteredPresensi.map((item, idx) => {
      const tanggalKegiatan = item.kegiatan?.tanggal || '-';
      const namaKegiatan = item.kegiatan?.nama_kegiatan || '-';
      const nis = item.pengurus?.nis || '-';
      const nama = item.pengurus?.nama || '-';
      const jabatan = item.pengurus?.jabatan || '-';
      const jamHadir = new Date(item.waktu_hadir).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const status = item.status_kehadiran || 'Hadir';
      const similarity =
        item.face_similarity && item.face_similarity > 0
          ? `${Math.round(item.face_similarity * 100)}%`
          : 'Manual';

      return [
        idx + 1,
        `"${tanggalKegiatan}"`,
        `"${namaKegiatan}"`,
        `"${nis}"`,
        `"${nama}"`,
        `"${jabatan}"`,
        `"${jamHadir} WIB"`,
        `"${status}"`,
        `"${similarity}"`,
      ].join(',');
    });

    const filename = `rekap_presensi_${
      selectedKegiatanId !== 'all' && currentKegiatan
        ? currentKegiatan.nama_kegiatan.replace(/\s+/g, '_')
        : 'semua_kegiatan'
    }_${new Date().toISOString().slice(0, 10)}.csv`;

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportFormatted = async (type: 'xlsx' | 'pdf') => {
    try {
      setExportingType(type);
      if (type === 'xlsx') {
        await exportBackupExcel();
      } else {
        await exportBackupPDF();
      }
    } catch (err) {
      console.error(`Gagal ekspor ${type}:`, err);
      alert(`Gagal mengekspor laporan ${type.toUpperCase()}.`);
    } finally {
      setExportingType(null);
    }
  };

  const statSummary = useMemo(() => {
    let hadir = 0;
    let sakit = 0;
    let alpa = 0;
    for (const p of filteredPresensi) {
      const s = String(p.status_kehadiran || '').toLowerCase();
      if (s === 'hadir') hadir += 1;
      else if (s === 'sakit') sakit += 1;
      else if (s === 'alpa' || s === 'alpha') alpa += 1;
    }
    return { hadir, sakit, alpa };
  }, [filteredPresensi]);

  return (
    <div className="space-y-6">
      <div className="print:hidden flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-100 dark:bg-blue-950 px-3 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300 mb-2">
            <ClipboardList className="h-3.5 w-3.5" />
            <span>Rekap &amp; Laporan Absensi</span>
            {isLive && (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-100/70 dark:bg-emerald-950/70 px-2 py-0.5 rounded-full ml-1">
                <Radio className="h-2.5 w-2.5 animate-pulse text-emerald-500" />
                Live Realtime
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Rekap Presensi Pengurus OSIS
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Data kehadiran biometrik wajah dan presensi manual admin terintegrasi secara real-time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdminVerified && (
            <Link
              href={
                selectedKegiatanId && selectedKegiatanId !== 'all'
                  ? `/admin/presensi-manual?kegiatanId=${selectedKegiatanId}`
                  : '/admin/presensi-manual'
              }
            >
              <Button
                size="sm"
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5 shadow-sm"
              >
                <ClipboardEdit className="h-3.5 w-3.5" />
                Presensi Manual
              </Button>
            </Link>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="text-xs gap-1.5 border-slate-300 dark:border-slate-700"
          >
            <Printer className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
            Cetak
          </Button>

          <Button
            size="sm"
            disabled={exportingType !== null}
            onClick={() => handleExportFormatted('xlsx')}
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5 shadow-sm"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {exportingType === 'xlsx' ? 'Menyiapkan...' : 'Excel (.XLSX)'}
          </Button>

          <Button
            size="sm"
            disabled={exportingType !== null}
            onClick={() => handleExportFormatted('pdf')}
            className="bg-rose-600 hover:bg-rose-700 text-white text-xs gap-1.5 shadow-sm"
          >
            <FileText className="h-3.5 w-3.5" />
            {exportingType === 'pdf' ? 'Menyiapkan...' : 'PDF'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="text-xs gap-1.5 border-slate-300 dark:border-slate-700"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </Button>
        </div>
      </div>

      <div className="hidden print:block text-center border-b-2 border-slate-900 pb-4 mb-6">
        <h2 className="text-xl font-bold uppercase tracking-wider">
          ORGANISASI SISWA INTRA SEKOLAH (OSIS)
        </h2>
        <h3 className="text-base font-semibold">
          LAPORAN REKAPITULASI PRESENSI BIOMETRIK WAJAH
        </h3>
        {currentKegiatan && (
          <p className="text-xs text-slate-600 mt-1">
            Kegiatan: <strong>{currentKegiatan.nama_kegiatan}</strong> | Tanggal: {currentKegiatan.tanggal}
          </p>
        )}
      </div>

      <Card className="print:hidden border-slate-200/80 shadow-sm dark:border-slate-800">
        <CardHeader className="py-4 border-b border-slate-100 dark:border-slate-800">
          <CardTitle className="text-sm font-bold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-blue-600" />
              <span>Filter Data Presensi</span>
            </div>
            <span className="text-[11px] font-normal text-slate-400">
              Diperbarui: {lastUpdated.toLocaleTimeString('id-ID')} WIB
            </span>
          </CardTitle>
        </CardHeader>

        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Pilih Kegiatan
            </Label>
            <Select
              value={selectedKegiatanId}
              onChange={(e) => setSelectedKegiatanId(e.target.value)}
              className="text-xs h-9 bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700"
            >
              <option value="all">Semua Kegiatan</option>
              {kegiatanList.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama_kegiatan} (
                  {new Date(k.tanggal + 'T00:00:00').toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                  )
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1 sm:col-span-1 lg:col-span-2">
            <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Cari Pengurus
            </Label>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                type="text"
                placeholder="Ketik nama pengurus, NIS, atau jabatan..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 text-xs h-9 bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 print:hidden">
        <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Total Record Presensi
            </span>
            <div className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
              {filteredPresensi.length}
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {selectedKegiatanId === 'all'
                ? `${kegiatanList.length} agenda OSIS`
                : currentKegiatan?.nama_kegiatan || 'Kegiatan terpilih'}
            </p>
          </CardContent>
        </Card>

        <Card className="border-emerald-200/80 bg-emerald-50/20 dark:bg-emerald-950/20 shadow-sm">
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
              Status Hadir
            </span>
            <div className="mt-1 text-2xl font-black text-emerald-600 dark:text-emerald-400">
              {statSummary.hadir}
            </div>
            <p className="text-[10px] text-emerald-600/80 mt-0.5">Scanner AI &amp; manual</p>
          </CardContent>
        </Card>

        <Card className="border-amber-200/80 bg-amber-50/20 dark:bg-amber-950/20 shadow-sm">
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 uppercase tracking-wider">
              Status Sakit
            </span>
            <div className="mt-1 text-2xl font-black text-amber-600 dark:text-amber-400">
              {statSummary.sakit}
            </div>
            <p className="text-[10px] text-amber-600/80 mt-0.5">Tercatat berhalangan sakit</p>
          </CardContent>
        </Card>

        <Card className="border-red-200/80 bg-red-50/20 dark:bg-red-950/20 shadow-sm">
          <CardContent className="p-4">
            <span className="text-[11px] font-semibold text-red-700 dark:text-red-300 uppercase tracking-wider">
              Status Alpa
            </span>
            <div className="mt-1 text-2xl font-black text-red-600 dark:text-red-400">
              {statSummary.alpa}
            </div>
            <p className="text-[10px] text-red-600/80 mt-0.5">
              Realtime: {isLive ? 'Terhubung' : 'Siaga'}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
        <CardHeader className="py-4 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-bold">
              {selectedKegiatanId === 'all'
                ? 'Seluruh Rekapitulasi Presensi Kegiatan'
                : `Rekap Presensi: ${currentKegiatan?.nama_kegiatan || 'Kegiatan'}`}
            </CardTitle>
            <CardDescription className="text-xs">
              Menampilkan {filteredPresensi.length} data absensi yang masuk dari scanner biometrik.
            </CardDescription>
          </div>

          <Button
            variant="outline"
            size="icon"
            onClick={fetchRekapData}
            disabled={isLoading}
            className="h-8 w-8 print:hidden"
            title="Refresh tabel presensi"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-20 text-center text-slate-400">
              <RefreshCw className="h-7 w-7 animate-spin mx-auto text-blue-600 mb-2" />
              <p className="text-xs">Memuat data presensi dari Supabase...</p>
            </div>
          ) : filteredPresensi.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              <Users className="h-9 w-9 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Belum ada data presensi yang sesuai.
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                Pengurus yang berhasil dipindai oleh scanner di beranda akan langsung tampil di sini.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px] text-center">No</TableHead>
                    <TableHead className="min-w-[200px]">Tanggal &amp; Nama Kegiatan</TableHead>
                    <TableHead className="w-[120px]">NIS</TableHead>
                    <TableHead className="min-w-[160px]">Nama Pengurus</TableHead>
                    <TableHead className="min-w-[130px]">Jabatan</TableHead>
                    <TableHead className="w-[130px]">Jam Hadir</TableHead>
                    <TableHead className="w-[110px] text-center">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPresensi.map((item, index) => {
                    const statusNormalized = String(item.status_kehadiran || 'Hadir').toLowerCase();
                    const isHadir = statusNormalized === 'hadir';
                    const isSakit = statusNormalized === 'sakit';
                    const isAlpa = statusNormalized === 'alpa' || statusNormalized === 'alpha';
                    const isIzin = statusNormalized === 'izin';
                    const jamHadir = new Date(item.waktu_hadir).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    });

                    const tanggalKegiatan = item.kegiatan?.tanggal
                      ? new Date(item.kegiatan.tanggal + 'T00:00:00').toLocaleDateString('id-ID', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })
                      : '-';

                    return (
                      <TableRow
                        key={item.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-900/60 transition-colors"
                      >
                        <TableCell className="text-center font-mono text-xs text-slate-400">
                          {index + 1}
                        </TableCell>

                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-semibold text-slate-900 dark:text-white text-xs sm:text-sm leading-tight">
                              {item.kegiatan?.nama_kegiatan || 'Agenda OSIS'}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                              <Calendar className="h-3 w-3 text-slate-400" />
                              {tanggalKegiatan}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {item.pengurus?.nis || '-'}
                        </TableCell>

                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                              {item.pengurus?.nama || 'Pengurus OSIS'}
                            </span>
                            {item.face_similarity && item.face_similarity > 0 ? (
                              <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                                Akurasi: {Math.round(item.face_similarity * 100)}%
                              </span>
                            ) : (
                              <span className="text-[10px] font-medium text-blue-600 dark:text-blue-400 mt-0.5">
                                Input Manual Admin
                                {item.keterangan || item.catatan
                                  ? ` — ${item.keterangan || item.catatan}`
                                  : ''}
                              </span>
                            )}
                          </div>
                        </TableCell>

                        <TableCell className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                          {item.pengurus?.jabatan || '-'}
                        </TableCell>

                        <TableCell className="font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <Clock className="h-3 w-3 text-slate-400" />
                            <span>{jamHadir} WIB</span>
                          </div>
                        </TableCell>

                        <TableCell className="text-center">
                          {isHadir ? (
                            <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 gap-1 text-[11px] py-0.5 inline-flex items-center">
                              <CheckCircle2 className="h-3 w-3" />
                              Hadir
                            </Badge>
                          ) : isSakit ? (
                            <Badge className="bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800 gap-1 text-[11px] py-0.5 inline-flex items-center">
                              <Thermometer className="h-3 w-3" />
                              Sakit
                            </Badge>
                          ) : isAlpa ? (
                            <Badge className="bg-red-100 text-red-800 border-red-200 hover:bg-red-100 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800 gap-1 text-[11px] py-0.5 inline-flex items-center">
                              <XCircle className="h-3 w-3" />
                              Alpa
                            </Badge>
                          ) : isIzin ? (
                            <Badge className="bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800 text-[11px] py-0.5">
                              Izin
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-xs py-0.5">
                              {item.status_kehadiran}
                            </Badge>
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
    </div>
  );
}

export default function AdminRekapPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center text-slate-400">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto text-blue-600 mb-2" />
          <p className="text-xs">Memuat rekapitulasi kehadiran pengurus...</p>
        </div>
      }
    >
      <AdminRekapContent />
    </Suspense>
  );
}