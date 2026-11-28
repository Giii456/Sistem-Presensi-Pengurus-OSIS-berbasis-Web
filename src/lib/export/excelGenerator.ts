import ExcelJS from 'exceljs';
import {
  APP_NAME,
  BORDER_HEX,
  NAVY_HEX,
  ZEBRA_HEX,
  buildBackupFilename,
  fetchBackupDataset,
  formatFaceDescriptorStatus,
  formatJam,
  formatJamWIB,
  formatSimilarity,
  formatStatusAktif,
  formatTanggalIndonesia,
  safeText,
  saveExportFile,
} from './helpers';
import { BackupDataset, ExportResult } from './types';

interface ColumnConfig {
  header: string;
  key: string;
  minWidth?: number;
  maxWidth?: number;
  align?: 'left' | 'center' | 'right';
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: `FF${BORDER_HEX}` } },
  left: { style: 'thin', color: { argb: `FF${BORDER_HEX}` } },
  bottom: { style: 'thin', color: { argb: `FF${BORDER_HEX}` } },
  right: { style: 'thin', color: { argb: `FF${BORDER_HEX}` } },
};

function getColumnLetter(colNumber: number): string {
  let dividend = colNumber;
  let columnName = '';
  while (dividend > 0) {
    const modulo = (dividend - 1) % 26;
    columnName = String.fromCharCode(65 + modulo) + columnName;
    dividend = Math.floor((dividend - modulo) / 26);
  }
  return columnName;
}

/**
 * Membangun worksheet dengan struktur premium seragam:
 * - Baris 1 (merged): Judul utama laporan
 * - Baris 2 (merged): Subjudul bagian & waktu backup
 * - Baris 3: Spacer
 * - Baris 4: Header tabel (Navy Blue #1E3A8A, putih tebal, rata tengah, Freeze Panes)
 * - Baris 5+: Data dengan zebra striping (#FFFFFF / #F8FAFC) & border #CBD5E1
 */
