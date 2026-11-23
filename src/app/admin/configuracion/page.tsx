'use client';

import { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import { Sliders, Clock, MapPin, CheckCircle2, ShieldCheck, Locate, Info, Loader2, AlertCircle, Building2 } from 'lucide-react';
import { settingsApi } from '@/lib/api';
import { formatTime, toBackendTime } from '@/lib/formatters';
import { saveActiveQRStateLocal } from '@/lib/qr';

export default function AdminConfiguracionPage() {
  const [officialCheckIn, setOfficialCheckIn] = useState('08:00');
  const [toleranceMinutes, setToleranceMinutes] = useState('10');

  const [officialCheckOut, setOfficialCheckOut] = useState('17:00');
  
  // Meta de Horas y Periodo de Estadía
  const [totalHoursRequired, setTotalHoursRequired] = useState('480');
  const [standardDailyHours, setStandardDailyHours] = useState('8');
  const [workDaysPerWeek, setWorkDaysPerWeek] = useState('5');
  const [enable90PercentAlert, setEnable90PercentAlert] = useState(true);

  // Ubicación de la Empresa
  const [companyAddress, setCompanyAddress] = useState('');
  const [latitude, setLatitude] = useState('20.5888');
  const [longitude, setLongitude] = useState('-100.3899');
  
  const [enableGeofence, setEnableGeofence] = useState(true);
  const [geofenceRadius, setGeofenceRadius] = useState('100');

  const [gettingLocation, setGettingLocation] = useState(false);
  const [companyName, setCompanyName] = useState('InternTrack Solutions');
  const [locationError, setLocationError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Cargar configuración desde el backend
  useEffect(() => {
    async function loadSettings() {
      try {
        const data = await settingsApi.get();
        if (data) {
          if (data.company_name) setCompanyName(data.company_name);
          if (data.official_check_in) setOfficialCheckIn(formatTime(data.official_check_in, '08:00'));
          if (data.tolerance_minutes !== undefined) setToleranceMinutes(String(data.tolerance_minutes));
          if (data.official_check_out) setOfficialCheckOut(formatTime(data.official_check_out, '17:00'));
          if (data.total_hours_required !== undefined) setTotalHoursRequired(String(data.total_hours_required));
          if (data.standard_daily_hours !== undefined) setStandardDailyHours(String(data.standard_daily_hours));
          if (data.work_days_per_week !== undefined) setWorkDaysPerWeek(String(data.work_days_per_week));
          if (data.enable_ninety_percent_alert !== undefined) setEnable90PercentAlert(Boolean(data.enable_ninety_percent_alert));
          if (data.company_address !== undefined) setCompanyAddress(data.company_address || '');
          if (data.latitude !== undefined) setLatitude(String(data.latitude));
          if (data.longitude !== undefined) setLongitude(String(data.longitude));
          if (data.enable_geofence !== undefined) setEnableGeofence(Boolean(data.enable_geofence));
          if (data.geofence_radius_meters !== undefined) setGeofenceRadius(String(data.geofence_radius_meters));
        }
      } catch (err) {
        console.warn('Backend aún no responde en http://localhost:3000, usando configuración por defecto.');
      }
    }
    loadSettings();
  }, []);

  // Obtener ubicación GPS actual con navigator.geolocation
  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Tu navegador no soporta la API de Geolocalización.');
      return;
    }

    setGettingLocation(true);
    setLocationError('');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude.toFixed(6));
        setLongitude(position.coords.longitude.toFixed(6));
        setGettingLocation(false);
      },
      (error) => {
        setGettingLocation(false);
        if (error.code === error.PERMISSION_DENIED) {
          setLocationError('Permiso de ubicación denegado por el navegador.');
        } else {
          setLocationError('No se pudo obtener la posición GPS actual.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    setSaved(false);

    try {
      const payload: any = {
        company_name: companyName,
        official_check_in: toBackendTime(officialCheckIn, '08:00:00'),
        tolerance_minutes: Math.max(0, parseInt(toleranceMinutes, 10) || 10),
        official_check_out: toBackendTime(officialCheckOut, '17:00:00'),
        total_hours_required: Math.max(1, parseInt(totalHoursRequired, 10) || 480),
        standard_daily_hours: Math.max(1, parseFloat(standardDailyHours) || 8),
        work_days_per_week: Math.max(1, Math.min(7, parseInt(workDaysPerWeek, 10) || 5)),
        enable_ninety_percent_alert: Boolean(enable90PercentAlert),
        company_address: companyAddress || undefined,
        latitude: parseFloat(latitude) || 0,
        longitude: parseFloat(longitude) || 0,
        enable_geofence: Boolean(enableGeofence),
        geofence_radius_meters: Math.max(10, parseInt(geofenceRadius, 10) || 100),
      };

      await settingsApi.update(payload);
      saveActiveQRStateLocal({ companyName });
      setSaved(true);
      setTimeout(() => setSaved(false), 4000);
    } catch (err: any) {
      console.error('Error al guardar en el backend:', err);
      const msg = err?.response?.data?.error || err?.response?.data?.message || err?.message || 'Error al guardar la configuración en el servidor.';
      setSaveError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans pb-16 md:pb-8">
      <Navbar role="admin" />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 space-y-5">
        
        {/* Header */}
        <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Configuración de Reglas de Asistencia</h1>
            <p className="text-slate-500 text-xs mt-0.5">Parámetros de entrada, tolerancia, ubicación oficial y validación GPS</p>
          </div>
          {saved && (
            <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-semibold rounded-full flex items-center gap-1">
              ✓ Guardado en base de datos
            </span>
          )}
        </div>

        {saveError && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          
          {/* 1. Reglas de ENTRADA */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-slate-700" /> Reglas de ENTRADA (Hora Oficial y Tolerancia)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Hora Oficial de Entrada *
                </label>
                <input
                  type="time"
                  value={officialCheckIn}
                  onChange={(e) => setOfficialCheckIn(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">Ej. 08:00 AM (Inicio del turno laboral)</span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Minutos de Tolerancia *
                </label>
                <input
                  type="number"
                  value={toleranceMinutes}
                  onChange={(e) => setToleranceMinutes(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">
                  De 08:00 AM a 08:{toleranceMinutes} AM pasa normal. A partir de las 08:{Number(toleranceMinutes) + 1} AM da error y pide Justificante de Retardo.
                </span>
              </div>
            </div>
          </div>

          {/* 2. Reglas de SALIDA */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-slate-700" /> Reglas de SALIDA (Apertura al cumplir jornada)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Hora Oficial de Salida *
                </label>
                <input
                  type="time"
                  value={officialCheckOut}
                  onChange={(e) => setOfficialCheckOut(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">Ej. 17:00 (5:00 PM)</span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Habilitar Escaneo de Salida a Partir De *
                </label>
                <input
                  type="text"
                  readOnly
                  value={`${officialCheckOut} (Minuto exacto cumplido)`}
                  className="w-full p-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono text-slate-600 cursor-not-allowed"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">
                  El QR de salida se habilita a partir del minuto cumplido de la jornada.
                </span>
              </div>
            </div>
          </div>

          {/* 3. CONFIGURACIÓN DE HORAS Y ESTADÍA */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-slate-700" /> Meta de Horas y Periodo de Estadías
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Total Horas Requeridas *
                </label>
                <input
                  type="number"
                  value={totalHoursRequired}
                  onChange={(e) => setTotalHoursRequired(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">Ej. 480 hrs / 500 hrs por plan</span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Horas Diarias Estándar *
                </label>
                <input
                  type="number"
                  value={standardDailyHours}
                  onChange={(e) => setStandardDailyHours(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">Base para cómputo automático</span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Días Laborales / Semana
                </label>
                <select
                  value={workDaysPerWeek}
                  onChange={(e) => setWorkDaysPerWeek(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                >
                  <option value="5">Lunes a Viernes (5 días)</option>
                  <option value="6">Lunes a Sábado (6 días)</option>
                </select>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-600 font-medium">
                Alerta automática al cumplir el 90% de horas totales ({Math.round(Number(totalHoursRequired) * 0.9)} hrs):
              </span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={enable90PercentAlert}
                  onChange={(e) => setEnable90PercentAlert(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-slate-900"></div>
              </label>
            </div>
          </div>

          {/* 3. Selección y Configuración de Ubicación Física de la Empresa */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-slate-700" /> Ubicación Oficial de la Empresa y Perímetro GPS
              </h2>
              <label className="flex items-center gap-2 cursor-pointer">
                <span className="text-xs font-medium text-slate-600">Activar Geocerca:</span>
                <input
                  type="checkbox"
                  checked={enableGeofence}
                  onChange={(e) => setEnableGeofence(e.target.checked)}
                  className="w-4 h-4 rounded text-slate-900 focus:ring-slate-900"
                />
              </label>
            </div>

            {/* Nombre y Dirección de la Empresa */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Nombre Oficial de la Empresa *
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Ej. Tech Solutions S.A."
                  required
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-sans"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Dirección Física Oficial
                </label>
                <input
                  type="text"
                  value={companyAddress}
                  onChange={(e) => setCompanyAddress(e.target.value)}
                  placeholder="Ej. Av. Universidad #100, Col. Centro"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-sans"
                />
              </div>
            </div>

            {/* Coordenadas Latitud y Longitud + Botón Usar Mi Ubicación */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Latitud (GPS)
                </label>
                <input
                  type="text"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="20.5888"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Longitud (GPS)
                </label>
                <input
                  type="text"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="-100.3899"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                />
              </div>
            </div>

            {/* Botón Detectar Mi Ubicación */}
            <div className="pt-1 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleGetCurrentLocation}
                disabled={gettingLocation}
                className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl transition-all flex items-center gap-2 border border-slate-200"
              >
                <Locate className={`w-4 h-4 text-slate-700 ${gettingLocation ? 'animate-spin' : ''}`} />
                <span>{gettingLocation ? 'Obteniendo GPS...' : '📍 Obtener Mi Ubicación Actual'}</span>
              </button>

              {enableGeofence && (
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <span className="text-xs font-medium text-slate-600 whitespace-nowrap">Radio Tolerancia:</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      value={geofenceRadius}
                      onChange={(e) => setGeofenceRadius(e.target.value)}
                      className="w-20 p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-center"
                    />
                    <span className="text-xs font-bold text-slate-600">metros</span>
                  </div>
                </div>
              )}
            </div>

            {locationError && (
              <p className="text-xs font-medium text-rose-600 bg-rose-50 p-2.5 rounded-xl border border-rose-200">
                ⚠️ {locationError}
              </p>
            )}

            {/* AVISO DE PRIVACIDAD Y USO DE DATOS DE UBICACIÓN */}
            <div className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-xs">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Aviso de Privacidad sobre Geolocalización y Control de Asistencia</span>
              </div>
              <p className="text-slate-600 text-[11px] leading-relaxed">
                La información de ubicación configurada en este apartado (coordenadas GPS) se utiliza <strong>única y exclusivamente</strong> para validar el perímetro de distancia física (ej. {geofenceRadius}m) cuando el practicante escanea el código QR de entrada o salida.
              </p>
              <ul className="list-disc list-inside text-slate-500 text-[10px] space-y-1 pt-1">
                <li>Garantiza la presencia física del alumno en el centro de trabajo.</li>
                <li>Evita marcajes remotos no autorizados fuera de las instalaciones.</li>
                <li>No realiza rastreo en tiempo real ni almacena historial continuo de ubicación del administrador o practicante.</li>
              </ul>
            </div>

          </div>

          <button
            type="submit"
            className="w-full py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all"
          >
            Guardar Configuración y Ubicación
          </button>

        </form>

      </main>
    </div>
  );
}
