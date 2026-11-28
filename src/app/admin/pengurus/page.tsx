'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  fetchPengurusOsisList,
  savePengurusOsis,
  updatePengurusOsis,
  updatePengurusOsisBiometric,
  deletePengurusOsis,
  deletePengurusOsisBiometric,
} from '@/lib/dataStore';
import { PengurusOsis } from '@/types/database';
import FaceRegister from '@/components/FaceRegister';
import TambahPengurusModal from '@/components/admin/TambahPengurusModal';
import ImportExcelModal from '@/components/admin/ImportExcelModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Users,
  UserPlus,
  Camera,
  Edit2,
  Trash2,
  Search,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  UserCheck,
  UserX,
  Sparkles,
  Power,
  ShieldCheck,
  FileSpreadsheet,
} from 'lucide-react';

const JABATAN_PRESETS = [
  'Ketua Umum OSIS',
  'Wakil Ketua OSIS',
  'Sekretaris 1',
  'Sekretaris 2',
  'Bendahara 1',
  'Bendahara 2',
  'Ketua Sekbid 1 (Ketaqwaan)',
  'Ketua Sekbid 2 (Budi Pekerti & Karakter)',
  'Ketua Sekbid 3 (Kepemimpinan & Bela Negara)',
  'Ketua Sekbid 4 (Prestasi Akademik & Seni)',
  'Ketua Sekbid 5 (Teknologi Informasi & Multimedia)',
  'Ketua Sekbid 6 (Olahraga & Kesehatan)',
  'Anggota Sekbid',
  'Lainnya',
];