function buildStyledSheet(
  workbook: ExcelJS.Workbook,
  sheetName: string,
  sectionSubtitle: string,
  backupTimestampText: string,
  columns: ColumnConfig[],
  rows: Record<string, string | number>[]
): ExcelJS.Worksheet {
  const ws = workbook.addWorksheet(sheetName, {
    views: [{ state: 'frozen', ySplit: 4 }],
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  const colCount = columns.length;
  const lastColLetter = getColumnLetter(colCount);

  // Baris 1: Judul Utama (merged)
  ws.mergeCells(`A1:${lastColLetter}1`);
  const titleCell = ws.getCell('A1');
  titleCell.value = `LAPORAN BACKUP DATABASE — ${APP_NAME.toUpperCase()}`;
  titleCell.font = {
    name: 'Calibri',
    size: 13,
    bold: true,
    color: { argb: `FF${NAVY_HEX}` },
  };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFEFF6FF' },
  };
  titleCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  ws.getRow(1).height = 28;

  // Baris 2: Info Bagian & Tanggal/Waktu Backup (merged)
  ws.mergeCells(`A2:${lastColLetter}2`);
  const subtitleCell = ws.getCell('A2');
  subtitleCell.value = `${sectionSubtitle}   |   Tanggal & Waktu Backup: ${backupTimestampText}`;
  subtitleCell.font = {
    name: 'Calibri',
    size: 10,
    italic: true,
    color: { argb: 'FF475569' },
  };
  subtitleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFEFF6FF' },
  };
  subtitleCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  subtitleCell.border = {
    bottom: { style: 'medium', color: { argb: `FF${NAVY_HEX}` } },
  };
  ws.getRow(2).height = 20;

  // Baris 3: Spacer
  ws.getRow(3).height = 8;

  // Baris 4: Header Tabel
  const headerRow = ws.getRow(4);
  headerRow.height = 28;
  columns.forEach((col, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = col.header;
    cell.font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: `FF${NAVY_HEX}` },
    };
    cell.alignment = {
      horizontal: 'center',
      vertical: 'middle',
      wrapText: true,
    };
    cell.border = THIN_BORDER;
  });

  // Inisialisasi panjang maksimal kolom untuk auto-fit
  const maxLengths = columns.map((c) => c.header.length);

  if (rows.length === 0) {
    const emptyRow = ws.getRow(5);
    emptyRow.height = 26;
    ws.mergeCells(`A5:${lastColLetter}5`);
    const emptyCell = emptyRow.getCell(1);
    emptyCell.value = 'Tidak ada data yang tercatat pada bagian ini.';
    emptyCell.font = {
      name: 'Calibri',
      size: 10,
      italic: true,
      color: { argb: 'FF64748B' },
    };
    emptyCell.alignment = { horizontal: 'center', vertical: 'middle' };
    for (let c = 1; c <= colCount; c += 1) {
      emptyRow.getCell(c).border = THIN_BORDER;
      emptyRow.getCell(c).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFFFFFF' },
      };
    }
  } else {
    rows.forEach((rowData, rowIndex) => {
      const excelRow = ws.getRow(5 + rowIndex);
      const isEven = rowIndex % 2 === 1;
      const bgHex = isEven ? ZEBRA_HEX : 'FFFFFF';
      let maxLines = 1;

      columns.forEach((col, colIndex) => {
        const rawVal = rowData[col.key] ?? '-';
        const cell = excelRow.getCell(colIndex + 1);
        cell.value = rawVal;
        cell.font = {
          name: 'Calibri',
          size: 10,
          color: { argb: 'FF1E293B' },
        };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: `FF${bgHex}` },
        };
        cell.alignment = {
          horizontal: col.align ?? 'left',
          vertical: 'middle',
          wrapText: true,
        };
        cell.border = THIN_BORDER;

        // Penekanan visual halus untuk status biometrik & kehadiran
        if (rawVal === 'Terdaftar' || rawVal === 'Aktif' || rawVal === 'Hadir') {
          cell.font = {
            name: 'Calibri',
            size: 10,
            bold: true,
            color: { argb: 'FF15803D' },
          };
        } else if (rawVal === 'Sakit' || rawVal === 'Izin') {
          cell.font = {
            name: 'Calibri',
            size: 10,
            bold: true,
            color: { argb: 'FFB45309' },
          };
        } else if (
          rawVal === 'Belum Terdaftar' ||
          rawVal === 'Alpha' ||
          rawVal === 'Alpa' ||
          rawVal === 'Nonaktif'
        ) {
          cell.font = {
            name: 'Calibri',
            size: 10,
            bold: true,
            color: { argb: 'FFB91C1C' },
          };
        }

        const textStr = String(rawVal);
        const longestLine = textStr
          .split('\n')
          .reduce((acc, line) => Math.max(acc, line.length), 0);
        if (longestLine > maxLengths[colIndex]) {
          maxLengths[colIndex] = longestLine;
        }

        const effectiveWidth = col.maxWidth ?? 45;
        const estimatedLines = Math.max(
          1,
          Math.ceil(longestLine / Math.max(effectiveWidth - 4, 10))
        );
        if (estimatedLines > maxLines) {
          maxLines = estimatedLines;
        }
      });

      excelRow.height = Math.max(22, Math.min(maxLines * 15 + 7, 72));
    });
  }

  // Auto-fit lebar kolom berdasarkan konten & header
  columns.forEach((col, index) => {
    const minW = col.minWidth ?? 10;
    const maxW = col.maxWidth ?? 46;
    const computed = Math.min(Math.max(maxLengths[index] + 5, minW), maxW);
    ws.getColumn(index + 1).width = computed;
  });

  return ws;
}

/**
 * Generator Export Excel (.xlsx) menggunakan `exceljs` dengan 4 sheet terstruktur:
 * "Ringkasan", "Data Pengurus", "Jadwal Kegiatan", dan "Rekap Presensi".
 */
