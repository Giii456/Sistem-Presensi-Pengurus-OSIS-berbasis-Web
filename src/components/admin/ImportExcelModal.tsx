'use client';

import React, { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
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
  Upload,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  FileText,
  X,
  Sparkles,
} from 'lucide-react';
import { batchUpsertPengurusOsis } from '@/lib/dataStore';

interface ExcelRowData {
  nis: string;
  nama: string;
  jabatan: string;
  isValid: boolean;
  errorMessage?: string;
}

interface ImportExcelModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export default function ImportExcelModal({
  open,
  onOpenChange,
  onSuccess,
}: ImportExcelModalProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<ExcelRowData[]>([]);
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importResult, setImportResult] = useState<{
    inserted: number;
    updated: number;
    failed: number;
  } | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);

  const resetState = () => {
    setFile(null);
    setParsedData([]);
    setIsParsing(false);
    setIsImporting(false);
    setImportResult(null);
    setGeneralError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClose = (newOpen: boolean) => {
    if (!newOpen) {
      resetState();
    }
    onOpenChange(newOpen);
  };

  const handleDownloadTemplate = () => {
    const templateData = [
      ['NIS', 'Nama', 'Jabatan'],
      ['20241001', 'Muhammad Rayhan Pratama', 'Ketua Umum OSIS'],
      ['20241002', 'Siti Fatimah Azzahra', 'Sekretaris 1'],
      ['20241003', 'Rizky Kurniawan', 'Bendahara 1'],
      ['20241004', 'Dinda Putri Rahayu', 'Ketua Sekbid 1 (Ketaqwaan)'],
      ['20241005', 'Dimas Arya Saputra', 'Anggota Sekbid'],
    ];

    const ws = XLSX.utils.aoa_to_sheet(templateData);

    ws['!cols'] = [{ wch: 15 }, { wch: 32 }, { wch: 30 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template Pengurus');
    XLSX.writeFile(wb, 'Template_Data_Pengurus_OSIS.xlsx');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setGeneralError(null);
    setImportResult(null);
    setFile(selectedFile);
    setIsParsing(true);

    try {
      const buffer = await selectedFile.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });

      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        throw new Error('File spreadsheet tidak memiliki lembar kerja (worksheet).');
      }

      const worksheet = workbook.Sheets[firstSheetName];
      const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
        defval: '',
      });

      if (!rawJson || rawJson.length === 0) {
        throw new Error('Spreadsheet kosong atau tidak memiliki baris data.');
      }

      const mappedRows: ExcelRowData[] = rawJson.map((row) => {
        const findVal = (keys: string[]): string => {
          for (const k of Object.keys(row)) {
            const cleanKey = k.toLowerCase().replace(/[^a-z0-9]/g, '');
            for (const expected of keys) {
              if (cleanKey === expected.toLowerCase().replace(/[^a-z0-9]/g, '')) {
                return String(row[k] ?? '').trim();
              }
            }
          }
          return '';
        };

        const nis = findVal(['nis', 'nomorinduk', 'noinduk', 'id']);
        const nama = findVal(['nama', 'namalengkap', 'namapengurus', 'fullname', 'name']);
        const jabatan = findVal(['jabatan', 'posisi', 'role', 'seksi']) || 'Anggota Sekbid';

        let isValid = true;
        let errorMessage = '';

        if (!nis) {
          isValid = false;
          errorMessage = 'NIS kosong.';
        } else if (!nama) {
          isValid = false;
          errorMessage = 'Nama lengkap kosong.';
        }

        return {
          nis,
          nama,
          jabatan,
          isValid,
          errorMessage,
        };
      });

      setParsedData(mappedRows);
    } catch (err: unknown) {
      console.error('Error saat membaca file Excel:', err);
      setGeneralError(
        err instanceof Error ? err.message : 'Gagal membaca isi file spreadsheet. Pastikan format valid.'
      );
      setParsedData([]);
    } finally {
      setIsParsing(false);
    }
  };

  const handleStartImport = async () => {
    const validRows = parsedData.filter((r) => r.isValid);
    if (validRows.length === 0) {
      setGeneralError('Tidak ada baris data valid yang dapat diimpor.');
      return;
    }

    setIsImporting(true);
    setGeneralError(null);

    try {
      const payload = validRows.map((r) => ({
        nis: r.nis,
        nama: r.nama,
        jabatan: r.jabatan,
      }));

      const res = await batchUpsertPengurusOsis(payload);
      setImportResult(res);
      router.refresh();

      if (onSuccess) {
        onSuccess();
      }
    } catch (err: unknown) {
      console.error('Import error:', err);
      setGeneralError(
        err instanceof Error ? err.message : 'Terjadi kendala saat melakukan batch import.'
      );
    } finally {
      setIsImporting(false);
    }
  };

  const validCount = parsedData.filter((r) => r.isValid).length;
  const invalidCount = parsedData.length - validCount;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl overflow-hidden p-0 rounded-2xl border-slate-200 dark:border-slate-800">
        <div className="bg-slate-50 dark:bg-slate-900/80 px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
                  Import Data Pengurus dari Excel
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
                  Dukung file spreadsheet .xlsx, .xls, dan .csv dengan kolom NIS, Nama, &amp; Jabatan.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadTemplate}
            className="text-xs gap-1.5 h-8 border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300"
            title="Unduh format spreadsheet siap pakai"
          >
            <Download className="h-3.5 w-3.5 text-emerald-600" />
            <span>Unduh Template</span>
          </Button>
        </div>

        <div className="px-6 py-5 max-h-[70vh] overflow-y-auto space-y-4">
          {generalError && (
            <Alert variant="destructive" className="py-2.5">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle className="text-xs font-semibold">Perhatian</AlertTitle>
              <AlertDescription className="text-xs">{generalError}</AlertDescription>
            </Alert>
          )}

          {importResult && (
            <Alert variant="success" className="py-2.5 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <AlertTitle className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                Import Berhasil Diproses!
              </AlertTitle>
              <AlertDescription className="text-xs text-emerald-800 dark:text-emerald-400 space-y-1 mt-1">
                <p>
                  <strong>{importResult.inserted}</strong> pengurus baru berhasil ditambahkan,{' '}
                  <strong>{importResult.updated}</strong> pengurus diperbarui, dan{' '}
                  <strong>{importResult.failed}</strong> baris gagal/dilewati.
                </p>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-500">
                  Catatan: Face descriptor awal diset kosong/null. Anda dapat memindai biometrik wajah masing-masing anggota sewaktu-waktu.
                </p>
              </AlertDescription>
            </Alert>
          )}

          {!importResult && (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 rounded-2xl p-6 text-center cursor-pointer transition-colors bg-slate-50/50 dark:bg-slate-900/50"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx, .xls, .csv"
                onChange={handleFileChange}
                className="hidden"
              />

              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 mb-3">
                <Upload className="h-6 w-6" />
              </div>

              {file ? (
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5">
                    <FileText className="h-4 w-4 text-emerald-600" />
                    {file.name}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {(file.size / 1024).toFixed(1)} KB &bull; Klik untuk mengganti file
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Pilih atau seret file spreadsheet (.xlsx / .csv)
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Format kolom standar: <strong>NIS</strong>, <strong>Nama</strong>, <strong>Jabatan</strong>
                  </p>
                </div>
              )}
            </div>
          )}

          {isParsing && (
            <div className="py-6 text-center text-slate-500 text-xs flex items-center justify-center gap-2">
              <RefreshCw className="h-4 w-4 animate-spin text-emerald-600" />
              <span>Membaca dan memvalidasi data spreadsheet...</span>
            </div>
          )}

          {parsedData.length > 0 && !importResult && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Pratinjau Data ({parsedData.length} Baris Ditemukan)
                  </span>
                  <Badge variant="outline" className="text-[10px] text-emerald-700 border-emerald-300">
                    {validCount} Siap Impor
                  </Badge>
                  {invalidCount > 0 && (
                    <Badge variant="destructive" className="text-[10px]">
                      {invalidCount} Tidak Lengkap
                    </Badge>
                  )}
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetState}
                  className="h-7 text-xs text-slate-400 hover:text-slate-600 gap-1"
                >
                  <X className="h-3 w-3" />
                  Hapus File
                </Button>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden max-h-56 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50 dark:bg-slate-900/60">
                      <TableHead className="w-[100px] text-xs">NIS</TableHead>
                      <TableHead className="text-xs">Nama Lengkap</TableHead>
                      <TableHead className="text-xs">Jabatan</TableHead>
                      <TableHead className="w-[80px] text-right text-xs">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {parsedData.slice(0, 15).map((row, idx) => (
                      <TableRow key={idx} className={!row.isValid ? 'bg-red-50/40 dark:bg-red-950/20' : ''}>
                        <TableCell className="font-mono text-xs text-slate-700 dark:text-slate-300">
                          {row.nis || <span className="text-red-400 italic">Kosong</span>}
                        </TableCell>
                        <TableCell className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {row.nama || <span className="text-red-400 italic">Kosong</span>}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500">
                          {row.jabatan}
                        </TableCell>
                        <TableCell className="text-right">
                          {row.isValid ? (
                            <Badge variant="success" className="text-[10px] py-0 px-1.5">
                              Valid
                            </Badge>
                          ) : (
                            <Badge variant="destructive" className="text-[10px] py-0 px-1.5" title={row.errorMessage}>
                              Error
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {parsedData.length > 15 && (
                <p className="text-[11px] text-slate-400 text-center">
                  Menampilkan 15 dari {parsedData.length} baris data. Semua baris valid akan diproses.
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between sm:justify-between">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleClose(false)}
            disabled={isImporting}
            className="text-xs"
          >
            {importResult ? 'Selesai & Tutup' : 'Batal'}
          </Button>

          {!importResult && (
            <Button
              type="button"
              size="sm"
              onClick={handleStartImport}
              disabled={validCount === 0 || isImporting || isParsing}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5 shadow-md shadow-emerald-500/20"
            >
              {isImporting ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  Mengimpor Data...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Import {validCount > 0 ? `${validCount} Pengurus` : 'Data'}
                </>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
