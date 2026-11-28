'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/utils/supabase/client';
import { UserProfile, UserRole } from '@/types/database';
import { LocalPengurus, fetchAllPengurus } from '@/lib/dataStore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
  Users,
  ShieldCheck,
  UserCheck,
  UserX,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  Link as LinkIcon,
  ArrowLeft,
} from 'lucide-react';
import Link from 'next/link';

export default function UsersManagementPage() {
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [pengurusList, setPengurusList] = useState<LocalPengurus[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const supabase = createClient();

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const { data: profilesData, error: profilesError } = await supabase
        .from('user_profiles')
        .select('*, pengurus(id, nis, nama_lengkap, jabatan)')
        .order('created_at', { ascending: false });

      if (profilesError) {
        setErrorMessage('Gagal memuat data pengguna: ' + profilesError.message);
      } else if (profilesData) {
        setProfiles(profilesData as UserProfile[]);
      }

      const pengurus = await fetchAllPengurus();
      setPengurusList(pengurus);
    } catch (err: unknown) {
      console.error('Error load users:', err);
      setErrorMessage('Terjadi kesalahan saat memuat data pengguna.');
    } finally {
      setIsLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRoleChange = async (userId: string, newRole: UserRole) => {
    setUpdatingId(userId);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      const { error } = await supabase
        .from('user_profiles')
        .update({ role: newRole, updated_at: new Date().toISOString() })
        .eq('user_id', userId);

      if (error) {
        setErrorMessage('Gagal memperbarui role: ' + error.message);
      } else {
        setSuccessMessage(`Role berhasil diperbarui menjadi ${newRole}.`);
        loadData();
      }
    } catch (err) {
      console.error('Role update error:', err);
      setErrorMessage('Terjadi kesalahan saat memperbarui role.');
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredProfiles = profiles.filter(
    (p) =>
      p.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.pengurus?.nama_lengkap &&
        p.pengurus.nama_lengkap.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="container mx-auto max-w-7xl px-4 sm:px-6 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Link href="/dashboard">
          <Button variant="outline" size="sm" className="rounded-xl border-slate-200 dark:border-slate-800">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Kembali ke Dashboard
          </Button>
        </Link>
        <div className="flex items-center gap-2">
          <Badge className="bg-amber-500 text-white font-semibold">
            Area Khusus Ketua OSIS (Super Admin)
          </Badge>
        </div>
      </div>

      <div className="mb-8 rounded-3xl bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 p-6 sm:p-8 text-white shadow-xl">
        <div className="flex items-center space-x-3 mb-2">
          <ShieldCheck className="h-7 w-7 text-amber-200" />
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Manajemen Pengguna &amp; Hak Akses
          </h1>
        </div>
        <p className="text-amber-100 text-sm max-w-2xl">
          Kelola akun yang terdaftar pada sistem, tentukan peran (Super Admin, Pembina OSIS, atau Pengurus),
          dan tautkan akun dengan nomor induk pengurus untuk otorisasi presensi.
        </p>
      </div>

      {successMessage && (
        <Alert variant="success" className="mb-6">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>Berhasil</AlertTitle>
          <AlertDescription>{successMessage}</AlertDescription>
        </Alert>
      )}

      {errorMessage && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Peringatan</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4">
          <div>
            <CardTitle className="text-lg">Daftar Akun Pengguna</CardTitle>
            <CardDescription className="text-xs">
              Total {profiles.length} akun terdaftar di sistem presensi
            </CardDescription>
          </div>

          <div className="flex items-center space-x-2">
            <div className="relative w-64">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama, email, role..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-xs shadow-sm focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={loadData}
              disabled={isLoading}
              className="rounded-xl border-slate-200 dark:border-slate-800"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <div className="py-12 text-center text-slate-500">
              <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-blue-600" />
              <p className="text-xs">Memuat data pengguna...</p>
            </div>
          ) : filteredProfiles.length === 0 ? (
            <div className="py-12 text-center text-slate-500">
              <Users className="h-10 w-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold">Tidak ada pengguna yang cocok.</p>
              <p className="text-xs text-slate-400 mt-1">
                Akun baru akan otomatis muncul setelah mendaftar di Supabase Auth.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama Pengguna</TableHead>
                    <TableHead>Alamat Email</TableHead>
                    <TableHead>Peran / Role</TableHead>
                    <TableHead>Tautan Pengurus</TableHead>
                    <TableHead className="text-right">Ubah Peran</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProfiles.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-semibold text-slate-900 dark:text-white">
                        {p.nama}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-600 dark:text-slate-300">
                        {p.email}
                      </TableCell>
                      <TableCell>
                        {p.role === 'super_admin' ? (
                          <Badge className="bg-amber-500 text-white text-[11px]">
                            Ketua OSIS (Super Admin)
                          </Badge>
                        ) : p.role === 'admin' ? (
                          <Badge className="bg-blue-600 text-white text-[11px]">
                            Pembina OSIS (Admin)
                          </Badge>
                        ) : (
                          <Badge className="bg-emerald-600 text-white text-[11px]">
                            Pengurus OSIS
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {p.pengurus ? (
                          <div className="text-xs">
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {p.pengurus.nama_lengkap}
                            </span>
                            <span className="block text-[10px] text-slate-500 font-mono">
                              NIS: {p.pengurus.nis} ({p.pengurus.jabatan})
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Belum ditautkan</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <select
                          value={p.role}
                          onChange={(e) =>
                            handleRoleChange(p.user_id, e.target.value as UserRole)
                          }
                          disabled={updatingId === p.user_id}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 shadow-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <option value="user">Pengurus (User)</option>
                          <option value="admin">Pembina (Admin)</option>
                          <option value="super_admin">Ketua OSIS (Super Admin)</option>
                        </select>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
