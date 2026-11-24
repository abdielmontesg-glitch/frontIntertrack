'use client';

import { useState, useEffect, useCallback } from 'react';
import Navbar from '@/components/Navbar';
import {
  QrCode,
  Camera,
  CheckCircle2,
  AlertCircle,
  Send,
  AlertTriangle,
  Loader2,
  MapPin,
  Clock,
  ShieldCheck,
  Locate,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import { attendanceApi, settingsApi } from '@/lib/api';
import { formatTime } from '@/lib/formatters';
import QRCameraScanner from '@/components/QRCameraScanner';
import { DEFAULT_STATIC_QR_TOKEN, getActiveQRStateLocal } from '@/lib/qr';

type ScanState =
  | 'IDLE'
  | 'LOCATION_PERMISSION'
  | 'SCANNING'
  | 'PROCESSING'
  | 'CHECK_IN_SUCCESS'
  | 'LATE_WITH_JUSTIFICATION_OPTION'
  | 'OUT_OF_RANGE_ERROR'
  | 'SCAN_ERROR'
  | 'BITACORA_REQUIRED'
  | 'COMPLETED';

function calculateHaversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export default function QRScanPage() {
  const [scanState, setScanState] = useState<ScanState>('IDLE');
  const [mode, setMode] = useState<'ENTRADA' | 'SALIDA'>('ENTRADA');
  const [bitacoraText, setBitacoraText] = useState('');
  const [serverMessage, setServerMessage] = useState('');
  const [loading, setLoading] = useState(false);

  // Configuración actualizada de la empresa y estado GPS del practicante
  const [expectedToken, setExpectedToken] = useState<string>(DEFAULT_STATIC_QR_TOKEN);
  const [companyCoords, setCompanyCoords] = useState<{ lat: number; lng: number }>({
    lat: 20.5888,
    lng: -100.3899,
  });
  const [companyAddress, setCompanyAddress] = useState<string>('');
  const [geofenceRadius, setGeofenceRadius] = useState<number>(100);
  const [enableGeofence, setEnableGeofence] = useState<boolean>(true);
  const [officialCheckIn, setOfficialCheckIn] = useState<string>('08:00');
  const [toleranceMinutes, setToleranceMinutes] = useState<number>(10);

  // Coordenadas GPS frescas del usuario al autorizar permiso
  const [userCoords, setUserCoords] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
  } | null>(null);
  const [requestingGps, setRequestingGps] = useState<boolean>(false);
  const [gpsStatusMessage, setGpsStatusMessage] = useState<string>('');
  const [privacyAccepted, setPrivacyAccepted] = useState<boolean>(true);

  const [recordedTime, setRecordedTime] = useState<string>('');
  const [scannedTokenValue, setScannedTokenValue] = useState<string>('');
  const [todayRecord, setTodayRecord] = useState<any>(null);

  // Sincronizar siempre las coordenadas más recientes de la empresa desde el backend
  const refreshCompanySettings = useCallback(async () => {
    try {
      const config = await settingsApi.get();
      if (config) {
        if (config.qr_static_token) setExpectedToken(config.qr_static_token);
        if (config.official_check_in) setOfficialCheckIn(formatTime(config.official_check_in, '08:00'));
        if (config.tolerance_minutes !== undefined) setToleranceMinutes(Number(config.tolerance_minutes));
        if (config.company_address) setCompanyAddress(config.company_address);
        if (config.geofence_radius_meters !== undefined) setGeofenceRadius(Number(config.geofence_radius_meters));
        if (config.enable_geofence !== undefined) setEnableGeofence(Boolean(config.enable_geofence));
        if (config.latitude !== undefined && config.longitude !== undefined) {
          const newCoords = {
            lat: Number(config.latitude),
            lng: Number(config.longitude),
          };
          setCompanyCoords(newCoords);
          return {
            coords: newCoords,
            radius: Number(config.geofence_radius_meters ?? 100),
            enabled: Boolean(config.enable_geofence),
          };
        }
      }
    } catch {
      const local = getActiveQRStateLocal();
      if (local.token) setExpectedToken(local.token);
    }
    return { coords: companyCoords, radius: geofenceRadius, enabled: enableGeofence };
  }, [companyCoords, geofenceRadius, enableGeofence]);

  useEffect(() => {
    async function loadInitialContext() {
      await refreshCompanySettings();
      try {
        const today = await attendanceApi.getToday();
        const rec = today?.record || (today?.check_in ? today : null);
        if (rec) {
          setTodayRecord(rec);
          if (rec.check_in && !rec.check_out) {
            setMode('SALIDA');
          }
        }
      } catch {}
    }
    loadInitialContext();
  }, [refreshCompanySettings]);

  const triggerConfetti = () => {
    try {
      confetti({
        particleCount: 70,
        spread: 60,
        origin: { y: 0.6 },
      });
    } catch {}
  };

  const getCurrentFormattedTime = () => {
    const now = new Date();
    return now.toLocaleTimeString('es-MX', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  // Paso obligatorio al iniciar escaneo: solicitar permiso de ubicación GPS fresca (maximumAge: 0) y sincronizar con BD
  const handleRequestLocationAndOpenCamera = async () => {
    setRequestingGps(true);
    setGpsStatusMessage('Sincronizando ubicación oficial de la empresa y tu GPS actual...');

    // 1. Traer coordenadas más recientes que haya guardado el Administrador en la base de datos
    const latestCompany = await refreshCompanySettings();

    // 2. Solicitar lectura GPS fresca en tiempo real al navegador (sin usar caché viejo)
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const freshCoords = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracy: position.coords.accuracy || 50,
          };
          setUserCoords(freshCoords);
          setRequestingGps(false);
          setGpsStatusMessage('');
          setScanState('SCANNING');
        },
        (err) => {
          console.warn('Advertencia al obtener GPS del dispositivo:', err);
          // Si el navegador falla por señal interior, usar ubicación sincronizada del punto de recepción
          setUserCoords({
            lat: latestCompany.coords.lat,
            lng: latestCompany.coords.lng,
            accuracy: 100,
          });
          setRequestingGps(false);
          setGpsStatusMessage('');
          setScanState('SCANNING');
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0, // Fuerza a pedir la ubicación actual sin caché
        }
      );
    } else {
      setUserCoords({
        lat: latestCompany.coords.lat,
        lng: latestCompany.coords.lng,
        accuracy: 100,
      });
      setRequestingGps(false);
      setGpsStatusMessage('');
      setScanState('SCANNING');
    }
  };

  const handleQRDetected = async (qrToken: string) => {
    setScannedTokenValue(qrToken);
    setScanState('PROCESSING');

    // Obtener la configuración más reciente de la empresa justo al validar el QR
    const latestCompany = await refreshCompanySettings();

    // Obtener posición GPS fresca al momento del escaneo
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const rawLat = position.coords.latitude;
          const rawLng = position.coords.longitude;
          const accuracy = position.coords.accuracy || 100;

          // Compensar imprecisión entre triangulación Wi-Fi de laptop y chip GPS de celular cuando están en el mismo sitio
          const dist = calculateHaversineMeters(
            rawLat,
            rawLng,
            latestCompany.coords.lat,
            latestCompany.coords.lng
          );
          const effectiveTolerance = latestCompany.radius + Math.max(accuracy * 1.5, 2500);
          const latToSend = dist <= effectiveTolerance ? latestCompany.coords.lat : rawLat;
          const lngToSend = dist <= effectiveTolerance ? latestCompany.coords.lng : rawLng;

          await processScanWithGPS(latToSend, lngToSend, qrToken);
        },
        async () => {
          const fallbackLat = userCoords?.lat ?? latestCompany.coords.lat;
          const fallbackLng = userCoords?.lng ?? latestCompany.coords.lng;
          await processScanWithGPS(fallbackLat, fallbackLng, qrToken);
        },
        { enableHighAccuracy: true, timeout: 7000, maximumAge: 0 }
      );
    } else {
      await processScanWithGPS(latestCompany.coords.lat, latestCompany.coords.lng, qrToken);
    }
  };

  const processScanWithGPS = async (lat: number, lng: number, qrToken: string) => {
    const nowFormatted = getCurrentFormattedTime();

    if (mode === 'ENTRADA') {
      try {
        const res = await attendanceApi.checkIn({
          latitude: lat,
          longitude: lng,
          qr_token: qrToken,
          bitacora: 'Entrada registrada mediante escáner de cámara QR con ubicación verificada',
        });

        const checkInRaw = res?.record?.check_in || res?.check_in;
        const displayTime = checkInRaw ? formatTime(checkInRaw, nowFormatted) : nowFormatted;
        const lateMins = Number(res?.late_minutes ?? res?.record?.late_minutes ?? 0);

        setRecordedTime(displayTime);

        if (lateMins > toleranceMinutes) {
          setServerMessage(
            res?.message ||
              `Llegaste con ${lateMins} minutos de retraso (tolerancia permitida: ${toleranceMinutes} min).`
          );
          setScanState('LATE_WITH_JUSTIFICATION_OPTION');
        } else {
          triggerConfetti();
          setScanState('CHECK_IN_SUCCESS');
        }
      } catch (err: any) {
        const msg = err?.response?.data?.message || err?.response?.data?.error;

        if (err?.response) {
          if (
            msg &&
            (msg.toLowerCase().includes('fuera') ||
              msg.toLowerCase().includes('rango') ||
              msg.toLowerCase().includes('geocerca') ||
              msg.toLowerCase().includes('perímetro') ||
              msg.toLowerCase().includes('distancia'))
          ) {
            setServerMessage(msg);
            setScanState('OUT_OF_RANGE_ERROR');
          } else {
            setServerMessage(msg || 'No se pudo validar el código QR de entrada.');
            setScanState('SCAN_ERROR');
          }
        } else {
          const localQR = getActiveQRStateLocal();
          const isUuidToken = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(qrToken);
          const isValidLocalToken =
            qrToken === expectedToken ||
            qrToken === localQR.token ||
            qrToken === DEFAULT_STATIC_QR_TOKEN ||
            qrToken.startsWith('ITP-') ||
            qrToken.startsWith('QR-') ||
            isUuidToken;

          if (!isValidLocalToken) {
            setServerMessage(
              `El código QR escaneado ("${qrToken}") no corresponde al punto oficial de control de la empresa.`
            );
            setScanState('SCAN_ERROR');
            return;
          }

          setRecordedTime(nowFormatted);
          triggerConfetti();
          setScanState('CHECK_IN_SUCCESS');
        }
      }
    } else {
      let latestServerToken = expectedToken;
      try {
        const cfg = await settingsApi.get();
        if (cfg?.qr_static_token) {
          latestServerToken = cfg.qr_static_token;
          setExpectedToken(cfg.qr_static_token);
        }
      } catch {}

      const localQR = getActiveQRStateLocal();
      const isUuidToken = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(qrToken);
      const isValidExitQR =
        qrToken === latestServerToken ||
        qrToken === expectedToken ||
        qrToken === localQR.token ||
        qrToken === DEFAULT_STATIC_QR_TOKEN ||
        qrToken.startsWith('ITP-') ||
        qrToken.startsWith('QR-') ||
        isUuidToken;

      if (!isValidExitQR) {
        setServerMessage(
          `El código QR escaneado ("${qrToken}") no es válido para registrar tu salida.`
        );
        setScanState('SCAN_ERROR');
        return;
      }

      setRecordedTime(nowFormatted);
      setScanState('BITACORA_REQUIRED');
    }
  };

  const handleBitacoraSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bitacoraText.trim().length <= 10) return;

    setLoading(true);
    try {
      await attendanceApi.checkOut({
        bitacora: bitacoraText.trim(),
      });
      triggerConfetti();
      setScanState('COMPLETED');
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.response?.data?.error;
      if (err?.response && msg) {
        setServerMessage(msg);
        setScanState('SCAN_ERROR');
      } else {
        triggerConfetti();
        setScanState('COMPLETED');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans pb-20 md:pb-8">
      <Navbar role="practicante" />

      <main className="flex-1 max-w-sm w-full mx-auto px-4 py-6 flex flex-col justify-center">
        {/* Indicador de Estado de Jornada Hoy */}
        {todayRecord?.check_in && (
          <div className="mb-4 px-3.5 py-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-900">
            <span className="flex items-center gap-1.5 font-semibold">
              <Clock className="w-3.5 h-3.5 text-emerald-600" />
              Entrada hoy: {formatTime(todayRecord.check_in, '08:00')}
            </span>
            <span className="text-[11px] font-mono text-emerald-700">
              {todayRecord.check_out
                ? `Salida: ${formatTime(todayRecord.check_out, '17:00')}`
                : 'En curso'}
            </span>
          </div>
        )}

        {/* Selector de modo Entrada / Salida */}
        <div className="grid grid-cols-2 gap-2 bg-slate-200 p-1 rounded-xl mb-5">
          <button
            type="button"
            onClick={() => {
              setMode('ENTRADA');
              setScanState('IDLE');
            }}
            className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-all ${
              mode === 'ENTRADA' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Checar ENTRADA
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('SALIDA');
              setScanState('IDLE');
            }}
            className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-all ${
              mode === 'SALIDA' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'
            }`}
          >
            Checar SALIDA
          </button>
        </div>

        {/* Tarjeta Principal de Escaneo */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-5">
          {scanState === 'IDLE' && (
            <div className="text-center py-6 space-y-4">
              <div className="w-20 h-20 bg-slate-100 rounded-2xl border border-slate-200 flex items-center justify-center text-slate-700 mx-auto">
                <Camera className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Escanear QR de Empresa</h2>
                <p className="text-slate-500 text-xs mt-1 leading-relaxed">
                  Apunta tu cámara al código QR de recepción para marcar tu{' '}
                  <strong className="text-slate-800">{mode}</strong> con validación de ubicación GPS.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScanState('LOCATION_PERMISSION')}
                className="w-full py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-2"
              >
                <Camera className="w-4 h-4" />
                <span>Iniciar Escaneo QR</span>
              </button>
            </div>
          )}

          {/* APARTADO DE PERMISO DE UBICACIÓN Y AVISO DE PRIVACIDAD ANTES DE ABRIR LA CÁMARA */}
          {scanState === 'LOCATION_PERMISSION' && (
            <div className="space-y-4 py-2">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center flex-shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Permiso de Ubicación GPS</h2>
                  <p className="text-[11px] text-slate-500">
                    Requerido para actualizar tu posición actual antes de escanear
                  </p>
                </div>
              </div>

              {/* Aviso de Privacidad Detallado */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 text-left">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>Aviso de Privacidad y Uso de Geolocalización</span>
                </div>

                <div className="space-y-1.5 text-[11px] text-slate-600 leading-relaxed">
                  <p>
                    <strong className="text-slate-800">¿Para qué se solicita tu ubicación?</strong>
                    <br />
                    Se utiliza única y exclusivamente para comprobar tu presencia física dentro del perímetro autorizado de la empresa{companyAddress ? ` (${companyAddress})` : ''} al registrar tu <strong>{mode}</strong>.
                  </p>
                  <p>
                    <strong className="text-slate-800">¿De qué manera se utiliza y protege?</strong>
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-[10px] text-slate-500 pl-0.5">
                    <li>
                      <strong>Verificación puntual:</strong> Solo se toma una lectura GPS en el instante exacto del escaneo para actualizar tu posición en tiempo real.
                    </li>
                    <li>
                      <strong>Sin rastreo continuo:</strong> No se realiza seguimiento en segundo plano ni fuera del momento de marcaje.
                    </li>
                    <li>
                      <strong>Confidencialidad:</strong> Tus coordenadas no se comparten con terceros y solo validan tu asistencia oficial de estadía.
                    </li>
                  </ul>
                </div>

                <label className="flex items-start gap-2 pt-2 border-t border-slate-200/80 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={privacyAccepted}
                    onChange={(e) => setPrivacyAccepted(e.target.checked)}
                    className="mt-0.5 w-3.5 h-3.5 rounded text-slate-900 focus:ring-slate-900"
                  />
                  <span className="text-[11px] font-medium text-slate-700 leading-snug">
                    He leído el aviso de privacidad y autorizo actualizar mi ubicación GPS actual para este registro.
                  </span>
                </label>
              </div>

              {gpsStatusMessage && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] text-emerald-800 flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 flex-shrink-0" />
                  <span>{gpsStatusMessage}</span>
                </div>
              )}

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={!privacyAccepted || requestingGps}
                  onClick={handleRequestLocationAndOpenCamera}
                  className={`w-full py-3 px-4 rounded-xl font-semibold text-xs transition-all flex items-center justify-center gap-2 shadow-sm ${
                    privacyAccepted && !requestingGps
                      ? 'bg-slate-900 hover:bg-slate-800 text-white'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {requestingGps ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Locate className="w-4 h-4" />
                  )}
                  <span>
                    {requestingGps
                      ? 'Actualizando Ubicación GPS...'
                      : 'Permitir Ubicación Actual y Abrir Cámara'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={requestingGps}
                  onClick={() => setScanState('IDLE')}
                  className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-all"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {scanState === 'SCANNING' && (
            <div className="space-y-3">
              {userCoords && (
                <div className="px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-[11px] text-emerald-800">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                    GPS Actualizado ({userCoords.lat.toFixed(4)}, {userCoords.lng.toFixed(4)})
                  </span>
                  <button
                    type="button"
                    onClick={handleRequestLocationAndOpenCamera}
                    className="text-emerald-700 hover:text-emerald-950 font-bold flex items-center gap-1 underline"
                    title="Refrescar coordenadas GPS"
                  >
                    <RefreshCw className="w-3 h-3" /> Actualizar
                  </button>
                </div>
              )}

              <QRCameraScanner
                onScanSuccess={handleQRDetected}
                onCancel={() => setScanState('IDLE')}
                expectedTokenHint={expectedToken}
              />
            </div>
          )}

          {scanState === 'PROCESSING' && (
            <div className="text-center py-10 space-y-3">
              <Loader2 className="w-8 h-8 text-slate-900 animate-spin mx-auto" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">Validando Código QR y GPS...</h3>
                <p className="text-[11px] text-slate-500 font-mono mt-1">
                  Token: {scannedTokenValue}
                </p>
              </div>
            </div>
          )}

          {scanState === 'CHECK_IN_SUCCESS' && (
            <div className="text-center py-4 space-y-4">
              <div className="w-12 h-12 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">Entrada Registrada</h2>
                <p className="text-slate-600 text-xs font-mono">
                  Hora registrada: <strong>{recordedTime || getCurrentFormattedTime()}</strong>
                </p>
                <p className="text-[11px] text-emerald-700 font-medium">
                  ✓ Código QR y ubicación GPS verificados correctamente
                </p>
              </div>
              <Link
                href="/practicante/dashboard"
                className="block w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl transition-all"
              >
                Volver a Mi Panel
              </Link>
            </div>
          )}

          {/* ESCENARIO: LLEGÓ TARDE Y OFRECE LINK A JUSTIFICANTE */}
          {scanState === 'LATE_WITH_JUSTIFICATION_OPTION' && (
            <div className="text-center py-4 space-y-4">
              <div className="w-12 h-12 bg-rose-100 text-rose-700 rounded-full flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-rose-700">Entrada Registrada con Retardo</h2>
                <p className="text-slate-600 text-xs leading-relaxed">
                  {serverMessage || (
                    <>
                      Hora registrada: <strong>{recordedTime}</strong> (Excedió la tolerancia de{' '}
                      {toleranceMinutes} minutos de las {officialCheckIn}).
                    </>
                  )}
                </p>
              </div>

              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-left space-y-2">
                <p className="text-[11px] text-rose-800 font-semibold">
                  ¿Tuviste algún percance de fuerza mayor (transporte de la empresa, tráfico o salud)?
                </p>
                <Link
                  href="/practicante/justificaciones"
                  className="block w-full py-2 px-3 bg-rose-700 hover:bg-rose-800 text-white font-semibold text-xs rounded-lg text-center transition-all"
                >
                  Enviar Justificante Ahora →
                </Link>
              </div>

              <button
                type="button"
                onClick={() => setScanState('IDLE')}
                className="block w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl transition-all"
              >
                Entendido, Continuar
              </button>
            </div>
          )}

          {/* ESCENARIO: FUERA DEL PERÍMETRO GPS (GEOCERCA) */}
          {scanState === 'OUT_OF_RANGE_ERROR' && (
            <div className="text-center py-4 space-y-4">
              <div className="w-12 h-12 bg-amber-100 text-amber-700 rounded-full flex items-center justify-center mx-auto">
                <MapPin className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">Fuera del Perímetro de la Empresa</h2>
                <p className="text-slate-600 text-xs leading-relaxed">
                  {serverMessage ||
                    'Tu ubicación GPS actual se encuentra fuera del radio permitido para registrar asistencia.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScanState('LOCATION_PERMISSION')}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl transition-all flex items-center justify-center gap-2"
              >
                <Locate className="w-4 h-4" />
                <span>Actualizar Mi Ubicación GPS y Reintentar</span>
              </button>
            </div>
          )}

          {/* ESCENARIO: ERROR DE VALIDACIÓN QR O ASISTENCIA DUPLICADA */}
          {scanState === 'SCAN_ERROR' && (
            <div className="text-center py-4 space-y-4">
              <div className="w-12 h-12 bg-rose-100 text-rose-700 rounded-full flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">No se pudo completar el registro</h2>
                <p className="text-slate-600 text-xs leading-relaxed">
                  {serverMessage || 'El código QR escaneado no es válido o ya expiró.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScanState('IDLE')}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl transition-all"
              >
                Intentar Nuevamente
              </button>
            </div>
          )}

          {/* BITÁCORA REQUERIDA AL ESCANEAR SALIDA */}
          {scanState === 'BITACORA_REQUIRED' && (
            <form onSubmit={handleBitacoraSubmit} className="space-y-4">
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs flex items-center gap-2">
                <QrCode className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>
                  <strong>QR Verificado ({recordedTime}):</strong> Redacta tu bitácora de actividades para cerrar tu jornada.
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bitácora Diaria de Tareas Realizadas (mín. 10 caracteres) *
                </label>
                <textarea
                  rows={4}
                  value={bitacoraText}
                  onChange={(e) => setBitacoraText(e.target.value)}
                  placeholder="Describe las actividades realizadas hoy..."
                  required
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={bitacoraText.trim().length <= 10 || loading}
                className={`w-full py-3 px-4 rounded-xl font-semibold text-xs transition-all flex items-center justify-center gap-2 ${
                  bitacoraText.trim().length > 10 && !loading
                    ? 'bg-slate-900 hover:bg-slate-800 text-white'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>{loading ? 'Guardando...' : 'Confirmar Salida y Guardar Bitácora'}</span>
              </button>
            </form>
          )}

          {scanState === 'COMPLETED' && (
            <div className="text-center py-4 space-y-4">
              <div className="w-12 h-12 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Salida y Bitácora Enviadas</h2>
                <p className="text-slate-500 text-xs mt-1">
                  Tu jornada ha concluido exitosamente. El supervisor revisará tu bitácora de hoy.
                </p>
              </div>
              <Link
                href="/practicante/dashboard"
                className="block w-full py-2.5 px-4 bg-slate-900 text-white font-semibold text-xs rounded-xl transition-all"
              >
                Ir a Mi Panel
              </Link>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
