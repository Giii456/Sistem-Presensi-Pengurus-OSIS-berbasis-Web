'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { fetchKegiatanById } from '@/lib/dataStore';
import { Kegiatan, KegiatanStatus } from '@/types/database';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Calendar,
  Clock,
  MapPin,
  ArrowLeft,
  User,
  ShieldCheck,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';

export default function DetailKegiatanPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [kegiatan, setKegiatan] = useState<Kegiatan | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorNotFound, setErrorNotFound] = useState<boolean>(false);

  useEffect(() => {
    async function loadDetail() {
      if (!id) return;
      setIsLoading(true);
      setErrorNotFound(false);
      try {
        const data = await fetchKegiatanById(id);
        if (!data) {
          setErrorNotFound(true);
        } else {
          setKegiatan(data);
        }
      } catch (err) {
        console.error('Error load detail kegiatan:', err);
        setErrorNotFound(true);
      } finally {
        setIsLoading(false);
      }
    }

    loadDetail();
  }, [id]);

  const getStatusBadge = (st: KegiatanStatus) => {
    switch (st) {
      case 'aktif':
        return (
          <Badge className="bg-emerald-500 hover:bg-emerald-600 text-white font-medium">
            Aktif (Dapat Dipresensi)
          </Badge>
        );
      case 'selesai':
        return (
          <Badge className="bg-slate-500 hover:bg-slate-600 text-white font-medium">
            Selesai (Diarsipkan)
          </Badge>
        );
      default:
        return (
          <Badge className="bg-amber-500 hover:bg-amber-600 text-white font-medium">
            Draft (Rencana)
          </Badge>
        );
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto max-w-4xl px-4 py-16 flex flex-col items-center justify-center text-slate-500">
        <RefreshCw className="h-8 w-8 animate-spin text-blue-600 mb-3" />
        <p className="text-sm font-medium">Memuat rincian kegiatan...</p>
      </div>
    );
  }

  if (errorNotFound || !kegiatan) {
    return (
      <div className="container mx-auto max-w-4xl px-4 py-16 text-center">
        <AlertCircle className="h-12 w-12 text-rose-500 mx-auto mb-3" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Data Kegiatan Tidak Ditemukan
        </h2>
        <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
          Jadwal kegiatan yang Anda cari mungkin telah dihapus atau ID tidak valid.
        </p>
        <Link href="/dashboard/kegiatan" className="inline-block mt-6">
          <Button variant="outline" className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Daftar Kegiatan
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-4xl px-4 sm:px-6 py-8">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/dashboard/kegiatan">
          <Button variant="outline" size="sm" className="rounded-xl border-slate-200 dark:border-slate-800">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Kembali ke Daftar Kegiatan
          </Button>
        </Link>
        <span className="text-xs text-slate-500 font-mono">ID: {kegiatan.id.slice(0, 8)}...</span>
      </div>

      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 p-6 sm:p-8 text-white shadow-xl mb-8">
        <div className="relative z-10 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {getStatusBadge(kegiatan.status)}
            <span className="text-xs text-blue-200 font-mono">
              Toleransi: {kegiatan.toleransi_menit} Menit
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {kegiatan.nama_kegiatan}
          </h1>
          {kegiatan.deskripsi && (
            <p className="text-sm text-blue-100 max-w-2xl leading-relaxed">
              {kegiatan.deskripsi}
            </p>
          )}
        </div>
        <div className="absolute -right-10 -bottom-10 h-48 w-48 rounded-full bg-white/10 blur-xl pointer-events-none" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Calendar className="h-5 w-5 text-blue-600" />
              Jadwal &amp; Lokasi Kegiatan
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Hari &amp; Tanggal</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {new Date(kegiatan.tanggal + 'T00:00:00').toLocaleDateString('id-ID', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Waktu Mulai</span>
              <span className="font-mono font-medium text-slate-900 dark:text-white">
                {kegiatan.jam_mulai.slice(0, 5)} WIB
              </span>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Waktu Selesai</span>
              <span className="font-mono font-medium text-slate-900 dark:text-white">
                {kegiatan.jam_selesai.slice(0, 5)} WIB
              </span>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Batas Toleransi</span>
              <span className="font-medium text-amber-600 dark:text-amber-400">
                +{kegiatan.toleransi_menit} menit setelah jam mulai
              </span>
            </div>

            <div className="flex items-center justify-between py-2">
              <span className="text-slate-500">Lokasi / Ruangan</span>
              <span className="font-medium text-slate-900 dark:text-white flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {kegiatan.lokasi || 'Ruang OSIS'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-indigo-600" />
              Informasi Administrasi
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Status Sistem</span>
              <div>{getStatusBadge(kegiatan.status)}</div>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Dibuat Oleh</span>
              <span className="font-medium text-slate-900 dark:text-white">
                {kegiatan.creator?.nama || 'Administrator'}
              </span>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Tanggal Dibuat</span>
              <span className="text-xs text-slate-600 dark:text-slate-300">
                {new Date(kegiatan.created_at).toLocaleDateString('id-ID', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </span>
            </div>

            <div className="flex items-center justify-between py-2">
              <span className="text-slate-500">Terakhir Diperbarui</span>
              <span className="text-xs text-slate-600 dark:text-slate-300">
                {kegiatan.updated_at
                  ? new Date(kegiatan.updated_at).toLocaleDateString('id-ID', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })
                  : '-'}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
