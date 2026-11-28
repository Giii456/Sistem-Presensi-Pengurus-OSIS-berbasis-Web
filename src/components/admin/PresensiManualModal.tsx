'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardEdit,
  AlertCircle,
  RefreshCw,
  Search,
  UserX,
  Save,
  Thermometer,
  XCircle,
} from 'lucide-react';
import { Kegiatan } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  fetchPengurusWithKegiatanStatus,
  ManualPresensiEntry,
  ManualStatusKehadiran,
  PengurusPresensiStatusRow,
  saveManualPresensiBatch,
} from '@/lib/manualPresensiUtils';

interface PresensiManualModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kegiatanList: Kegiatan[];
  initialKegiatanId?: string;
  onSaved?: () => void | Promise<void>;
}

interface DraftRowState {
  status: ManualStatusKehadiran | 'Belum Absen' | string;
  catatan: string;
  dirty: boolean;
}

const STATUS_OPTIONS: {
  value: ManualStatusKehadiran;
  label: string;
  activeClass: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    value: 'Hadir',
    label: 'Hadir',
    activeClass: 'bg-emerald-600 text-white border-emerald-600 shadow-sm',
    icon: CheckCircle2,
  },
  {
    value: 'Sakit',
    label: 'Sakit',
    activeClass: 'bg-amber-500 text-white border-amber-500 shadow-sm',
    icon: Thermometer,
  },
  {
    value: 'Alpa',
    label: 'Alpa',
    activeClass: 'bg-red-600 text-white border-red-600 shadow-sm',
    icon: XCircle,
  },
];

