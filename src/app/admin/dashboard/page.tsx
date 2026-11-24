'use client';

import { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import { CheckCircle2, XCircle, Clock, Search, Filter, Building2, Inbox, Loader2, Edit2, Trash2 } from 'lucide-react';
import { attendanceApi, areasApi } from '@/lib/api';
import { formatTime } from '@/lib/formatters';
import { useRealtimeSync } from '@/lib/realtime';

export interface AttendanceRecord {
  id: string;
  practicanteId: string;
  practicanteName: string;
  areaName: string;
  date: string;
  checkIn: string;
  checkOut?: string;
  bitacora?: string;
  lateMinutes: number;
  status: 'PENDIENTE' | 'APROBADO' | 'DESAPROBADO';
  hoursCalculated: number;
}

export interface DepartmentArea {
  id: string;
  name: string;
  career: string;
  practicantesCount: number;
}

export default function AdminDashboard() {
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [areasList, setAreasList] = useState<DepartmentArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRecord, setSelectedRecord] = useState<AttendanceRecord | null>(null);
  const [selectedAreaFilter, setSelectedAreaFilter] = useState<string>('TODAS');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Estados para modificar asistencia
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [editCheckIn, setEditCheckIn] = useState<string>('08:00');
  const [editCheckOut, setEditCheckOut] = useState<string>('17:00');
  const [editHours, setEditHours] = useState<number>(8);
  const [editStatus, setEditStatus] = useState<'PENDIENTE' | 'APROBADO' | 'DESAPROBADO'>('PENDIENTE');
  const [editBitacora, setEditBitacora] = useState<string>('');
  const [savingEdit, setSavingEdit] = useState<boolean>(false);

  const loadData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const records = await attendanceApi.getAll();
      if (Array.isArray(records)) {
        setAttendance(records.map((r: any) => ({
          id: r.id,
          practicanteId: r.practicante_id,
          practicanteName: r.practicante?.full_name || r.practicante_name || r.full_name || 'Practicante',
          areaName: r.practicante?.area?.name || r.area_name || 'General',
          date: typeof r.date === 'string' ? r.date.split('T')[0] : r.date,
          checkIn: r.check_in ? formatTime(r.check_in, '08:00') : '08:00',
          checkOut: r.check_out ? formatTime(r.check_out, '17:00') : undefined,
          bitacora: r.bitacora,
          lateMinutes: r.late_minutes || 0,
          status: r.status,
          hoursCalculated: Number(r.hours_calculated) || 0,
        })));
      } else {
        setAttendance([]);
      }
    } catch (err) {
      console.warn('Error al cargar asistencias:', err);
      setAttendance([]);
    } finally {
      setLoading(false);
    }

    try {
      const areas = await areasApi.getAll();
      if (Array.isArray(areas)) {
        setAreasList(areas.map((a: any) => ({
          id: a.id,
          name: a.name,
          career: a.career,
          practicantesCount: a._count?.users ?? a.practicantes_count ?? a.practicantesCount ?? a.users?.length ?? 0,
        })));
      } else {
        setAreasList([]);
      }
    } catch (err) {
      console.warn('Error al cargar áreas:', err);
      setAreasList([]);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useRealtimeSync(() => loadData(true));

  const handleApprove = async (id: string) => {
    try {
      await attendanceApi.review(id, { status: 'APROBADO', hours_calculated: 8.0 });
      setAttendance((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: 'APROBADO', hoursCalculated: 8 } : item))
      );
      if (selectedRecord?.id === id) {
        setSelectedRecord((prev) => (prev ? { ...prev, status: 'APROBADO', hoursCalculated: 8 } : null));
      }
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al aprobar la asistencia');
    }
  };

  const handleReject = async (id: string) => {
    try {
      await attendanceApi.review(id, { status: 'DESAPROBADO', hours_calculated: 0 });
      setAttendance((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: 'DESAPROBADO', hoursCalculated: 0 } : item))
      );
      if (selectedRecord?.id === id) {
        setSelectedRecord((prev) => (prev ? { ...prev, status: 'DESAPROBADO', hoursCalculated: 0 } : null));
      }
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al desaprobar la asistencia');
    }
  };

  const handleOpenEdit = (rec: AttendanceRecord) => {
    setEditingRecord(rec);
    setEditCheckIn(rec.checkIn || '08:00');
    setEditCheckOut(rec.checkOut || '17:00');
    setEditHours(rec.hoursCalculated || 8);
    setEditStatus(rec.status);
    setEditBitacora(rec.bitacora || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    setSavingEdit(true);
    try {
      await attendanceApi.update(editingRecord.id, {
        check_in: editCheckIn,
        check_out: editCheckOut || undefined,
        hours_calculated: Number(editHours) || 0,
        status: editStatus,
        bitacora: editBitacora,
      });
      setEditingRecord(null);
      await loadData();
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al actualizar la asistencia');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteAttendance = async (id: string, name: string) => {
    if (!confirm(`¿Estás seguro de que deseas eliminar este registro de asistencia de ${name}? Esta acción eliminará también justificaciones vinculadas.`)) return;
    try {
      await attendanceApi.delete(id);
      setAttendance((prev) => prev.filter((r) => r.id !== id));
      if (selectedRecord?.id === id) setSelectedRecord(null);
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al eliminar la asistencia');
    }
  };

  const filteredAttendance = attendance.filter((a) => {
    const matchesArea = selectedAreaFilter === 'TODAS' ? true : a.areaName === selectedAreaFilter;
    const matchesSearch =
      a.practicanteName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.areaName.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesArea && matchesSearch;
  });

  const pendingCount = attendance.filter((a) => a.status === 'PENDIENTE').length;
  const approvedCount = attendance.filter((a) => a.status === 'APROBADO').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans pb-12">
      <Navbar role="admin" />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 space-y-6">
        
        {/* Header Admin */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Evaluación de Jornadas Diarias</h1>
            <p className="text-slate-500 text-xs mt-0.5">
              Revisión de bitácoras y puntualidad organizadas por Áreas / Carreras
            </p>
          </div>

          <div className="flex gap-2">
            <div className="px-3.5 py-2 bg-slate-100 rounded-xl text-center">
              <span className="text-[10px] text-slate-500 block font-medium">Pendientes</span>
              <span className="text-lg font-bold text-amber-700">{pendingCount}</span>
            </div>
            <div className="px-3.5 py-2 bg-slate-100 rounded-xl text-center">
              <span className="text-[10px] text-slate-500 block font-medium">Aprobados Hoy</span>
              <span className="text-lg font-bold text-emerald-700">{approvedCount}</span>
            </div>
          </div>
        </div>

        {/* Tabla de Jornadas con Búsqueda y Filtro por Área */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">Registros de Practicantes</h2>

            <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
              {/* BUSCADOR RÁPIDO */}
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar alumno o matrícula..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
              </div>

              {/* FILTRO POR ÁREA / DEPARTAMENTO */}
              <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 w-full sm:w-auto">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <span>Área:</span>
                <select
                  value={selectedAreaFilter}
                  onChange={(e) => setSelectedAreaFilter(e.target.value)}
                  className="bg-transparent text-slate-900 font-bold focus:outline-none cursor-pointer"
                >
                  <option value="TODAS">Todas las áreas</option>
                  {areasList.map((a) => (
                    <option key={a.id} value={a.name}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Table */}
          {loading ? (
            <div className="py-12 text-center space-y-2">
              <Loader2 className="w-6 h-6 text-slate-400 animate-spin mx-auto" />
              <p className="text-xs text-slate-400">Cargando registros de asistencia...</p>
            </div>
          ) : filteredAttendance.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-3">Practicante</th>
                    <th className="p-3">Área / Carrera</th>
                    <th className="p-3">Fecha</th>
                    <th className="p-3">Entrada / Salida</th>
                    <th className="p-3">Estatus</th>
                    <th className="p-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAttendance.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="p-3 font-semibold text-slate-900">
                        <span>{rec.practicanteName}</span>
                        <button
                          onClick={() => setSelectedRecord(rec)}
                          className="block text-[11px] text-slate-500 hover:text-slate-900 hover:underline font-mono font-normal"
                        >
                          Ver Bitácora →
                        </button>
                      </td>

                      <td className="p-3">
                        <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 text-slate-700 font-medium text-[10px] rounded-md inline-flex items-center gap-1">
                          <Building2 className="w-3 h-3 text-slate-400" /> {rec.areaName}
                        </span>
                      </td>

                      <td className="p-3 font-mono text-slate-600">{rec.date}</td>

                      <td className="p-3 font-mono text-slate-600">
                        {rec.checkIn} - {rec.checkOut || 'Sin salida'}
                      </td>

                      <td className="p-3">
                        {rec.status === 'PENDIENTE' && (
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-[11px] font-semibold rounded-md">
                            Pendiente
                          </span>
                        )}
                        {rec.status === 'APROBADO' && (
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[11px] font-semibold rounded-md">
                            Aprobado ({rec.hoursCalculated}h)
                          </span>
                        )}
                        {rec.status === 'DESAPROBADO' && (
                          <span className="px-2 py-0.5 bg-rose-100 text-rose-800 text-[11px] font-semibold rounded-md">
                            Desaprobado
                          </span>
                        )}
                      </td>

                      <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          onClick={() => handleApprove(rec.id)}
                          className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg text-xs"
                        >
                          Aprobar
                        </button>
                        <button
                          onClick={() => handleReject(rec.id)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-rose-700 font-semibold rounded-lg text-xs"
                        >
                          Desaprobar
                        </button>
                        <button
                          onClick={() => handleOpenEdit(rec)}
                          title="Modificar registro"
                          className="p-1.5 hover:bg-slate-200 text-slate-700 rounded-lg inline-flex items-center transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteAttendance(rec.id, rec.practicanteName)}
                          title="Eliminar asistencia"
                          className="p-1.5 hover:bg-rose-100 text-rose-600 rounded-lg inline-flex items-center transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-12 text-center space-y-2">
              <Inbox className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="text-sm font-semibold text-slate-700">No se encontraron registros de asistencias</h3>
              <p className="text-xs text-slate-400">
                {attendance.length === 0
                  ? 'Aún no hay asistencias registradas en la base de datos.'
                  : 'Intenta cambiando el término de búsqueda o el filtro de área.'}
              </p>
            </div>
          )}
        </div>

        {/* Modal Bitácora Admin */}
        {selectedRecord && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 w-full max-w-sm rounded-2xl p-5 shadow-lg space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Bitácora Diaria</h3>
                  <p className="text-[11px] text-slate-500">{selectedRecord.practicanteName} ({selectedRecord.areaName})</p>
                </div>
                <button onClick={() => setSelectedRecord(null)} className="text-slate-400 text-xs">✕</button>
              </div>

              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-700 leading-relaxed">
                {selectedRecord.bitacora || 'Sin bitácora redactada.'}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => handleReject(selectedRecord.id)}
                  className="px-3 py-1.5 bg-slate-100 text-rose-700 text-xs font-semibold rounded-xl"
                >
                  Desaprobar
                </button>
                <button
                  onClick={() => handleApprove(selectedRecord.id)}
                  className="px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-xl"
                >
                  Aprobar Día
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Modificar Asistencia */}
        {editingRecord && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl p-5 shadow-lg space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Modificar Registro de Asistencia</h3>
                  <p className="text-[11px] text-slate-500">{editingRecord.practicanteName} - {editingRecord.date}</p>
                </div>
                <button onClick={() => setEditingRecord(null)} className="text-slate-400 hover:text-slate-700 text-xs">✕</button>
              </div>

              <form onSubmit={handleSaveEdit} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Hora Entrada</label>
                    <input
                      type="time"
                      value={editCheckIn}
                      onChange={(e) => setEditCheckIn(e.target.value)}
                      required
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Hora Salida</label>
                    <input
                      type="time"
                      value={editCheckOut}
                      onChange={(e) => setEditCheckOut(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Horas Acreditadas</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="24"
                      value={editHours}
                      onChange={(e) => setEditHours(Number(e.target.value))}
                      required
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Estatus</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as any)}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs font-semibold"
                    >
                      <option value="PENDIENTE">PENDIENTE</option>
                      <option value="APROBADO">APROBADO</option>
                      <option value="DESAPROBADO">DESAPROBADO</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Bitácora / Notas de la Jornada</label>
                  <textarea
                    rows={3}
                    value={editBitacora}
                    onChange={(e) => setEditBitacora(e.target.value)}
                    placeholder="Descripción de actividades realizadas en el día..."
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs resize-none"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingRecord(null)}
                    className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="flex-1 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5"
                  >
                    {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Guardar Cambios
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