export default function AdminPengurusPage() {
  const router = useRouter();
  const [pengurusList, setPengurusList] = useState<PengurusOsis[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'registered' | 'unregistered'>('all');

  const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);

  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);

  const [isEditDialogOpen, setIsEditDialogOpen] = useState<boolean>(false);
  const [editingPengurus, setEditingPengurus] = useState<PengurusOsis | null>(null);
  const [formNama, setFormNama] = useState<string>('');
  const [formNis, setFormNis] = useState<string>('');
  const [formJabatan, setFormJabatan] = useState<string>(JABATAN_PRESETS[0]);
  const [customJabatan, setCustomJabatan] = useState<string>('');
  const [formStatusAktif, setFormStatusAktif] = useState<boolean>(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmittingForm, setIsSubmittingForm] = useState<boolean>(false);

  const [scanningPengurus, setScanningPengurus] = useState<PengurusOsis | null>(null);
  const [isScanDialogOpen, setIsScanDialogOpen] = useState<boolean>(false);
  const [tempCapturedDescriptor, setTempCapturedDescriptor] = useState<number[] | null>(null);
  const [tempCapturedPreview, setTempCapturedPreview] = useState<string | null>(null);
  const [isSavingBiometric, setIsSavingBiometric] = useState<boolean>(false);
  const [scanFeedback, setScanFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => {
        setToast(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await fetchPengurusOsisList();
      setPengurusList(data);
    } catch (err) {
      console.error('Error load pengurus_osis:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOpenAddDialog = () => {
    setIsAddModalOpen(true);
  };

  const handleOpenEditDialog = (p: PengurusOsis) => {
    setEditingPengurus(p);
    setFormNama(p.nama);
    setFormNis(p.nis);
    if (JABATAN_PRESETS.includes(p.jabatan)) {
      setFormJabatan(p.jabatan);
      setCustomJabatan('');
    } else {
      setFormJabatan('Lainnya');
      setCustomJabatan(p.jabatan);
    }
    setFormStatusAktif(p.status_aktif !== false);
    setFormError(null);
    setIsEditDialogOpen(true);
  };

  const handleSubmitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!editingPengurus) return;

    const finalJabatan = formJabatan === 'Lainnya' ? customJabatan.trim() : formJabatan;

    if (!formNama.trim()) {
      setFormError('Nama lengkap pengurus wajib diisi.');
      return;
    }
    if (!finalJabatan) {
      setFormError('Jabatan pengurus wajib dipilih.');
      return;
    }

    setIsSubmittingForm(true);

    try {
      await updatePengurusOsis(editingPengurus.id, {
        nama: formNama.trim(),
        nis: formNis.trim(),
        jabatan: finalJabatan,
        status_aktif: formStatusAktif,
      });
      setToast({ type: 'success', message: `Data pengurus "${formNama}" berhasil diperbarui.` });
      setIsEditDialogOpen(false);
      await loadData();
      router.refresh();
    } catch (err: unknown) {
      console.error('Submit edit pengurus error:', err);
      setFormError(err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan data.');
    } finally {
      setIsSubmittingForm(false);
    }
  };

  const handleDeletePengurus = async (id: string, nama: string) => {
    if (!window.confirm(`Apakah Anda yakin ingin menghapus data pengurus "${nama}" beserta biometrik wajahnya?`)) {
      return;
    }

    try {
      await deletePengurusOsis(id);
      setToast({ type: 'success', message: `Pengurus "${nama}" berhasil dihapus.` });
      await loadData();
      router.refresh();
    } catch (err) {
      console.error('Delete error:', err);
      setToast({ type: 'error', message: 'Gagal menghapus data pengurus.' });
    }
  };

  const handleOpenBiometricScanner = (p: PengurusOsis) => {
    setScanningPengurus(p);
    setTempCapturedDescriptor(null);
    setTempCapturedPreview(null);
    setScanFeedback(null);
    setIsScanDialogOpen(true);
  };

  const handleSaveBiometricSample = async () => {
    if (!scanningPengurus || !tempCapturedDescriptor || tempCapturedDescriptor.length !== 128) {
      setScanFeedback({ type: 'error', message: 'Sampel wajah belum valid atau belum diambil.' });
      return;
    }

    setIsSavingBiometric(true);
    setScanFeedback(null);

    try {
      await updatePengurusOsisBiometric(scanningPengurus.id, tempCapturedDescriptor);
      setToast({
        type: 'success',
        message: `Biometrik wajah untuk "${scanningPengurus.nama}" berhasil disimpan & ditautkan ke sistem!`,
      });
      setIsScanDialogOpen(false);
      await loadData();
      router.refresh();
    } catch (err: unknown) {
      console.error('Error simpan biometrik:', err);
      setScanFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menyimpan biometrik ke database.',
      });
    } finally {
      setIsSavingBiometric(false);
    }
  };

  const filteredList = useMemo(() => {
    return pengurusList.filter((p) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        p.nama.toLowerCase().includes(q) ||
        p.nis.toLowerCase().includes(q) ||
        p.jabatan.toLowerCase().includes(q);

      const hasFace = Array.isArray(p.face_descriptor) && p.face_descriptor.length === 128;
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'registered' && hasFace) ||
        (statusFilter === 'unregistered' && !hasFace);

      return matchSearch && matchStatus;
    });
  }, [pengurusList, searchQuery, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 dark:bg-blue-950 px-3 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300 mb-2">
            <Users className="h-3.5 w-3.5" />
            <span>Manajemen Pengurus &amp; Biometrik</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Kelola Pengurus &amp; Pendaftaran Wajah
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Data identitas pengurus OSIS beserta integrasi pemindaian biometrik wajah 128-dimensi per anggota.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => setIsImportModalOpen(true)}
            className="border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 text-xs gap-1.5 shadow-sm"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Import Data Excel
          </Button>

          <Button
            onClick={handleOpenAddDialog}
            className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5 shadow-md shadow-blue-500/20"
          >
            <UserPlus className="h-4 w-4" />
            Tambah Pengurus Baru
          </Button>
        </div>
      </div>

      {toast && (
        <Alert
          variant={toast.type === 'success' ? 'success' : 'destructive'}
          className="animate-in fade-in"
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          <AlertTitle>{toast.type === 'success' ? 'Berhasil' : 'Perhatian'}</AlertTitle>
          <AlertDescription className="text-xs">{toast.message}</AlertDescription>
        </Alert>
      )}

      <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
        <CardContent className="p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              type="text"
              placeholder="Cari berdasarkan nama, NIS, atau jabatan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 text-xs h-9"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'registered' | 'unregistered')
              }
              className="h-9 text-xs w-44"
            >
              <option value="all">Semua Status Wajah</option>
              <option value="registered">Wajah Terdaftar</option>
              <option value="unregistered">Belum Ada Wajah</option>
            </Select>

            <Button
              variant="outline"
              size="icon"
              onClick={loadData}
              disabled={isLoading}
              className="h-9 w-9"
              title="Refresh tabel"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
        <CardHeader className="py-4 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Daftar Anggota OSIS</CardTitle>
            <CardDescription className="text-xs">
              Total {filteredList.length} pengurus ditampilkan
            </CardDescription>
          </div>

          <Badge variant="secondary" className="font-mono text-xs">
            {pengurusList.filter((p) => Array.isArray(p.face_descriptor) && p.face_descriptor.length === 128).length} / {pengurusList.length} Wajah Siap
          </Badge>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-20 text-center text-slate-400">
              <RefreshCw className="h-7 w-7 animate-spin mx-auto text-blue-500 mb-2" />
              <p className="text-xs">Memuat data pengurus...</p>
            </div>
          ) : filteredList.length === 0 ? (
            <div className="py-20 text-center text-slate-400 px-4">
              <Users className="h-10 w-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Tidak ada data pengurus yang cocok
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Gunakan tombol &quot;Tambah Pengurus Baru&quot; untuk menambahkan anggota.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[120px]">NIS</TableHead>
                    <TableHead>Nama Pengurus</TableHead>
                    <TableHead>Jabatan</TableHead>
                    <TableHead className="text-center">Status Keanggotaan</TableHead>
                    <TableHead className="text-center">Status Wajah Biometrik</TableHead>
                    <TableHead className="text-right">Aksi Terintegrasi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredList.map((p) => {
                    const hasFace = Array.isArray(p.face_descriptor) && p.face_descriptor.length === 128;
                    const isAktif = p.status_aktif !== false;

                    return (
                      <TableRow key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/60">
                        <TableCell className="font-mono font-medium text-xs text-slate-700 dark:text-slate-300">
                          {p.nis}
                        </TableCell>

                        <TableCell>
                          <span className="font-bold text-slate-900 dark:text-white text-sm">
                            {p.nama}
                          </span>
                        </TableCell>

                        <TableCell className="text-xs text-slate-600 dark:text-slate-300">
                          {p.jabatan}
                        </TableCell>

                        <TableCell className="text-center">
                          <Badge
                            variant={isAktif ? 'success' : 'secondary'}
                            className="text-[10px] py-0.5"
                          >
                            {isAktif ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        </TableCell>

                        <TableCell className="text-center">
                          {hasFace ? (
                            <Badge variant="success" className="gap-1 text-[11px] py-0.5 shadow-sm">
                              <UserCheck className="h-3 w-3" />
                              Terdaftar (128-dim)
                            </Badge>
                          ) : (
                            <Badge variant="warning" className="gap-1 text-[11px] py-0.5">
                              <UserX className="h-3 w-3" />
                              Belum Terdaftar
                            </Badge>
                          )}
                        </TableCell>

                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant={hasFace ? 'outline' : 'default'}
                              onClick={() => handleOpenBiometricScanner(p)}
                              className={`h-8 text-xs gap-1.5 ${
                                hasFace
                                  ? 'border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300'
                                  : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                              }`}
                              title={hasFace ? 'Kelola dan perbarui data biometrik wajah' : 'Pindai dan rekam biometrik wajah baru'}
                            >
                              <Camera className="h-3.5 w-3.5" />
                              <span>{hasFace ? 'Kelola Wajah' : 'Scan Biometrik'}</span>
                            </Button>

                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleOpenEditDialog(p)}
                              className="h-8 w-8 text-slate-600 hover:text-blue-600"
                              title="Edit Biodata"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>

                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeletePengurus(p.id, p.nama)}
                              className="h-8 w-8 text-slate-600 hover:text-red-600"
                              title="Hapus Pengurus"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <TambahPengurusModal
        open={isAddModalOpen}
        onOpenChange={setIsAddModalOpen}
        onSuccess={async (newPengurus) => {
          const hasFace =
            Array.isArray(newPengurus.face_descriptor) &&
            newPengurus.face_descriptor.length === 128;
          setToast({
            type: 'success',
            message: hasFace
              ? `Pengurus "${newPengurus.nama}" dan data wajah biometrik (128-dimensi) berhasil didaftarkan!`
              : `Pengurus "${newPengurus.nama}" berhasil ditambahkan dan langsung tersedia di Presensi Manual.`,
          });
          await loadData();
          router.refresh();
        }}
      />

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">
              Ubah Data Profil Pengurus
            </DialogTitle>
            <DialogDescription className="text-xs">
              Perbarui identitas atau status keaktifan anggota OSIS.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitEdit} className="space-y-4 pt-2">
            {formError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Validasi Gagal</AlertTitle>
                <AlertDescription className="text-xs">{formError}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="edit-nis" className="text-xs font-semibold">
                Nomor Induk Siswa (NIS)
              </Label>
              <Input
                id="edit-nis"
                type="text"
                value={formNis}
                disabled
                className="text-xs font-mono bg-slate-50 dark:bg-slate-800 text-slate-500 cursor-not-allowed"
              />
              <p className="text-[10px] text-slate-400">NIS tidak dapat diubah karena merupakan kunci biometrik.</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-nama" className="text-xs font-semibold">
                Nama Lengkap Pengurus <span className="text-red-500">*</span>
              </Label>
              <Input
                id="edit-nama"
                type="text"
                placeholder="Contoh: Muhammad Rayhan"
                value={formNama}
                onChange={(e) => setFormNama(e.target.value)}
                required
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-jabatan" className="text-xs font-semibold">
                Jabatan OSIS <span className="text-red-500">*</span>
              </Label>
              <Select
                id="edit-jabatan"
                value={formJabatan}
                onChange={(e) => setFormJabatan(e.target.value)}
                className="text-xs"
              >
                {JABATAN_PRESETS.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </Select>

              {formJabatan === 'Lainnya' && (
                <div className="pt-2">
                  <Input
                    type="text"
                    placeholder="Ketik jabatan spesifik..."
                    value={customJabatan}
                    onChange={(e) => setCustomJabatan(e.target.value)}
                    required
                    className="text-xs"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Status Keaktifan:
              </span>
              <Button
                type="button"
                variant={formStatusAktif ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFormStatusAktif(!formStatusAktif)}
                className={`text-xs gap-1.5 ${
                  formStatusAktif ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'text-slate-500'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                {formStatusAktif ? 'Pengurus Aktif' : 'Nonaktif'}
              </Button>
            </div>

            <DialogFooter className="pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditDialogOpen(false)}
                disabled={isSubmittingForm}
                className="text-xs"
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmittingForm}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5"
              >
                {isSubmittingForm ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Simpan Perubahan
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={isScanDialogOpen} onOpenChange={setIsScanDialogOpen}>
        <DialogContent className="max-w-md sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg font-bold flex items-center gap-2">
              <Camera className="h-5 w-5 text-blue-600" />
              <span>
                {scanningPengurus && Array.isArray(scanningPengurus.face_descriptor) && scanningPengurus.face_descriptor.length === 128
                  ? 'Kelola Biometrik Wajah'
                  : 'Pindai & Rekam Wajah Biometrik'}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              Merekam biometrik wajah untuk: <strong>{scanningPengurus?.nama}</strong> (NIS: {scanningPengurus?.nis} &bull; {scanningPengurus?.jabatan}).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-1">
            {scanningPengurus && Array.isArray(scanningPengurus.face_descriptor) && scanningPengurus.face_descriptor.length === 128 && !tempCapturedDescriptor && (
              <div className="flex items-center justify-between rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 p-3">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-emerald-600" />
                  <span className="text-xs text-blue-950 dark:text-blue-200 font-medium">
                    Wajah Terdaftar (128-Dimensi Siap)
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    if (window.confirm(`Hapus data biometrik wajah untuk "${scanningPengurus.nama}"? Anggota harus discan ulang untuk presensi.`)) {
                      await deletePengurusOsisBiometric(scanningPengurus.id);
                      setToast({ type: 'success', message: `Biometrik wajah "${scanningPengurus.nama}" berhasil dihapus.` });
                      setIsScanDialogOpen(false);
                      await loadData();
                      router.refresh();
                    }
                  }}
                  className="text-xs text-red-600 hover:text-red-700 hover:bg-red-50 h-7 px-2"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1" />
                  Hapus Biometrik
                </Button>
              </div>
            )}

            {scanFeedback && (
              <Alert variant={scanFeedback.type === 'success' ? 'success' : 'destructive'}>
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Status Pemindaian</AlertTitle>
                <AlertDescription className="text-xs">{scanFeedback.message}</AlertDescription>
              </Alert>
            )}

            <FaceRegister
              onFaceCaptured={(descriptor, previewUrl) => {
                setTempCapturedDescriptor(descriptor);
                setTempCapturedPreview(previewUrl);
                setScanFeedback(null);
              }}
              onResetSample={() => {
                setTempCapturedDescriptor(null);
                setTempCapturedPreview(null);
              }}
              capturedDescriptor={tempCapturedDescriptor}
              capturedPreview={tempCapturedPreview}
              disabled={isSavingBiometric}
            />

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsScanDialogOpen(false)}
                disabled={isSavingBiometric}
                className="text-xs"
              >
                Tutup
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSaveBiometricSample}
                disabled={!tempCapturedDescriptor || isSavingBiometric}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5 shadow-md shadow-emerald-500/20"
              >
                {isSavingBiometric ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Menyimpan ke Supabase...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Simpan Biometrik Wajah
                  </>
                )}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <ImportExcelModal
        open={isImportModalOpen}
        onOpenChange={setIsImportModalOpen}
        onSuccess={async () => {
          setToast({
            type: 'success',
            message: 'Data pengurus dari file Excel berhasil diimpor & disinkronkan ke Supabase!',
          });
          await loadData();
          router.refresh();
        }}
      />
    </div>
  );
}
