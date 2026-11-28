import {
  APP_NAME,
  buildBackupFilename,
  fetchBackupDataset,
  formatTanggalIndonesia,
  parseFaceDescriptor,
  saveExportFile,
} from './helpers';
import { BackupDataset, ExportResult } from './types';

interface SqlTableSpec {
  tableName: string;
  bannerLabel: string;
  rows: Record<string, unknown>[];
  conflictKey: string;
}

/**
 * Mengonversi nilai JavaScript menjadi literal SQL PostgreSQL yang aman.
 * Menjaga array `face_descriptor` 128-dimensi tetap utuh sebagai `::jsonb`.
 */
function formatSqlLiteral(value: unknown, columnName: string): string {
  if (value === null || value === undefined) {
    return 'NULL';
  }

  if (columnName === 'face_descriptor' || columnName === 'descriptor') {
    const parsedDescriptor = parseFaceDescriptor(value);
    if (parsedDescriptor) {
      const jsonArray = JSON.stringify(parsedDescriptor).replace(/'/g, "''");
      return `'${jsonArray}'::jsonb`;
    }
    if (typeof value === 'string' && value.trim() === '') {
      return 'NULL';
    }
  }

  if (typeof value === 'boolean') {
    return value ? 'TRUE' : 'FALSE';
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : 'NULL';
  }

  if (typeof value === 'object') {
    const json = JSON.stringify(value).replace(/'/g, "''");
    return `'${json}'::jsonb`;
  }

  const str = String(value);
  if (/[\r\n\t\\]/.test(str)) {
    const escaped = str
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "''")
      .replace(/\r/g, '\\r')
      .replace(/\n/g, '\\n')
      .replace(/\t/g, '\\t');
    return `E'${escaped}'`;
  }

  return `'${str.replace(/'/g, "''")}'`;
}

function quoteIdentifier(identifier: string): string {
  return `"${identifier.replace(/"/g, '""')}"`;
}

function collectTableColumns(rows: Record<string, unknown>[]): string[] {
  const columnSet = new Set<string>();
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      columnSet.add(key);
    }
  }
  return Array.from(columnSet);
}

function buildDdlSchemaBlock(): string[] {
  return [
    '-- ==================== SKEMA TABEL (DISASTER RECOVERY) ====================',
    'CREATE TABLE IF NOT EXISTS public."pengurus_osis" (',
    '  "id" UUID PRIMARY KEY,',
    '  "nis" TEXT NOT NULL,',
    '  "nama" TEXT NOT NULL,',
    '  "jabatan" TEXT NOT NULL,',
    '  "face_descriptor" JSONB,',
    '  "status_aktif" BOOLEAN DEFAULT TRUE,',
    '  "created_at" TIMESTAMPTZ DEFAULT NOW(),',
    '  "updated_at" TIMESTAMPTZ DEFAULT NOW()',
    ');',
    '',
    'CREATE TABLE IF NOT EXISTS public."kegiatan" (',
    '  "id" UUID PRIMARY KEY,',
    '  "nama_kegiatan" TEXT NOT NULL,',
    '  "deskripsi" TEXT,',
    '  "lokasi" TEXT,',
    '  "tanggal" DATE NOT NULL,',
    '  "jam_mulai" TEXT NOT NULL,',
    '  "jam_selesai" TEXT NOT NULL,',
    '  "toleransi_menit" INTEGER DEFAULT 15,',
    '  "status" TEXT DEFAULT \'draft\',',
    '  "created_by" TEXT,',
    '  "created_at" TIMESTAMPTZ DEFAULT NOW(),',
    '  "updated_at" TIMESTAMPTZ DEFAULT NOW()',
    ');',
    '',
    'CREATE TABLE IF NOT EXISTS public."presensi_kegiatan" (',
    '  "id" UUID PRIMARY KEY,',
    '  "kegiatan_id" UUID NOT NULL REFERENCES public."kegiatan"("id") ON DELETE CASCADE,',
    '  "pengurus_id" UUID NOT NULL REFERENCES public."pengurus_osis"("id") ON DELETE CASCADE,',
    '  "waktu_hadir" TIMESTAMPTZ DEFAULT NOW(),',
    '  "status_kehadiran" TEXT DEFAULT \'Hadir\',',
    '  "keterangan" TEXT,',
    '  "face_similarity" DOUBLE PRECISION,',
    '  "created_at" TIMESTAMPTZ DEFAULT NOW()',
    ');',
    '',
  ];
}

/**
 * Generator Export SQL (.sql) Disaster-Recovery Ready untuk PostgreSQL / Supabase:
 * - Header metadata lengkap dengan jumlah baris aktual tiap tabel
 * - Dibungkus transaksi `BEGIN;` ... `COMMIT;`
 * - Menyertakan `CREATE TABLE IF NOT EXISTS`
 * - Menggunakan `INSERT INTO ... ON CONFLICT (id) DO UPDATE SET ...` agar aman dijalankan ulang
 */
