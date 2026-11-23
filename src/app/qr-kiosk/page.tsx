'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { QrCode, Maximize, Lock, RefreshCw } from 'lucide-react';
import { settingsApi } from '@/lib/api';
import QRCodeGraphic from '@/components/QRCodeGraphic';
import {
  DEFAULT_STATIC_QR_TOKEN,
  generateDynamicToken,
  saveActiveQRStateLocal,
  getActiveQRStateLocal,
} from '@/lib/qr';

function KioskContent() {
  const searchParams = useSearchParams();
  const typeParam = searchParams.get('type');
  const [qrType, setQrType] = useState<'ESTATICO' | 'DINAMICO'>(
    typeParam === 'ESTATICO' ? 'ESTATICO' : 'DINAMICO'
  );

  const [timeLeft, setTimeLeft] = useState(30);
  const [currentTime, setCurrentTime] = useState<string>('');
  const [currentDate, setCurrentDate] = useState<string>('');
  const [companyName, setCompanyName] = useState('Tech Solutions S.A.');
  const [activeToken, setActiveToken] = useState(DEFAULT_STATIC_QR_TOKEN);

  // Cargar configuración de empresa y token activo
  useEffect(() => {
    async function loadSettings() {
      try {
        const data = await settingsApi.get();
        if (data) {
          const name = data.company_name || 'Tech Solutions S.A.';
          const mode: 'ESTATICO' | 'DINAMICO' =
            typeParam === 'ESTATICO' || typeParam === 'DINAMICO'
              ? typeParam
              : data.qr_mode === 'ESTATICO'
              ? 'ESTATICO'
              : 'DINAMICO';
          const token = data.qr_static_token || DEFAULT_STATIC_QR_TOKEN;

          setCompanyName(name);
          setQrType(mode);
          setActiveToken(token);
          saveActiveQRStateLocal({ token, mode, companyName: name });
        }
      } catch {
        const local = getActiveQRStateLocal();
        setCompanyName(local.companyName);
        if (!typeParam) setQrType(local.mode);
        setActiveToken(local.token);
      }
    }
    loadSettings();
  }, [typeParam]);

  // Reloj digital en tiempo real
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('es-MX', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
      setCurrentDate(
        now.toLocaleDateString('es-MX', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      );
    };

    updateClock();
    const clockInterval = setInterval(updateClock, 1000);
    return () => clearInterval(clockInterval);
  }, []);

  const rotateDynamicToken = useCallback(async () => {
    try {
      const res = await settingsApi.refreshQr();
      const nextToken =
        res?.qr_token ||
        res?.qr_static_token ||
        res?.settings?.qr_static_token ||
        res?.token ||
        res?.data?.qr_static_token ||
        generateDynamicToken();
      setActiveToken(nextToken);
      saveActiveQRStateLocal({ token: nextToken, mode: 'DINAMICO', companyName });
    } catch {
      // Si el kiosco no tiene sesión de admin, consultar el token vigente o rotar localmente
      try {
        const latest = await settingsApi.get();
        if (latest?.qr_static_token) {
          setActiveToken(latest.qr_static_token);
          saveActiveQRStateLocal({ token: latest.qr_static_token, mode: 'DINAMICO', companyName });
          return;
        }
      } catch {}
      const nextToken = generateDynamicToken();
      setActiveToken(nextToken);
      saveActiveQRStateLocal({ token: nextToken, mode: 'DINAMICO', companyName });
    }
  }, [companyName]);

  // Timer para QR Dinámico cada 30s
  useEffect(() => {
    if (qrType !== 'DINAMICO') return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          rotateDynamicToken();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [qrType, rotateDynamicToken]);

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col items-center justify-between p-6 select-none font-sans relative overflow-hidden">
      {/* Top Header Kiosk Info */}
      <header className="w-full max-w-4xl flex items-center justify-between border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-xs">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-slate-900 text-base leading-tight">InternTrack Pro</h1>
            <p className="text-slate-400 text-xs font-medium">Punto Oficial de Registro QR</p>
          </div>
        </div>

        {/* Live Digital Clock */}
        <div className="text-right">
          <div className="text-xl sm:text-2xl font-black text-slate-900 font-mono tracking-tight">
            {currentTime || '--:--:--'}
          </div>
          <div className="text-[11px] font-medium text-slate-500 capitalize">{currentDate}</div>
        </div>
      </header>

      {/* Center QR Display Area */}
      <main className="flex-1 flex flex-col items-center justify-center my-6 text-center max-w-md w-full">
        <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-xl shadow-slate-100/80 w-full flex flex-col items-center justify-center space-y-6">
          <div className="space-y-1">
            <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-semibold inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Terminal de Asistencia Activa
            </span>
            <h2 className="text-lg font-bold text-slate-900 pt-2">{companyName}</h2>
            <p className="text-slate-500 text-xs">
              Abre el portal de Practicante en tu celular y escanea para registrar tu entrada o salida
            </p>
          </div>

          {/* Código QR Real Escaneable de Alto Contraste */}
          <div className="bg-slate-900 p-5 rounded-3xl flex flex-col items-center justify-center relative shadow-md">
            <QRCodeGraphic value={activeToken} size={256} quietZone={4} />
          </div>

          {/* Token ID y Temporizador */}
          <div className="w-full space-y-2">
            <div className="w-full flex items-center justify-center">
              {qrType === 'DINAMICO' ? (
                <div className="flex items-center gap-2 text-xs font-mono text-slate-700 bg-slate-100 px-4 py-2 rounded-xl border border-slate-200">
                  <RefreshCw className="w-3.5 h-3.5 text-slate-500 animate-spin" />
                  <span>
                    QR Dinámico • Cambio en: <strong className="text-slate-900 font-bold">{timeLeft}s</strong>
                  </span>
                </div>
              ) : (
                <div className="text-xs font-mono text-slate-700 bg-slate-100 px-4 py-2 rounded-xl border border-slate-200">
                  📍 QR Estático Oficial de Recepción
                </div>
              )}
            </div>
            <p className="text-[11px] font-mono text-slate-400">Token: {activeToken}</p>
          </div>
        </div>
      </main>

      {/* Footer Controls */}
      <footer className="w-full max-w-4xl flex items-center justify-between pt-4 border-t border-slate-100 text-xs text-slate-400">
        <div className="flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-emerald-600" />
          <span className="font-medium text-slate-500">Pantalla Pública de Marcaje</span>
        </div>

        <div>
          <button
            type="button"
            onClick={toggleFullScreen}
            className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold px-3.5 py-2 rounded-xl transition-all"
            title="Pantalla Completa"
          >
            <Maximize className="w-3.5 h-3.5" />
            <span>Pantalla Completa</span>
          </button>
        </div>
      </footer>
    </div>
  );
}

export default function QRKioskPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white flex items-center justify-center text-slate-400">
          Cargando Terminal QR...
        </div>
      }
    >
      <KioskContent />
    </Suspense>
  );
}
