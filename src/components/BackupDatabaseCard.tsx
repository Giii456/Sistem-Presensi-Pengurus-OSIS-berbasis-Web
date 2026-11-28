"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Database, CheckCircle2, AlertCircle } from "lucide-react";
import {
  exportBackupJSON,
  exportBackupExcel,
  exportBackupPDF,
  exportBackupSQL,
  fetchBackupDataset,
  type BackupFormat,
  type BackupStatistics,
  type ExportResult,
} from "@/lib/export";

export default function BackupDatabaseCard() {
  const [loading, setLoading] = useState<BackupFormat | null>(null);
  const [summaryLoading, setSummaryLoading] = useState<boolean>(true);
  const [readySummary, setReadySummary] = useState<BackupStatistics | null>(null);
  const [lastResult, setLastResult] = useState<ExportResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadSummaryCounts = useCallback(async () => {
    setSummaryLoading(true);
    try {
      const res = await fetch("/api/admin/database/backup?summary=1", {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && json?.statistik) {
          setReadySummary(json.statistik);
          return;
        }
      }
      const dataset = await fetchBackupDataset();
      setReadySummary(dataset.metadata.statistik);
    } catch {
      try {
        const dataset = await fetchBackupDataset();
        setReadySummary(dataset.metadata.statistik);
      } catch {
        setReadySummary(null);
      }
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummaryCounts();
  }, [loadSummaryCounts]);

  const handleExport = async (type: BackupFormat) => {
    try {
      setLoading(type);
      setErrorMsg(null);

      // Tarik seluruh data secara lengkap (anti-truncation pagination) & verifikasi jumlah aktual sebelum unduhan
      const dataset = await fetchBackupDataset();
      setReadySummary(dataset.metadata.statistik);

      let result: ExportResult;
      if (type === "json") {
        result = await exportBackupJSON(dataset);
      } else if (type === "xlsx") {
        result = await exportBackupExcel(dataset);
      } else if (type === "pdf") {
        result = await exportBackupPDF(dataset);
      } else {
        result = await exportBackupSQL(dataset);
      }

      setLastResult(result);
    } catch (err) {
      console.error("Gagal export backup:", err);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal mengunduh backup database. Silakan cek console untuk detail."
      );
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
              Backup &amp; Export Database Lengkap
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Menarik seluruh baris tanpa batas 1.000 data (pagination server + Service Role)
            dalam format siap cetak &amp; disaster recovery.
          </p>
        </div>

        <button
          type="button"
          onClick={loadSummaryCounts}
          disabled={summaryLoading || loading !== null}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${summaryLoading ? "animate-spin" : ""}`} />
          Cek Kelengkapan Data
        </button>
      </div>

      <div className="mt-4 rounded-lg border border-blue-200/80 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
        {summaryLoading ? (
          <span className="flex items-center gap-2">
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            Menghitung total data aktual dari Supabase...
          </span>
        ) : readySummary ? (
          <span className="flex flex-wrap items-center gap-1.5 font-medium">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              Siap mem-backup:{" "}
              <strong>{readySummary.total_pengurus} Pengurus</strong>
              {typeof readySummary.total_wajah_terdaftar === "number"
                ? ` (${readySummary.total_wajah_terdaftar} wajah terdaftar)`
                : ""}
              , <strong>{readySummary.total_kegiatan} Kegiatan</strong>,{" "}
              <strong>{readySummary.total_presensi} Record Presensi</strong>.
            </span>
          </span>
        ) : (
          <span>Klik tombol di bawah untuk menarik dan memverifikasi seluruh data backup.</span>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => handleExport("xlsx")}
          disabled={loading !== null}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading === "xlsx" ? "Menarik & Menyiapkan Excel..." : "Backup Excel (.XLSX)"}
        </button>

        <button
          type="button"
          onClick={() => handleExport("pdf")}
          disabled={loading !== null}
          className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
        >
          {loading === "pdf" ? "Menarik & Menyiapkan PDF..." : "Backup Arsip (.PDF)"}
        </button>

        <button
          type="button"
          onClick={() => handleExport("json")}
          disabled={loading !== null}
          className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-amber-600 disabled:opacity-50"
        >
          {loading === "json" ? "Menarik & Menyiapkan JSON..." : "Backup .JSON"}
        </button>

        <button
          type="button"
          onClick={() => handleExport("sql")}
          disabled={loading !== null}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
        >
          {loading === "sql" ? "Menarik & Menyiapkan SQL..." : "Backup .SQL"}
        </button>
      </div>

      {lastResult && !errorMsg && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>
            Berhasil mengunduh{" "}
            <span className="font-mono font-semibold">{lastResult.filename}</span> (
            {lastResult.statistik.total_pengurus} pengurus,{" "}
            {lastResult.statistik.total_kegiatan} kegiatan,{" "}
            {lastResult.statistik.total_presensi} presensi).
          </span>
        </p>
      )}

      {errorMsg && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </p>
      )}
    </div>
  );
}
