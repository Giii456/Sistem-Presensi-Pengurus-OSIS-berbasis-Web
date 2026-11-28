import jsPDF from 'jspdf';
import autoTable, { UserOptions } from 'jspdf-autotable';
import {
  APP_NAME,
  BORDER_RGB,
  NAVY_RGB,
  ZEBRA_RGB,
  buildBackupFilename,
  fetchBackupDataset,
  formatFaceDescriptorStatus,
  formatJam,
  formatJamWIB,
  formatStatusAktif,
  formatTanggalIndonesia,
  safeText,
  saveExportFile,
} from './helpers';
import { BackupDataset, ExportResult } from './types';

interface JsPdfWithAutoTable extends jsPDF {
  lastAutoTable?: { finalY: number };
}

const PAGE_MARGIN = { top: 18, right: 14, bottom: 18, left: 14 };

function drawSectionHeading(
  doc: JsPdfWithAutoTable,
  title: string,
  subtitle: string,
  currentY: number
): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = currentY;
  if (y > pageHeight - 42) {
    doc.addPage();
    y = PAGE_MARGIN.top;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...NAVY_RGB);
  doc.text(title, PAGE_MARGIN.left, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(subtitle, PAGE_MARGIN.left, y + 4.5);

  return y + 7.5;
}

function renderFormalTable(
  doc: JsPdfWithAutoTable,
  startY: number,
  head: string[],
  body: (string | number)[][],
  columnStyles: UserOptions['columnStyles']
): number {
  if (body.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('(Belum ada data yang tercatat pada bagian ini)', PAGE_MARGIN.left, startY + 3);
    return startY + 12;
  }

  autoTable(doc, {
    startY,
    head: [head],
    body,
    theme: 'grid',
    margin: PAGE_MARGIN,
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: { top: 2.5, right: 2.5, bottom: 2.5, left: 2.5 },
      textColor: [30, 41, 59],
      lineColor: BORDER_RGB,
      lineWidth: 0.2,
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: NAVY_RGB,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
      valign: 'middle',
      cellPadding: { top: 3.2, right: 2.5, bottom: 3.2, left: 2.5 },
    },
    alternateRowStyles: {
      fillColor: ZEBRA_RGB,
    },
    columnStyles,
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 10;
}

/**
 * Menambahkan footer resmi pada seluruh halaman PDF:
 * Kiri: "Sistem Presensi OSIS - Dokumen Arsip Resmi"
 * Kanan: "Halaman X dari Y"
 */
function applyDocumentFooters(doc: JsPdfWithAutoTable): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const footerLineY = pageHeight - 13;
  const footerTextY = pageHeight - 8.5;

  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);

    doc.setDrawColor(...BORDER_RGB);
    doc.setLineWidth(0.3);
    doc.line(PAGE_MARGIN.left, footerLineY, pageWidth - PAGE_MARGIN.right, footerLineY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `${APP_NAME} - Dokumen Arsip Resmi`,
      PAGE_MARGIN.left,
      footerTextY
    );
    doc.text(
      `Halaman ${page} dari ${totalPages}`,
      pageWidth - PAGE_MARGIN.right,
      footerTextY,
      { align: 'right' }
    );
  }
}

/**
 * Generator Export PDF (.pdf) menggunakan `jspdf` dan `jspdf-autotable`
 * dengan Kop Laporan resmi, kotak metadata, tabel Navy Blue, dan footer otomatis.
 */
