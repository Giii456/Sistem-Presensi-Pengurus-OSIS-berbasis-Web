'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import {
  fetchAllKegiatan,
  isSupabaseConfigured,
} from '@/lib/dataStore';
import {
  fetchPengurusWithKegiatanStatus,
  ManualPresensiEntry,
  ManualStatusKehadiran,
  PengurusPresensiStatusRow,
  saveManualPresensiBatch,
} from '@/lib/manualPresensiUtils';
import { Kegiatan } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  ClipboardCheck,
  Search,
  RefreshCw,
  CheckCircle2,
  Thermometer,
  XCircle,
  AlertCircle,
  Calendar,
  Clock,
  MapPin,
  Users,
  UserX,
  Save,
  ClipboardList,
  Radio,
  ScanFace,
} from 'lucide-react';

const STATUS_ACTIONS: {
  value: ManualStatusKehadiran;
  label: string;
  activeClass: string;
  idleClass: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    value: 'Hadir',
    label: 'Hadir',
    activeClass:
      'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 shadow-sm',
    idleClass:
      'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-emerald-950/40',
    icon: CheckCircle2,
  },
  {
    value: 'Sakit',
    label: 'Sakit',
    activeClass:
      'bg-amber-500 text-white border-amber-500 hover:bg-amber-600 shadow-sm',
    idleClass:
      'border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-amber-950/40',
    icon: Thermometer,
  },
  {
    value: 'Alpa',
    label: 'Alpa',
    activeClass:
      'bg-red-600 text-white border-red-600 hover:bg-red-700 shadow-sm',
    idleClass:
      'border-slate-200 bg-white text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-red-950/40',
    icon: XCircle,
  },
];

