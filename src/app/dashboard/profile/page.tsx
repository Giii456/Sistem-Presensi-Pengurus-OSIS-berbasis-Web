'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/utils/supabase/client';
import { UserProfile } from '@/types/database';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  User,
  Mail,
  ShieldCheck,
  IdCard,
  Briefcase,
  Calendar,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const supabase = createClient();

  useEffect(() => {
    async function loadProfile() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) return;

        const { data, error } = await supabase
          .from('user_profiles')
          .select('*, pengurus(*)')
          .eq('user_id', user.id)
          .single();

        if (!error && data) {
          setProfile(data as UserProfile);
        } else {
          setProfile({
            id: user.id,
            user_id: user.id,
            nama: user.user_metadata?.nama || user.email?.split('@')[0] || 'Pengguna',
            email: user.email || '',
            role: 'user',
            created_at: user.created_at,
            updated_at: user.created_at,
            pengurus: null,
          });
        }
      } catch (err) {
        console.error('Error load profile:', err);
      } finally {
        setIsLoading(false);
      }
    }

    loadProfile();
  }, [supabase]);

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'super_admin':
        return (
          <Badge className="bg-amber-500 hover:bg-amber-600 text-white font-semibold">
            Ketua OSIS (Super Admin)
          </Badge>
        );
      case 'admin':
        return (
          <Badge className="bg-blue-600 hover:bg-blue-700 text-white font-semibold">
            Pembina OSIS (Admin)
          </Badge>
        );
      default:
        return (
          <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
            Pengurus OSIS
          </Badge>
        );
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto max-w-4xl px-4 py-16 flex flex-col items-center justify-center text-slate-500">
        <RefreshCw className="h-8 w-8 animate-spin text-blue-600 mb-3" />
        <p className="text-sm font-medium">Memuat profil pengguna...</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-4xl px-4 sm:px-6 py-8">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/dashboard">
          <Button variant="outline" size="sm" className="rounded-xl border-slate-200 dark:border-slate-800">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Kembali ke Dashboard
          </Button>
        </Link>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          ID Pengguna: <span className="font-mono">{profile?.user_id.slice(0, 8)}...</span>
        </span>
      </div>

      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 p-6 sm:p-8 text-white shadow-xl mb-8">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-md text-white font-bold text-2xl border border-white/30 shadow-inner">
              {profile?.nama.slice(0, 2).toUpperCase() || 'US'}
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                {profile?.nama}
              </h1>
              <p className="text-blue-100 text-sm">{profile?.email}</p>
            </div>
          </div>
          <div>{profile?.role && getRoleBadge(profile.role)}</div>
        </div>
        <div className="absolute -right-10 -bottom-10 h-48 w-48 rounded-full bg-white/10 blur-xl pointer-events-none" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
          <CardHeader>
            <div className="flex items-center space-x-2">
              <ShieldCheck className="h-5 w-5 text-blue-600" />
              <CardTitle className="text-lg">Informasi Akun</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Kredensial dan hak akses akun Anda pada sistem presensi
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
              <span className="text-slate-500">Nama Akun</span>
              <span className="font-medium text-slate-900 dark:text-white">{profile?.nama}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
              <span className="text-slate-500">Alamat Email</span>
              <span className="font-medium text-slate-900 dark:text-white font-mono text-xs">{profile?.email}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
              <span className="text-slate-500">Hak Akses</span>
              <div>{profile?.role && getRoleBadge(profile.role)}</div>
            </div>
            <div className="flex items-center justify-between py-2 text-sm">
              <span className="text-slate-500">Terdaftar Sejak</span>
              <span className="font-medium text-slate-900 dark:text-white text-xs">
                {profile?.created_at ? new Date(profile.created_at).toLocaleDateString('id-ID', { dateStyle: 'medium' }) : '-'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
          <CardHeader>
            <div className="flex items-center space-x-2">
              <Briefcase className="h-5 w-5 text-indigo-600" />
              <CardTitle className="text-lg">Data Pengurus OSIS</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Keterikatan akun dengan data keanggotaan pengurus
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {profile?.pengurus ? (
              <>
                <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
                  <span className="text-slate-500">Nomor Induk Siswa (NIS)</span>
                  <span className="font-semibold text-slate-900 dark:text-white font-mono">
                    {profile.pengurus.nis}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
                  <span className="text-slate-500">Jabatan Kepengurusan</span>
                  <span className="font-medium text-blue-600 dark:text-blue-400">
                    {profile.pengurus.jabatan}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
                  <span className="text-slate-500">Status Keanggotaan</span>
                  <div className="flex items-center gap-1.5">
                    {profile.pengurus.status_aktif ? (
                      <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                        Aktif
                      </Badge>
                    ) : (
                      <Badge className="bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                        <XCircle className="h-3 w-3 mr-1" />
                        Nonaktif
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between py-2 text-sm">
                  <span className="text-slate-500">Verifikasi Presensi</span>
                  <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5" />
                    Siap Menggunakan Scanner
                  </span>
                </div>
              </>
            ) : (
              <div className="py-6 text-center text-slate-500">
                <IdCard className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                <p className="text-xs">Akun ini belum ditautkan ke data keanggotaan Pengurus OSIS tertentu.</p>
                {profile?.role === 'super_admin' ? (
                  <p className="text-[11px] text-amber-600 mt-2 font-medium">
                    (Sebagai Ketua OSIS / Super Admin, Anda dapat mengelola seluruh data pengurus secara global).
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-400 mt-1">
                    Hubungi Ketua OSIS untuk menautkan akun dengan data NIS Anda.
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
