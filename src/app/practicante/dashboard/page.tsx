'use client';

import { useState, useEffect, useCallback } from 'react';
import Navbar from '@/components/Navbar';
import Link from 'next/link';
import { Clock, CheckCircle2, AlertCircle, QrCode, Calendar, GraduationCap, Building2, User, Inbox, Loader2 } from 'lucide-react';
import { authApi, attendanceApi, settingsApi } from '@/lib/api';
import { formatTime } from '@/lib/formatters';
import { useRealtimeSync } from '@/lib/realtime';

export default function PracticanteDashboard() {
  const [attendance, setAttendance] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<any>({
    full_name: 'Practicante',
    matricula: '---',
    area_name: 'Sin Área asignada',
    career: 'Sin Carrera asignada',
    university: '---',
    total_hours_required: 480,
  });
  const [todayAttendance, setTodayAttendance] = useState<any>(null);
  const [rules, setRules] = useState<any>({
    official_check_in: '08:00',
    tolerance_minutes: 10,
    official_check_out: '17:00',
    total_hours_required: 480,
  });

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);

      // 1. Perfil usuario desde cache local
      const currentUser = authApi.getCurrentUser();
      if (currentUser) {
        setUserProfile({
          full_name: currentUser.full_name || 'Practicante',
          matricula: currentUser.matricula || '---',
          university: currentUser.university || '---',
          area_name: currentUser.area?.name || 'Sin Área asignada',
          career: currentUser.area?.career || 'Sin Carrera',
          total_hours_required: currentUser.total_hours_required || 480,
        });
      }

      // Obtener datos frescos del backend
      try {
        const meRes = await authApi.getMe();
        if (meRes?.user) {
          const u = meRes.user;
          setUserProfile({
            full_name: u.full_name || 'Practicante',
            matricula: u.matricula || '---',
            university: u.university || '---',
            area_name: u.area?.name || 'Sin Área asignada',
            career: u.area?.career || 'Sin Carrera',
            total_hours_required: u.total_hours_required || 480,
          });
        }
      } catch (err) {}

      // 2. Asistencias del practicante
      try {
        const records = await attendanceApi.getAll();
        if (Array.isArray(records)) {
          setAttendance(
            records.map((r: any) => ({
              id: r.id,
              date: typeof r.date === 'string' ? r.date.split('T')[0] : r.date,
              checkIn: r.check_in ? formatTime(r.check_in, '08:00') : '08:00',
              checkOut: r.check_out ? formatTime(r.check_out, '17:00') : undefined,
              bitacora: r.bitacora,
              status: r.status,
              hoursCalculated: Number(r.hours_calculated) || 0,
            }))
          );
        } else {
          setAttendance([]);
        }
      } catch (err) {
        setAttendance([]);
      }

      // 3. Asistencia de hoy
      try {
        const today = await attendanceApi.getToday();
        if (today) {
          const rec = today.record || (today.check_in ? today : null);
          setTodayAttendance(rec);
        }
      } catch (err) {}

      // 4. Reglas
      try {
        const config = await settingsApi.get();
        if (config) {
          setRules({
            official_check_in: formatTime(config.official_check_in, '08:00'),
            tolerance_minutes: config.tolerance_minutes ?? 10,
            official_check_out: formatTime(config.official_check_out, '17:00'),
            total_hours_required: config.total_hours_required || 480,
          });
        }
      } catch (err) {}

      setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useRealtimeSync(() => loadData(true));

  const approvedRecords = attendance.filter((a) => a.status === 'APROBADO');
  const totalApprovedHours = approvedRecords.reduce(
    (acc, curr) => acc + (Number(curr.hoursCalculated ?? curr.hours_calculated) || 0),
    0
  );
  const totalRequiredHours = rules.total_hours_required || 480;
  const progressPercentage = Math.min(100, Math.round((totalApprovedHours / totalRequiredHours) * 100));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans pb-20 md:pb-8">
      <Navbar role="practicante" />

      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-6 space-y-5">
        
        {/* Saludo y Datos Académicos */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <User className="w-3.5 h-3.5 text-slate-400" />
                <span>Matrícula: <strong className="font-mono text-slate-700">{userProfile.matricula}</strong></span>
              </div>
              <h1 className="text-xl font-bold text-slate-900">{userProfile.full_name}</h1>
              <div className="flex flex-wrap gap-2 text-[11px] text-slate-500 font-medium pt-0.5">
                <span className="flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                  <Building2 className="w-3 h-3 text-slate-400" /> {userProfile.area_name}
                </span>
                <span className="flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                  <GraduationCap className="w-3 h-3 text-slate-400" /> {userProfile.career}
                </span>
              </div>
            </div>

            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-semibold flex-shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> Activo
            </span>
          </div>

          {/* Tarjeta de Estatus de Asistencia Hoy */}
          <div className="bg-amber-50/70 border border-amber-200/80 p-3 rounded-xl flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-700" />
              <div>
                <span className="font-bold text-amber-900 block">
                  {todayAttendance?.check_in ? 'Jornada de Hoy en Curso' : 'Asistencia de Hoy Pendiente'}
                </span>
                <span className="text-[11px] text-amber-700">
                  {todayAttendance?.check_in
                    ? `Entrada: ${formatTime(todayAttendance.check_in, '08:00')} • ${todayAttendance.check_out ? `Salida: ${formatTime(todayAttendance.check_out, '17:00')}` : 'Pendiente marcaje de salida'}`
                    : 'Aún no has registrado tu entrada el día de hoy.'}
                </span>
              </div>
            </div>
          </div>

          <Link
            href="/practicante/scan"
            className="w-full py-3.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 active:scale-98"
          >
            <QrCode className="w-5 h-5 text-white" />
            <span>Escanear QR (Entrada / Salida)</span>
          </Link>
        </div>

        {/* Resumen de Horas + Barra Visual de Avance */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Avance Total de Estadía</span>
            <span className="text-xs font-bold text-slate-900 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
              {progressPercentage}% Completado
            </span>
          </div>

          <div className="flex items-baseline justify-between">
            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-black text-slate-900">{totalApprovedHours}</span>
              <span className="text-xs font-bold text-slate-400">/ {totalRequiredHours} hrs</span>
            </div>
            <span className="text-xs text-slate-500 font-medium">Faltan {Math.max(0, totalRequiredHours - totalApprovedHours)} hrs</span>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200/60 p-0.5">
            <div
              className="h-full bg-slate-900 rounded-full transition-all duration-500"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
        </div>

        {/* Tolerancia y Reglas rápidas */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
            <span className="text-slate-500 text-xs font-medium block">Hora Entrada</span>
            <span className="text-xl font-bold text-slate-900 block mt-0.5">{rules.official_check_in}</span>
            <p className="text-[10px] text-slate-500 mt-1">Tolerancia: {rules.tolerance_minutes} min</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
            <span className="text-slate-500 text-xs font-medium block">Hora Salida</span>
            <span className="text-xl font-bold text-slate-900 block mt-0.5">{rules.official_check_out}</span>
            <p className="text-[10px] text-slate-500 mt-1">Marcaje de jornada completa</p>
          </div>
        </div>

        {/* Historial de Registro Diario */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">Historial Reciente</h2>
            <span className="text-xs text-slate-400 font-mono">Últimas jornadas</span>
          </div>

          {loading ? (
            <div className="py-8 text-center space-y-2">
              <Loader2 className="w-5 h-5 text-slate-400 animate-spin mx-auto" />
              <p className="text-xs text-slate-400">Cargando historial de asistencias...</p>
            </div>
          ) : attendance.length > 0 ? (
            <div className="space-y-3">
              {attendance.map((record) => (
                <div
                  key={record.id}
                  className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-slate-400" />
                      <span className="font-semibold text-slate-900">{record.date}</span>
                    </div>

                    {record.status === 'APROBADO' && (
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[11px] font-semibold rounded-md">
                        Aprobado ({record.hoursCalculated}h)
                      </span>
                    )}
                    {record.status === 'PENDIENTE' && (
                      <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-[11px] font-semibold rounded-md">
                        Pendiente
                      </span>
                    )}
                    {record.status === 'DESAPROBADO' && (
                      <span className="px-2 py-0.5 bg-rose-100 text-rose-800 text-[11px] font-semibold rounded-md">
                        Desaprobado
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-slate-600 font-mono text-[11px]">
                    <span>Entrada: {record.checkIn}</span>
                    <span>Salida: {record.checkOut || 'Sin marcar'}</span>
                  </div>

                  {record.bitacora && (
                    <p className="text-slate-600 bg-white p-2.5 rounded-lg border border-slate-200 text-[11px] leading-relaxed">
                      {record.bitacora}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center space-y-2">
              <Inbox className="w-6 h-6 text-slate-300 mx-auto" />
              <h3 className="text-xs font-semibold text-slate-700">Sin asistencias registradas</h3>
              <p className="text-[11px] text-slate-400">Escanea el código QR en recepción para registrar tu primera jornada.</p>
            </div>
          )}
        </div>

      </main>
    </div>
  );
}
