'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import {
  ArrowLeft,
  Camera,
  CameraOff,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Sparkles,
  UserCheck,
  UserPlus,
  RotateCcw,
  Power,
  ShieldCheck,
  Loader2,
  Info,
} from 'lucide-react';
import { savePengurusOsis } from '@/lib/dataStore';
import { getFaceApi, areModelsLoaded } from '@/lib/faceApiUtils';
import { JABATAN_PRESETS } from '@/components/admin/TambahPengurusModal';

export default function TambahPengurusPage() {
  const router = useRouter();

  const [nis, setNis] = useState<string>('');
  const [namaLengkap, setNamaLengkap] = useState<string>('');
  const [jabatan, setJabatan] = useState<string>(JABATAN_PRESETS[0]);
  const [customJabatan, setCustomJabatan] = useState<string>('');
  const [statusAktif, setStatusAktif] = useState<boolean>(true);

  const [isModelLoading, setIsModelLoading] = useState<boolean>(true);
  const [modelError, setModelError] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isLoadingCamera, setIsLoadingCamera] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [liveFaceDetected, setLiveFaceDetected] = useState<boolean>(false);
  const [faceCount, setFaceCount] = useState<number>(0);
  const [faceError, setFaceError] = useState<string | null>(null);

  const [capturedDescriptor, setCapturedDescriptor] = useState<number[] | null>(null);
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const stopCamera = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (err) {
          console.warn('Gagal mematikan track kamera:', err);
        }
      });
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }

    setIsCameraActive(false);
    setIsLoadingCamera(false);
    setLiveFaceDetected(false);
    setFaceCount(0);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setFaceError(null);
    setIsLoadingCamera(true);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Browser ini tidak mendukung akses kamera (WebRTC tidak tersedia).');
      setIsLoadingCamera(false);
      return;
    }

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch {
        }
      }

      setIsCameraActive(true);
      setCameraError(null);
    } catch (err: unknown) {
      console.error('Error menyalakan kamera:', err);
      let msg = 'Gagal mengakses webcam perangkat.';
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        msg = 'Izin kamera ditolak. Harap izinkan akses webcam pada browser.';
      }
      setCameraError(msg);
      setIsCameraActive(false);
    } finally {
      setIsLoadingCamera(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const loadModels = async () => {
      try {
        setIsModelLoading(true);
        setModelError(null);
        await getFaceApi();
        if (isMounted) {
          setIsModelLoading(false);
          startCamera();
        }
      } catch (err) {
        if (isMounted) {
          setModelError('Gagal memuat model pengenalan biometrik wajah dari /models.');
          setIsModelLoading(false);
        }
      }
    };

    loadModels();

    return () => {
      isMounted = false;
      stopCamera();
    };
  }, [startCamera, stopCamera]);

  useEffect(() => {
    let isSubscribed = true;
    let lastDetection = 0;

    const loop = async () => {
      if (!isSubscribed) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (
        video &&
        video.readyState >= 2 &&
        !video.paused &&
        !video.ended &&
        areModelsLoaded() &&
        !capturedDescriptor &&
        isCameraActive
      ) {
        const now = Date.now();
        if (now - lastDetection > 180) {
          lastDetection = now;
          try {
            const faceapi = await import('face-api.js');
            const displaySize = { width: video.videoWidth || 640, height: video.videoHeight || 480 };

            if (canvas) {
              faceapi.matchDimensions(canvas, displaySize);
              const all = await faceapi.detectAllFaces(
                video,
                new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 })
              );

              setFaceCount(all.length);
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);

                if (all.length === 1) {
                  setLiveFaceDetected(true);
                  const resized = faceapi.resizeResults(all[0], displaySize);
                  const box = resized.box;

                  ctx.lineWidth = 2.5;
                  ctx.strokeStyle = '#10b981';
                  ctx.strokeRect(box.x, box.y, box.width, box.height);
                } else if (all.length > 1) {
                  setLiveFaceDetected(false);
                  all.forEach((d) => {
                    const resized = faceapi.resizeResults(d, displaySize);
                    ctx.lineWidth = 2;
                    ctx.strokeStyle = '#ef4444';
                    ctx.strokeRect(resized.box.x, resized.box.y, resized.box.width, resized.box.height);
                  });
                } else {
                  setLiveFaceDetected(false);
                }
              }
            }
          } catch {
          }
        }
      }

      if (isSubscribed && isCameraActive && !capturedDescriptor) {
        animationFrameRef.current = requestAnimationFrame(loop);
      }
    };

    if (isCameraActive && !capturedDescriptor) {
      animationFrameRef.current = requestAnimationFrame(loop);
    }

    return () => {
      isSubscribed = false;
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [isCameraActive, capturedDescriptor]);

  const handleCapture = async () => {
    if (!videoRef.current || !isCameraActive) return;

    setIsCapturing(true);
    setFaceError(null);

    try {
      const faceapi = await import('face-api.js');
      const video = videoRef.current;

      const all = await faceapi.detectAllFaces(
        video,
        new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 })
      );

      if (!all || all.length === 0) {
        setFaceError('Wajah tidak terdeteksi! Pastikan wajah menghadap ke kamera dengan pencahayaan cukup.');
        setIsCapturing(false);
        return;
      }

      if (all.length > 1) {
        setFaceError(`Terdeteksi ${all.length} wajah! Pastikan hanya 1 orang di depan kamera.`);
        setIsCapturing(false);
        return;
      }

      const single = await faceapi
        .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }))
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!single) {
        setFaceError('Gagal memetakan landmark biometrik wajah. Harap posisikan wajah tegak.');
        setIsCapturing(false);
        return;
      }

      const raw = Array.from(single.descriptor);

      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      let preview = '';
      if (ctx) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        preview = canvas.toDataURL('image/jpeg', 0.88);
      }

      stopCamera();
      setCapturedDescriptor(raw);
      setCapturedPreview(preview);
    } catch (err: unknown) {
      setFaceError(err instanceof Error ? err.message : 'Kesalahan sistem saat capture biometrik.');
    } finally {
      setIsCapturing(false);
    }
  };

  const handleRetake = () => {
    setCapturedDescriptor(null);
    setCapturedPreview(null);
    setFaceError(null);
    startCamera();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSuccessMessage(null);

    const finalJabatan = jabatan === 'Lainnya' ? customJabatan.trim() : jabatan.trim();

    if (!nis.trim()) {
      setSubmitError('Nomor Induk Siswa (NIS) wajib diisi.');
      return;
    }
    if (!namaLengkap.trim()) {
      setSubmitError('Nama lengkap pengurus wajib diisi.');
      return;
    }
    if (!finalJabatan) {
      setSubmitError('Jabatan pengurus wajib dipilih.');
      return;
    }
    if (!capturedDescriptor || capturedDescriptor.length !== 128) {
      setSubmitError('Sampel biometrik wajah wajib diambil terlebih dahulu!');
      return;
    }

    setIsSubmitting(true);

    try {
      await savePengurusOsis({
        nis: nis.trim(),
        nama: namaLengkap.trim(),
        jabatan: finalJabatan,
        face_descriptor: capturedDescriptor,
        status_aktif: statusAktif,
      });

      stopCamera();
      router.refresh();
      setSuccessMessage(`Pengurus "${namaLengkap}" dan data wajah berhasil didaftarkan ke sistem!`);

      setTimeout(() => {
        router.push('/admin/pengurus');
      }, 1500);
    } catch (err: unknown) {
      console.error('Submit error:', err);
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan pengurus ke Supabase.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFormValid =
    nis.trim().length > 0 &&
    namaLengkap.trim().length > 0 &&
    (jabatan !== 'Lainnya' ? jabatan.trim().length > 0 : customJabatan.trim().length > 0) &&
    capturedDescriptor !== null &&
    capturedDescriptor.length === 128;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <Link href="/admin/pengurus">
            <Button variant="ghost" size="sm" className="mb-2 text-xs gap-1.5 -ml-2 text-slate-500 hover:text-slate-900 dark:hover:text-white">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Kembali ke Daftar Pengurus</span>
            </Button>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Pendaftaran Pengurus &amp; Rekam Biometrik Wajah
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Modul pendaftaran identitas anggota dan ekstraksi 128 koordinat biometrik wajah terpadu (Admin Only).
          </p>
        </div>

        <Badge variant="outline" className="self-start sm:self-center gap-1.5 py-1 px-3 border-blue-200 text-blue-700 dark:border-blue-900 dark:text-blue-300">
          <ShieldCheck className="h-4 w-4 text-blue-600" />
          <span>Role-Protected Admin Flow</span>
        </Badge>
      </div>

      {successMessage && (
        <Alert variant="success" className="animate-in fade-in">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>Pendaftaran Berhasil</AlertTitle>
          <AlertDescription className="text-xs">
            {successMessage} Mengalihkan ke tabel pengurus...
          </AlertDescription>
        </Alert>
      )}

      {submitError && (
        <Alert variant="destructive" className="animate-in fade-in">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Gagal Menyimpan</AlertTitle>
          <AlertDescription className="text-xs">{submitError}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-5">
            <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
              <CardHeader className="bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 py-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
                    <UserPlus className="h-4 w-4" />
                  </div>
                  <div>
                    <CardTitle className="text-base">1. Identitas Pengurus</CardTitle>
                    <CardDescription className="text-xs">
                      Lengkapi data identitas anggota struktur OSIS.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4 pt-5">
                <div className="space-y-1.5">
                  <Label htmlFor="nis" className="text-xs font-semibold">
                    Nomor Induk Siswa (NIS) <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="nis"
                    type="text"
                    placeholder="Contoh: 20241001"
                    value={nis}
                    onChange={(e) => setNis(e.target.value)}
                    required
                    className="text-xs font-mono"
                    disabled={isSubmitting}
                  />
                  <p className="text-[10px] text-slate-400">NIS unik pengurus OSIS.</p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="nama" className="text-xs font-semibold">
                    Nama Lengkap <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="nama"
                    type="text"
                    placeholder="Contoh: Muhammad Rayhan"
                    value={namaLengkap}
                    onChange={(e) => setNamaLengkap(e.target.value)}
                    required
                    className="text-xs"
                    disabled={isSubmitting}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="jabatan" className="text-xs font-semibold">
                    Jabatan OSIS <span className="text-red-500">*</span>
                  </Label>
                  <Select
                    id="jabatan"
                    value={jabatan}
                    onChange={(e) => setJabatan(e.target.value)}
                    disabled={isSubmitting}
                    className="text-xs"
                  >
                    {JABATAN_PRESETS.map((j) => (
                      <option key={j} value={j}>
                        {j}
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
                        className="text-xs"
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-200/80 dark:border-slate-800 p-3 bg-slate-50/50 dark:bg-slate-900/50">
                  <div>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                      Status Keanggotaan
                    </span>
                    <span className="text-[10px] text-slate-500">Aktif untuk presensi harian</span>
                  </div>
                  <Button
                    type="button"
                    variant={statusAktif ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setStatusAktif(!statusAktif)}
                    className={`text-xs gap-1.5 ${statusAktif ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'text-slate-500'}`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    {statusAktif ? 'Aktif' : 'Nonaktif'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <Card className="border-slate-200/80 shadow-sm dark:border-slate-800">
              <CardHeader className="bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-sm">
                      <Camera className="h-4 w-4" />
                    </div>
                    <div>
                      <CardTitle className="text-base">2. Biometrik Wajah</CardTitle>
                      <CardDescription className="text-xs">
                        Perekaman sampel wajah 128-dimensi via webcam.
                      </CardDescription>
                    </div>
                  </div>

                  <Badge variant={capturedDescriptor ? 'success' : 'outline'} className="text-xs">
                    {capturedDescriptor ? '✓ Sampel Tersimpan' : 'Wajib Diambil'}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-4 pt-5">
                {isModelLoading && (
                  <Alert className="py-2.5 bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900">
                    <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                    <AlertTitle className="text-xs font-semibold">Memuat Model AI Biometrik...</AlertTitle>
                    <AlertDescription className="text-xs">Inisialisasi face-api.js neural network.</AlertDescription>
                  </Alert>
                )}

                {faceError && (
                  <Alert variant="destructive" className="py-2.5 animate-in fade-in">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle className="text-xs font-semibold">Peringatan Pemindaian</AlertTitle>
                    <AlertDescription className="text-xs">{faceError}</AlertDescription>
                  </Alert>
                )}

                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-slate-950 shadow-inner">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`h-full w-full object-cover -scale-x-100 transition-opacity duration-300 ${
                      isCameraActive && !capturedDescriptor
                        ? 'opacity-100 z-10'
                        : 'opacity-0 pointer-events-none absolute inset-0'
                    }`}
                  />

                  <canvas
                    ref={canvasRef}
                    className={`absolute inset-0 h-full w-full -scale-x-100 pointer-events-none transition-opacity duration-300 ${
                      isCameraActive && !capturedDescriptor ? 'opacity-100 z-20' : 'opacity-0'
                    }`}
                  />

                  {isLoadingCamera && !capturedDescriptor && (
                    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/80 text-white">
                      <Loader2 className="h-7 w-7 animate-spin text-blue-500 mb-2" />
                      <span className="text-xs font-medium">Menghubungkan ke Webcam...</span>
                    </div>
                  )}

                  {isCameraActive && !capturedDescriptor && (
                    <div className="absolute inset-0 pointer-events-none z-20 flex items-center justify-center">
                      <div
                        className={`h-52 w-40 rounded-full border-2 border-dashed transition-all duration-300 flex items-center justify-center ${
                          liveFaceDetected && faceCount === 1
                            ? 'border-emerald-400 bg-emerald-500/10 scale-105 shadow-[0_0_20px_rgba(16,185,129,0.35)]'
                            : faceCount > 1
                            ? 'border-red-400 bg-red-500/10 scale-95 shadow-[0_0_20px_rgba(239,68,68,0.35)]'
                            : 'border-white/30 bg-transparent'
                        }`}
                      >
                        <span className="text-[10px] text-white/80 tracking-widest font-mono font-semibold px-2 py-0.5 rounded bg-black/40">
                          {liveFaceDetected && faceCount === 1
                            ? 'WAJAH TERFOKUS'
                            : faceCount > 1
                            ? 'HANYA 1 ORANG!'
                            : 'POSISIKAN WAJAH'}
                        </span>
                      </div>
                    </div>
                  )}

                  {capturedDescriptor && capturedPreview && (
                    <div className="absolute inset-0 z-30 h-full w-full animate-in fade-in">
                      <img src={capturedPreview} alt="Snapshot Wajah" className="h-full w-full object-cover" />

                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-slate-950/40 flex flex-col justify-between p-4 text-white">
                        <div className="flex justify-between items-center">
                          <Badge variant="success" className="gap-1 text-xs py-1 px-3 shadow-lg">
                            <CheckCircle2 className="h-4 w-4" />
                            <span>Wajah Berhasil Dipindai</span>
                          </Badge>

                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={handleRetake}
                            className="h-8 text-xs gap-1.5 bg-white/20 hover:bg-white/30 text-white backdrop-blur-md border border-white/20"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Ulangi Foto</span>
                          </Button>
                        </div>

                        <div className="bg-black/60 backdrop-blur-md rounded-xl p-3 border border-white/10 space-y-1">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                            <ShieldCheck className="h-4 w-4" />
                            <span>128-Dimensi Biometrik Wajah Terpetakan</span>
                          </div>
                          <p className="text-[11px] text-slate-300">
                            Data koordinat siap disimpan bersama profil pengurus.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {!isCameraActive && !capturedDescriptor && !isLoadingCamera && (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950 text-slate-400 p-4 text-center">
                      <CameraOff className="h-8 w-8 text-slate-500 mb-2" />
                      <p className="text-xs">Kamera tidak aktif</p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={startCamera}
                        className="mt-3 text-xs gap-1.5 bg-slate-900 text-white border-slate-700"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Nyalakan Kamera
                      </Button>
                    </div>
                  )}
                </div>

                {isCameraActive && !capturedDescriptor && (
                  <Button
                    type="button"
                    onClick={handleCapture}
                    disabled={isCapturing || !isCameraActive}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs gap-2 py-2.5 shadow-md shadow-blue-500/20"
                  >
                    {isCapturing ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <span>Menganalisis Landmark Wajah...</span>
                      </>
                    ) : (
                      <>
                        <Camera className="h-4 w-4" />
                        <span className="font-semibold">Ambil Sampel Biometrik Wajah</span>
                      </>
                    )}
                  </Button>
                )}
              </CardContent>

              <CardFooter className="bg-slate-50/50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800 py-4 flex items-center justify-between">
                <Link href="/admin/pengurus">
                  <Button type="button" variant="outline" size="sm" className="text-xs">
                    Batal
                  </Button>
                </Link>

                <Button
                  type="submit"
                  disabled={!isFormValid || isSubmitting}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5 shadow-md shadow-emerald-500/20 min-w-[150px]"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      <span>Menyimpan ke Supabase...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Simpan Pengurus</span>
                    </>
                  )}
                </Button>
              </CardFooter>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}
