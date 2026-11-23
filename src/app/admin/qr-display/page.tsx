'use client';

import { useState, useEffect, useCallback } from 'react';
import Navbar from '@/components/Navbar';
import { QrCode, RefreshCw, Download, Printer, Copy, Check } from 'lucide-react';
import { settingsApi } from '@/lib/api';
import QRCodeGraphic, { downloadQRPosterAsPNG } from '@/components/QRCodeGraphic';
import {
  DEFAULT_STATIC_QR_TOKEN,
  generateDynamicToken,
  saveActiveQRStateLocal,
  getActiveQRStateLocal,
} from '@/lib/qr';

export default function QRDisplayPage() {
  const [qrType, setQrType] = useState<'ESTATICO' | 'DINAMICO'>('DINAMICO');
  const [timeLeft, setTimeLeft] = useState(30);
  const [companyName, setCompanyName] = useState('Tech Solutions S.A.');
  const [staticToken, setStaticToken] = useState(DEFAULT_STATIC_QR_TOKEN);
  const [activeToken, setActiveToken] = useState(DEFAULT_STATIC_QR_TOKEN);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);

  // Cargar configuración real desde el backend o estado local
  useEffect(() => {
    async function loadData() {
      try {
        const data = await settingsApi.get();
        if (data) {
          const name = data.company_name || 'Tech Solutions S.A.';
          const mode: 'ESTATICO' | 'DINAMICO' = data.qr_mode === 'ESTATICO' ? 'ESTATICO' : 'DINAMICO';
          const token = data.qr_static_token || DEFAULT_STATIC_QR_TOKEN;

          setCompanyName(name);
          setQrType(mode);
          setStaticToken(token);
          setActiveToken(token);
          saveActiveQRStateLocal({ token, mode, companyName: name });
        }
      } catch {
        const local = getActiveQRStateLocal();
        setCompanyName(local.companyName);
        setQrType(local.mode);
        setStaticToken(local.token);
        setActiveToken(local.token);
      }
    }
    loadData();
  }, []);

  // Rotar o refrescar el QR Dinámico
  const handleRefreshQR = useCallback(async () => {
    setRefreshing(true);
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
      const nextToken = generateDynamicToken();
      setActiveToken(nextToken);
      saveActiveQRStateLocal({ token: nextToken, mode: 'DINAMICO', companyName });
    } finally {
      setRefreshing(false);
      setTimeLeft(30);
    }
  }, [companyName]);

  // Cambiar entre modo DINÁMICO y ESTÁTICO y sincronizar con el backend
  const handleChangeMode = async (newMode: 'DINAMICO' | 'ESTATICO') => {
    setQrType(newMode);
    if (newMode === 'ESTATICO') {
      const fixedToken = staticToken || DEFAULT_STATIC_QR_TOKEN;
      setActiveToken(fixedToken);
      saveActiveQRStateLocal({ token: fixedToken, mode: 'ESTATICO', companyName });
      try {
        await settingsApi.update({ qr_mode: 'ESTATICO', qr_static_token: fixedToken });
      } catch {}
    } else {
      setTimeLeft(30);
      saveActiveQRStateLocal({ token: activeToken, mode: 'DINAMICO', companyName });
      try {
        await settingsApi.update({ qr_mode: 'DINAMICO' });
      } catch {}
    }
  };

  // Temporizador automático cada 30 segundos en modo Dinámico
  useEffect(() => {
    if (qrType !== 'DINAMICO') return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          handleRefreshQR();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [qrType, handleRefreshQR]);

  const handleCopyToken = () => {
    navigator.clipboard.writeText(activeToken);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2000);
  };

  const handleDownloadPNG = () => {
    downloadQRPosterAsPNG({
      value: activeToken,
      companyName,
      subtitle: 'Escanea aquí tu entrada y salida diaria',
      modeLabel:
        qrType === 'ESTATICO'
          ? 'QR Estático Fijo • InternTrack Pro Verified GPS'
          : 'QR Oficial • InternTrack Pro Verified GPS',
      filename: `Poster_QR_${companyName.replace(/\s+/g, '_')}.png`,
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans pb-16 md:pb-12">
      <Navbar role="admin" />

      <main className="flex-1 max-w-sm w-full mx-auto px-4 py-8 flex flex-col items-center justify-center text-center">
        {/* Header */}
        <div className="space-y-2 mb-6">
          <h1 className="text-xl font-bold text-slate-900">Código QR de Recepción</h1>
          <p className="text-slate-500 text-xs">
            Exhibe este código QR real en la empresa para el escaneo de entrada y salida con cámara móvil.
          </p>

          {/* Selector Dinámico / Estático */}
          <div className="inline-flex bg-slate-200 p-1 rounded-xl gap-1 mt-2">
            <button
              type="button"
              onClick={() => handleChangeMode('DINAMICO')}
              className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all ${
                qrType === 'DINAMICO' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              QR Dinámico
            </button>
            <button
              type="button"
              onClick={() => handleChangeMode('ESTATICO')}
              className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all ${
                qrType === 'ESTATICO' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              QR Estático
            </button>
          </div>
        </div>

        {/* Tarjeta Principal con Código QR Real */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col items-center justify-center space-y-4 w-full">
          <div>
            <h2 className="text-sm font-bold text-slate-900">{companyName}</h2>
            <p className="text-slate-400 text-[11px] font-mono">Punto de Marcaje Oficial</p>
          </div>

          {/* Código QR Real Escaneable */}
          <div className="bg-slate-900 p-4 rounded-2xl flex flex-col items-center justify-center relative shadow-md">
            <QRCodeGraphic value={activeToken} size={216} quietZone={4} />
          </div>

          {/* Token Activo y Botón Copiar */}
          <div className="w-full flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl text-[11px] font-mono text-slate-600">
            <span className="truncate" title={activeToken}>
              Token: <strong className="text-slate-900">{activeToken}</strong>
            </span>
            <button
              type="button"
              onClick={handleCopyToken}
              className="text-slate-500 hover:text-slate-900 p-1 rounded-md hover:bg-slate-200/60 transition-colors flex-shrink-0"
              title="Copiar token QR"
            >
              {copiedToken ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Indicador de Temporizador o Controles de Impresión */}
          {qrType === 'DINAMICO' ? (
            <div className="w-full space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-mono text-slate-600 bg-slate-100 px-3 py-2 rounded-xl border border-slate-200">
                <span>
                  Cambio automático en: <strong className="text-slate-900 font-bold">{timeLeft}s</strong>
                </span>
                <button
                  type="button"
                  onClick={handleRefreshQR}
                  disabled={refreshing}
                  className="px-2 py-1 bg-white hover:bg-slate-200 text-slate-800 rounded-lg border border-slate-200 text-[11px] font-sans font-semibold flex items-center gap-1 transition-all"
                >
                  <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>Rotar</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="w-full space-y-2.5">
              <div className="text-xs font-mono text-amber-700 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200 font-semibold">
                📍 Código Estático Fijo de Recepción
              </div>

              <button
                type="button"
                onClick={() => setShowPrintModal(true)}
                className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl transition-all flex items-center justify-center gap-2 shadow-xs"
              >
                <Download className="w-4 h-4" />
                <span>Previsualizar / Descargar Póster QR</span>
              </button>
              <p className="text-[10px] text-slate-400">
                Genera póster oficial listo para descargar en PNG o imprimir en A4 / PDF.
              </p>
            </div>
          )}

          {/* Botón de Modo Kiosco para Pantalla de Recepción */}
          <div className="w-full pt-3 border-t border-slate-100">
            <a
              href={`/qr-kiosk?type=${qrType}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl transition-all flex items-center justify-center gap-2"
            >
              <QrCode className="w-4 h-4" />
              <span>Proyectar en Pantalla / Modo Kiosco</span>
            </a>
            <p className="text-[11px] text-slate-400 mt-1.5">
              Abre la vista limpia en pantalla completa para TV/Monitores (Modo{' '}
              {qrType === 'DINAMICO' ? 'Dinámico' : 'Estático'} activado).
            </p>
          </div>
        </div>
      </main>

      {/* MODAL PÓSTER IMPRESIÓN Y DESCARGA QR */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 print:bg-white print:static backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl print:shadow-none space-y-5 text-center">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 no-print">
              <h3 className="text-sm font-bold text-slate-900">Vista Previa de Póster Oficial (A4 / PNG)</h3>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className="text-slate-400 hover:text-slate-700 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {/* Tarjeta Visual Formato Póster Imprimible */}
            <div className="bg-white border-2 border-dashed border-slate-300 p-6 sm:p-8 rounded-2xl flex flex-col items-center justify-center space-y-4">
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400">
                  Punto Oficial de Control
                </span>
                <h2 className="text-xl font-black text-slate-900">{companyName}</h2>
                <p className="text-xs text-slate-500 font-medium">Escanea aquí tu entrada y salida diaria</p>
              </div>

              <div className="bg-white p-3 rounded-2xl border-4 border-slate-900 shadow-sm my-2">
                <QRCodeGraphic value={activeToken} size={240} quietZone={5} />
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-mono text-slate-700 bg-slate-50 px-4 py-1.5 rounded-xl border border-slate-200">
                  QR Único • InternTrack Pro Verified GPS
                </div>
                <p className="text-[10px] font-mono text-slate-500">ID: {activeToken}</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2 no-print">
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={handleDownloadPNG}
                className="flex-1 py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 shadow-sm"
              >
                <Download className="w-4 h-4" />
                <span>Descargar PNG</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 shadow-sm"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimir / PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
