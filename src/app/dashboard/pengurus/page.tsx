'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  fetchAllPengurus,
  saveNewPengurus,
  deletePengurusById,
  updatePengurus,
  LocalPengurus,
} from '@/lib/dataStore';
import FaceRegister from '@/components/FaceRegister';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
  UserPlus,
  Users,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Edit2,
  RefreshCw,
  Search,
  Fingerprint,
  ShieldCheck,
  UserCheck,
  UserX,
  ExternalLink,
  Power,
  X,
} from 'lucide-react';
import Link from 'next/link';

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

export default function RegistrasiPengurusPage() {
  const [nis, setNis] = useState<string>('');
  const [namaLengkap, setNamaLengkap] = useState<string>('');
  const [jabatan, setJabatan] = useState<string>(JABATAN_PRESETS[0]);
  const [customJabatan, setCustomJabatan] = useState<string>('');

  const [capturedDescriptor, setCapturedDescriptor] = useState<number[] | null>(null);
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [pengurusList, setPengurusList] = useState<LocalPengurus[]>([]);
  const [isLoadingList, setIsLoadingList] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);

  const [editingPengurus, setEditingPengurus] = useState<LocalPengurus | null>(null);
  const [editNama, setEditNama] = useState<string>('');
  const [editJabatan, setEditJabatan] = useState<string>('');
  const [editStatusAktif, setEditStatusAktif] = useState<boolean>(true);
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);

  const fetchPengurus = useCallback(async () => {
    setIsLoadingList(true);
    try {
      const data = await fetchAllPengurus();
      setPengurusList(data);
    } catch (err) {
      console.error('Error saat fetch pengurus:', err);
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    fetchPengurus();
  }, [fetchPengurus]);

  const handleFaceCaptured = (descriptor: number[], previewUrl: string) => {
    setCapturedDescriptor(descriptor);
    setCapturedPreview(previewUrl);
    setErrorMessage(null);
  };

  const handleResetFaceSample = () => {
    setCapturedDescriptor(null);
    setCapturedPreview(null);
  };

  const handleResetForm = () => {
    setNis('');
    setNamaLengkap('');
    setJabatan(JABATAN_PRESETS[0]);
    setCustomJabatan('');
    handleResetFaceSample();
    setErrorMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage(null);
    setErrorMessage(null);

    const finalJabatan = jabatan === 'Lainnya' ? customJabatan.trim() : jabatan;

    if (!nis.trim()) {
      setErrorMessage('Nomor Induk Siswa (NIS) wajib diisi.');
      return;
    }
    if (!namaLengkap.trim()) {
      setErrorMessage('Nama Lengkap pengurus wajib diisi.');
      return;
    }
    if (!finalJabatan) {
      setErrorMessage('Jabatan pengurus wajib dipilih atau diisi.');
      return;
    }
    if (!capturedDescriptor || capturedDescriptor.length !== 128) {
      setErrorMessage(
        'Sampel biometrik wajah belum diambil! Harap posisikan wajah ke webcam dan tekan "Ambil Sampel Wajah".'
      );
      return;
    }

    setIsSubmitting(true);

    try {
      await saveNewPengurus(
        nis.trim(),
        namaLengkap.trim(),
        finalJabatan,
        capturedDescriptor
      );

      setSuccessMessage(
        `Berhasil mendaftarkan ${namaLengkap.trim()} (${finalJabatan}) beserta profil biometrik wajah!`
      );
      handleResetForm();
      fetchPengurus();
    } catch (err: unknown) {
      console.error('Error proses simpan registrasi:', err);
      setErrorMessage(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan data.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeletePengurus = async (id: string, nama: string) => {
    if (
      !window.confirm(
        `Apakah Anda yakin ingin menghapus data pengurus "${nama}" beserta data biometrik wajahnya?`
      )
    ) {
      return;
    }

    setIsDeletingId(id);
    try {
      await deletePengurusById(id);
      fetchPengurus();
    } catch (err) {
      console.error('Gagal menghapus:', err);
      alert('Gagal menghapus pengurus.');
    } finally {
      setIsDeletingId(null);
    }
  };

  const handleOpenEdit = (p: LocalPengurus) => {
    setEditingPengurus(p);
    setEditNama(p.nama_lengkap);
    setEditJabatan(p.jabatan);
    setEditStatusAktif(p.status_aktif !== false);
  };

  const handleSaveEdit = async () => {
    if (!editingPengurus) return;
    setIsSavingEdit(true);

    try {
      await updatePengurus(editingPengurus.id, {
        nama_lengkap: editNama.trim(),
        jabatan: editJabatan.trim(),
        status_aktif: editStatusAktif,
      });

      setEditingPengurus(null);
      fetchPengurus();
    } catch (err) {
      console.error('Gagal update pengurus:', err);
      alert('Gagal menyimpan perubahan.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const filteredPengurus = pengurusList.filter(
    (p) =>
      p.nama_lengkap.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.nis.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.jabatan.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="container mx-auto max-w-7xl px-4 sm:px-6 py-8">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300 mb-2">
            <Fingerprint className="h-3.5 w-3.5" />
            Biometric Enrolment (Tahap 2)
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Registrasi Pengurus OSIS
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Formulir pendaftaran identitas anggota dan perekaman sampel biometrik wajah (128-dimensional descriptor).
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link href="/dashboard/scanner">
            <Button variant="outline" className="gap-2">
              <ExternalLink className="h-4 w-4" />
              Buka Scanner
            </Button>
          </Link>
          <Button
            variant="outline"
            onClick={fetchPengurus}
            disabled={isLoadingList}
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isLoadingList ? 'animate-spin' : ''}`} />
            Refresh Data
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-6">
          <Card className="border-slate-200/80 shadow-md dark:border-slate-800">
            <CardHeader className="bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
                  <UserPlus className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-lg">Formulir Pendaftaran &amp; Wajah</CardTitle>
                  <CardDescription>
                    Lengkapi identitas dan ambil sampel wajah menggunakan webcam.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <form onSubmit={handleSubmit}>
              <CardContent className="space-y-5 pt-6">
                {successMessage && (
                  <Alert variant="success" className="animate-in fade-in duration-300">
                    <CheckCircle2 className="h-4 w-4" />
                    <AlertTitle>Pendaftaran Berhasil!</AlertTitle>
                    <AlertDescription>{successMessage}</AlertDescription>
                  </Alert>
                )}

                {errorMessage && (
                  <Alert variant="destructive" className="animate-in fade-in duration-300">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Peringatan Pendaftaran</AlertTitle>
                    <AlertDescription>{errorMessage}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-2">
                  <Label htmlFor="nis" className="flex items-center justify-between">
                    <span>
                      Nomor Induk Siswa (NIS) <span className="text-red-500">*</span>
                    </span>
                    <span className="text-xs text-slate-500">Unik per siswa</span>
                  </Label>
                  <Input
                    id="nis"
                    type="text"
                    placeholder="Contoh: 20241001"
                    value={nis}
                    onChange={(e) => setNis(e.target.value)}
                    required
                    disabled={isSubmitting}
                    className="font-mono"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="nama_lengkap">
                    Nama Lengkap <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="nama_lengkap"
                    type="text"
                    placeholder="Contoh: Muhammad Rayhan"
                    value={namaLengkap}
                    onChange={(e) => setNamaLengkap(e.target.value)}
                    required
                    disabled={isSubmitting}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="jabatan">
                    Jabatan OSIS <span className="text-red-500">*</span>
                  </Label>
                  <Select
                    id="jabatan"
                    value={jabatan}
                    onChange={(e) => setJabatan(e.target.value)}
                    disabled={isSubmitting}
                  >
                    {JABATAN_PRESETS.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </Select>

                  {jabatan === 'Lainnya' && (
                    <div className="pt-2">
                      <Input
                        type="text"
                        placeholder="Ketik jabatan spesifik..."
                        value={customJabatan}
                        onChange={(e) => setCustomJabatan(e.target.value)}
                        required
                        disabled={isSubmitting}
                      />
                    </div>
                  )}
                </div>

                <div className="pt-2 space-y-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <Label className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                      <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      Perekaman Wajah Biometrik <span className="text-red-500">*</span>
                    </Label>
                    <Badge
                      variant={capturedDescriptor ? 'success' : 'outline'}
                      className="text-xs"
                    >
                      {capturedDescriptor ? 'Sampel Tersimpan' : 'Wajib Diambil'}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Sistem mengekstrak 128 fitur titik koordinat wajah unik secara lokal di browser.
                  </p>

                  <div className="mt-3">
                    <FaceRegister
                      onFaceCaptured={handleFaceCaptured}
                      onResetSample={handleResetFaceSample}
                      capturedDescriptor={capturedDescriptor}
                      capturedPreview={capturedPreview}
                      disabled={isSubmitting}
                    />
                  </div>
                </div>
              </CardContent>

              <CardFooter className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 py-4">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleResetForm}
                  disabled={isSubmitting}
                >
                  Reset Form
                </Button>

                <Button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    !nis.trim() ||
                    !namaLengkap.trim() ||
                    !(jabatan === 'Lainnya' ? customJabatan.trim() : jabatan.trim()) ||
                    !capturedDescriptor ||
                    capturedDescriptor.length !== 128
                  }
                  className="bg-blue-600 hover:bg-blue-700 text-white min-w-[160px] shadow-md shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      Menyimpan Data...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      Daftarkan Pengurus
                    </>
                  )}
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>

        <div className="lg:col-span-6 space-y-6">
          <Card className="border-slate-200/80 shadow-md dark:border-slate-800">
            <CardHeader className="bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-sm">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">Daftar Pengurus Terdaftar</CardTitle>
                    <CardDescription>
                      Total {pengurusList.length} pengurus tercatat dalam sistem.
                    </CardDescription>
                  </div>
                </div>

                <Badge variant="secondary" className="self-start sm:self-auto font-mono">
                  {pengurusList.filter((p) => p.face_descriptors && p.face_descriptors.length > 0).length}{' '}
                  Berwajah
                </Badge>
              </div>

              <div className="relative mt-3">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Cari berdasarkan NIS, nama, atau jabatan..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9"
                />
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {isLoadingList ? (
                <div className="flex flex-col items-center justify-center py-16 text-center text-slate-500">
                  <RefreshCw className="h-8 w-8 animate-spin text-blue-600 mb-3" />
                  <p className="text-sm font-medium">Memuat data pengurus...</p>
                </div>
              ) : filteredPengurus.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center text-slate-500 px-4">
                  <div className="h-12 w-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-3">
                    <Users className="h-6 w-6 text-slate-400" />
                  </div>
                  <p className="text-base font-semibold text-slate-700 dark:text-slate-300">
                    {searchQuery ? 'Tidak ada pengurus yang cocok' : 'Belum Ada Pengurus Terdaftar'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-xs">
                    {searchQuery
                      ? 'Coba sesuaikan kata kunci pencarian Anda.'
                      : 'Gunakan formulir di sebelah kiri untuk mendaftarkan pengurus OSIS beserta sampel biometrik wajah.'}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto max-h-[620px] overflow-y-auto">
                  <Table>
                    <TableHeader className="sticky top-0 bg-white dark:bg-slate-950 z-10">
                      <TableRow>
                        <TableHead className="w-[100px]">NIS</TableHead>
                        <TableHead>Nama &amp; Jabatan</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                        <TableHead className="text-center">Biometrik</TableHead>
                        <TableHead className="text-right">Aksi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredPengurus.map((p) => {
                        const hasFace = p.face_descriptors && p.face_descriptors.length > 0;
                        const isAktif = p.status_aktif !== false;

                        return (
                          <TableRow key={p.id}>
                            <TableCell className="font-mono font-medium text-xs">
                              {p.nis}
                            </TableCell>
                            <TableCell>
                              <div className="font-semibold text-slate-900 dark:text-white text-sm">
                                {p.nama_lengkap}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {p.jabatan}
                              </div>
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
                                <Badge variant="success" className="gap-1 text-[11px] py-0.5">
                                  <UserCheck className="h-3 w-3" />
                                  128-dim
                                </Badge>
                              ) : (
                                <Badge variant="warning" className="gap-1 text-[11px] py-0.5">
                                  <UserX className="h-3 w-3" />
                                  Belum Ada
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleOpenEdit(p)}
                                  className="h-8 w-8 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                                  title="Ubah Profil Pengurus"
                                >
                                  <Edit2 className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleDeletePengurus(p.id, p.nama_lengkap)}
                                  disabled={isDeletingId === p.id}
                                  className="h-8 w-8 text-red-600 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/50"
                                  title="Hapus Pengurus"
                                >
                                  {isDeletingId === p.id ? (
                                    <RefreshCw className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <Trash2 className="h-4 w-4" />
                                  )}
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
        </div>
      </div>

      {editingPengurus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Ubah Profil Pengurus
              </h3>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setEditingPengurus(null)}
                className="h-8 w-8"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-4">
              <div>
                <Label className="text-xs text-slate-500">NIS (Tidak dapat diubah)</Label>
                <Input value={editingPengurus.nis} disabled className="font-mono bg-slate-50 dark:bg-slate-800 dark:text-slate-300 mt-1" />
              </div>

              <div>
                <Label className="text-xs font-semibold">Nama Lengkap</Label>
                <Input
                  value={editNama}
                  onChange={(e) => setEditNama(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <Label className="text-xs font-semibold">Jabatan</Label>
                <Input
                  value={editJabatan}
                  onChange={(e) => setEditJabatan(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <Label className="text-sm font-semibold">Status Keanggotaan</Label>
                <Button
                  type="button"
                  variant={editStatusAktif ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setEditStatusAktif(!editStatusAktif)}
                  className={`gap-1.5 ${editStatusAktif ? 'bg-emerald-600 hover:bg-emerald-700' : 'text-slate-500'}`}
                >
                  <Power className="h-3.5 w-3.5" />
                  {editStatusAktif ? 'Aktif' : 'Nonaktif'}
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
              <Button
                variant="outline"
                onClick={() => setEditingPengurus(null)}
                disabled={isSavingEdit}
              >
                Batal
              </Button>
              <Button
                onClick={handleSaveEdit}
                disabled={isSavingEdit || !editNama.trim() || !editJabatan.trim()}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                {isSavingEdit ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  'Simpan Perubahan'
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
