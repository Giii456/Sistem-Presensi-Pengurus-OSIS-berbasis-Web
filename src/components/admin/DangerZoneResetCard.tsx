'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Trash2, CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

type ResetScope = 'presensi_only' | 'full_reset';

const CONFIRMATION_PHRASE = 'HAPUS SEMUA DATA';

interface DangerZoneResetCardProps {
  onResetSuccess?: () => void | Promise<void>;
}

export default function DangerZoneResetCard({
  onResetSuccess,
}: DangerZoneResetCardProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedScope, setSelectedScope] = useState<ResetScope>('presensi_only');
  const [confirmInput, setConfirmInput] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const openConfirmation = (scope: ResetScope) => {
    setSelectedScope(scope);
    setConfirmInput('');
    setFeedback(null);
    setDialogOpen(true);
  };

  const isConfirmationValid = confirmInput === CONFIRMATION_PHRASE;

  const handleExecuteReset = async () => {
    if (!isConfirmationValid || isDeleting) return;

    setIsDeleting(true);
    try {
      const response = await fetch('/api/admin/database/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope: selectedScope,
          confirmation: confirmInput,
        }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result?.message || 'Gagal mereset database.');
      }

      setDialogOpen(false);
      setConfirmInput('');
      setFeedback({
        type: 'success',
        text: result.message || 'Penghapusan data berhasil diselesaikan.',
      });
      await onResetSuccess?.();
      router.refresh();
    } catch (err: unknown) {
      setDialogOpen(false);
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Terjadi kesalahan saat menghapus data.',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="rounded-xl border border-red-200 bg-red-50/50 p-5 shadow-sm dark:border-red-900/70 dark:bg-red-950/20">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h2 className="text-lg font-bold text-red-800 dark:text-red-300">
            Danger Zone — Reset &amp; Pembersihan Database
          </h2>
          <p className="mt-1 text-sm text-red-700/80 dark:text-red-300/80">
            Tindakan di bawah ini bersifat <strong>permanen</strong> dan tidak dapat dibatalkan.
            Disarankan untuk mengunduh Backup JSON/SQL terlebih dahulu sebelum melanjutkan.
          </p>
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            Akun autentikasi Admin tidak akan pernah terhapus oleh operasi ini.
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col justify-between rounded-xl border border-red-200/80 bg-white/90 p-4 dark:border-red-900/50 dark:bg-slate-900/80">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Hapus Riwayat Presensi Saja
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Mengosongkan seluruh catatan pada tabel <code className="font-mono">presensi_kegiatan</code>.
              Data pengurus OSIS, wajah biometrik, dan jadwal kegiatan tetap dipertahankan.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => openConfirmation('presensi_only')}
            className="mt-4 w-full justify-center gap-2 border-red-300 text-xs font-semibold text-red-700 hover:bg-red-50 hover:text-red-800 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/60"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Hapus Riwayat Presensi Saja
          </Button>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-red-300 bg-white/90 p-4 dark:border-red-800/70 dark:bg-slate-900/80">
          <div>
            <h3 className="text-sm font-bold text-red-700 dark:text-red-300">
              Reset Seluruh Database
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Mengosongkan tabel <code className="font-mono">presensi_kegiatan</code>,{' '}
              <code className="font-mono">kegiatan</code>, dan{' '}
              <code className="font-mono">pengurus_osis</code> secara berurutan (cocok untuk
              pergantian periode kepengurusan OSIS baru).
            </p>
          </div>
          <Button
            type="button"
            variant="destructive"
            onClick={() => openConfirmation('full_reset')}
            className="mt-4 w-full justify-center gap-2 bg-red-600 text-xs font-semibold text-white hover:bg-red-700"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Reset Seluruh Database
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          className={`mt-4 flex items-start justify-between gap-3 rounded-lg border p-3 text-xs ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-red-300 bg-red-100/70 text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300'
          }`}
        >
          <div className="flex items-start gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] font-semibold underline opacity-80 hover:opacity-100"
          >
            Tutup
          </button>
        </div>
      )}

      <AlertDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!isDeleting) {
            setDialogOpen(open);
            if (!open) setConfirmInput('');
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-600 dark:text-red-400">
              <AlertTriangle className="h-5 w-5" />
              {selectedScope === 'full_reset'
                ? 'Konfirmasi Reset Seluruh Database'
                : 'Konfirmasi Hapus Riwayat Presensi'}
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>
                {selectedScope === 'full_reset'
                  ? 'Anda akan menghapus seluruh data pada tabel presensi_kegiatan, kegiatan, dan pengurus_osis secara permanen. Akun login Admin tetap aman dan tidak terhapus.'
                  : 'Anda akan menghapus seluruh riwayat kehadiran pada tabel presensi_kegiatan secara permanen.'}
              </p>
              <p className="font-medium text-slate-800 dark:text-slate-200">
                Untuk membuka kunci eksekusi, ketik{' '}
                <span className="rounded bg-red-100 px-1.5 py-0.5 font-mono text-xs font-bold text-red-700 dark:bg-red-950 dark:text-red-300">
                  {CONFIRMATION_PHRASE}
                </span>{' '}
                pada kolom di bawah ini:
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="mt-3">
            <Input
              type="text"
              value={confirmInput}
              onChange={(e) => setConfirmInput(e.target.value)}
              placeholder={`Ketik ${CONFIRMATION_PHRASE}`}
              disabled={isDeleting}
              autoFocus
              className="border-red-300 font-mono text-sm focus-visible:ring-red-500 dark:border-red-800"
            />
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={!isConfirmationValid || isDeleting}
              onClick={handleExecuteReset}
              className="bg-red-600 text-white hover:bg-red-700 disabled:bg-red-400"
            >
              {isDeleting ? 'Menghapus Data...' : 'Ya, Hapus Permanen'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