function renderStatusBadge(status: string) {
  const normalized = status.toLowerCase();
  if (normalized === 'hadir') {
    return (
      <Badge className="border border-emerald-200 bg-emerald-100 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
        Hadir
      </Badge>
    );
  }
  if (normalized === 'sakit') {
    return (
      <Badge className="border border-amber-200 bg-amber-100 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
        Sakit
      </Badge>
    );
  }
  if (normalized === 'alpa' || normalized === 'alpha') {
    return (
      <Badge className="border border-red-200 bg-red-100 text-red-800 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300">
        Alpa
      </Badge>
    );
  }
  if (normalized === 'izin') {
    return (
      <Badge className="border border-blue-200 bg-blue-100 text-blue-800 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
        Izin
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
    >
      Belum Absen
    </Badge>
  );
}

export default function PresensiManualModal({
  open,
  onOpenChange,
  kegiatanList,
  initialKegiatanId,
  onSaved,
}: PresensiManualModalProps) {
  const defaultKegiatanId = useMemo(() => {
    if (initialKegiatanId && initialKegiatanId !== 'all') {
      return initialKegiatanId;
    }
    const active = kegiatanList.find(
      (k) => k.status === 'Berlangsung' || k.status === 'aktif'
    );
    return active?.id || kegiatanList[0]?.id || '';
  }, [initialKegiatanId, kegiatanList]);

  const [selectedKegiatanId, setSelectedKegiatanId] = useState<string>(defaultKegiatanId);
  const [rows, setRows] = useState<PengurusPresensiStatusRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, DraftRowState>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoadingRows, setIsLoadingRows] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedKegiatanId(defaultKegiatanId);
      setFeedback(null);
    }
  }, [open, defaultKegiatanId]);

  const loadRows = useCallback(async (kegiatanId: string) => {
    if (!kegiatanId) {
      setRows([]);
      setDrafts({});
      return;
    }

    setIsLoadingRows(true);
    setFeedback(null);
    try {
      const data = await fetchPengurusWithKegiatanStatus(kegiatanId);
      setRows(data);

      const initialDrafts: Record<string, DraftRowState> = {};
      for (const row of data) {
        initialDrafts[row.pengurus.id] = {
          status: row.currentStatus,
          catatan: row.catatan || '',
          dirty: false,
        };
      }
      setDrafts(initialDrafts);
    } catch (err) {
      console.error('Gagal memuat daftar pengurus untuk presensi manual:', err);
      setFeedback({
        type: 'error',
        text: 'Gagal memuat data pengurus dan status kehadiran.',
      });
    } finally {
      setIsLoadingRows(false);
    }
  }, []);

  useEffect(() => {
    if (open && selectedKegiatanId) {
      loadRows(selectedKegiatanId);
    }
  }, [open, selectedKegiatanId, loadRows]);

  const handleStatusChange = (
    pengurusId: string,
    newStatus: ManualStatusKehadiran
  ) => {
    setDrafts((prev) => {
      const current = prev[pengurusId] || {
        status: 'Belum Absen',
        catatan: '',
        dirty: false,
      };
      return {
        ...prev,
        [pengurusId]: {
          ...current,
          status: newStatus,
          dirty: true,
        },
      };
    });
  };

  const handleNoteChange = (pengurusId: string, catatan: string) => {
    setDrafts((prev) => {
      const current = prev[pengurusId] || {
        status: 'Belum Absen',
        catatan: '',
        dirty: false,
      };
      return {
        ...prev,
        [pengurusId]: {
          ...current,
          catatan,
          dirty: current.status !== 'Belum Absen' ? true : current.dirty,
        },
      };
    });
  };

  const handleMarkUnattendedAsAlpa = () => {
    setDrafts((prev) => {
      const next = { ...prev };
      let updatedCount = 0;
      for (const row of rows) {
        const pid = row.pengurus.id;
        const current = next[pid];
        if (!current || current.status === 'Belum Absen') {
          next[pid] = {
            status: 'Alpa',
            catatan: current?.catatan || 'Tidak hadir (ditandai otomatis)',
            dirty: true,
          };
          updatedCount += 1;
        }
      }
      if (updatedCount > 0) {
        setFeedback({
          type: 'success',
          text: `${updatedCount} pengurus berstatus "Belum Absen" ditandai sebagai Alpa. Klik "Simpan Perubahan" untuk menyimpan ke database.`,
        });
      }
      return next;
    });
  };

  const filteredRows = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.pengurus.nama.toLowerCase().includes(q) ||
        r.pengurus.nis.toLowerCase().includes(q) ||
        r.pengurus.jabatan.toLowerCase().includes(q)
    );
  }, [rows, searchQuery]);

  const dirtyEntries = useMemo<ManualPresensiEntry[]>(() => {
    if (!selectedKegiatanId) return [];
    const list: ManualPresensiEntry[] = [];
    for (const row of rows) {
      const draft = drafts[row.pengurus.id];
      if (!draft || !draft.dirty) continue;
      if (
        draft.status === 'Hadir' ||
        draft.status === 'Sakit' ||
        draft.status === 'Alpa'
      ) {
        list.push({
          kegiatan_id: selectedKegiatanId,
          pengurus_id: row.pengurus.id,
          status_kehadiran: draft.status,
          catatan: draft.catatan,
        });
      }
    }
    return list;
  }, [rows, drafts, selectedKegiatanId]);

  const summaryCounts = useMemo(() => {
    let hadir = 0;
    let sakit = 0;
    let alpa = 0;
    let belum = 0;
    for (const row of rows) {
      const status = String(
        drafts[row.pengurus.id]?.status || row.currentStatus || 'Belum Absen'
      ).toLowerCase();
      if (status === 'hadir') hadir += 1;
      else if (status === 'sakit') sakit += 1;
      else if (status === 'alpa' || status === 'alpha') alpa += 1;
      else if (status === 'belum absen') belum += 1;
    }
    return { hadir, sakit, alpa, belum };
  }, [rows, drafts]);

  const handleSaveAll = async () => {
    if (!selectedKegiatanId || dirtyEntries.length === 0 || isSaving) return;

    setIsSaving(true);
    setFeedback(null);
    try {
      const result = await saveManualPresensiBatch(dirtyEntries);
      await loadRows(selectedKegiatanId);
      await onSaved?.();
      setFeedback({
        type: 'success',
        text: `Berhasil menyimpan ${result.savedCount} perubahan presensi manual ke database.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? `Gagal menyimpan presensi manual: ${err.message}`
            : 'Gagal menyimpan presensi manual.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isSaving && onOpenChange(next)}>
      <DialogContent className="flex max-h-[92vh] max-w-5xl flex-col overflow-hidden p-0">
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <DialogHeader className="mb-0">
            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
              <ClipboardEdit className="h-5 w-5 text-blue-600" />
              Presensi Manual Administrator
            </DialogTitle>
            <DialogDescription>
              Catat atau perbarui status kehadiran pengurus (Hadir, Sakit, Alpa) secara manual
              tanpa membuat data duplikat.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="space-y-1 sm:col-span-6">
              <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Pilih Kegiatan OSIS
              </Label>
              <Select
                value={selectedKegiatanId}
                onChange={(e) => setSelectedKegiatanId(e.target.value)}
                disabled={isSaving}
                className="h-9 bg-white text-xs dark:bg-slate-900"
              >
                {kegiatanList.length === 0 ? (
                  <option value="">Belum ada jadwal kegiatan</option>
                ) : (
                  kegiatanList.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama_kegiatan} ({k.tanggal}) — {k.status}
                    </option>
                  ))
                )}
              </Select>
            </div>

            <div className="space-y-1 sm:col-span-6">
              <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Cari Pengurus
              </Label>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  type="text"
                  placeholder="Cari nama, NIS, atau jabatan..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 pl-9 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Ringkasan ({rows.length} Pengurus):
              </span>
              <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                Hadir: {summaryCounts.hadir}
              </span>
              <span className="rounded-md bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                Sakit: {summaryCounts.sakit}
              </span>
              <span className="rounded-md bg-red-100 px-2 py-0.5 font-semibold text-red-800 dark:bg-red-950/60 dark:text-red-300">
                Alpa: {summaryCounts.alpa}
              </span>
              <span className="rounded-md bg-slate-200 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                Belum Absen: {summaryCounts.belum}
              </span>
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isLoadingRows || isSaving || summaryCounts.belum === 0}
              onClick={handleMarkUnattendedAsAlpa}
              className="h-8 gap-1.5 border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/50"
            >
              <UserX className="h-3.5 w-3.5" />
              Tandai Belum Absen sebagai Alpa ({summaryCounts.belum})
            </Button>
          </div>

          {feedback && (
            <div
              className={`flex items-start gap-2 rounded-lg border p-3 text-xs ${
                feedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {isLoadingRows ? (
            <div className="py-12 text-center text-slate-400">
              <RefreshCw className="mx-auto mb-2 h-6 w-6 animate-spin text-blue-600" />
              <p className="text-xs">Memuat daftar pengurus &amp; status presensi...</p>
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-xs text-slate-500 dark:border-slate-700">
              Tidak ada data pengurus yang sesuai untuk kegiatan ini.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {filteredRows.map((row) => {
                const draft = drafts[row.pengurus.id] || {
                  status: row.currentStatus,
                  catatan: '',
                  dirty: false,
                };

                return (
                  <div
                    key={row.pengurus.id}
                    className={`flex flex-col gap-3 p-3.5 transition-colors lg:flex-row lg:items-center lg:justify-between ${
                      draft.dirty
                        ? 'bg-blue-50/40 dark:bg-blue-950/15'
                        : 'bg-white dark:bg-slate-900'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {row.pengurus.nama}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {row.pengurus.nis}
                        </span>
                        {renderStatusBadge(draft.status)}
                        {draft.dirty && (
                          <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                            • Belum disimpan
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {row.pengurus.jabatan}
                      </p>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
                        {STATUS_OPTIONS.map((opt) => {
                          const Icon = opt.icon;
                          const isSelected =
                            String(draft.status).toLowerCase() ===
                            opt.value.toLowerCase();

                          return (
                            <button
                              key={opt.value}
                              type="button"
                              disabled={isSaving}
                              onClick={() =>
                                handleStatusChange(row.pengurus.id, opt.value)
                              }
                              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-all ${
                                isSelected
                                  ? opt.activeClass
                                  : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700'
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      <Input
                        type="text"
                        placeholder="Catatan / keterangan (opsional)..."
                        value={draft.catatan}
                        disabled={isSaving}
                        onChange={(e) =>
                          handleNoteChange(row.pengurus.id, e.target.value)
                        }
                        className="h-8 w-full text-xs sm:w-56"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-slate-200 bg-slate-50/70 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-900/80">
          <DialogFooter className="mt-0 flex-row items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {dirtyEntries.length > 0
                ? `${dirtyEntries.length} perubahan siap disimpan`
                : 'Pilih status Hadir / Sakit / Alpa untuk mencatat presensi manual'}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => onOpenChange(false)}
              >
                Tutup
              </Button>
              <Button
                type="button"
                disabled={isSaving || dirtyEntries.length === 0}
                onClick={handleSaveAll}
                className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
              >
                {isSaving ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    Simpan Perubahan ({dirtyEntries.length})
                  </>
                )}
              </Button>
            </div>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