export async function exportBackupSQL(
  existingDataset?: BackupDataset
): Promise<ExportResult> {
  const dataset = existingDataset ?? (await fetchBackupDataset());
  const tanggalIndo = formatTanggalIndonesia(dataset.generatedAt, true);

  // Hapus alias duplikat jika terdapat `catatan` & `keterangan` sekaligus agar INSERT bersih
  const sanitizedPresensiRows = dataset.data.presensi_kegiatan.map((row) => {
    const copy = { ...row };
    if (copy.keterangan === undefined && copy.catatan !== undefined) {
      copy.keterangan = copy.catatan;
    }
    delete copy.catatan;
    return copy;
  });

  const tableSpecs: SqlTableSpec[] = [
    {
      tableName: 'pengurus_osis',
      bannerLabel: 'TABEL PENGURUS OSIS',
      rows: dataset.data.pengurus_osis,
      conflictKey: 'id',
    },
    {
      tableName: 'kegiatan',
      bannerLabel: 'TABEL JADWAL KEGIATAN',
      rows: dataset.data.kegiatan,
      conflictKey: 'id',
    },
    {
      tableName: 'presensi_kegiatan',
      bannerLabel: 'TABEL PRESENSI KEGIATAN',
      rows: sanitizedPresensiRows,
      conflictKey: 'id',
    },
  ];

  // Sertakan tabel tambahan non-kredensial jika ada data
  if (dataset.extra_tables) {
    for (const [extraTable, extraRows] of Object.entries(dataset.extra_tables)) {
      if (Array.isArray(extraRows) && extraRows.length > 0) {
        tableSpecs.push({
          tableName: extraTable,
          bannerLabel: `TABEL TAMBAHAN (${extraTable.toUpperCase()})`,
          rows: extraRows,
          conflictKey: 'id',
        });
      }
    }
  }

  const lines: string[] = [
    '-- ============================================================================',
    `-- DUMP BACKUP DATABASE — ${APP_NAME.toUpperCase()}`,
    '-- ============================================================================',
    `-- Nama Sistem    : ${APP_NAME}`,
    `-- Tanggal Backup : ${tanggalIndo} (${dataset.metadata.waktu_backup})`,
    `-- Versi Format   : ${dataset.metadata.versi_format} (PostgreSQL / Supabase Disaster Recovery)`,
    `-- Anti-Truncate  : Ya (Seluruh baris ditarik utuh tanpa batas 1.000 baris)`,
    '-- Daftar Tabel & Jumlah Baris :',
    `--   1. public.pengurus_osis     (${dataset.metadata.statistik.total_pengurus} baris, ${dataset.insights.wajahTerdaftar} wajah biometrik)`,
    `--   2. public.kegiatan          (${dataset.metadata.statistik.total_kegiatan} baris)`,
    `--   3. public.presensi_kegiatan (${dataset.metadata.statistik.total_presensi} baris)`,
    '-- Catatan        : Seluruh query dibungkus dalam transaksi BEGIN ... COMMIT.',
    '--                  Menggunakan ON CONFLICT (id) DO UPDATE agar aman dijalankan ulang.',
    '-- ============================================================================',
    '',
    'BEGIN;',
    '',
    ...buildDdlSchemaBlock(),
  ];

  for (const spec of tableSpecs) {
    lines.push(`-- ==================== ${spec.bannerLabel} ====================`);
    lines.push(`-- Tabel: public.${spec.tableName} | Jumlah Baris Aktual: ${spec.rows.length}`);

    if (spec.rows.length === 0) {
      lines.push(`-- (Tabel ${spec.tableName} kosong — tidak ada statement INSERT)`);
      lines.push('');
      continue;
    }

    const columns = collectTableColumns(spec.rows);
    const quotedCols = columns.map(quoteIdentifier).join(', ');
    const updateCols = columns.filter((col) => col !== spec.conflictKey);
    const conflictClause =
      columns.includes(spec.conflictKey) && updateCols.length > 0
        ? `ON CONFLICT (${quoteIdentifier(spec.conflictKey)}) DO UPDATE SET ${updateCols
            .map((col) => `${quoteIdentifier(col)} = EXCLUDED.${quoteIdentifier(col)}`)
            .join(', ')}`
        : 'ON CONFLICT DO NOTHING';

    for (const row of spec.rows) {
      const values = columns.map((col) => formatSqlLiteral(row[col], col)).join(', ');
      lines.push(
        `INSERT INTO public.${quoteIdentifier(spec.tableName)} (${quotedCols}) VALUES (${values}) ${conflictClause};`
      );
    }

    lines.push('');
  }

  lines.push('-- ============================================================================');
  lines.push('-- AKHIR TRANSAKSI BACKUP');
  lines.push('-- ============================================================================');
  lines.push('COMMIT;');
  lines.push('');

  const sqlContent = lines.join('\n');
  const filename = buildBackupFilename('sql', dataset.generatedAt);
  saveExportFile(sqlContent, filename, 'application/sql;charset=utf-8');

  return {
    filename,
    format: 'sql',
    generatedAt: dataset.metadata.waktu_backup,
    statistik: dataset.metadata.statistik,
  };
}
