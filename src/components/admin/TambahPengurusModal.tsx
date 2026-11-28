'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Sparkles,
  UserCheck,
  UserPlus,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  Power,
  ShieldCheck,
  Loader2,
  Check,
} from 'lucide-react';
import { savePengurusOsis } from '@/lib/dataStore';
import { getFaceApi, areModelsLoaded } from '@/lib/faceApiUtils';
import { PengurusOsis } from '@/types/database';

export const JABATAN_PRESETS = [
  'Ketua Umum OSIS',
  'Wakil Ketua OSIS',
  'Sekretaris 1',
  'Sekretaris 2',
  'Bendahara 1',
  'Bendahara 2',
  'Ketua Sekbid 1 (Ketaqwaan & Rohis)',
  'Ketua Sekbid 2 (Budi Pekerti & Karakter)',
  'Ketua Sekbid 3 (Kepemimpinan & Bela Negara)',
  'Ketua Sekbid 4 (Prestasi Akademik & Seni)',
  'Ketua Sekbid 5 (Teknologi Informasi & Multimedia)',
  'Ketua Sekbid 6 (Olahraga & Kesehatan)',
  'Anggota Sekbid',
  'Lainnya',
];

export interface TambahPengurusModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (newPengurus: PengurusOsis) => void;
}

