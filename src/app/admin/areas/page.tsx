'use client';

import { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import { Plus, Users, GraduationCap, Building2, Eye, X, CheckCircle2, Inbox, Loader2, Edit2, Trash2, UserPlus, Key, Copy, Check, AlertCircle } from 'lucide-react';
import { areasApi, dashboardApi, usersApi, invitationsApi } from '@/lib/api';
import { useRealtimeSync } from '@/lib/realtime';

export interface DepartmentArea {
  id: string;
  name: string;
  career: string;
  practicantesCount: number;
}

interface StudentRecord {
  id: string;
  nombre: string;
  matricula: string;
  universidad: string;
  horasAcumuladas: number;
  totalHoras: number;
  estado: string;
  asistencia: string;
  email: string;
}

export default function AdminAreasPage() {
  const [areas, setAreas] = useState<DepartmentArea[]>([]);
  const [realStudents, setRealStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Modal para Crear Área
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState('');
  const [career, setCareer] = useState('');

  // Modal para Modificar Área
  const [editingArea, setEditingArea] = useState<DepartmentArea | null>(null);
  const [editName, setEditName] = useState('');
  const [editCareer, setEditCareer] = useState('');

  // Modal para Añadir Practicante Registrado a un Área
  const [areaForNewStudent, setAreaForNewStudent] = useState<DepartmentArea | null>(null);
  const [studentSearchTerm, setStudentSearchTerm] = useState('');
  const [assigningStudentId, setAssigningStudentId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Modal de Ver Practicantes Asignados
  const [selectedArea, setSelectedArea] = useState<DepartmentArea | null>(null);

  // Cargar áreas del backend
  const loadAreas = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const data = await areasApi.getAll();
      if (Array.isArray(data)) {
        setAreas(data.map((a: any) => ({
          id: a.id,
          name: a.name,
          career: a.career,
          practicantesCount: a._count?.users ?? a.practicantes_count ?? a.practicantesCount ?? a.users?.length ?? 0,
        })));
      } else {
        setAreas([]);
      }
    } catch (err) {
      console.warn('Error al cargar áreas:', err);
      setAreas([]);
    } finally {
      setLoading(false);
    }

    try {
      const progress = await dashboardApi.getProgress();
      if (Array.isArray(progress)) {
        setRealStudents(progress);
      } else {
        setRealStudents([]);
      }
    } catch (err) {
      setRealStudents([]);
    }
  };

  useEffect(() => {
    loadAreas();
  }, []);

  useRealtimeSync(() => loadAreas(true));

  // 1. Crear Área
  const handleCreateArea = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setActionError(null);

    try {
      await areasApi.create({ name: name.trim(), career: career.trim() });
      await loadAreas();
      setShowCreateModal(false);
      setName('');
      setCareer('');
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al guardar área en la base de datos');
    } finally {
      setSubmitting(false);
    }
  };

  // 2. Modificar Área
  const openEditModal = (area: DepartmentArea, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingArea(area);
    setEditName(area.name);
    setEditCareer(area.career);
    setActionError(null);
  };

  const handleUpdateArea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingArea) return;
    setSubmitting(true);
    setActionError(null);

    try {
      await areasApi.update(editingArea.id, {
        name: editName.trim(),
        career: editCareer.trim(),
      });
      await loadAreas();
      setEditingArea(null);
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al actualizar el área');
    } finally {
      setSubmitting(false);
    }
  };

  // 3. Eliminar Área
  const handleDeleteArea = async (area: DepartmentArea, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`¿Estás seguro de que deseas eliminar el área "${area.name}"? Los practicantes asociados quedarán sin área asignada.`)) {
      return;
    }

    try {
      await areasApi.delete(area.id);
      await loadAreas();
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al eliminar el área');
    }
  };

  // 4. Modal Añadir Practicante Registrado a esta Área
  const openAddStudentModal = (area: DepartmentArea, e: React.MouseEvent) => {
    e.stopPropagation();
    setAreaForNewStudent(area);
    setStudentSearchTerm('');
    setAssigningStudentId(null);
    setActionError(null);
    setActionSuccess(null);
  };

  // 4.1 Asignar un practicante ya registrado en la base de datos a esta área
  const handleAssignExistingStudent = async (studentId: string, studentName: string) => {
    if (!areaForNewStudent) return;
    setAssigningStudentId(studentId);
    setActionError(null);
    setActionSuccess(null);

    try {
      await usersApi.update(studentId, {
        area_id: areaForNewStudent.id,
      });

      setActionSuccess(`¡${studentName} fue asignado exitosamente a ${areaForNewStudent.name}!`);
      await loadAreas();
    } catch (err: any) {
      setActionError(err?.response?.data?.error || 'Error al asignar el practicante al área');
    } finally {
      setAssigningStudentId(null);
    }
  };

  // 5. Eliminar practicante desde el modal de estudiantes
  const handleDeleteStudent = async (studentId: string, studentName: string) => {
    if (!confirm(`¿Eliminar al practicante "${studentName}" del sistema? Se eliminarán también sus registros asociados.`)) {
      return;
    }

    try {
      await usersApi.delete(studentId, true);
      await loadAreas();
      // Actualizar vista local
      setRealStudents((prev) => prev.filter((s: any) => (s.practicante_id || s.id) !== studentId));
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al eliminar el practicante');
    }
  };

  const getAreaStudents = (area: DepartmentArea): StudentRecord[] => {
    const matched = realStudents.filter((s: any) => s.area_name === area.name || s.area_id === area.id);
    return matched.map((s: any) => ({
      id: s.practicante_id || s.id,
      nombre: s.full_name || 'Practicante',
      matricula: s.matricula || 'N/A',
      universidad: s.university || 'N/A',
      horasAcumuladas: Number(s.horas_acumuladas) || 0,
      totalHoras: Number(s.total_hours_required) || 480,
      estado: s.estado_estadia || 'Activo',
      asistencia: s.porcentaje_avance ? `${s.porcentaje_avance}%` : '100%',
      email: s.email || '',
    }));
  };

  const areaStudents = selectedArea ? getAreaStudents(selectedArea) : [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans pb-16 md:pb-8">
      <Navbar role="admin" />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 space-y-5">
        
        {/* Header */}
        <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Gestión de Áreas y Grupos de Estadías</h1>
            <p className="text-slate-500 text-xs mt-0.5">Organiza a los practicantes por departamento empresarial y carrera técnica/universitaria</p>
          </div>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="py-2.5 px-3.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Nueva Área
          </button>
        </div>

        {/* Modal 1: Crear Nueva Área */}
        {showCreateModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl p-5 shadow-lg space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">Crear Nueva Área / Departamento</h3>
                <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-700 text-xs">✕</button>
              </div>

              <form onSubmit={handleCreateArea} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Nombre del Departamento *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej. Desarrollo de Software, Capital Humano"
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-sans focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Carrera Técnica o Universitaria Asociada *</label>
                  <input
                    type="text"
                    required
                    value={career}
                    onChange={(e) => setCareer(e.target.value)}
                    placeholder="Ej. Ing. en Tecnologías de la Información"
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-sans focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="flex-1 py-2.5 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-2.5 bg-slate-900 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5"
                  >
                    {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Guardar Área
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal 2: Modificar Área Existente */}
        {editingArea && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl p-5 shadow-lg space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">Modificar Área / Departamento</h3>
                <button onClick={() => setEditingArea(null)} className="text-slate-400 hover:text-slate-700 text-xs">✕</button>
              </div>

              <form onSubmit={handleUpdateArea} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Nombre del Departamento *</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-sans focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Carrera Asociada *</label>
                  <input
                    type="text"
                    required
                    value={editCareer}
                    onChange={(e) => setEditCareer(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-sans focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingArea(null)}
                    className="flex-1 py-2.5 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-2.5 bg-slate-900 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5"
                  >
                    {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Guardar Cambios
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal 3: Seleccionar Practicante Registrado para Añadirlo al Área */}
        {areaForNewStudent && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 w-full max-w-lg rounded-2xl p-5 shadow-lg space-y-4 max-h-[85vh] flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-shrink-0">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <UserPlus className="w-4 h-4 text-slate-700" /> Añadir Practicante a {areaForNewStudent.name}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Selecciona a un practicante registrado para asignarlo a {areaForNewStudent.career}
                  </p>
                </div>
                <button onClick={() => setAreaForNewStudent(null)} className="text-slate-400 hover:text-slate-700 text-xs">✕</button>
              </div>

              {/* Buscador de practicantes registrados */}
              <div className="flex-shrink-0">
                <input
                  type="text"
                  value={studentSearchTerm}
                  onChange={(e) => setStudentSearchTerm(e.target.value)}
                  placeholder="Buscar practicante por nombre, matrícula o correo..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              {actionError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2 flex-shrink-0">
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              {actionSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2 flex-shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>{actionSuccess}</span>
                </div>
              )}

              {/* Lista de practicantes registrados en el sistema */}
              <div className="overflow-y-auto flex-1 space-y-2.5 pr-1">
                {realStudents
                  .filter((s: any) => {
                    const q = studentSearchTerm.toLowerCase().trim();
                    if (!q) return true;
                    return (
                      (s.full_name || '').toLowerCase().includes(q) ||
                      (s.matricula || '').toLowerCase().includes(q) ||
                      (s.email || '').toLowerCase().includes(q)
                    );
                  })
                  .map((s: any) => {
                    const studentId = s.practicante_id || s.id;
                    const alreadyInThisArea =
                      s.area_id === areaForNewStudent.id || s.area_name === areaForNewStudent.name;
                    const currentAreaLabel = s.area_name || 'Sin área asignada';

                    return (
                      <div
                        key={studentId}
                        className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <p className="font-bold text-slate-900 truncate">{s.full_name || 'Practicante'}</p>
                          <p className="text-[11px] text-slate-500 font-mono truncate">
                            Matrícula: {s.matricula || 'N/A'} • {s.university || 'UTEQ'}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate">
                            Área actual: <strong className="text-slate-600">{currentAreaLabel}</strong>
                          </p>
                        </div>

                        <div className="flex-shrink-0">
                          {alreadyInThisArea ? (
                            <span className="px-2.5 py-1.5 bg-emerald-100 text-emerald-800 font-semibold text-[11px] rounded-lg inline-flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" /> En esta área
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={assigningStudentId === studentId}
                              onClick={() => handleAssignExistingStudent(studentId, s.full_name || 'Practicante')}
                              className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition-all shadow-2xs"
                            >
                              {assigningStudentId === studentId ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Plus className="w-3.5 h-3.5" />
                              )}
                              <span>Agregar</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                {realStudents.length === 0 && (
                  <div className="py-10 text-center space-y-2">
                    <Users className="w-7 h-7 text-slate-300 mx-auto" />
                    <p className="text-xs font-semibold text-slate-700">No hay practicantes registrados aún</p>
                    <p className="text-[11px] text-slate-400">
                      Cuando los alumnos creen su cuenta con un código de invitación aparecerán en esta lista para asignarlos.
                    </p>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setAreaForNewStudent(null)}
                  className="py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal 4: Visualizador de Practicantes por Área */}
        {selectedArea && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 w-full max-w-2xl rounded-3xl p-6 shadow-xl space-y-4 max-h-[85vh] flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-shrink-0">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Practicantes en {selectedArea.name}</h3>
                  <p className="text-xs text-slate-500 font-medium">Carrera: {selectedArea.career} • Lista de practicantes asignados</p>
                </div>
                <button
                  onClick={() => setSelectedArea(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="overflow-y-auto flex-1 space-y-3 pr-1">
                {areaStudents.length > 0 ? (
                  areaStudents.map((student) => {
                    const porcentaje = Math.round((student.horasAcumuladas / student.totalHoras) * 100);
                    return (
                      <div key={student.id} className="bg-slate-50 border border-slate-200/80 p-4 rounded-2xl space-y-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <h4 className="font-bold text-slate-900 text-sm">{student.nombre}</h4>
                            <p className="text-xs text-slate-500 font-mono">Matrícula: {student.matricula} • {student.universidad}</p>
                            <p className="text-[11px] text-slate-400">{student.email}</p>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg ${
                                student.estado === 'Por concluir' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {student.estado}
                            </span>
                            <button
                              onClick={() => handleDeleteStudent(student.id, student.nombre)}
                              title="Eliminar practicante"
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-slate-600">
                              Horas Realizadas: <strong className="text-slate-900 font-bold">{student.horasAcumuladas} / {student.totalHoras} hrs</strong>
                            </span>
                            <span className="text-slate-900 font-bold">{porcentaje}%</span>
                          </div>
                          <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div className="h-full bg-slate-900 rounded-full transition-all" style={{ width: `${porcentaje}%` }} />
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px] pt-1 text-slate-500 border-t border-slate-200/50">
                          <span>Avance: <strong className="text-slate-800 font-bold">{student.asistencia}</strong></span>
                          <span className="text-emerald-600 font-semibold flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Registrado en BD
                          </span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="py-12 text-center space-y-2">
                    <Users className="w-8 h-8 text-slate-300 mx-auto" />
                    <h4 className="text-sm font-semibold text-slate-700">Sin practicantes asignados</h4>
                    <p className="text-xs text-slate-400">Aún no hay practicantes registrados en este departamento.</p>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between flex-shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    setSelectedArea(null);
                    openAddStudentModal(selectedArea, e);
                  }}
                  className="py-2 px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all"
                >
                  <UserPlus className="w-4 h-4 text-slate-600" /> Añadir Practicante Aquí
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedArea(null)}
                  className="py-2 px-5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Grid de Áreas Creadas */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Áreas de la Empresa Registradas
          </h2>

          {loading ? (
            <div className="py-12 text-center space-y-2">
              <Loader2 className="w-6 h-6 text-slate-400 animate-spin mx-auto" />
              <p className="text-xs text-slate-400">Cargando áreas de la base de datos...</p>
            </div>
          ) : areas.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {areas.map((area) => (
                <div
                  key={area.id}
                  className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3 flex flex-col justify-between hover:border-slate-300 hover:shadow-md transition-all group"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="p-2 bg-white border border-slate-200 rounded-xl text-slate-700 shadow-2xs">
                        <Building2 className="w-4 h-4" />
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => openEditModal(area, e)}
                          title="Modificar área"
                          className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-white rounded-lg transition-all"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => handleDeleteArea(area, e)}
                          title="Eliminar área"
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-white rounded-lg transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2 py-1 bg-slate-200 text-slate-800 text-[11px] font-bold rounded-lg flex items-center gap-1 font-mono ml-1">
                          <Users className="w-3 h-3 text-slate-500" /> {area.practicantesCount}
                        </span>
                      </div>
                    </div>

                    <div>
                      <h3 className="font-bold text-slate-900 text-sm group-hover:text-slate-800 transition-colors">{area.name}</h3>
                      <p className="text-[11px] text-slate-600 font-medium flex items-center gap-1 mt-0.5">
                        <GraduationCap className="w-3.5 h-3.5 text-slate-400" /> {area.career}
                      </p>
                    </div>
                  </div>

                  {/* Acciones de la Tarjeta */}
                  <div className="pt-2 border-t border-slate-200/80 space-y-2">
                    {/* Botón Añadir Practicante al Área */}
                    <button
                      type="button"
                      onClick={(e) => openAddStudentModal(area, e)}
                      className="w-full py-1.5 px-3 bg-amber-100 hover:bg-amber-200 text-amber-900 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-amber-800" /> Añadir Practicante
                    </button>

                    {/* Botón Ver Practicantes */}
                    <button
                      type="button"
                      onClick={() => setSelectedArea(area)}
                      className="w-full py-1.5 px-3 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-semibold text-xs rounded-xl flex items-center justify-between transition-all"
                    >
                      <span className="flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5 text-slate-500" /> Ver Alumnos ({area.practicantesCount})
                      </span>
                      <span className="text-slate-400 text-[10px]">➔</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center space-y-2">
              <Inbox className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="text-sm font-semibold text-slate-700">No hay áreas departamentales registradas</h3>
              <p className="text-xs text-slate-400">Crea la primera área departamental usando el botón superior.</p>
            </div>
          )}
        </div>

      </main>
    </div>
  );
}
