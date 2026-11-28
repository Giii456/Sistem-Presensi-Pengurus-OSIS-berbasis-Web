import {
  buildBackupFilename,
  fetchBackupDataset,
  saveExportFile,
} from './helpers';
import {
  BackupDataset,
  BackupMetadata,
  BackupTablesData,
  ExportResult,
} from './types';

export interface BackupJsonPayload {
  metadata: BackupMetadata;
  data: BackupTablesData;
  extra_tables?: Record<string, Record<string, unknown>[]>;
}

/**
 * Generator Export JSON (.json) untuk Disaster Recovery & Audit:
 * Menyertakan metadata kelengkapan baris serta seluruh UUID, foreign key,
 * dan array `face_descriptor` 128-dimensi secara utuh tanpa pemotongan.
 */
export async function exportBackupJSON(
  existingDataset?: BackupDataset
): Promise<ExportResult> {
  const dataset = existingDataset ?? (await fetchBackupDataset());

  const payload: BackupJsonPayload = {
    metadata: {
      aplikasi: dataset.metadata.aplikasi,
      waktu_backup: dataset.metadata.waktu_backup,
      versi_format: dataset.metadata.versi_format,
      anti_truncation: true,
      tabel_tercakup: dataset.metadata.tabel_tercakup,
      statistik: {
        total_pengurus: dataset.metadata.statistik.total_pengurus,
        total_kegiatan: dataset.metadata.statistik.total_kegiatan,
        total_presensi: dataset.metadata.statistik.total_presensi,
        total_wajah_terdaftar: dataset.insights.wajahTerdaftar,
      },
    },
    data: {
      pengurus_osis: dataset.data.pengurus_osis,
      kegiatan: dataset.data.kegiatan,
      presensi_kegiatan: dataset.data.presensi_kegiatan,
    },
    ...(dataset.extra_tables && Object.keys(dataset.extra_tables).length > 0
      ? { extra_tables: dataset.extra_tables }
      : {}),
  };

  const formattedJson = JSON.stringify(payload, null, 2);
  const filename = buildBackupFilename('json', dataset.generatedAt);
  saveExportFile(formattedJson, filename, 'application/json;charset=utf-8');

  return {
    filename,
    format: 'json',
    generatedAt: dataset.metadata.waktu_backup,
    statistik: dataset.metadata.statistik,
  };
}