export default function TambahPengurusModal({
  open,
  onOpenChange,
  onSuccess,
}: TambahPengurusModalProps) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);

  const [nis, setNis] = useState<string>('');
  const [namaLengkap, setNamaLengkap] = useState<string>('');
  const [jabatan, setJabatan] = useState<string>(JABATAN_PRESETS[0]);
  const [customJabatan, setCustomJabatan] = useState<string>('');
  const [statusAktif, setStatusAktif] = useState<boolean>(true);
  const [identityError, setIdentityError] = useState<string | null>(null);

  const [isModelLoading, setIsModelLoading] = useState<boolean>(true);
  const [modelError, setModelError] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isLoadingCamera, setIsLoadingCamera] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [liveFaceDetected, setLiveFaceDetected] = useState<boolean>(false);
  const [faceDetectionCount, setFaceDetectionCount] = useState<number>(0);
  const [faceError, setFaceError] = useState<string | null>(null);

  const [capturedDescriptor, setCapturedDescriptor] = useState<number[] | null>(null);
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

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
    setFaceDetectionCount(0);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setFaceError(null);
    setIsLoadingCamera(true);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Browser ini tidak mendukung akses kamera (WebRTC mediaDevices tidak tersedia).');
      setIsLoadingCamera(false);
      return;
    }

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      };

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (constraintErr) {
        console.warn('Fallback ke constraint video sederhana:', constraintErr);
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch (playErr) {
          console.warn('Autoplay error pada video stream:', playErr);
        }
      }

      setIsCameraActive(true);
      setCameraError(null);
    } catch (err: unknown) {
      console.error('Error saat menyalakan kamera:', err);
      let errorMsg = 'Gagal mengakses kamera perangkat.';

      if (err instanceof DOMException) {
        switch (err.name) {
          case 'NotAllowedError':
          case 'PermissionDeniedError':
            errorMsg = 'Akses kamera ditolak. Harap izinkan izin kamera pada browser Anda.';
            break;
          case 'NotFoundError':
          case 'DevicesNotFoundError':
            errorMsg = 'Kamera tidak ditemukan pada perangkat ini.';
            break;
          case 'NotReadableError':
          case 'TrackStartError':
            errorMsg = 'Kamera sedang digunakan oleh aplikasi lain atau sistem operasi.';
            break;
          default:
            errorMsg = `Gagal mengaktifkan kamera: ${err.message}`;
            break;
        }
      } else if (err instanceof Error) {
        errorMsg = err.message;
      }

      setCameraError(errorMsg);
      setIsCameraActive(false);
    } finally {
      setIsLoadingCamera(false);
    }
  }, []);

  const resetForm = useCallback(() => {
    setStep(1);
    setNis('');
    setNamaLengkap('');
    setJabatan(JABATAN_PRESETS[0]);
    setCustomJabatan('');
    setStatusAktif(true);
    setIdentityError(null);
    setCapturedDescriptor(null);
    setCapturedPreview(null);
    setCameraError(null);
    setFaceError(null);
    setSubmitError(null);
    setIsSubmitting(false);
    setIsCapturing(false);
  }, []);

  useEffect(() => {
    let isMounted = true;

    if (open) {
      const initModels = async () => {
        try {
          setIsModelLoading(true);
          setModelError(null);
          await getFaceApi();
          if (isMounted) {
            setIsModelLoading(false);
          }
        } catch (err) {
          console.error('Gagal memuat model face-api:', err);
          if (isMounted) {
            setModelError('Gagal memuat model AI biometrik dari /models.');
            setIsModelLoading(false);
          }
        }
      };

      initModels();
    }

    return () => {
      isMounted = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      stopCamera();
      resetForm();
      return;
    }

    if (step === 2 && !capturedDescriptor && !isCameraActive && !isModelLoading) {
      const timer = setTimeout(() => {
        startCamera();
      }, 150);
      return () => clearTimeout(timer);
    }

    if (step === 1 && isCameraActive) {
      stopCamera();
    }
  }, [open, step, capturedDescriptor, isCameraActive, isModelLoading, startCamera, stopCamera, resetForm]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    let isSubscribed = true;
    let lastDetectionTime = 0;

    const detectLiveFace = async () => {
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
        isCameraActive &&
        step === 2
      ) {
        const now = Date.now();
        if (now - lastDetectionTime > 180) {
          lastDetectionTime = now;
          try {
            const faceapi = await import('face-api.js');
            const displaySize = {
              width: video.videoWidth || 640,
              height: video.videoHeight || 480,
            };

            if (canvas) {
              faceapi.matchDimensions(canvas, displaySize);
              const allDetections = await faceapi.detectAllFaces(
                video,
                new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 })
              );

              setFaceDetectionCount(allDetections.length);

              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);

                if (allDetections.length === 1) {
                  setLiveFaceDetected(true);
                  const resized = faceapi.resizeResults(allDetections[0], displaySize);
                  const box = resized.box;

                  ctx.lineWidth = 2.5;
                  ctx.strokeStyle = '#10b981';
                  ctx.strokeRect(box.x, box.y, box.width, box.height);

                  const lineLen = Math.min(18, box.width / 4);
                  ctx.lineWidth = 3.5;
                  ctx.strokeStyle = '#34d399';

                  ctx.beginPath();
                  ctx.moveTo(box.x, box.y + lineLen);
                  ctx.lineTo(box.x, box.y);
                  ctx.lineTo(box.x + lineLen, box.y);
                  ctx.stroke();

                  ctx.beginPath();
                  ctx.moveTo(box.x + box.width - lineLen, box.y);
                  ctx.lineTo(box.x + box.width, box.y);
                  ctx.lineTo(box.x + box.width, box.y + lineLen);
                  ctx.stroke();

                  ctx.beginPath();
                  ctx.moveTo(box.x, box.y + box.height - lineLen);
                  ctx.lineTo(box.x, box.y + box.height);
                  ctx.lineTo(box.x + lineLen, box.y + box.height);
                  ctx.stroke();

                  ctx.beginPath();
                  ctx.moveTo(box.x + box.width - lineLen, box.y + box.height);
                  ctx.lineTo(box.x + box.width, box.y + box.height);
                  ctx.lineTo(box.x + box.width, box.y + box.height - lineLen);
                  ctx.stroke();
                } else if (allDetections.length > 1) {
                  setLiveFaceDetected(false);
                  allDetections.forEach((det) => {
                    const resized = faceapi.resizeResults(det, displaySize);
                    const box = resized.box;
                    ctx.lineWidth = 2;
                    ctx.strokeStyle = '#ef4444';
                    ctx.strokeRect(box.x, box.y, box.width, box.height);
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

      if (isSubscribed && isCameraActive && !capturedDescriptor && step === 2) {
        animationFrameRef.current = requestAnimationFrame(detectLiveFace);
      }
    };

    if (isCameraActive && !capturedDescriptor && step === 2) {
      animationFrameRef.current = requestAnimationFrame(detectLiveFace);
    }

    return () => {
      isSubscribed = false;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      }
    };
  }, [isCameraActive, capturedDescriptor, step]);

  const handleCaptureFaceSample = async () => {
    if (!videoRef.current || !isCameraActive) {
      setFaceError('Kamera belum aktif. Silakan tunggu hingga preview kamera muncul.');
      return;
    }

    setIsCapturing(true);
    setFaceError(null);

    try {
      const faceapi = await import('face-api.js');
      const video = videoRef.current;

      const allDetections = await faceapi.detectAllFaces(
        video,
        new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 })
      );

      if (!allDetections || allDetections.length === 0) {
        setFaceError(
          'Wajah tidak terdeteksi! Pastikan wajah Anda menghadap langsung ke kamera dengan pencahayaan yang cukup.'
        );
        setIsCapturing(false);
        return;
      }

      if (allDetections.length > 1) {
        setFaceError(
          `Terdeteksi ${allDetections.length} wajah di depan kamera! Harap pastikan hanya 1 orang (pengurus yang bersangkutan) di depan kamera.`
        );
        setIsCapturing(false);
        return;
      }

      const detection = await faceapi
        .detectSingleFace(
          video,
          new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 })
        )
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        setFaceError('Gagal mengekstrak fitur landmark biometrik wajah. Harap posisikan wajah tegak dan ulangi.');
        setIsCapturing(false);
        return;
      }

      const rawDescriptor = Array.from(detection.descriptor);

      const captureCanvas = document.createElement('canvas');
      captureCanvas.width = video.videoWidth || 640;
      captureCanvas.height = video.videoHeight || 480;
      const ctx = captureCanvas.getContext('2d');

      let previewUrl = '';
      if (ctx) {
        ctx.translate(captureCanvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, captureCanvas.width, captureCanvas.height);
        previewUrl = captureCanvas.toDataURL('image/jpeg', 0.88);
      }

      stopCamera();

      setCapturedDescriptor(rawDescriptor);
      setCapturedPreview(previewUrl);
      setFaceError(null);
    } catch (err: unknown) {
      console.error('Gagal capture wajah:', err);
      setFaceError(
        `Terjadi kendala saat memproses biometrik: ${
          err instanceof Error ? err.message : 'Kesalahan sistem'
        }`
      );
    } finally {
      setIsCapturing(false);
    }
  };

  const handleRetakeFace = () => {
    setCapturedDescriptor(null);
    setCapturedPreview(null);
    setFaceError(null);
    startCamera();
  };

  const handleNextToStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    setIdentityError(null);

    if (!nis.trim()) {
      setIdentityError('Nomor Induk Siswa (NIS) wajib diisi.');
      return;
    }
    if (!namaLengkap.trim()) {
      setIdentityError('Nama Lengkap pengurus wajib diisi.');
      return;
    }
    const finalJabatan = jabatan === 'Lainnya' ? customJabatan.trim() : jabatan.trim();
    if (!finalJabatan) {
      setIdentityError('Jabatan pengurus wajib dipilih atau diisi.');
      return;
    }

    setStep(2);
  };

  const handleSaveWithoutFace = async () => {
    setIdentityError(null);
    setSubmitError(null);

    const finalJabatan = jabatan === 'Lainnya' ? customJabatan.trim() : jabatan.trim();
    if (!nis.trim()) {
      setIdentityError('Nomor Induk Siswa (NIS) wajib diisi.');
      return;
    }
    if (!namaLengkap.trim()) {
      setIdentityError('Nama Lengkap pengurus wajib diisi.');
      return;
    }
    if (!finalJabatan) {
      setIdentityError('Jabatan pengurus wajib dipilih atau diisi.');
      return;
    }

    setIsSubmitting(true);
    try {
      const saved = await savePengurusOsis({
        nis: nis.trim(),
        nama: namaLengkap.trim(),
        jabatan: finalJabatan,
        face_descriptor: null,
        status_aktif: statusAktif,
      });

      stopCamera();
      resetForm();
      onOpenChange(false);
      router.refresh();
      onSuccess?.(saved);
    } catch (err: unknown) {
      console.error('Error saat menyimpan pengurus tanpa wajah ke Supabase:', err);
      setIdentityError(
        err instanceof Error ? err.message : 'Gagal menyimpan data pengurus ke Supabase.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFinalSubmit = async () => {
    setSubmitError(null);

    const finalJabatan = jabatan === 'Lainnya' ? customJabatan.trim() : jabatan.trim();

    if (!nis.trim() || !namaLengkap.trim() || !finalJabatan) {
      setSubmitError('Identitas pengurus belum lengkap. Silakan periksa kembali pada Langkah 1.');
      setStep(1);
      return;
    }

    if (!capturedDescriptor || capturedDescriptor.length !== 128) {
      setSubmitError('Sampel biometrik wajah wajib diambil terlebih dahulu sebelum menyimpan data!');
      return;
    }

    setIsSubmitting(true);

    try {
      const saved = await savePengurusOsis({
        nis: nis.trim(),
        nama: namaLengkap.trim(),
        jabatan: finalJabatan,
        face_descriptor: capturedDescriptor,
        status_aktif: statusAktif,
      });

      stopCamera();
      resetForm();
      onOpenChange(false);
      router.refresh();

      onSuccess?.(saved);
    } catch (err: unknown) {
      console.error('Error saat menyimpan pengurus ke Supabase:', err);
      setSubmitError(
        err instanceof Error ? err.message : 'Gagal menyimpan data pengurus ke Supabase.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDialogClose = (newOpen: boolean) => {
    if (!newOpen) {
      stopCamera();
      resetForm();
    }
    onOpenChange(newOpen);
  };

  const isStep1Valid =
    nis.trim().length > 0 &&
    namaLengkap.trim().length > 0 &&
    (jabatan !== 'Lainnya' ? jabatan.trim().length > 0 : customJabatan.trim().length > 0);

  const isFormReadyToSubmit =
    isStep1Valid &&
    capturedDescriptor !== null &&
    capturedDescriptor.length === 128 &&
    !isSubmitting;

  return (
    <Dialog open={open} onOpenChange={handleDialogClose}>
      <DialogContent className="max-w-2xl sm:max-w-3xl overflow-hidden p-0 rounded-2xl border-slate-200 dark:border-slate-800">
        <div className="bg-slate-50 dark:bg-slate-900/80 px-6 py-4 border-b border-slate-200/80 dark:border-slate-800">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                <UserPlus className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
                  Pendaftaran Pengurus &amp; Rekam Biometrik Wajah
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
                  Satu alur terintegrasi: identitas OSIS dan ekstraksi 128 fitur koordinat biometrik wajah.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-200/60 dark:border-slate-800 pt-3">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setStep(1);
              }}
              className={`flex-1 flex items-center gap-2 rounded-xl p-2 text-xs font-semibold transition-all ${
                step === 1
                  ? 'bg-white text-blue-600 shadow-sm border border-blue-200 dark:bg-slate-800 dark:text-blue-400 dark:border-blue-900'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <div
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                  isStep1Valid
                    ? 'bg-emerald-600 text-white'
                    : step === 1
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                }`}
              >
                {isStep1Valid ? <Check className="h-3.5 w-3.5" /> : '1'}
              </div>
              <div className="text-left">
                <span className="block leading-none">1. Identitas Pengurus</span>
                <span className="text-[10px] text-slate-400 font-normal">NIS, Nama, &amp; Jabatan</span>
              </div>
            </button>

            <div className="text-slate-300 dark:text-slate-700 font-bold">&rarr;</div>

            <button
              type="button"
              onClick={() => {
                if (isStep1Valid) {
                  setStep(2);
                }
              }}
              disabled={!isStep1Valid}
              className={`flex-1 flex items-center gap-2 rounded-xl p-2 text-xs font-semibold transition-all ${
                step === 2
                  ? 'bg-white text-blue-600 shadow-sm border border-blue-200 dark:bg-slate-800 dark:text-blue-400 dark:border-blue-900'
                  : isStep1Valid
                  ? 'text-slate-600 hover:text-slate-900 dark:hover:text-white cursor-pointer'
                  : 'opacity-50 cursor-not-allowed text-slate-400'
              }`}
            >
              <div
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                  capturedDescriptor
                    ? 'bg-emerald-600 text-white'
                    : step === 2
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                }`}
              >
                {capturedDescriptor ? <Check className="h-3.5 w-3.5" /> : '2'}
              </div>
              <div className="text-left">
                <span className="block leading-none">2. Biometrik Wajah</span>
                <span className="text-[10px] text-slate-400 font-normal">
                  {capturedDescriptor ? 'Sampel Tersimpan' : 'Perekaman Webcam'}
                </span>
              </div>
            </button>
          </div>
        </div>

        <div className="px-6 py-5 max-h-[70vh] overflow-y-auto">
          {step === 1 && (
            <form onSubmit={handleNextToStep2} className="space-y-4">
              {identityError && (
                <Alert variant="destructive" className="py-2.5">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle className="text-xs font-semibold">Validasi Formulir</AlertTitle>
                  <AlertDescription className="text-xs">{identityError}</AlertDescription>
                </Alert>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                    className="font-mono text-xs"
                  />
                  <p className="text-[10px] text-slate-400">NIS unik siswa sebagai identifier utama.</p>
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
                  />
                  <p className="text-[10px] text-slate-400">Nama lengkap sesuai dengan data kesiswaan.</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="jabatan" className="text-xs font-semibold">
                  Jabatan Struktur OSIS <span className="text-red-500">*</span>
                </Label>
                <Select
                  id="jabatan"
                  value={jabatan}
                  onChange={(e) => setJabatan(e.target.value)}
                  className="text-xs"
                >
                  {JABATAN_PRESETS.map((preset) => (
                    <option key={preset} value={preset}>
                      {preset}
                    </option>
                  ))}
                </Select>

                {jabatan === 'Lainnya' && (
                  <div className="pt-2">
                    <Input
                      type="text"
                      placeholder="Ketik nama jabatan spesifik..."
                      value={customJabatan}
                      onChange={(e) => setCustomJabatan(e.target.value)}
                      required
                      className="text-xs"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200/80 dark:border-slate-800 p-3 bg-slate-50/50 dark:bg-slate-900/50">
                <div>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                    Status Keanggotaan OSIS
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Pengurus nonaktif tidak dapat melakukan presensi kehadiran.
                  </span>
                </div>
                <Button
                  type="button"
                  variant={statusAktif ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setStatusAktif(!statusAktif)}
                  className={`text-xs gap-1.5 ${
                    statusAktif
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'text-slate-500 border-slate-300'
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                  {statusAktif ? 'Aktif' : 'Nonaktif'}
                </Button>
              </div>

              <DialogFooter className="pt-4 border-t border-slate-100 dark:border-slate-800 gap-2 sm:justify-between">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleDialogClose(false)}
                  disabled={isSubmitting}
                  className="text-xs"
                >
                  Batal
                </Button>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!isStep1Valid || isSubmitting}
                    onClick={handleSaveWithoutFace}
                    className="text-xs gap-1.5 border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        <span>Menyimpan...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Simpan Tanpa Scan Wajah</span>
                      </>
                    )}
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!isStep1Valid || isSubmitting}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5 shadow-sm shadow-blue-500/20"
                  >
                    <span>Lanjut: Rekam Wajah Biometrik</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </DialogFooter>
            </form>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900/60 p-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white font-bold text-xs">
                    {namaLengkap.slice(0, 2).toUpperCase() || 'OS'}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-blue-950 dark:text-blue-200 block">
                      {namaLengkap || 'Nama Pengurus'}
                    </span>
                    <span className="text-[11px] text-blue-700 dark:text-blue-400">
                      NIS: <span className="font-mono">{nis}</span> &bull;{' '}
                      {jabatan === 'Lainnya' ? customJabatan : jabatan}
                    </span>
                  </div>
                </div>

                <Badge
                  variant={capturedDescriptor ? 'success' : 'outline'}
                  className="text-[11px] py-0.5"
                >
                  {capturedDescriptor ? '✓ 128-Dim Terpetakan' : 'Webcam Siap'}
                </Badge>
              </div>

              {isModelLoading && (
                <Alert className="py-2.5 bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-900">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                  <AlertTitle className="text-xs font-semibold">Memuat Model AI...</AlertTitle>
                  <AlertDescription className="text-xs">
                    Inisialisasi neural network face-api.js (TinyFaceDetector, Landmarks, &amp; Recognition).
                  </AlertDescription>
                </Alert>
              )}

              {modelError && (
                <Alert variant="destructive" className="py-2.5">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle className="text-xs font-semibold">Gagal Memuat Model AI</AlertTitle>
                  <AlertDescription className="text-xs">{modelError}</AlertDescription>
                </Alert>
              )}

              {cameraError && (
                <Alert variant="destructive" className="py-2.5">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle className="text-xs font-semibold">Kendala Akses Kamera</AlertTitle>
                  <AlertDescription className="text-xs">{cameraError}</AlertDescription>
                </Alert>
              )}

              {faceError && (
                <Alert variant="destructive" className="py-2.5 animate-in fade-in">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle className="text-xs font-semibold">Peringatan Pemindaian Wajah</AlertTitle>
                  <AlertDescription className="text-xs">{faceError}</AlertDescription>
                </Alert>
              )}

              {submitError && (
                <Alert variant="destructive" className="py-2.5">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle className="text-xs font-semibold">Gagal Menyimpan</AlertTitle>
                  <AlertDescription className="text-xs">{submitError}</AlertDescription>
                </Alert>
              )}

              <div className="relative aspect-[4/3] w-full max-w-xs sm:max-w-sm mx-auto overflow-hidden rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-slate-950 shadow-inner">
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
                    <Loader2 className="h-8 w-8 animate-spin text-blue-500 mb-2" />
                    <span className="text-xs font-medium">Menghubungkan ke Webcam...</span>
                  </div>
                )}

                {isCameraActive && !capturedDescriptor && (
                  <div className="absolute inset-0 pointer-events-none z-20 flex items-center justify-center">
                    <div
                      className={`h-44 w-36 rounded-full border-2 border-dashed transition-all duration-300 flex items-center justify-center ${
                        liveFaceDetected && faceDetectionCount === 1
                          ? 'border-emerald-400 bg-emerald-500/10 scale-105 shadow-[0_0_20px_rgba(16,185,129,0.35)]'
                          : faceDetectionCount > 1
                          ? 'border-red-400 bg-red-500/10 scale-95 shadow-[0_0_20px_rgba(239,68,68,0.35)]'
                          : 'border-white/30 bg-transparent'
                      }`}
                    >
                      <span className="text-[10px] text-white/80 tracking-widest font-mono font-semibold px-2 py-0.5 rounded bg-black/40">
                        {liveFaceDetected && faceDetectionCount === 1
                          ? 'WAJAH TERFOKUS'
                          : faceDetectionCount > 1
                          ? 'HANYA 1 ORANG!'
                          : 'POSISIKAN WAJAH'}
                      </span>
                    </div>

                    <div className="absolute top-3 left-3 z-30">
                      <div className="flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1 text-[10px] font-mono text-white backdrop-blur-md">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            liveFaceDetected && faceDetectionCount === 1
                              ? 'bg-emerald-400 animate-ping'
                              : faceDetectionCount > 1
                              ? 'bg-red-400'
                              : 'bg-amber-400'
                          }`}
                        />
                        <span>
                          {liveFaceDetected && faceDetectionCount === 1
                            ? 'Wajah Terdeteksi Siap'
                            : faceDetectionCount > 1
                            ? `${faceDetectionCount} Wajah (Peringatan)`
                            : 'Mencari Wajah...'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {capturedDescriptor && capturedPreview && (
                  <div className="absolute inset-0 z-30 h-full w-full animate-in fade-in">
                    <img
                      src={capturedPreview}
                      alt="Snapshot Wajah Terdaftar"
                      className="h-full w-full object-cover"
                    />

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
                          onClick={handleRetakeFace}
                          className="h-8 text-xs gap-1.5 bg-white/20 hover:bg-white/30 text-white backdrop-blur-md border border-white/20 shadow-md"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Ulangi Foto</span>
                        </Button>
                      </div>

                      <div className="bg-black/60 backdrop-blur-md rounded-xl p-3 border border-white/10 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                          <ShieldCheck className="h-4 w-4" />
                          <span>128-Dimensional Face Descriptor Terpetakan</span>
                        </div>
                        <p className="text-[11px] text-slate-300">
                          Data koordinat biometrik siap disimpan ke Supabase database untuk validasi presensi instan.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {!isCameraActive && !capturedDescriptor && !isLoadingCamera && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950 text-slate-400 p-4 text-center">
                    <CameraOff className="h-10 w-10 text-slate-500 mb-2" />
                    <p className="text-xs font-medium text-slate-300">Preview kamera tidak aktif</p>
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
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Posisikan wajah tepat di tengah panduan oval sebelum menekan tombol.
                  </span>

                  <Button
                    type="button"
                    onClick={handleCaptureFaceSample}
                    disabled={isCapturing || !isCameraActive}
                    className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white text-xs gap-2 py-2.5 px-4 shadow-md shadow-blue-500/20"
                  >
                    {isCapturing ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <span>Menganalisis Biometrik...</span>
                      </>
                    ) : (
                      <>
                        <Camera className="h-4 w-4" />
                        <span className="font-semibold">Ambil Sampel Biometrik Wajah</span>
                      </>
                    )}
                  </Button>
                </div>
              )}

              <DialogFooter className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    stopCamera();
                    setStep(1);
                  }}
                  disabled={isSubmitting}
                  className="text-xs gap-1.5"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Kembali ke Identitas</span>
                </Button>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDialogClose(false)}
                    disabled={isSubmitting}
                    className="text-xs"
                  >
                    Batal
                  </Button>

                  <Button
                    type="button"
                    onClick={handleFinalSubmit}
                    disabled={!isFormReadyToSubmit}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5 shadow-md shadow-emerald-500/20 min-w-[140px]"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <span>Menyimpan...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Simpan Pengurus</span>
                      </>
                    )}
                  </Button>
                </div>
              </DialogFooter>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