export async function exportBackupPDF(
  existingDataset?: BackupDataset
): Promise<ExportResult> {
  const dataset = existingDataset ?? (await fetchBackupDataset());
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  }) as JsPdfWithAutoTable;

  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - PAGE_MARGIN.left - PAGE_MARGIN.right;
  const tanggalCetak = formatTanggalIndonesia(dataset.generatedAt, true);

  // KOP / HEADER LAPORAN RESMI (Halaman 1)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...NAVY_RGB);
  doc.text('ORGANISASI SISWA INTRA SEKOLAH (OSIS)', PAGE_MARGIN.left, 14);

  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text('LAPORAN ARSIP & BACKUP DATABASE', PAGE_MARGIN.left, 20.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `${APP_NAME} — Rekapitulasi Data Pengurus, Jadwal Kegiatan, dan Log Kehadiran`,
    PAGE_MARGIN.left,
    25.5
  );

  // Aksen garis bawah tebal Navy Blue (#1E3A8A)
  doc.setDrawColor(...NAVY_RGB);
  doc.setLineWidth(1.1);
  doc.line(PAGE_MARGIN.left, 28.5, pageWidth - PAGE_MARGIN.right, 28.5);
  doc.setLineWidth(0.3);
  doc.line(PAGE_MARGIN.left, 29.8, pageWidth - PAGE_MARGIN.right, 29.8);

  // Kotak Info Metadata
  const boxY = 33;
  const boxH = 16;
  doc.setFillColor(...ZEBRA_RGB);
  doc.setDrawColor(...BORDER_RGB);
  doc.setLineWidth(0.35);
  doc.roundedRect(PAGE_MARGIN.left, boxY, contentWidth, boxH, 2, 2, 'FD');

  const metaColumns = [
    { label: 'TANGGAL CETAK', value: tanggalCetak },
    {
      label: 'PENGURUS & WAJAH',
      value: `${dataset.metadata.statistik.total_pengurus} Orang (${dataset.insights.wajahTerdaftar} Biometrik / ${dataset.insights.persentaseWajah}%)`,
    },
    {
      label: 'JADWAL KEGIATAN',
      value: `${dataset.metadata.statistik.total_kegiatan} Agenda (${dataset.insights.kegiatanSelesai} Selesai)`,
    },
    {
      label: 'REKAP PRESENSI (H / S / A)',
      value: `${dataset.metadata.statistik.total_presensi} Data (${dataset.insights.persenHadir}% / ${dataset.insights.persenSakit}% / ${dataset.insights.persenAlpa}%)`,
    },
  ];

  const colStep = contentWidth / metaColumns.length;
  metaColumns.forEach((item, idx) => {
    const x = PAGE_MARGIN.left + 4 + idx * colStep;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...NAVY_RGB);
    doc.text(item.label, x, boxY + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(item.value, x, boxY + 11.2);

    if (idx > 0) {
      doc.setDrawColor(...BORDER_RGB);
      doc.setLineWidth(0.25);
      doc.line(
        PAGE_MARGIN.left + idx * colStep,
        boxY + 2.5,
        PAGE_MARGIN.left + idx * colStep,
        boxY + boxH - 2.5
      );
    }
  });

  let currentY = boxY + boxH + 8;

  // Lookup maps untuk keterbacaan tabel Rekap Presensi
  const pengurusMap = new Map(
    dataset.data.pengurus_osis.map((p) => [p.id, p])
  );
  const kegiatanMap = new Map(
    dataset.data.kegiatan.map((k) => [k.id, k])
  );

  // BAGIAN 1: DATA PENGURUS
  currentY = drawSectionHeading(
    doc,
    'A. Data Pengurus OSIS',
    `Total ${dataset.data.pengurus_osis.length} pengurus terdaftar dalam sistem`,
    currentY
  );

  currentY = renderFormalTable(
    doc,
    currentY,
    ['No', 'NIS', 'Nama Lengkap', 'Jabatan', 'Biometrik Wajah', 'Status', 'Terdaftar Pada'],
    dataset.data.pengurus_osis.map((item, idx) => [
      idx + 1,
      safeText(item.nis),
      safeText(item.nama),
      safeText(item.jabatan),
      formatFaceDescriptorStatus(item.face_descriptor),
      formatStatusAktif(item.status_aktif),
      formatTanggalIndonesia(item.created_at, true),
    ]),
    {
      0: { halign: 'center', cellWidth: 11 },
      1: { halign: 'center', cellWidth: 28 },
      2: { halign: 'left', cellWidth: 56 },
      3: { halign: 'left', cellWidth: 48 },
      4: { halign: 'center', cellWidth: 34 },
      5: { halign: 'center', cellWidth: 24 },
      6: { halign: 'center', cellWidth: 48 },
    }
  );

  // BAGIAN 2: JADWAL KEGIATAN
  currentY = drawSectionHeading(
    doc,
    'B. Jadwal Kegiatan OSIS',
    `Total ${dataset.data.kegiatan.length} agenda kegiatan tercatat`,
    currentY
  );

  currentY = renderFormalTable(
    doc,
    currentY,
    ['No', 'Nama Kegiatan', 'Tanggal', 'Waktu', 'Lokasi', 'Toleransi', 'Status'],
    dataset.data.kegiatan.map((item, idx) => [
      idx + 1,
      safeText(item.nama_kegiatan),
      formatTanggalIndonesia(item.tanggal, false),
      `${formatJam(item.jam_mulai)} - ${formatJam(item.jam_selesai)} WIB`,
      safeText(item.lokasi),
      `${item.toleransi_menit ?? 0} Menit`,
      safeText(item.status),
    ]),
    {
      0: { halign: 'center', cellWidth: 11 },
      1: { halign: 'left', cellWidth: 68 },
      2: { halign: 'center', cellWidth: 38 },
      3: { halign: 'center', cellWidth: 38 },
      4: { halign: 'left', cellWidth: 52 },
      5: { halign: 'center', cellWidth: 24 },
      6: { halign: 'center', cellWidth: 28 },
    }
  );

  // BAGIAN 3: REKAP PRESENSI
  currentY = drawSectionHeading(
    doc,
    'C. Rekapitulasi Presensi Kegiatan',
    `Total ${dataset.data.presensi_kegiatan.length} catatan (Hadir: ${dataset.insights.presensiHadir}, Sakit: ${dataset.insights.presensiSakit}, Alpa: ${dataset.insights.presensiAlpha})`,
    currentY
  );

  renderFormalTable(
    doc,
    currentY,
    ['No', 'Nama Pengurus', 'NIS', 'Jabatan', 'Nama Kegiatan', 'Tanggal', 'Jam Hadir', 'Status', 'Keterangan'],
    dataset.data.presensi_kegiatan.map((item, idx) => {
      const pengurus = pengurusMap.get(item.pengurus_id);
      const kegiatan = kegiatanMap.get(item.kegiatan_id);
      const note = item.keterangan ?? item.catatan ?? null;
      return [
        idx + 1,
        safeText(pengurus?.nama, item.pengurus_id),
        safeText(pengurus?.nis),
        safeText(pengurus?.jabatan),
        safeText(kegiatan?.nama_kegiatan, item.kegiatan_id),
        formatTanggalIndonesia(kegiatan?.tanggal ?? item.waktu_hadir, false),
        formatJamWIB(item.waktu_hadir),
        safeText(item.status_kehadiran),
        safeText(note),
      ];
    }),
    {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'left', cellWidth: 40 },
      2: { halign: 'center', cellWidth: 22 },
      3: { halign: 'left', cellWidth: 32 },
      4: { halign: 'left', cellWidth: 46 },
      5: { halign: 'center', cellWidth: 30 },
      6: { halign: 'center', cellWidth: 22 },
      7: { halign: 'center', cellWidth: 20 },
      8: { halign: 'left', cellWidth: 47 },
    }
  );

  // Footer halaman otomatis di setiap halaman
  applyDocumentFooters(doc);

  const filename = buildBackupFilename('pdf', dataset.generatedAt);
  const pdfBlob = doc.output('blob');
  saveExportFile(pdfBlob, filename, 'application/pdf');

  return {
    filename,
    format: 'pdf',
    generatedAt: dataset.metadata.waktu_backup,
    statistik: dataset.metadata.statistik,
  };
}