function renderStatusBadge(status: string) {
  const normalized = String(status || '').toLowerCase();
  if (normalized === 'hadir') {
    return (
      <Badge className="border border-emerald-200 bg-emerald-100 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 gap-1 text-[11px]">
        <CheckCircle2 className="h-3 w-3" />
        Hadir
      </Badge>
    );
  }
  if (normalized === 'sakit') {
    return (
      <Badge className="border border-amber-200 bg-amber-100 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300 gap-1 text-[11px]">
        <Thermometer className="h-3 w-3" />
        Sakit
      </Badge>
    );
  }
  if (normalized === 'alpa' || normalized === 'alpha') {
    return (
      <Badge className="border border-red-200 bg-red-100 text-red-800 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300 gap-1 text-[11px]">
        <XCircle className="h-3 w-3" />
        Alpa
      </Badge>
    );
  }
  if (normalized === 'izin') {
    return (
      <Badge className="border border-blue-200 bg-blue-100 text-blue-800 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300 text-[11px]">
        Izin
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 text-[11px]"
    >
      Belum Absen
    </Badge>
  );
}

export default function PresensiManualClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryKegiatanId = searchParams?.get('kegiatanId') || '';

  const [kegiatanList, setKegiatanList] = useState<Kegiatan[]>([]);
  const [selectedKegiatanId, setSelectedKegiatanId] = useState<string>('');
  const [rows, setRows] = useState<PengurusPresensiStatusRow[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [isLoadingKegiatan, setIsLoadingKegiatan] = useState<boolean>(true);
  const [isLoadingRows, setIsLoadingRows] = useState<boolean>(false);
  const [savingRowIds, setSavingRowIds] = useState<Record<string, boolean>>({});
  const [isBulkSaving, setIsBulkSaving] = useState<boolean>(false);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadKegiatan = useCallback(async () => {
    setIsLoadingKegiatan(true);
    try {
      let list: Kegiatan[] = [];
      if (isSupabaseConfigured()) {
        const { data, error } = await supabase
          .from('kegiatan')
          .select('*')
          .order('tanggal', { ascending: false })
          .order('jam_mulai', { ascending: true });

        if (!error && data) {
          list = data as Kegiatan[];
        }
      }

      if (list.length === 0) {
        list = await fetchAllKegiatan();
      }

      setKegiatanList(list);

      setSelectedKegiatanId((prev) => {
        if (prev && list.some((k) => k.id === prev)) return prev;
        if (
          queryKegiatanId &&
          queryKegiatanId !== 'all' &&
          list.some((k) => k.id === queryKegiatanId)
        ) {
          return queryKegiatanId;
        }
        const active = list.find(
          (k) => k.status === 'Berlangsung' || k.status === 'aktif'
        );
        return active?.id || list[0]?.id || '';
      });
    } catch (err) {
      console.error('Gagal memuat daftar kegiatan:', err);
      setToast({
        type: 'error',
        message: 'Gagal memuat daftar kegiatan dari database.',
      });
    } finally {
      setIsLoadingKegiatan(false);
    }
  }, [queryKegiatanId]);

  const loadRows = useCallback(async (kegiatanId: string) => {
    setIsLoadingRows(true);
    try {
      const data = await fetchPengurusWithKegiatanStatus(kegiatanId, {
        includeInactive: true,
      });
      setRows(data);
      setNotes((prev) => {
        const next: Record<string, string> = {};
        for (const row of data) {
          next[row.pengurus.id] = row.catatan ?? prev[row.pengurus.id] ?? '';
        }
        return next;
      });
      setLastSyncedAt(new Date());
    } catch (err) {
      console.error('Gagal memuat daftar pengurus:', err);
      setToast({
        type: 'error',
        message: 'Gagal memuat data pengurus dari tabel pengurus_osis.',
      });
    } finally {
      setIsLoadingRows(false);
    }
  }, []);

  useEffect(() => {
    loadKegiatan();
  }, [loadKegiatan]);

  useEffect(() => {
    loadRows(selectedKegiatanId);
  }, [selectedKegiatanId, loadRows]);

  const handleRefreshAll = useCallback(async () => {
    await loadKegiatan();
    await loadRows(selectedKegiatanId);
    router.refresh();
  }, [loadKegiatan, loadRows, selectedKegiatanId, router]);

  useEffect(() => {
    const handleSyncEvent = () => {
      loadRows(selectedKegiatanId);
    };

    window.addEventListener('pengurus_biometrics_updated', handleSyncEvent);
    window.addEventListener('focus', handleSyncEvent);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('pengurus_biometrics_channel');
        bc.onmessage = () => {
          loadRows(selectedKegiatanId);
        };
      } catch {
        bc = null;
      }
    }

    return () => {
      window.removeEventListener('pengurus_biometrics_updated', handleSyncEvent);
      window.removeEventListener('focus', handleSyncEvent);
      if (bc) {
        bc.close();
      }
    };
  }, [selectedKegiatanId, loadRows]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const channel = supabase
      .channel('admin_presensi_manual_realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'pengurus_osis' },
        () => {
          loadRows(selectedKegiatanId);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'presensi_kegiatan' },
        () => {
          loadRows(selectedKegiatanId);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kegiatan' },
        () => {
          loadKegiatan();
        }
      )
      .subscribe((status) => {
        setIsRealtimeConnected(status === 'SUBSCRIBED');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedKegiatanId, loadRows, loadKegiatan]);

  const currentKegiatan = useMemo(() => {
    return kegiatanList.find((k) => k.id === selectedKegiatanId) || null;
  }, [kegiatanList, selectedKegiatanId]);

  const handleQuickStatus = async (
    row: PengurusPresensiStatusRow,
    status: ManualStatusKehadiran
  ) => {
    if (!selectedKegiatanId) {
      setToast({
        type: 'error',
        message: 'Silakan pilih kegiatan terlebih dahulu sebelum mencatat presensi.',
      });
      return;
    }

    const pengurusId = row.pengurus.id;
    const catatan = (notes[pengurusId] ?? '').trim();

    setSavingRowIds((prev) => ({ ...prev, [pengurusId]: true }));
    try {
      await saveManualPresensiBatch([
        {
          kegiatan_id: selectedKegiatanId,
          pengurus_id: pengurusId,
          status_kehadiran: status,
          catatan: catatan || null,
        },
      ]);

      setRows((prev) =>
        prev.map((item) =>
          item.pengurus.id === pengurusId
            ? {
                ...item,
                currentStatus: status,
                catatan: catatan || null,
                waktuHadir: new Date().toISOString(),
                faceSimilarity: null,
              }
            : item
        )
      );

      setToast({
        type: 'success',
        message: `Presensi "${row.pengurus.nama}" tersimpan sebagai ${status} dan langsung masuk ke Rekap Absensi.`,
      });
      router.refresh();
    } catch (err: unknown) {
      setToast({
        type: 'error',
        message:
          err instanceof Error
            ? `Gagal menyimpan presensi ${row.pengurus.nama}: ${err.message}`
            : `Gagal menyimpan presensi ${row.pengurus.nama}.`,
      });
    } finally {
      setSavingRowIds((prev) => ({ ...prev, [pengurusId]: false }));
    }
  };

  const handleSaveNoteOnly = async (row: PengurusPresensiStatusRow) => {
    if (!selectedKegiatanId) return;

    const currentStatus = row.currentStatus;
    if (
      currentStatus !== 'Hadir' &&
      currentStatus !== 'Sakit' &&
      currentStatus !== 'Alpa'
    ) {
      return;
    }

    const pengurusId = row.pengurus.id;
    const nextNote = (notes[pengurusId] ?? '').trim();
    const savedNote = (row.catatan ?? '').trim();
    if (nextNote === savedNote) return;

    setSavingRowIds((prev) => ({ ...prev, [pengurusId]: true }));
    try {
      await saveManualPresensiBatch([
        {
          kegiatan_id: selectedKegiatanId,
          pengurus_id: pengurusId,
          status_kehadiran: currentStatus,
          catatan: nextNote || null,
        },
      ]);

      setRows((prev) =>
        prev.map((item) =>
          item.pengurus.id === pengurusId
            ? { ...item, catatan: nextNote || null }
            : item
        )
      );

      setToast({
        type: 'success',
        message: `Keterangan untuk "${row.pengurus.nama}" berhasil diperbarui.`,
      });
      router.refresh();
    } catch (err: unknown) {
      setToast({
        type: 'error',
        message:
          err instanceof Error
            ? `Gagal memperbarui keterangan: ${err.message}`
            : 'Gagal memperbarui keterangan.',
      });
    } finally {
      setSavingRowIds((prev) => ({ ...prev, [pengurusId]: false }));
    }
  };

  const handleMarkUnattendedAsAlpa = async () => {
    if (!selectedKegiatanId) return;
    const unattended = rows.filter(
      (r) => String(r.currentStatus).toLowerCase() === 'belum absen'
    );
    if (unattended.length === 0) return;

    const confirmed = window.confirm(
      `Tandai ${unattended.length} pengurus yang berstatus "Belum Absen" sebagai Alpa untuk kegiatan "${
        currentKegiatan?.nama_kegiatan || 'terpilih'
      }"?`
    );
    if (!confirmed) return;

    setIsBulkSaving(true);
    try {
      const entries: ManualPresensiEntry[] = unattended.map((r) => ({
        kegiatan_id: selectedKegiatanId,
        pengurus_id: r.pengurus.id,
        status_kehadiran: 'Alpa',
        catatan:
          (notes[r.pengurus.id] ?? '').trim() ||
          'Tidak hadir (ditandai manual admin)',
      }));

      const result = await saveManualPresensiBatch(entries);
      await loadRows(selectedKegiatanId);
      router.refresh();
      setToast({
        type: 'success',
        message: `${result.savedCount} pengurus berhasil ditandai sebagai Alpa dan tersinkronisasi ke Rekap.`,
      });
    } catch (err: unknown) {
      setToast({
        type: 'error',
        message:
          err instanceof Error
            ? `Gagal menyimpan massal: ${err.message}`
            : 'Gagal menandai pengurus sebagai Alpa.',
      });
    } finally {
      setIsBulkSaving(false);
    }
  };

  const filteredRows = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return rows.filter((row) => {
      const matchSearch =
        !q ||
        row.pengurus.nama.toLowerCase().includes(q) ||
        row.pengurus.nis.toLowerCase().includes(q) ||
        row.pengurus.jabatan.toLowerCase().includes(q);

      if (!matchSearch) return false;

      if (statusFilter === 'all') return true;
      const st = String(row.currentStatus || 'Belum Absen').toLowerCase();
      if (statusFilter === 'alpa') return st === 'alpa' || st === 'alpha';
      return st === statusFilter.toLowerCase();
    });
  }, [rows, searchQuery, statusFilter]);

  const summary = useMemo(() => {
    let hadir = 0;
    let sakit = 0;
    let alpa = 0;
    let belum = 0;

    for (const r of rows) {
      const st = String(r.currentStatus || 'Belum Absen').toLowerCase();
      if (st === 'hadir') hadir += 1;
      else if (st === 'sakit') sakit += 1;
      else if (st === 'alpa' || st === 'alpha') alpa += 1;
      else if (st === 'belum absen') belum += 1;
    }

    return { total: rows.length, hadir, sakit, alpa, belum };
  }, [rows]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-100 dark:bg-blue-950 px-3 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300 mb-2">
            <ClipboardCheck className="h-3.5 w-3.5" />
            <span>Presensi Manual Terintegrasi</span>
            {isRealtimeConnected && (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-100/70 dark:bg-emerald-950/70 px-2 py-0.5 rounded-full ml-1">
                <Radio className="h-2.5 w-2.5 animate-pulse text-emerald-500" />
                Auto-Sync
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Presensi Manual Pengurus OSIS
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Catat kehadiran <strong>Hadir</strong>, <strong>Sakit</strong>, atau{' '}
            <strong>Alpa</strong> secara manual untuk seluruh pengurus (termasuk anggota yang belum scan wajah).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRefreshAll}
            disabled={isLoadingRows || isLoadingKegiatan}
            className="text-xs gap-1.5"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                isLoadingRows || isLoadingKegiatan ? 'animate-spin' : ''
              }`}
            />
            Refresh Data
          </Button>

          <Link
            href={
              selectedKegiatanId
                ? `/admin/rekap?kegiatanId=${selectedKegiatanId}`
                : '/admin/rekap'
            }
          >
            <Button
              size="sm"
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5 shadow-sm"
            >
              <ClipboardList className="h-3.5 w-3.5" />
              Lihat Rekap &amp; Laporan
            </Button>
          </Link>
        </div>
      </div>

      {toast && (
        <Alert
          variant={toast.type === 'success' ? 'success' : 'destructive'}
          className="animate-in fade-in"
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          <AlertTitle>{toast.type === 'success' ? 'Berhasil' : 'Perhatian'}</AlertTitle>
          <AlertDescription className="text-xs">{toast.message}</AlertDescription>
        </Alert>
      )}

      <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
        <CardHeader className="py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle className="text-sm font-bold">
                Pilih Agenda Kegiatan &amp; Pencarian Pengurus
              </CardTitle>
              <CardDescription className="text-xs">
                Seluruh data pengurus diambil langsung dari tabel pengurus_osis secara real-time.
              </CardDescription>
            </div>
            {lastSyncedAt && (
              <span className="text-[11px] text-slate-400 font-mono">
                Sinkron: {lastSyncedAt.toLocaleTimeString('id-ID')} WIB
              </span>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="space-y-1.5 md:col-span-5">
              <Label
                htmlFor="pilih-kegiatan"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Pilih Kegiatan
              </Label>
              <Select
                id="pilih-kegiatan"
                value={selectedKegiatanId}
                onChange={(e) => setSelectedKegiatanId(e.target.value)}
                disabled={isLoadingKegiatan || isBulkSaving}
                className="h-9 text-xs bg-white dark:bg-slate-900"
              >
                {kegiatanList.length === 0 ? (
                  <option value="">Belum ada agenda kegiatan</option>
                ) : (
                  kegiatanList.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama_kegiatan} ({k.tanggal}) — {k.status}
                    </option>
                  ))
                )}
              </Select>
            </div>

            <div className="space-y-1.5 md:col-span-5">
              <Label
                htmlFor="cari-pengurus"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Cari Pengurus (Nama / NIS / Jabatan)
              </Label>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  id="cari-pengurus"
                  type="text"
                  placeholder="Ketik nama lengkap, NIS, atau jabatan..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 pl-9 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label
                htmlFor="filter-status"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Filter Status
              </Label>
              <Select
                id="filter-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 text-xs bg-white dark:bg-slate-900"
              >
                <option value="all">Semua ({summary.total})</option>
                <option value="belum absen">Belum Absen ({summary.belum})</option>
                <option value="hadir">Hadir ({summary.hadir})</option>
                <option value="sakit">Sakit ({summary.sakit})</option>
                <option value="alpa">Alpa ({summary.alpa})</option>
              </Select>
            </div>
          </div>

          {currentKegiatan && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200/70 bg-blue-50/50 px-4 py-2.5 text-xs dark:border-blue-900/50 dark:bg-blue-950/20">
              <div className="flex flex-wrap items-center gap-4 text-slate-700 dark:text-slate-300">
                <span className="font-bold text-blue-900 dark:text-blue-200">
                  {currentKegiatan.nama_kegiatan}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-blue-600" />
                  {new Date(
                    currentKegiatan.tanggal + 'T00:00:00'
                  ).toLocaleDateString('id-ID', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
                <span className="inline-flex items-center gap-1 font-mono">
                  <Clock className="h-3.5 w-3.5 text-blue-600" />
                  {currentKegiatan.jam_mulai.slice(0, 5)} -{' '}
                  {currentKegiatan.jam_selesai.slice(0, 5)} WIB
                </span>
                {currentKegiatan.lokasi && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-blue-600" />
                    {currentKegiatan.lokasi}
                  </span>
                )}
              </div>

              <Badge
                variant="outline"
                className="border-blue-300 text-blue-700 dark:border-blue-800 dark:text-blue-300 text-[11px]"
              >
                {currentKegiatan.status}
              </Badge>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
          <CardContent className="p-3.5">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">
              Total Pengurus
            </span>
            <div className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
              {summary.total}
            </div>
          </CardContent>
        </Card>

        <Card className="border-emerald-200/80 bg-emerald-50/20 dark:bg-emerald-950/20 shadow-sm">
          <CardContent className="p-3.5">
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 uppercase">
              Hadir
            </span>
            <div className="mt-1 text-2xl font-black text-emerald-600 dark:text-emerald-400">
              {summary.hadir}
            </div>
          </CardContent>
        </Card>

        <Card className="border-amber-200/80 bg-amber-50/20 dark:bg-amber-950/20 shadow-sm">
          <CardContent className="p-3.5">
            <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 uppercase">
              Sakit
            </span>
            <div className="mt-1 text-2xl font-black text-amber-600 dark:text-amber-400">
              {summary.sakit}
            </div>
          </CardContent>
        </Card>

        <Card className="border-red-200/80 bg-red-50/20 dark:bg-red-950/20 shadow-sm">
          <CardContent className="p-3.5">
            <span className="text-[11px] font-semibold text-red-700 dark:text-red-300 uppercase">
              Alpa
            </span>
            <div className="mt-1 text-2xl font-black text-red-600 dark:text-red-400">
              {summary.alpa}
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-2 sm:col-span-1 border-slate-200/80 bg-slate-50/50 dark:bg-slate-900/50 shadow-sm">
          <CardContent className="p-3.5">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">
              Belum Absen
            </span>
            <div className="mt-1 text-2xl font-black text-slate-700 dark:text-slate-200">
              {summary.belum}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
        <CardHeader className="py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="text-base font-bold">
              Daftar Seluruh Pengurus OSIS
            </CardTitle>
            <CardDescription className="text-xs">
              Menampilkan {filteredRows.length} dari {rows.length} pengurus. Klik tombol Hadir, Sakit, atau Alpa untuk langsung menyimpan via upsert ke Supabase.
            </CardDescription>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={
              !selectedKegiatanId ||
              isLoadingRows ||
              isBulkSaving ||
              summary.belum === 0
            }
            onClick={handleMarkUnattendedAsAlpa}
            className="text-xs gap-1.5 border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40 shrink-0"
          >
            {isBulkSaving ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <UserX className="h-3.5 w-3.5" />
            )}
            Tandai Belum Absen sebagai Alpa ({summary.belum})
          </Button>
        </CardHeader>

        <CardContent className="p-0">
          {!selectedKegiatanId && !isLoadingKegiatan ? (
            <div className="py-16 text-center text-slate-400 px-4">
              <Calendar className="h-10 w-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Belum ada kegiatan yang tersedia
              </p>
              <p className="text-xs text-slate-400 mt-1 mb-4">
                Buat jadwal kegiatan terlebih dahulu di menu Kelola Kegiatan OSIS sebelum mencatat presensi manual.
              </p>
              <Link href="/admin/kegiatan">
                <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white text-xs">
                  Buka Kelola Kegiatan
                </Button>
              </Link>
            </div>
          ) : isLoadingRows ? (
            <div className="py-20 text-center text-slate-400">
              <RefreshCw className="h-7 w-7 animate-spin mx-auto text-blue-600 mb-2" />
              <p className="text-xs">Memuat data pengurus &amp; status presensi...</p>
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="py-16 text-center text-slate-400 px-4">
              <Users className="h-10 w-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Tidak ada pengurus yang cocok
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Coba ubah kata kunci pencarian atau tambahkan pengurus di menu Kelola Pengurus &amp; Wajah.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px] text-center">No</TableHead>
                    <TableHead className="w-[120px]">NIS</TableHead>
                    <TableHead className="min-w-[190px]">Nama Lengkap</TableHead>
                    <TableHead className="min-w-[160px]">Jabatan</TableHead>
                    <TableHead className="w-[140px] text-center">
                      Status Saat Ini
                    </TableHead>
                    <TableHead className="min-w-[235px]">
                      Pilih Status (Simpan Cepat)
                    </TableHead>
                    <TableHead className="min-w-[210px]">
                      Keterangan (Opsional)
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRows.map((row, index) => {
                    const p = row.pengurus;
                    const isSavingRow = Boolean(savingRowIds[p.id]);
                    const hasFace =
                      Array.isArray(p.face_descriptor) &&
                      p.face_descriptor.length === 128;
                    const isAktif = p.status_aktif !== false;
                    const noteValue = notes[p.id] ?? '';
                    const isNoteDirty =
                      noteValue.trim() !== (row.catatan ?? '').trim();
                    const hasSavedStatus =
                      row.currentStatus === 'Hadir' ||
                      row.currentStatus === 'Sakit' ||
                      row.currentStatus === 'Alpa';

                    return (
                      <TableRow
                        key={p.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-900/60"
                      >
                        <TableCell className="text-center font-mono text-xs text-slate-400">
                          {index + 1}
                        </TableCell>

                        <TableCell className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {p.nis}
                        </TableCell>

                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <span className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                              {p.nama}
                            </span>
                            <div className="flex flex-wrap items-center gap-1">
                              {!hasFace && (
                                <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                  <ScanFace className="h-2.5 w-2.5 text-amber-500" />
                                  Belum Scan Wajah
                                </span>
                              )}
                              {!isAktif && (
                                <span className="inline-flex items-center rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                                  Nonaktif
                                </span>
                              )}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="text-xs text-slate-600 dark:text-slate-300">
                          {p.jabatan}
                        </TableCell>

                        <TableCell className="text-center">
                          <div className="flex flex-col items-center gap-1">
                            {renderStatusBadge(row.currentStatus)}
                            {row.waktuHadir && (
                              <span className="text-[10px] font-mono text-slate-400">
                                {new Date(row.waktuHadir).toLocaleTimeString(
                                  'id-ID',
                                  { hour: '2-digit', minute: '2-digit' }
                                )}{' '}
                                WIB
                              </span>
                            )}
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            {STATUS_ACTIONS.map((opt) => {
                              const Icon = opt.icon;
                              const isSelected =
                                String(row.currentStatus).toLowerCase() ===
                                opt.value.toLowerCase();

                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  disabled={isSavingRow || isBulkSaving}
                                  onClick={() => handleQuickStatus(row, opt.value)}
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all disabled:opacity-50 ${
                                    isSelected ? opt.activeClass : opt.idleClass
                                  }`}
                                >
                                  <Icon className="h-3.5 w-3.5" />
                                  <span>{opt.label}</span>
                                </button>
                              );
                            })}
                            {isSavingRow && (
                              <RefreshCw className="h-3.5 w-3.5 animate-spin text-blue-600 shrink-0 ml-1" />
                            )}
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <Input
                              type="text"
                              placeholder="Keterangan opsional..."
                              value={noteValue}
                              disabled={isSavingRow || isBulkSaving}
                              onChange={(e) =>
                                setNotes((prev) => ({
                                  ...prev,
                                  [p.id]: e.target.value,
                                }))
                              }
                              onBlur={() => handleSaveNoteOnly(row)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveNoteOnly(row);
                                }
                              }}
                              className="h-8 text-xs"
                            />
                            {isNoteDirty && hasSavedStatus && (
                              <Button
                                type="button"
                                size="icon"
                                variant="outline"
                                disabled={isSavingRow}
                                onClick={() => handleSaveNoteOnly(row)}
                                className="h-8 w-8 shrink-0 border-blue-300 text-blue-600 hover:bg-blue-50"
                                title="Simpan keterangan"
                              >
                                <Save className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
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
