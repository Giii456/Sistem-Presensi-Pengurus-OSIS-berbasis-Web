import React, { Suspense } from 'react';
import { RefreshCw } from 'lucide-react';
import PresensiManualClient from '@/components/admin/PresensiManualClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default function AdminPresensiManualPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center text-slate-400">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto text-blue-600 mb-2" />
          <p className="text-xs">Memuat halaman Presensi Manual...</p>
        </div>
      }
    >
      <PresensiManualClient />
    </Suspense>
  );
}