export async function exportBackupExcel(
  existingDataset?: BackupDataset
): Promise<ExportResult> {
  const dataset = existingDataset ?? (await fetchBackupDataset());
  const backupTimeText = formatTanggalIndonesia(dataset.generatedAt, true);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = APP_NAME;
  workbook.created = dataset.generatedAt;
  workbook.modified = dataset.generatedAt;

  // Lookup map agar sheet Rekap Presensi menampilkan nama pengurus & nama kegiatan yang informatif
  const pengurusMap = new Map(
    dataset.data.pengurus_osis.map((p) => [p.id, p])
  );
  const kegiatanMap = new Map(
    dataset.data.kegiatan.map((k) => [k.id, k])
  );

  // 1. SHEET: RINGKASAN
  const summaryRows: Record<string, string | number>[] = [
    {
      no: 1,
      kategori: 'Nama Aplikasi',
      nilai: APP_NAME,
      keterangan: 'Sistem Informasi Manajemen Kehadiran Pengurus OSIS',
    },
    {
      no: 2,
      kategori: 'Tanggal & Waktu Backup',
      nilai: backupTimeText,
      keterangan: `ISO Timestamp: ${dataset.metadata.waktu_backup}`,
    },
    {
      no: 3,
      kategori: 'Versi Format Backup',
      nilai: dataset.metadata.versi_format,
      keterangan: 'Struktur Arsip Multi-Sheet Resmi (.xlsx)',
    },
    {
      no: 4,
      kategori: 'Total Pengurus OSIS',
      nilai: dataset.metadata.statistik.total_pengurus,
      keterangan: `${dataset.insights.pengurusAktif} Aktif | ${dataset.insights.wajahTerdaftar} Wajah Biometrik Terdaftar (${dataset.insights.persentaseWajah}%)`,
    },
    {
      no: 5,
      kategori: 'Total Jadwal Kegiatan',
      nilai: dataset.metadata.statistik.total_kegiatan,
      keterangan: `${dataset.insights.kegiatanBerlangsung} Berlangsung/Aktif | ${dataset.insights.kegiatanSelesai} Selesai`,
    },
    {
      no: 6,
      kategori: 'Total Rekap Presensi',
      nilai: dataset.metadata.statistik.total_presensi,
      keterangan: `Hadir: ${dataset.insights.presensiHadir} (${dataset.insights.persenHadir}%) | Sakit: ${dataset.insights.presensiSakit} (${dataset.insights.persenSakit}%) | Alpa: ${dataset.insights.presensiAlpha} (${dataset.insights.persenAlpa}%)`,
    },
    {
      no: 7,
      kategori: 'Persentase Kehadiran (Hadir / Sakit / Alpa)',
      nilai: `${dataset.insights.persenHadir}% / ${dataset.insights.persenSakit}% / ${dataset.insights.persenAlpa}%`,
      keterangan: `Total data ditarik utuh tanpa batas 1.000 baris (anti-truncation)`,
    },
  ];

  buildStyledSheet(
    workbook,
    'Ringkasan',
    'Ringkasan Eksekutif & Metadata Backup',
    backupTimeText,
    [
      { header: 'No', key: 'no', minWidth: 6, maxWidth: 8, align: 'center' },
      { header: 'Indikator / Informasi', key: 'kategori', minWidth: 26, maxWidth: 34, align: 'left' },
      { header: 'Nilai', key: 'nilai', minWidth: 22, maxWidth: 34, align: 'center' },
      { header: 'Keterangan Detail', key: 'keterangan', minWidth: 38, maxWidth: 60, align: 'left' },
    ],
    summaryRows
  );

  // 2. SHEET: DATA PENGURUS (tanpa raw array face_descriptor 128 dimensi)
  const pengurusRows = dataset.data.pengurus_osis.map((item, idx) => ({
    no: idx + 1,
    nis: safeText(item.nis),
    nama: safeText(item.nama),
    jabatan: safeText(item.jabatan),
    biometrik: formatFaceDescriptorStatus(item.face_descriptor),
    status_aktif: formatStatusAktif(item.status_aktif),
    dibuat_pada: formatTanggalIndonesia(item.created_at, true),
    id: safeText(item.id),
  }));

  buildStyledSheet(
    workbook,
    'Data Pengurus',
    `Daftar Pengurus OSIS (${pengurusRows.length} Data)`,
    backupTimeText,
    [
      { header: 'No', key: 'no', minWidth: 6, maxWidth: 8, align: 'center' },
      { header: 'NIS', key: 'nis', minWidth: 14, maxWidth: 20, align: 'center' },
      { header: 'Nama Lengkap', key: 'nama', minWidth: 24, maxWidth: 36, align: 'left' },
      { header: 'Jabatan', key: 'jabatan', minWidth: 20, maxWidth: 32, align: 'left' },
      { header: 'Biometrik Wajah', key: 'biometrik', minWidth: 18, maxWidth: 22, align: 'center' },
      { header: 'Status', key: 'status_aktif', minWidth: 13, maxWidth: 16, align: 'center' },
      { header: 'Tanggal Terdaftar', key: 'dibuat_pada', minWidth: 24, maxWidth: 30, align: 'center' },
      { header: 'ID Sistem', key: 'id', minWidth: 24, maxWidth: 38, align: 'left' },
    ],
    pengurusRows
  );

  // 3. SHEET: JADWAL KEGIATAN
  const kegiatanRows = dataset.data.kegiatan.map((item, idx) => ({
    no: idx + 1,
    nama_kegiatan: safeText(item.nama_kegiatan),
    tanggal: formatTanggalIndonesia(item.tanggal, false),
    waktu: `${formatJam(item.jam_mulai)} - ${formatJam(item.jam_selesai)} WIB`,
    lokasi: safeText(item.lokasi),
    toleransi: `${item.toleransi_menit ?? 0} Menit`,
    status: safeText(item.status),
    deskripsi: safeText(item.deskripsi),
    id: safeText(item.id),
  }));

  buildStyledSheet(
    workbook,
    'Jadwal Kegiatan',
    `Daftar Jadwal Kegiatan OSIS (${kegiatanRows.length} Agenda)`,
    backupTimeText,
    [
      { header: 'No', key: 'no', minWidth: 6, maxWidth: 8, align: 'center' },
      { header: 'Nama Kegiatan', key: 'nama_kegiatan', minWidth: 24, maxWidth: 36, align: 'left' },
      { header: 'Tanggal', key: 'tanggal', minWidth: 18, maxWidth: 24, align: 'center' },
      { header: 'Waktu Pelaksanaan', key: 'waktu', minWidth: 18, maxWidth: 24, align: 'center' },
      { header: 'Lokasi', key: 'lokasi', minWidth: 18, maxWidth: 28, align: 'left' },
      { header: 'Toleransi', key: 'toleransi', minWidth: 13, maxWidth: 16, align: 'center' },
      { header: 'Status', key: 'status', minWidth: 14, maxWidth: 18, align: 'center' },
      { header: 'Deskripsi', key: 'deskripsi', minWidth: 24, maxWidth: 46, align: 'left' },
      { header: 'ID Sistem', key: 'id', minWidth: 24, maxWidth: 38, align: 'left' },
    ],
    kegiatanRows
  );

  // 4. SHEET: REKAP PRESENSI (Lengkap dengan hasil JOIN Nama, NIS, Jabatan, Kegiatan, Tanggal, Jam Hadir, Status, Keterangan)
  const presensiRows = dataset.data.presensi_kegiatan.map((item, idx) => {
    const pengurus = pengurusMap.get(item.pengurus_id);
    const kegiatan = kegiatanMap.get(item.kegiatan_id);
    const note = item.keterangan ?? item.catatan ?? null;
    return {
      no: idx + 1,
      nama_pengurus: safeText(pengurus?.nama, item.pengurus_id),
      nis: safeText(pengurus?.nis),
      jabatan: safeText(pengurus?.jabatan),
      nama_kegiatan: safeText(kegiatan?.nama_kegiatan, item.kegiatan_id),
      tanggal_kegiatan: formatTanggalIndonesia(kegiatan?.tanggal ?? item.waktu_hadir, false),
      jam_hadir: formatJamWIB(item.waktu_hadir),
      status_kehadiran: safeText(item.status_kehadiran),
      keterangan: safeText(note),
      kemiripan: formatSimilarity(item.face_similarity),
    };
  });

  buildStyledSheet(
    workbook,
    'Rekap Presensi',
    `Rekapitulasi Kehadiran Pengurus (${presensiRows.length} Catatan)`,
    backupTimeText,
    [
      { header: 'No', key: 'no', minWidth: 6, maxWidth: 8, align: 'center' },
      { header: 'Nama Pengurus', key: 'nama_pengurus', minWidth: 22, maxWidth: 34, align: 'left' },
      { header: 'NIS', key: 'nis', minWidth: 13, maxWidth: 18, align: 'center' },
      { header: 'Jabatan', key: 'jabatan', minWidth: 18, maxWidth: 28, align: 'left' },
      { header: 'Nama Kegiatan', key: 'nama_kegiatan', minWidth: 24, maxWidth: 36, align: 'left' },
      { header: 'Tanggal', key: 'tanggal_kegiatan', minWidth: 18, maxWidth: 24, align: 'center' },
      { header: 'Jam Hadir', key: 'jam_hadir', minWidth: 14, maxWidth: 18, align: 'center' },
      { header: 'Status Kehadiran', key: 'status_kehadiran', minWidth: 16, maxWidth: 20, align: 'center' },
      { header: 'Keterangan', key: 'keterangan', minWidth: 22, maxWidth: 40, align: 'left' },
      { header: 'Sumber / Akurasi', key: 'kemiripan', minWidth: 16, maxWidth: 20, align: 'center' },
    ],
    presensiRows
  );

  const buffer = await workbook.xlsx.writeBuffer();
  const filename = buildBackupFilename('xlsx', dataset.generatedAt);
  saveExportFile(
    buffer,
    filename,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );

  return {
    filename,
    format: 'xlsx',
    generatedAt: dataset.metadata.waktu_backup,
    statistik: dataset.metadata.statistik,
  };
}
