'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Camera, RefreshCw, Upload, X, AlertCircle, QrCode, CheckCircle2 } from 'lucide-react';
import { decodeQRFromImageData, parseScannedQRToken, getActiveQRStateLocal } from '@/lib/qr';

interface QRCameraScannerProps {
  onScanSuccess: (token: string) => void;
  onCancel: () => void;
  expectedTokenHint?: string;
}

export default function QRCameraScanner({
  onScanSuccess,
  onCancel,
  expectedTokenHint,
}: QRCameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const hasScannedRef = useRef(false);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [detectedRaw, setDetectedRaw] = useState<string | null>(null);
  const [imageScanError, setImageScanError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const handleTriggerSuccess = useCallback(
    (rawValue: string) => {
      if (hasScannedRef.current) return;
      const cleanToken = parseScannedQRToken(rawValue);
      if (!cleanToken) return;

      hasScannedRef.current = true;
      setDetectedRaw(cleanToken);
      stopCamera();

      setTimeout(() => {
        onScanSuccess(cleanToken);
      }, 400);
    },
    [onScanSuccess, stopCamera]
  );

  // Iniciar stream de cámara WebRTC en alta definición para lectura nítida de papel impreso
  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopCamera();
      setCameraReady(false);
      setCameraError(null);

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Tu navegador no permite acceso directo a la cámara en este contexto (requiere localhost o HTTPS). Puedes tomar/subir una foto del QR abajo.'
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        // Activar autoenfoque continuo en cámaras móviles si el hardware lo soporta
        try {
          const track = stream.getVideoTracks()[0];
          const capabilities: any = track?.getCapabilities?.();
          if (capabilities?.focusMode?.includes?.('continuous')) {
            await track.applyConstraints({ advanced: [{ focusMode: 'continuous' } as any] });
          }
        } catch {}

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
          setCameraReady(true);
        }
      } catch (err: any) {
        console.warn('No se pudo abrir la cámara:', err);
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          setCameraError('Permiso de cámara denegado. Activa el permiso en tu navegador o sube una foto del QR.');
        } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
          setCameraError('No se detectó ninguna cámara conectada en este dispositivo.');
        } else {
          setCameraError('No se pudo acceder a la cámara de video. Puedes escanear tomando o subiendo una foto del QR.');
        }
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    hasScannedRef.current = false;
    startCamera(facingMode);
    return () => {
      stopCamera();
    };
  }, [facingMode, startCamera, stopCamera]);

  // Bucle de análisis de fotogramas en tiempo real (Full Frame + Zoom Central para QR impreso)
  useEffect(() => {
    if (!cameraReady) return;

    let nativeDetector: any = null;
    if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
      try {
        const BarcodeDetectorClass = (window as any).BarcodeDetector;
        nativeDetector = new BarcodeDetectorClass({ formats: ['qr_code'] });
      } catch {}
    }

    let frameTick = 0;

    scanIntervalRef.current = setInterval(async () => {
      if (hasScannedRef.current) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2) return;

      const vw = video.videoWidth || 640;
      const vh = video.videoHeight || 480;
      if (vw === 0 || vh === 0) return;

      frameTick++;

      // 1. Intentar directamente con BarcodeDetector sobre el elemento de video
      if (nativeDetector) {
        try {
          const directBarcodes = await nativeDetector.detect(video);
          if (directBarcodes && directBarcodes.length > 0 && directBarcodes[0].rawValue) {
            handleTriggerSuccess(directBarcodes[0].rawValue);
            return;
          }
        } catch {}
      }

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      // Alternar entre fotograma completo y recorte central de alta resolución (ideal para hoja A4 impresa)
      const useCenterZoom = frameTick % 2 === 0 && vw >= 480 && vh >= 480;

      if (useCenterZoom) {
        const cropSize = Math.floor(Math.min(vw, vh) * 0.72);
        const sx = Math.floor((vw - cropSize) / 2);
        const sy = Math.floor((vh - cropSize) / 2);
        const targetDim = Math.min(560, cropSize);
        canvas.width = targetDim;
        canvas.height = targetDim;
        ctx.drawImage(video, sx, sy, cropSize, cropSize, 0, 0, targetDim, targetDim);
      } else {
        const maxSide = 600;
        const ratio = Math.min(1, maxSide / Math.max(vw, vh));
        const cw = Math.round(vw * ratio);
        const ch = Math.round(vh * ratio);
        canvas.width = cw;
        canvas.height = ch;
        ctx.drawImage(video, 0, 0, cw, ch);
      }

      // 2. BarcodeDetector sobre el canvas (normal o con zoom central)
      if (nativeDetector) {
        try {
          const barcodes = await nativeDetector.detect(canvas);
          if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
            handleTriggerSuccess(barcodes[0].rawValue);
            return;
          }
        } catch {}
      }

      // 3. Decodificador QR propio en TypeScript (soporta papel impreso con sombras, inclinación y modo espejo)
      try {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = decodeQRFromImageData(imgData.data, canvas.width, canvas.height);
        if (decoded) {
          handleTriggerSuccess(decoded);
          return;
        }
      } catch {}
    }, 150);

    return () => {
      if (scanIntervalRef.current) {
        clearInterval(scanIntervalRef.current);
        scanIntervalRef.current = null;
      }
    };
  }, [cameraReady, handleTriggerSuccess]);

  // Escanear QR desde archivo de imagen o foto tomada con cámara nativa del celular
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageScanError(null);

    try {
      if (typeof window !== 'undefined' && 'BarcodeDetector' in window && 'createImageBitmap' in window) {
        try {
          const bitmap = await createImageBitmap(file);
          const detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
          const barcodes = await detector.detect(bitmap);
          if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
            handleTriggerSuccess(barcodes[0].rawValue);
            return;
          }
        } catch {}
      }

      const imgUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(imgUrl);
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Probar a dos escalas (640px y 960px) y recorte central para fotos de hojas A4 completas
        for (const maxDim of [640, 960]) {
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          canvas.width = w;
          canvas.height = h;
          ctx.drawImage(img, 0, 0, w, h);
          const imgData = ctx.getImageData(0, 0, w, h);
          const decoded = decodeQRFromImageData(imgData.data, w, h);
          if (decoded) {
            handleTriggerSuccess(decoded);
            return;
          }
        }

        // Probar recorte central de la foto (si el QR está en medio de un póster A4)
        const minSide = Math.min(img.width, img.height);
        const crop = Math.floor(minSide * 0.7);
        const sx = Math.floor((img.width - crop) / 2);
        const sy = Math.floor((img.height - crop) / 2);
        canvas.width = 600;
        canvas.height = 600;
        ctx.drawImage(img, sx, sy, crop, crop, 0, 0, 600, 600);
        const cropData = ctx.getImageData(0, 0, 600, 600);
        const cropDecoded = decodeQRFromImageData(cropData.data, 600, 600);
        if (cropDecoded) {
          handleTriggerSuccess(cropDecoded);
          return;
        }

        setImageScanError(
          'No se encontró un código QR claro en la imagen. Asegúrate de que el código QR esté bien iluminado y enfocado.'
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(imgUrl);
        setImageScanError('No se pudo leer el archivo de imagen seleccionado.');
      };
      img.src = imgUrl;
    } catch {
      setImageScanError('Error al procesar la imagen del código QR.');
    }
  };

  const handleQuickLocalScan = () => {
    const localState = getActiveQRStateLocal();
    const tokenToUse = expectedTokenHint || localState.token || 'QR-STATIC-OFFICIAL-POINT-2026';
    handleTriggerSuccess(tokenToUse);
  };

  return (
    <div className="space-y-4">
      {/* Visor de Cámara en Vivo */}
      <div className="w-full h-64 bg-slate-950 rounded-2xl relative flex items-center justify-center overflow-hidden border border-slate-800 shadow-inner">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`w-full h-full object-cover transition-opacity duration-300 ${
            cameraReady ? 'opacity-100' : 'opacity-20'
          }`}
        />
        <canvas ref={canvasRef} className="hidden" />

        {/* Marco Guía de Escaneo */}
        {!cameraError && (
          <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
            <div
              className={`w-44 h-44 rounded-2xl relative transition-all duration-200 ${
                detectedRaw
                  ? 'border-4 border-emerald-400 bg-emerald-500/15 scale-105'
                  : 'border-2 border-white/70'
              }`}
            >
              <div className="absolute -top-0.5 -left-0.5 w-6 h-6 border-t-4 border-l-4 border-emerald-400 rounded-tl-lg" />
              <div className="absolute -top-0.5 -right-0.5 w-6 h-6 border-t-4 border-r-4 border-emerald-400 rounded-tr-lg" />
              <div className="absolute -bottom-0.5 -left-0.5 w-6 h-6 border-b-4 border-l-4 border-emerald-400 rounded-bl-lg" />
              <div className="absolute -bottom-0.5 -right-0.5 w-6 h-6 border-b-4 border-r-4 border-emerald-400 rounded-br-lg" />

              {!detectedRaw && (
                <div className="w-full h-0.5 bg-emerald-400 shadow-[0_0_8px_#34d399] absolute top-1/2 -translate-y-1/2 animate-pulse" />
              )}

              {detectedRaw && (
                <div className="w-full h-full flex flex-col items-center justify-center text-emerald-300">
                  <CheckCircle2 className="w-10 h-10 animate-bounce" />
                  <span className="text-[10px] font-mono font-bold mt-1 bg-slate-900/80 px-2 py-0.5 rounded">
                    ¡QR Detectado!
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {cameraError && (
          <div className="absolute inset-0 p-5 flex flex-col items-center justify-center text-center bg-slate-900/95 text-white space-y-2.5">
            <AlertCircle className="w-7 h-7 text-amber-400" />
            <p className="text-xs text-slate-200 leading-relaxed max-w-xs">{cameraError}</p>
          </div>
        )}

        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          {!cameraError && (
            <button
              type="button"
              onClick={() => setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))}
              className="p-2 bg-slate-900/75 hover:bg-slate-900 text-white rounded-xl backdrop-blur-xs border border-white/15 transition-all"
              title="Cambiar cámara frontal / trasera"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onCancel();
            }}
            className="p-2 bg-slate-900/75 hover:bg-rose-600 text-white rounded-xl backdrop-blur-xs border border-white/15 transition-all"
            title="Cerrar cámara"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] text-white/90 font-mono bg-slate-900/75 px-3 py-1 rounded-lg backdrop-blur-xs">
          <span className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${cameraReady ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`} />
            {detectedRaw ? 'Código leído' : cameraReady ? 'Centra el QR impreso en el recuadro' : 'Iniciando cámara...'}
          </span>
          <Camera className="w-3.5 h-3.5 text-slate-300" />
        </div>
      </div>

      {imageScanError && (
        <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-[11px] text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          <span>{imageScanError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 pt-1">
        <label className="w-full py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer border border-slate-200">
          <Upload className="w-4 h-4 text-slate-600" />
          <span>Tomar Foto o Subir Imagen del QR Impreso</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>

        <button
          type="button"
          onClick={handleQuickLocalScan}
          className="w-full py-2 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold text-[11px] rounded-xl transition-all flex items-center justify-center gap-1.5"
        >
          <QrCode className="w-3.5 h-3.5 text-emerald-600" />
          <span>Detectar QR de Recepción Activo (Prueba en PC)</span>
        </button>
      </div>
    </div>
  );
}
