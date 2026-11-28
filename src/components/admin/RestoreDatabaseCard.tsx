'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Upload,
  FileJson,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  DatabaseBackup,
  ShieldAlert,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatTanggalIndonesia } from '@/lib/export';

type RestoreMode = 'upsert' | 'replace';

interface ParsedBackupFile {
  fileName: string;
  fileSizeKB: number;
  metadata: {
    aplikasi?: string;
    waktu_backup?: string;
    versi_format?: string;
  };
  data: {
    pengurus_osis: Record<string, unknown>[];
    kegiatan: Record<string, unknown>[];
    presensi_kegiatan: Record<string, unknown>[];
  };
}

interface RestoreDatabaseCardProps {
  onRestoreSuccess?: () => void | Promise<void>;
}

export default function RestoreDatabaseCard({
  onRestoreSuccess,
}: RestoreDatabaseCardProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [parsedBackup, setParsedBackup] = useState<ParsedBackupFile | null>(null);
  const [restoreMode, setRestoreMode] = useState<RestoreMode>('upsert');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const resetFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileSelected = async (file: File | undefined | null) => {
    if (!file) return;
    setParseError(null);
    setToastMessage(null);

    if (!file.name.toLowerCase().endsWith('.json')) {
      setParseError('Format file tidak didukung. Harap unggah file backup berekstensi .json.');
      resetFileInput();
      return;
    }

    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText) as {
        metadata?: Record<string, unknown>;
        data?: Record<string, unknown>;
      };

      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !parsed.metadata ||
        typeof parsed.metadata !== 'object' ||
        !parsed.data ||
        typeof parsed.data !== 'object'
      ) {
        setParseError(
          'Struktur file JSON tidak valid. File backup harus memiliki properti "metadata" dan "data".'
        );
        resetFileInput();
        return;
      }

      const { pengurus_osis, kegiatan, presensi_kegiatan } = parsed.data;
      if (
        !Array.isArray(pengurus_osis) ||
        !Array.isArray(kegiatan) ||
        !Array.isArray(presensi_kegiatan)
      ) {
        setParseError(
          'Struktur tabel di dalam "data" tidak lengkap. Wajib memiliki array pengurus_osis, kegiatan, dan presensi_kegiatan.'
        );
        resetFileInput();
        return;
      }

      setParsedBackup({
        fileName: file.name,
        fileSizeKB: Math.max(1, Math.round(file.size / 1024)),
        metadata: {
          aplikasi:
            typeof parsed.metadata.aplikasi === 'string'
              ? parsed.metadata.aplikasi
              : 'Sistem Presensi OSIS',
          waktu_backup:
            typeof parsed.metadata.waktu_backup === 'string'
              ? parsed.metadata.waktu_backup
              : undefined,
          versi_format:
            typeof parsed.metadata.versi_format === 'string'
              ? parsed.metadata.versi_format
              : '1.0',
        },
        data: {
          pengurus_osis: pengurus_osis as Record<string, unknown>[],
          kegiatan: kegiatan as Record<string, unknown>[],
          presensi_kegiatan: presensi_kegiatan as Record<string, unknown>[],
        },
      });
      setRestoreMode('upsert');
      setIsDialogOpen(true);
    } catch {
      setParseError(
        'File JSON rusak atau tidak dapat dibaca. Pastikan file berasal dari fitur Backup JSON Sistem Presensi OSIS.'
      );
      resetFileInput();
    }
  };

  const handleConfirmRestore = async () => {
    if (!parsedBackup || isRestoring) return;

    setIsRestoring(true);
    setProgress(18);
    setProgressLabel('Memvalidasi sesi administrator dan struktur backup...');
    setToastMessage(null);

    const stepTimers = [
      setTimeout(() => {
        setProgress(42);
        setProgressLabel('Memulihkan tabel pengurus_osis beserta biometrik wajah...');
      }, 350),
      setTimeout(() => {
        setProgress(68);
        setProgressLabel('Memulihkan tabel jadwal kegiatan...');
      }, 750),
      setTimeout(() => {
        setProgress(88);
        setProgressLabel('Memulihkan tabel presensi_kegiatan...');
      }, 1150),
    ];

    try {
      const response = await fetch('/api/admin/database/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metadata: parsedBackup.metadata,
          data: parsedBackup.data,
          mode: restoreMode,
        }),
      });

      const result = await response.json();
      stepTimers.forEach(clearTimeout);

      if (!response.ok || !result.success) {
        throw new Error(result?.message || 'Gagal melakukan restore database.');
      }

      setProgress(100);
      setProgressLabel('Restore database selesai!');

      setTimeout(async () => {
        setIsDialogOpen(false);
        setIsRestoring(false);
        setProgress(0);
        setProgressLabel('');
        resetFileInput();
        setToastMessage({
          type: 'success',
          text: `Restore berhasil! ${result.counts?.pengurus_osis ?? 0} pengurus, ${result.counts?.kegiatan ?? 0} kegiatan, dan ${result.counts?.presensi_kegiatan ?? 0} rekap presensi telah dipulihkan.`,
        });
        await onRestoreSuccess?.();
        router.refresh();
      }, 350);
    } catch (err: unknown) {
      stepTimers.forEach(clearTimeout);
      setIsRestoring(false);
      setProgress(0);
      setProgressLabel('');
      setToastMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Terjadi kesalahan saat restore database.',
      });
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <DatabaseBackup className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
              Restore Data Backup (.JSON)
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Pulihkan data pengurus (beserta biometrik wajah), jadwal kegiatan, dan rekap
            presensi dari file backup JSON resmi.
          </p>
        </div>
      </div>

      <div className="mt-4">
        <label
          htmlFor="restore-json-input"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFileSelected(e.dataTransfer.files?.[0]);
          }}
          className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-6 text-center transition-colors hover:border-blue-500 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-blue-500 dark:hover:bg-blue-950/20"
        >
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
            <Upload className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Pilih atau seret file backup <span className="font-mono text-blue-600">.json</span> ke sini
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Sistem akan memvalidasi struktur metadata dan menampilkan pratinjau sebelum menulis ke database.
          </p>
          <input
            ref={fileInputRef}
            id="restore-json-input"
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => handleFileSelected(e.target.files?.[0])}
          />
        </label>
      </div>

      {parseError && (
        <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{parseError}</span>
        </div>
      )}

      {toastMessage && (
        <div
          className={`mt-3 flex items-start justify-between gap-3 rounded-lg border p-3 text-xs ${
            toastMessage.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300'
          }`}
        >
          <div className="flex items-start gap-2">
            {toastMessage.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{toastMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-[11px] font-semibold underline opacity-80 hover:opacity-100"
          >
            Tutup
          </button>
        </div>
      )}

      <Dialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          if (!isRestoring) {
            setIsDialogOpen(open);
            if (!open) resetFileInput();
          }
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileJson className="h-5 w-5 text-blue-600" />
              Konfirmasi Restore Backup Database
            </DialogTitle>
            <DialogDescription>
              Periksa ringkasan isi file dan pilih metode pemulihan sebelum mengeksekusi ke Supabase.
            </DialogDescription>
          </DialogHeader>

          {parsedBackup && (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    File valid! Ditemukan {parsedBackup.data.pengurus_osis.length} Pengurus,{' '}
                    {parsedBackup.data.kegiatan.length} Kegiatan, dan{' '}
                    {parsedBackup.data.presensi_kegiatan.length} Rekap Presensi.
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <div>
                    <span className="text-slate-400">Nama File:</span>{' '}
                    <span className="font-mono font-medium">{parsedBackup.fileName}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Ukuran:</span> {parsedBackup.fileSizeKB} KB
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-400">Waktu Backup:</span>{' '}
                    {parsedBackup.metadata.waktu_backup
                      ? formatTanggalIndonesia(parsedBackup.metadata.waktu_backup, true)
                      : '-'}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Pilih Mode Restore
                </p>

                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                    restoreMode === 'upsert'
                      ? 'border-blue-500 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/30'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <input
                    type="radio"
                    name="restoreMode"
                    value="upsert"
                    checked={restoreMode === 'upsert'}
                    onChange={() => setRestoreMode('upsert')}
                    disabled={isRestoring}
                    className="mt-1"
                  />
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Gabungkan Data (Upsert) — Disarankan
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Menambahkan data baru dan memperbarui baris yang memiliki ID sama tanpa
                      menghapus data tambahan yang sudah ada.
                    </p>
                  </div>
                </label>

                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                    restoreMode === 'replace'
                      ? 'border-amber-500 bg-amber-50/60 dark:border-amber-500 dark:bg-amber-950/30'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <input
                    type="radio"
                    name="restoreMode"
                    value="replace"
                    checked={restoreMode === 'replace'}
                    onChange={() => setRestoreMode('replace')}
                    disabled={isRestoring}
                    className="mt-1"
                  />
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Timpa Total (Hapus data lama lalu isi data backup)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Mengosongkan data pengurus, kegiatan, dan presensi saat ini lalu
                      menggantinya persis sesuai file backup (akun Admin tidak terhapus).
                    </p>
                  </div>
                </label>
              </div>

              {isRestoring && (
                <div className="space-y-1.5 rounded-lg border border-blue-200 bg-blue-50/70 p-3 dark:border-blue-900 dark:bg-blue-950/30">
                  <div className="flex items-center justify-between text-xs font-medium text-blue-800 dark:text-blue-200">
                    <span className="flex items-center gap-1.5">
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      {progressLabel}
                    </span>
                    <span className="font-mono">{progress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-blue-100 dark:bg-blue-900">
                    <div
                      className="h-full bg-blue-600 transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isRestoring}
              onClick={() => {
                setIsDialogOpen(false);
                resetFileInput();
              }}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isRestoring || !parsedBackup}
              onClick={handleConfirmRestore}
              className={
                restoreMode === 'replace'
                  ? 'bg-amber-600 text-white hover:bg-amber-700'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }
            >
              {isRestoring ? 'Memproses Restore...' : 'Jalankan Restore Sekarang'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
