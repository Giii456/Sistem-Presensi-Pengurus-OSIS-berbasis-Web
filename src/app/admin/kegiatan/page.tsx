'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  fetchAllKegiatan,
  createKegiatan,
  updateKegiatan,
  deleteKegiatan,
} from '@/lib/dataStore';
import { Kegiatan, KegiatanStatus } from '@/types/database';
import { getEventStatus } from '@/lib/kegiatanUtils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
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
  Calendar,
  Clock,
  MapPin,
  Plus,
  Search,
  Camera,
  ClipboardList,
  Edit2,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Play,
  Check,
  Archive,
  Layers,
} from 'lucide-react';
import Link from 'next/link';

export default function AdminKegiatanPage() {
  const [kegiatanList, setKegiatanList] = useState<Kegiatan[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTab, setActiveTab] = useState<string>('all');

  const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false);
  const [editingKegiatan, setEditingKegiatan] = useState<Kegiatan | null>(null);
  const [formNama, setFormNama] = useState<string>('');
  const [formDeskripsi, setFormDeskripsi] = useState<string>('');
  const [formLokasi, setFormLokasi] = useState<string>('');
  const [formTanggal, setFormTanggal] = useState<string>('');
  const [formJamMulai, setFormJamMulai] = useState<string>('08:00');
  const [formJamSelesai, setFormJamSelesai] = useState<string>('11:00');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const previewStatus = useMemo(() => {
    return getEventStatus({
      tanggal: formTanggal,
      jam_mulai: formJamMulai,
      jam_selesai: formJamSelesai,
    });
  }, [formTanggal, formJamMulai, formJamSelesai]);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await fetchAllKegiatan();
      setKegiatanList(data);
    } catch (err) {
      console.error('Error load kegiatan:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOpenAddDialog = () => {
    setEditingKegiatan(null);
    setFormNama('');
    setFormDeskripsi('');
    setFormLokasi('');
    setFormTanggal(new Date().toISOString().slice(0, 10));
    setFormJamMulai('08:00');
    setFormJamSelesai('11:00');
    setFormError(null);
    setIsDialogOpen(true);
  };

  const handleOpenEditDialog = (item: Kegiatan) => {
    setEditingKegiatan(item);
    setFormNama(item.nama_kegiatan);
    setFormDeskripsi(item.deskripsi || '');
    setFormLokasi(item.lokasi || '');
    setFormTanggal(item.tanggal);
    setFormJamMulai(item.jam_mulai.slice(0, 5));
    setFormJamSelesai(item.jam_selesai.slice(0, 5));
    setFormError(null);
    setIsDialogOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formNama.trim()) {
      setFormError('Nama kegiatan wajib diisi.');
      return;
    }
    if (!formTanggal) {
      setFormError('Tanggal kegiatan wajib diisi.');
      return;
    }
    if (!formJamMulai || !formJamSelesai) {
      setFormError('Jam pelaksanaan wajib diisi.');
      return;
    }
    if (formJamSelesai <= formJamMulai) {
      setFormError('Jam selesai harus lebih besar dari jam mulai.');
      return;
    }

    setIsSubmitting(true);

    try {
      if (editingKegiatan) {
        await updateKegiatan(editingKegiatan.id, {
          nama_kegiatan: formNama.trim(),
          deskripsi: formDeskripsi.trim() || null,
          lokasi: formLokasi.trim() || null,
          tanggal: formTanggal,
          jam_mulai: formJamMulai,
          jam_selesai: formJamSelesai,
        });
        setToast({ type: 'success', message: `Kegiatan "${formNama}" berhasil diperbarui!` });
      } else {
        await createKegiatan({
          nama_kegiatan: formNama.trim(),
          deskripsi: formDeskripsi.trim() || null,
          lokasi: formLokasi.trim() || null,
          tanggal: formTanggal,
          jam_mulai: formJamMulai,
          jam_selesai: formJamSelesai,
          created_by: 'admin',
        } as any);
        setToast({ type: 'success', message: `Kegiatan baru "${formNama}" berhasil ditambahkan!` });
      }

      setIsDialogOpen(false);
      loadData();
    } catch (err: unknown) {
      console.error('Submit kegiatan error:', err);
      setFormError(err instanceof Error ? err.message : 'Terjadi kesalahan sistem.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickStatusChange = async (item: Kegiatan, newStatus: KegiatanStatus) => {
    try {
      await updateKegiatan(item.id, { status: newStatus });
      setToast({
        type: 'success',
        message: `Status kegiatan "${item.nama_kegiatan}" diubah menjadi "${newStatus}".`,
      });
      loadData();
    } catch {
      setToast({ type: 'error', message: 'Gagal memperbarui status kegiatan.' });
    }
  };

  const handleDeleteKegiatan = async (id: string, nama: string) => {
    if (!window.confirm(`Apakah Anda yakin ingin menghapus agenda kegiatan "${nama}"? Semua riwayat presensi terkait juga akan terhapus.`)) {
      return;
    }

    try {
      await deleteKegiatan(id);
      setToast({ type: 'success', message: `Kegiatan "${nama}" berhasil dihapus.` });
      loadData();
    } catch (err) {
      console.error('Delete error:', err);
      setToast({ type: 'error', message: 'Gagal menghapus kegiatan.' });
    }
  };

  const filteredKegiatan = useMemo(() => {
    return kegiatanList.filter((k) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        k.nama_kegiatan.toLowerCase().includes(q) ||
        (k.lokasi && k.lokasi.toLowerCase().includes(q)) ||
        (k.deskripsi && k.deskripsi.toLowerCase().includes(q));

      const isBerlangsung = k.status === 'Berlangsung' || k.status === 'aktif';
      const isAkanDatang = k.status === 'Akan Datang' || k.status === 'draft';
      const isSelesai = k.status === 'Selesai' || k.status === 'selesai';

      let matchTab = true;
      if (activeTab === 'berlangsung') matchTab = isBerlangsung;
      else if (activeTab === 'akandatang') matchTab = isAkanDatang;
      else if (activeTab === 'selesai') matchTab = isSelesai;

      return matchSearch && matchTab;
    });
  }, [kegiatanList, searchQuery, activeTab]);

  const getStatusBadge = (st: KegiatanStatus) => {
    if (st === 'Berlangsung' || st === 'aktif') {
      return (
        <Badge className="bg-emerald-600 text-white font-medium text-[11px] gap-1 shadow-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
          Berlangsung
        </Badge>
      );
    }
    if (st === 'Selesai' || st === 'selesai') {
      return (
        <Badge variant="secondary" className="font-medium text-[11px]">
          Selesai
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="border-blue-400 text-blue-600 dark:text-blue-400 font-medium text-[11px]">
        Akan Datang
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 dark:bg-indigo-950 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-2">
            <Calendar className="h-3.5 w-3.5" />
            <span>Sistem Kegiatan Dinamis</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Kelola Kegiatan OSIS
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Jadwalkan agenda rapat, aktifkan sesi pemindai presensi wajah, dan periksa rekapitulasi kehadiran per acara.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={handleOpenAddDialog}
            className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5 shadow-md shadow-blue-500/20"
          >
            <Plus className="h-4 w-4" />
            Tambah Kegiatan Baru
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

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-auto">
          <TabsList className="bg-slate-200/70 dark:bg-slate-800">
            <TabsTrigger value="all">Semua ({kegiatanList.length})</TabsTrigger>
            <TabsTrigger value="berlangsung">
              Berlangsung (
              {kegiatanList.filter((k) => k.status === 'Berlangsung' || k.status === 'aktif').length}
              )
            </TabsTrigger>
            <TabsTrigger value="akandatang">
              Akan Datang (
              {kegiatanList.filter((k) => k.status === 'Akan Datang' || k.status === 'draft').length}
              )
            </TabsTrigger>
            <TabsTrigger value="selesai">
              Selesai (
              {kegiatanList.filter((k) => k.status === 'Selesai' || k.status === 'selesai').length}
              )
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            type="text"
            placeholder="Cari kegiatan atau lokasi..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 text-xs h-9"
          />
        </div>
      </div>

      <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-20 text-center text-slate-400">
              <RefreshCw className="h-7 w-7 animate-spin mx-auto text-blue-500 mb-2" />
              <p className="text-xs">Memuat daftar kegiatan...</p>
            </div>
          ) : filteredKegiatan.length === 0 ? (
            <div className="py-20 text-center text-slate-400 px-4">
              <Calendar className="h-10 w-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Belum ada kegiatan pada kategori ini
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Klik tombol &quot;Tambah Kegiatan Baru&quot; untuk membuat agenda rapat OSIS.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama Kegiatan &amp; Deskripsi</TableHead>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Jam</TableHead>
                    <TableHead>Lokasi</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="text-right">Aksi Kegiatan</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredKegiatan.map((item) => {
                    const isBerlangsung = item.status === 'Berlangsung' || item.status === 'aktif';
                    const isSelesai = item.status === 'Selesai' || item.status === 'selesai';

                    return (
                      <TableRow key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/60">
                        <TableCell>
                          <div className="font-bold text-slate-900 dark:text-white text-sm">
                            {item.nama_kegiatan}
                          </div>
                          {item.deskripsi && (
                            <p className="text-xs text-slate-500 truncate max-w-xs mt-0.5">
                              {item.deskripsi}
                            </p>
                          )}
                        </TableCell>

                        <TableCell className="text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {new Date(item.tanggal + 'T00:00:00').toLocaleDateString('id-ID', {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </TableCell>

                        <TableCell className="text-xs font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {item.jam_mulai.slice(0, 5)} - {item.jam_selesai.slice(0, 5)} WIB
                        </TableCell>

                        <TableCell className="text-xs text-slate-600 dark:text-slate-300">
                          <div className="flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            <span>{item.lokasi || 'Ruang OSIS'}</span>
                          </div>
                        </TableCell>

                        <TableCell className="text-center whitespace-nowrap">
                          {getStatusBadge(item.status)}
                        </TableCell>

                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            <Link href={`/dashboard/scanner?kegiatanId=${item.id}`}>
                              <Button
                                size="sm"
                                className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-sm"
                                title="Buka Kamera Scanner Khusus Kegiatan Ini"
                              >
                                <Camera className="h-3.5 w-3.5" />
                                <span>Buka Sesi Presensi Wajah</span>
                              </Button>
                            </Link>

                            <Link href={`/admin/rekap?kegiatanId=${item.id}`}>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs gap-1.5 border-slate-300"
                                title="Lihat Rekap Absensi Anggota pada Kegiatan Ini"
                              >
                                <ClipboardList className="h-3.5 w-3.5 text-blue-600" />
                                <span>Lihat Rekap</span>
                              </Button>
                            </Link>

                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleOpenEditDialog(item)}
                              className="h-8 w-8 text-slate-600 hover:text-blue-600"
                              title="Edit Agenda"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>

                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteKegiatan(item.id, item.nama_kegiatan)}
                              className="h-8 w-8 text-slate-600 hover:text-red-600"
                              title="Hapus Agenda"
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

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">
              {editingKegiatan ? 'Edit Data Kegiatan OSIS' : 'Tambah Kegiatan OSIS'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Atur detail jadwal agenda untuk sesi presensi berbasis face recognition.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitForm} className="space-y-4 pt-2">
            {formError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Validasi Gagal</AlertTitle>
                <AlertDescription className="text-xs">{formError}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="nama_kegiatan" className="text-xs font-semibold">
                Nama Kegiatan OSIS <span className="text-red-500">*</span>
              </Label>
              <Input
                id="nama_kegiatan"
                type="text"
                placeholder="Contoh: Rapat Pleno Dies Natalis"
                value={formNama}
                onChange={(e) => setFormNama(e.target.value)}
                required
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="deskripsi" className="text-xs font-semibold">
                Keterangan / Catatan Agenda
              </Label>
              <textarea
                id="deskripsi"
                rows={2}
                placeholder="Pembahasan anggaran, susunan panitia..."
                value={formDeskripsi}
                onChange={(e) => setFormDeskripsi(e.target.value)}
                className="w-full rounded-md border border-slate-200 bg-white p-2 text-xs shadow-sm focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="lokasi" className="text-xs font-semibold">
                  Lokasi Pelaksanaan
                </Label>
                <Input
                  id="lokasi"
                  type="text"
                  placeholder="Ruang OSIS / Aula"
                  value={formLokasi}
                  onChange={(e) => setFormLokasi(e.target.value)}
                  className="text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tanggal" className="text-xs font-semibold">
                  Tanggal <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="tanggal"
                  type="date"
                  value={formTanggal}
                  onChange={(e) => setFormTanggal(e.target.value)}
                  required
                  className="text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="jam_mulai" className="text-xs font-semibold">
                  Jam Mulai <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="jam_mulai"
                  type="time"
                  value={formJamMulai}
                  onChange={(e) => setFormJamMulai(e.target.value)}
                  required
                  className="text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="jam_selesai" className="text-xs font-semibold">
                  Jam Selesai <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="jam_selesai"
                  type="time"
                  value={formJamSelesai}
                  onChange={(e) => setFormJamSelesai(e.target.value)}
                  required
                  className="text-xs font-mono"
                />
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-blue-200/80 bg-blue-50/50 p-3.5 dark:border-blue-900/60 dark:bg-blue-950/30">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Status Kegiatan (Otomatis Berdasarkan Waktu)
                  </span>
                </div>
                {getStatusBadge(previewStatus)}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Status ditentukan secara otomatis oleh sistem (Akan Datang &bull; Berlangsung &bull; Selesai) terhadap waktu saat ini berdasarkan tanggal, jam mulai, dan jam selesai tanpa perlu diubah manual.
              </p>
            </div>

            <DialogFooter className="pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsDialogOpen(false)}
                disabled={isSubmitting}
                className="text-xs"
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {editingKegiatan ? 'Simpan Perubahan' : 'Buat Kegiatan'}
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
