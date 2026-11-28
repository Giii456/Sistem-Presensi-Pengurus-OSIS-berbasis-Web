import { fetchBackupDataset } from './export/helpers';
import { BackupTablesData } from './export/types';

export {
  exportBackupExcel,
  exportBackupPDF,
  exportBackupJSON,
  exportBackupSQL,
  fetchBackupDataset,
  buildBackupFilename,
  formatTanggalIndonesia,
} from './export';

export type {
  BackupFormat,
  BackupDataset,
  BackupMetadata,
  BackupStatistics,
  BackupTablesData,
  ExportResult,
} from './export';

export type BackupDataMap = BackupTablesData;

/**
 * Wrapper kompatibilitas untuk mengambil seluruh data tabel backup dari Supabase.
 */
export async function fetchAllBackupData(): Promise<BackupDataMap> {
  const dataset = await fetchBackupDataset();
  return dataset.data;
}
