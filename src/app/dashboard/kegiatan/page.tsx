'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { createClient } from '@/utils/supabase/client';
import { Kegiatan, KegiatanStatus, UserRole } from '@/types/database';
import { fetchAllKegiatan } from '@/lib/dataStore';
import { getEventStatus } from '@/lib/kegiatanUtils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Calendar,
  Clock,
  MapPin,
  Plus,
  Search,
  Filter,
  RefreshCw,
  Edit2,
  Trash2,
  Eye,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Layers,
  ArrowRight,
} from 'lucide-react';
import Link from 'next/link';

export default function KegiatanPage() {
  const [kegiatanList, setKegiatanList] = useState<Kegiatan[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [userRole, setUserRole] = useState<UserRole>('user');

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('all');

  const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false);
  const [editingKegiatan, setEditingKegiatan] = useState<Kegiatan | null>(null);

  const [formNama, setFormNama] = useState<string>('');
  const [formDeskripsi, setFormDeskripsi] = useState<string>('');
  const [formLokasi, setFormLokasi] = useState<string>('');
  const [formTanggal, setFormTanggal] = useState<string>('');
  const [formJamMulai, setFormJamMulai] = useState<string>('08:00');
  const [formJamSelesai, setFormJamSelesai] = useState<string>('10:00');
  const [formToleransi, setFormToleransi] = useState<number>(15);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const previewStatus = useMemo(() => {
    return getEventStatus({
      tanggal: formTanggal,
      jam_mulai: formJamMulai,
      jam_selesai: formJamSelesai,
    });
  }, [formTanggal, formJamMulai, formJamSelesai]);

  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const supabase = createClient();

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      let role: UserRole = 'user';

      try {
        const adminSession = typeof window !== 'undefined' ? localStorage.getItem('sistem_presensi_admin_session') : null;
        if (adminSession) {
          const parsed = JSON.parse(adminSession);
          if (parsed && (parsed.role === 'admin' || parsed.role === 'super_admin')) {
            role = parsed.role;
          }
        }
      } catch {
      }

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          const { data: profile } = await supabase
            .from('user_profiles')
            .select('role')
            .eq('user_id', user.id)
            .single();

          if (profile?.role) {
            role = profile.role;
          }
        }
      } catch {
      }

      setUserRole(role);

      const data = await fetchAllKegiatan();
      setKegiatanList(data);
    } catch (err) {
      console.error('Error load kegiatan:', err);
    } finally {
      setIsLoading(false);
    }
  }, [supabase]);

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
    setFormJamSelesai('10:00');
    setFormToleransi(15);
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
    setFormToleransi(item.toleransi_menit ?? 15);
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
      setFormError('Jam mulai dan jam selesai wajib diisi.');
      return;
    }

    if (formJamSelesai <= formJamMulai) {
      setFormError('Jam selesai harus lebih besar dari jam mulai.');
      return;
    }

    if (formToleransi < 0) {
      setFormError('Toleransi tidak boleh kurang dari 0 menit.');
      return;
    }

    setIsSubmitting(true);

    try {
      if (editingKegiatan) {
        const res = await fetch(`/api/kegiatan/${editingKegiatan.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nama_kegiatan: formNama.trim(),
            deskripsi: formDeskripsi.trim() || null,
            lokasi: formLokasi.trim() || null,
            tanggal: formTanggal,
            jam_mulai: formJamMulai,
            jam_selesai: formJamSelesai,
            toleransi_menit: formToleransi,
            status: previewStatus,
          }),
        });

        const resJson = await res.json();
        if (!resJson.success) {
          setFormError(resJson.message || 'Gagal memperbarui kegiatan.');
          setIsSubmitting(false);
          return;
        }

        setToastMessage({ type: 'success', text: 'Kegiatan berhasil diperbarui!' });
      } else {
        const res = await fetch('/api/kegiatan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nama_kegiatan: formNama.trim(),
            deskripsi: formDeskripsi.trim() || null,
            lokasi: formLokasi.trim() || null,
            tanggal: formTanggal,
            jam_mulai: formJamMulai,
            jam_selesai: formJamSelesai,
            toleransi_menit: formToleransi,
            status: previewStatus,
          }),
        });

        const resJson = await res.json();
        if (!resJson.success) {
          setFormError(resJson.message || 'Gagal membuat kegiatan.');
          setIsSubmitting(false);
          return;
        }

        setToastMessage({ type: 'success', text: 'Kegiatan baru berhasil dibuat!' });
      }

      setIsDialogOpen(false);
      loadData();
    } catch (err: unknown) {
      console.error('Submit kegiatan error:', err);
      setFormError('Terjadi kesalahan saat menyimpan kegiatan.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteKegiatan = async (id: string, nama: string) => {
    if (userRole !== 'super_admin') {
      alert('Hanya Ketua OSIS (Super Admin) yang berhak menghapus kegiatan.');
      return;
    }

    if (!window.confirm(`Apakah Anda yakin ingin menghapus kegiatan "${nama}"?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/kegiatan/${id}`, {
        method: 'DELETE',
      });
      const resJson = await res.json();

      if (resJson.success) {
        setToastMessage({ type: 'success', text: `Kegiatan "${nama}" berhasil dihapus.` });
        loadData();
      } else {
        setToastMessage({ type: 'error', text: resJson.message || 'Gagal menghapus kegiatan.' });
      }
    } catch (err) {
      console.error('Delete error:', err);
      setToastMessage({ type: 'error', text: 'Terjadi kesalahan sistem saat menghapus kegiatan.' });
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const stats = useMemo(() => {
    const total = kegiatanList.length;
    const aktif = kegiatanList.filter((k) => k.status === 'aktif').length;
    const hariIni = kegiatanList.filter((k) => k.tanggal === todayStr).length;
    const mendatang = kegiatanList.filter((k) => k.tanggal > todayStr).length;
    return { total, aktif, hariIni, mendatang };
  }, [kegiatanList, todayStr]);

  const filteredKegiatan = useMemo(() => {
    return kegiatanList.filter((k) => {
      const matchSearch =
        k.nama_kegiatan.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (k.lokasi && k.lokasi.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchStatus = statusFilter === 'all' || k.status === statusFilter;

      let matchDate = true;
      if (dateFilter === 'today') {
        matchDate = k.tanggal === todayStr;
      } else if (dateFilter === 'upcoming') {
        matchDate = k.tanggal > todayStr;
      } else if (dateFilter === 'past') {
        matchDate = k.tanggal < todayStr;
      }

      return matchSearch && matchStatus && matchDate;
    });
  }, [kegiatanList, searchQuery, statusFilter, dateFilter, todayStr]);

  const getStatusBadge = (st: KegiatanStatus) => {
    if (st === 'Berlangsung' || st === 'aktif') {
      return (
        <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-[11px] gap-1 shadow-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
          Berlangsung
        </Badge>
      );
    }
    if (st === 'Selesai' || st === 'selesai') {
      return (
        <Badge className="bg-slate-500 hover:bg-slate-600 text-white font-medium text-[11px]">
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
    <div className="container mx-auto max-w-7xl px-4 sm:px-6 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Kegiatan &amp; Jadwal OSIS
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Kelola agenda rapat, kegiatan, dan jadwal presensi pengurus OSIS
          </p>
        </div>

        {(userRole === 'super_admin' || userRole === 'admin') && (
          <Button
            onClick={handleOpenAddDialog}
            className="bg-blue-600 hover:bg-blue-700 text-white gap-2 shadow-md shadow-blue-500/20"
          >
            <Plus className="h-4 w-4" />
            Tambah Kegiatan Baru
          </Button>
        )}
      </div>

      {toastMessage && (
        <Alert
          variant={toastMessage.type === 'success' ? 'success' : 'destructive'}
          className="mb-6 animate-in fade-in"
        >
          {toastMessage.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          <AlertTitle>{toastMessage.type === 'success' ? 'Berhasil' : 'Pemberitahuan'}</AlertTitle>
          <AlertDescription>{toastMessage.text}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
        <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Total Kegiatan
              </span>
              <div className="h-9 w-9 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center dark:bg-blue-950 dark:text-blue-400">
                <Layers className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {isLoading ? '-' : stats.total}
            </div>
            <p className="mt-1 text-xs text-slate-500">Terjadwal di sistem</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Kegiatan Aktif
              </span>
              <div className="h-9 w-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center dark:bg-emerald-950 dark:text-emerald-400">
                <Sparkles className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {isLoading ? '-' : stats.aktif}
            </div>
            <p className="mt-1 text-xs text-slate-500">Siap untuk presensi</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Hari Ini
              </span>
              <div className="h-9 w-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center dark:bg-amber-950 dark:text-amber-400">
                <Calendar className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {isLoading ? '-' : stats.hariIni}
            </div>
            <p className="mt-1 text-xs text-slate-500">Jadwal tanggal hari ini</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Mendatang
              </span>
              <div className="h-9 w-9 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center dark:bg-purple-950 dark:text-purple-400">
                <Clock className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {isLoading ? '-' : stats.mendatang}
            </div>
            <p className="mt-1 text-xs text-slate-500">Agenda ke depan</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-200/80 shadow-sm dark:border-slate-800 mb-6">
        <CardContent className="p-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              type="text"
              placeholder="Cari nama kegiatan atau lokasi..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              <span>Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium dark:border-slate-800 dark:bg-slate-900"
              >
                <option value="all">Semua Status</option>
                <option value="draft">Draft</option>
                <option value="aktif">Aktif</option>
                <option value="selesai">Selesai</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              <span>Waktu:</span>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium dark:border-slate-800 dark:bg-slate-900"
              >
                <option value="all">Semua Waktu</option>
                <option value="today">Hari Ini</option>
                <option value="upcoming">Mendatang</option>
                <option value="past">Sudah Lewat</option>
              </select>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={loadData}
              disabled={isLoading}
              className="h-8 rounded-lg"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-16 text-center text-slate-500">
              <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-blue-600" />
              <p className="text-xs">Memuat daftar kegiatan OSIS...</p>
            </div>
          ) : filteredKegiatan.length === 0 ? (
            <div className="py-16 text-center text-slate-500">
              <Calendar className="h-10 w-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold">Belum ada kegiatan yang cocok.</p>
              <p className="text-xs text-slate-400 mt-1">
                {userRole === 'user'
                  ? 'Kegiatan aktif akan ditampilkan saat dipublikasikan oleh Pembina atau Ketua OSIS.'
                  : 'Klik tombol "Tambah Kegiatan Baru" untuk membuat jadwal agenda baru.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama Kegiatan</TableHead>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Jam Pelaksanaan</TableHead>
                    <TableHead>Lokasi</TableHead>
                    <TableHead>Toleransi</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredKegiatan.map((item) => (
                    <TableRow key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/50">
                      <TableCell className="font-semibold text-slate-900 dark:text-white">
                        <Link
                          href={`/dashboard/kegiatan/${item.id}`}
                          className="hover:text-blue-600 hover:underline"
                        >
                          {item.nama_kegiatan}
                        </Link>
                        {item.deskripsi && (
                          <span className="block text-[11px] text-slate-500 truncate max-w-xs font-normal">
                            {item.deskripsi}
                          </span>
                        )}
                      </TableCell>

                      <TableCell className="text-xs text-slate-600 dark:text-slate-300">
                        {new Date(item.tanggal + 'T00:00:00').toLocaleDateString('id-ID', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </TableCell>

                      <TableCell className="text-xs font-mono text-slate-600 dark:text-slate-300">
                        {item.jam_mulai.slice(0, 5)} - {item.jam_selesai.slice(0, 5)} WIB
                      </TableCell>

                      <TableCell className="text-xs text-slate-600 dark:text-slate-300">
                        <div className="flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          <span>{item.lokasi || 'Ruang OSIS'}</span>
                        </div>
                      </TableCell>

                      <TableCell className="text-xs text-slate-500">
                        {item.toleransi_menit} menit
                      </TableCell>

                      <TableCell>{getStatusBadge(item.status)}</TableCell>

                      <TableCell className="text-right space-x-1">
                        <Link href={`/dashboard/kegiatan/${item.id}`}>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0" title="Lihat Detail">
                            <Eye className="h-4 w-4 text-slate-600 hover:text-blue-600" />
                          </Button>
                        </Link>

                        {(userRole === 'super_admin' || userRole === 'admin') && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenEditDialog(item)}
                            className="h-8 w-8 p-0 text-slate-600 hover:text-amber-600"
                            title="Edit Kegiatan"
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                        )}

                        {userRole === 'super_admin' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteKegiatan(item.id, item.nama_kegiatan)}
                            className="h-8 w-8 p-0 text-slate-600 hover:text-red-600"
                            title="Hapus Kegiatan"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">
              {editingKegiatan ? 'Edit Jadwal Kegiatan' : 'Tambah Kegiatan OSIS'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Isi data detail kegiatan untuk penjadwalan presensi pengurus OSIS.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitForm} className="space-y-4 pt-2">
            {formError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Gagal Validasi</AlertTitle>
                <AlertDescription className="text-xs">{formError}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="nama" className="text-xs font-semibold">
                Nama Kegiatan <span className="text-red-500">*</span>
              </Label>
              <Input
                id="nama"
                type="text"
                placeholder="Contoh: Rapat Pleno Evaluasi Proker"
                value={formNama}
                onChange={(e) => setFormNama(e.target.value)}
                required
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="deskripsi" className="text-xs font-semibold">
                Deskripsi / Catatan Agenda
              </Label>
              <textarea
                id="deskripsi"
                rows={2}
                placeholder="Pembahasan anggaran dan susunan panitia..."
                value={formDeskripsi}
                onChange={(e) => setFormDeskripsi(e.target.value)}
                className="w-full rounded-md border border-slate-200 bg-white p-2 text-xs shadow-sm focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="toleransi" className="text-xs font-semibold">
                  Toleransi Keterlambatan (Menit)
                </Label>
                <Input
                  id="toleransi"
                  type="number"
                  min="0"
                  value={formToleransi}
                  onChange={(e) => setFormToleransi(Number(e.target.value))}
                  required
                  className="text-xs"
                />
              </div>

              <div className="space-y-1.5 flex flex-col justify-end">
                <Label className="text-xs font-semibold">
                  Status Kegiatan (Otomatis)
                </Label>
                <div className="h-9 flex items-center justify-between px-3 rounded-md border border-blue-200/80 bg-blue-50/60 dark:border-blue-900/50 dark:bg-blue-950/30">
                  <span className="text-[11px] text-slate-500 font-medium">Berdasarkan Jam:</span>
                  {getStatusBadge(previewStatus)}
                </div>
              </div>
            </div>

            <DialogFooter className="pt-2">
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
