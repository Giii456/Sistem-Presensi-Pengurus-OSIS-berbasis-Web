'use client';

import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  ShieldAlert,
  ArrowRight,
  ShieldCheck,
  Lock,
  Users,
  Home,
} from 'lucide-react';

export default function RegisterRedirectPage() {
  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4 bg-slate-50/60 dark:bg-slate-950">
      <Card className="max-w-lg w-full border-slate-200/80 shadow-xl dark:border-slate-800 text-center">
        <CardHeader className="pt-8 pb-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 mb-3 shadow-inner">
            <Lock className="h-7 w-7" />
          </div>
          <CardTitle className="text-xl font-extrabold text-slate-900 dark:text-white">
            Pendaftaran Biometrik Telah Dipindahkan
          </CardTitle>
          <CardDescription className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-2">
            Demi standar privasi dan keamanan data identitas pengurus, perekaman biometrik wajah hanya dapat dilakukan oleh Administrator resmi di dalam Dashboard Admin.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 pb-8">
          <div className="rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900/60 p-4 text-left space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-900 dark:text-blue-300">
              <ShieldCheck className="h-4 w-4 text-blue-600" />
              <span>Akses Khusus Administrator</span>
            </div>
            <p className="text-[11px] text-blue-800 dark:text-blue-300 leading-relaxed">
              Silakan masuk ke panel admin di menu <strong>Kelola Pengurus &amp; Wajah</strong> untuk menambahkan data pengurus baru dan mengambil sampel biometrik wajah 128-dimensi secara terpadu.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
            <Link href="/" className="w-full sm:w-auto">
              <Button variant="outline" size="sm" className="w-full text-xs gap-1.5">
                <Home className="h-3.5 w-3.5" />
                <span>Ke Beranda</span>
              </Button>
            </Link>

            <Link href="/admin/pengurus" className="w-full sm:w-auto">
              <Button size="sm" className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5 shadow-md shadow-blue-500/20">
                <Users className="h-3.5 w-3.5" />
                <span>Buka Kelola Pengurus Admin</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
