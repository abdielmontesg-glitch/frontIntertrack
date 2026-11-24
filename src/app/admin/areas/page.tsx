'use client';

import { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import { Plus, Users, GraduationCap, Building2, Eye, X, CheckCircle2, Inbox, Loader2, Edit2, Trash2, UserPlus, Key, Copy, Check, AlertCircle } from 'lucide-react';
import { areasApi, dashboardApi, usersApi, invitationsApi } from '@/lib/api';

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

  // Modal para Añadir Practicante a un Área
  const [areaForNewStudent, setAreaForNewStudent] = useState<DepartmentArea | null>(null);
  const [addMode, setAddMode] = useState<'DIRECT' | 'CODE'>('DIRECT');
  const [studentFullName, setStudentFullName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [studentPassword, setStudentPassword] = useState('practicante123');
  const [studentMatricula, setStudentMatricula] = useState('');
  const [studentUniversity, setStudentUniversity] = useState('UTEQ');
  const [createdCodeResult, setCreatedCodeResult] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Modal de Ver Practicantes Asignados
  const [selectedArea, setSelectedArea] = useState<DepartmentArea | null>(null);

  // Cargar áreas del backend
  const loadAreas = async () => {
    try {
      setLoading(true);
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

  // 4. Modal Añadir Practicante a esta Área
  const openAddStudentModal = (area: DepartmentArea, e: React.MouseEvent) => {
    e.stopPropagation();
    setAreaForNewStudent(area);
    setAddMode('DIRECT');
    setStudentFullName('');
    setStudentEmail('');
    setStudentPassword('practicante123');
    setStudentMatricula('');
    setStudentUniversity('UTEQ');
    setCreatedCodeResult(null);
    setCopiedCode(false);
    setActionError(null);
    setActionSuccess(null);
  };

  // 4.1 Registrar alumno directo
  const handleDirectAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!areaForNewStudent) return;
    setSubmitting(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      await usersApi.create({
        full_name: studentFullName.trim(),
        email: studentEmail.trim().toLowerCase(),
        password: studentPassword,
        role: 'PRACTICANTE',
        area_id: areaForNewStudent.id,
        matricula: studentMatricula.trim(),
        university: studentUniversity.trim(),
      });

      setActionSuccess(`¡Practicante ${studentFullName} añadido exitosamente a ${areaForNewStudent.name}!`);
      await loadAreas();
      setTimeout(() => {
        setAreaForNewStudent(null);
      }, 1500);
    } catch (err: any) {
      setActionError(err?.response?.data?.error || 'Error al registrar al practicante');
    } finally {
      setSubmitting(false);
    }
  };

  // 4.2 Generar código de invitación para esta área
  const handleGenerateCodeForArea = async () => {
    if (!areaForNewStudent) return;
    setSubmitting(true);
    setActionError(null);

    try {
      const res = await invitationsApi.create({
        area_id: areaForNewStudent.id,
      } as any);

      const generated = res.invitation?.code || res.code || 'ITP-NUEVO';
      setCreatedCodeResult(generated);
      await loadAreas();
    } catch (err: any) {
      setActionError(err?.response?.data?.error || 'Error al generar código');
    } finally {
      setSubmitting(false);
    }
  };

  const copyCodeToClipboard = () => {
    if (!createdCodeResult) return;
    navigator.clipboard.writeText(createdCodeResult);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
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

        {/* Modal 3: Añadir Practicante al Área */}
        {areaForNewStudent && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl p-5 shadow-lg space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <UserPlus className="w-4 h-4 text-slate-700" /> Añadir Practicante a {areaForNewStudent.name}
                  </h3>
                  <p className="text-[11px] text-slate-500">{areaForNewStudent.career}</p>
                </div>
                <button onClick={() => setAreaForNewStudent(null)} className="text-slate-400 hover:text-slate-700 text-xs">✕</button>
              </div>

              {/* Selector de modo: Registro Directo o Generar Código */}
              <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl text-xs">
                <button
                  type="button"
                  onClick={() => setAddMode('DIRECT')}
                  className={`py-1.5 px-2 rounded-lg font-semibold transition-all ${
                    addMode === 'DIRECT' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Registro Directo
                </button>
                <button
                  type="button"
                  onClick={() => setAddMode('CODE')}
                  className={`py-1.5 px-2 rounded-lg font-semibold transition-all ${
                    addMode === 'CODE' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Generar Código
                </button>
              </div>

              {actionError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              {actionSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>{actionSuccess}</span>
                </div>
              )}

              {addMode === 'DIRECT' ? (
                <form onSubmit={handleDirectAddStudent} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Nombre Completo *</label>
                    <input
                      type="text"
                      required
                      value={studentFullName}
                      onChange={(e) => setStudentFullName(e.target.value)}
                      placeholder="Ej. Carlos Mendoza Cruz"
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Matrícula *</label>
                      <input
                        type="text"
                        required
                        value={studentMatricula}
                        onChange={(e) => setStudentMatricula(e.target.value)}
                        placeholder="24001234"
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Universidad *</label>
                      <input
                        type="text"
                        required
                        value={studentUniversity}
                        onChange={(e) => setStudentUniversity(e.target.value)}
                        placeholder="UTEQ, UTNC, etc."
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Correo Electrónico *</label>
                      <input
                        type="email"
                        required
                        value={studentEmail}
                        onChange={(e) => setStudentEmail(e.target.value)}
                        placeholder="carlos@alumnos.edu"
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Contraseña Inicial *</label>
                      <input
                        type="text"
                        required
                        value={studentPassword}
                        onChange={(e) => setStudentPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setAreaForNewStudent(null)}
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
                      Guardar Practicante
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4 py-2">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Genera un código único para que el alumno se auto-registre. Quedará automáticamente asignado a <strong className="text-slate-900">{areaForNewStudent.name}</strong>.
                  </p>

                  {createdCodeResult ? (
                    <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-center space-y-3">
                      <span className="text-[10px] text-amber-700 font-bold uppercase tracking-wider block">Código de Invitación Generado</span>
                      <p className="font-mono text-xl font-black text-amber-950 tracking-wider bg-white py-2 rounded-lg border border-amber-300">
                        {createdCodeResult}
                      </p>
                      <button
                        type="button"
                        onClick={copyCodeToClipboard}
                        className="w-full py-2 bg-amber-900 hover:bg-amber-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        {copiedCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                        <span>{copiedCode ? '¡Copiado al Portapapeles!' : 'Copiar Código'}</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleGenerateCodeForArea}
                      disabled={submitting}
                      className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 shadow-sm"
                    >
                      {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Key className="w-4 h-4" />}
                      <span>Generar Código para {areaForNewStudent.name}</span>
                    </button>
                  )}

                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setAreaForNewStudent(null)}
                      className="py-2 px-4 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl"
                    >
                      Cerrar
                    </button>
                  </div>
                </div>
              )}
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
