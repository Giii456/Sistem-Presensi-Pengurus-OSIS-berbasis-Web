'use client';

import React from 'react';
import { Badge } from '@/components/ui/badge';
import {
  CheckCircle2,
  Clock,
  Sparkles,
  UserCheck,
  UserX,
  Scan,
  Calendar,
} from 'lucide-react';

export interface MatchStatus {
  type: 'idle' | 'success' | 'unknown' | 'cooldown' | 'already_attended';
  nama?: string;
  jabatan?: string;
  score?: number;
  message?: string;
  timestamp?: string;
  kegiatan?: string;
}

interface StatusCardProps {
  status: MatchStatus;
}

export default function StatusCard({ status }: StatusCardProps) {
  return (
    <div className="w-full transition-all duration-200">
      {status.type === 'success' ? (
        <div className="rounded-xl border-2 border-emerald-500/80 bg-gradient-to-r from-emerald-50 to-teal-50/60 p-3 sm:p-3.5 dark:border-emerald-500/80 dark:from-emerald-950/50 dark:to-teal-950/30 shadow-sm animate-in fade-in slide-in-from-bottom-1">
          <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-emerald-200/60 dark:border-emerald-900/60">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-200/80 dark:bg-emerald-900 dark:text-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
              <Sparkles className="h-3 w-3 text-emerald-700 dark:text-emerald-300" />
              Presensi Berhasil Dicatat!
            </span>

            <div className="flex items-center gap-1.5 font-mono text-[10px] text-emerald-800 dark:text-emerald-300">
              {status.score !== undefined && (
                <span className="font-semibold">{status.score}% Akurat</span>
              )}
              {status.timestamp && (
                <>
                  <span>&bull;</span>
                  <span className="flex items-center gap-0.5">
                    <Clock className="h-2.5 w-2.5" />
                    {status.timestamp}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-sm shadow-emerald-600/30">
              <CheckCircle2 className="h-4 w-4" />
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-tight truncate">
                {status.nama}
              </h3>
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 truncate">
                {status.jabatan || 'Pengurus OSIS'}
              </p>
            </div>
          </div>

          {status.kegiatan && (
            <div className="mt-1.5 flex items-center gap-1 text-[11px] text-emerald-800 dark:text-emerald-300 font-medium truncate pt-1 border-t border-emerald-100 dark:border-emerald-900/40">
              <Calendar className="h-3 w-3 shrink-0 text-emerald-600" />
              <span className="truncate">Kegiatan: {status.kegiatan}</span>
            </div>
          )}
        </div>
      ) : status.type === 'already_attended' ? (
        <div className="rounded-xl border-2 border-blue-400 bg-gradient-to-r from-blue-50 to-indigo-50/60 p-3 sm:p-3.5 dark:border-blue-500/80 dark:from-blue-950/50 dark:to-indigo-950/30 shadow-sm animate-in fade-in slide-in-from-bottom-1">
          <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-blue-200/60 dark:border-blue-900/60">
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-200/80 dark:bg-blue-900 dark:text-blue-200 px-2 py-0.5 text-[10px] font-bold text-blue-900">
              <CheckCircle2 className="h-3 w-3 text-blue-700 dark:text-blue-300" />
              Presensi Sudah Ada
            </span>

            {status.score !== undefined && (
              <span className="font-mono text-[10px] font-semibold text-blue-800 dark:text-blue-300">
                {status.score}% Akurat
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm shadow-blue-600/30">
              <UserCheck className="h-4 w-4" />
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-tight truncate">
                {status.nama}
              </h3>
              <p className="text-xs font-medium text-blue-700 dark:text-blue-400 truncate">
                {status.jabatan || 'Pengurus OSIS'}
              </p>
            </div>
          </div>

          <div className="mt-2 rounded-lg bg-blue-100/70 p-2 text-xs font-semibold text-blue-900 dark:bg-blue-900/50 dark:text-blue-100">
            {status.message || `Pengurus ${status.nama || ''} sudah tercatat hadir pada kegiatan ini.`}
          </div>

          {status.kegiatan && (
            <div className="mt-1.5 flex items-center gap-1 text-[11px] text-blue-700 dark:text-blue-300 font-medium truncate pt-1 border-t border-blue-100 dark:border-blue-900/40">
              <Calendar className="h-3 w-3 shrink-0 text-blue-600" />
              <span className="truncate">Kegiatan: {status.kegiatan}</span>
            </div>
          )}
        </div>
      ) : status.type === 'unknown' ? (
        <div className="rounded-xl border border-amber-400 bg-amber-50/80 p-2.5 sm:p-3 dark:border-amber-700/60 dark:bg-amber-950/40 shadow-sm animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-white shadow-sm">
              <UserX className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-amber-950 dark:text-amber-200">
                  Wajah Tidak Dikenali
                </h4>
                <span className="text-[10px] font-mono text-amber-700 dark:text-amber-400">
                  Belum Terdaftar
                </span>
              </div>
              <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5 leading-snug">
                {status.message || 'Wajah tidak dikenali atau belum terdaftar. Silakan hubungi admin OSIS.'}
              </p>
            </div>
          </div>
        </div>
      ) : status.type === 'cooldown' ? (
        <div className="rounded-xl border border-blue-200 bg-blue-50/80 p-2.5 sm:p-3 dark:border-blue-900 dark:bg-blue-950/40 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
              <UserCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="text-xs font-bold text-blue-950 dark:text-blue-200 truncate">
                {status.nama} {status.jabatan ? `(${status.jabatan})` : ''}
              </h4>
              <p className="text-[11px] text-blue-700 dark:text-blue-300 mt-0.5 leading-snug">
                {status.message || 'Presensi sudah tercatat. Cooldown aktif.'}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 py-2.5 px-3 text-center dark:border-slate-800 dark:bg-slate-900/30">
          <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Scan className="h-3.5 w-3.5 text-blue-500 animate-pulse shrink-0" />
            <span>Posisikan wajah di tengah frame kamera untuk absen otomatis</span>
          </div>
        </div>
      )}
    </div>
  );
}
