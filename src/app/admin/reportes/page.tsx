'use client';

import { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import { FileText, Download, CheckCircle2, Plus, Calendar, Inbox, Loader2, Eye, Edit2, Trash2 } from 'lucide-react';
import { assignmentsApi, reportsApi, areasApi } from '@/lib/api';
import { extractDocumentName } from '@/lib/formatters';
import { useRealtimeSync } from '@/lib/realtime';
import DocumentPreviewModal, { DocumentModalData } from '@/components/DocumentPreviewModal';

export interface ReportItem {
  id: string;
  practicanteName: string;
  areaName: string;
  title: string;
  period: string;
  uploadDate: string;
  fileSize: string;
  fileUrl?: string;
  status: 'PENDIENTE' | 'REVISADO';
}

export interface ReportAssignment {
  id: string;
  title: string;
  description?: string;
  periodType: 'SEMANAL' | 'QUINCENAL' | 'MENSUAL' | 'FINAL';
  targetArea: string;
  targetAreaId?: string;
  dueDate: string;
  status: 'ACTIVA' | 'CERRADA';
}

export default function AdminReportesPage() {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [assignments, setAssignments] = useState<ReportAssignment[]>([]);
  const [areas, setAreas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedReport, setSelectedReport] = useState<ReportItem | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [periodType, setPeriodType] = useState<'SEMANAL' | 'QUINCENAL' | 'MENSUAL' | 'FINAL'>('SEMANAL');
  const [targetAreaId, setTargetAreaId] = useState('');
  const [dueDate, setDueDate] = useState(new Date().toISOString().split('T')[0]);

  // Modal para Modificar Asignación
  const [editingAssignment, setEditingAssignment] = useState<ReportAssignment | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editPeriodType, setEditPeriodType] = useState<'SEMANAL' | 'QUINCENAL' | 'MENSUAL' | 'FINAL'>('SEMANAL');
  const [editTargetAreaId, setEditTargetAreaId] = useState('');
  const [editDueDate, setEditDueDate] = useState('');

  const loadData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const [asigsData, repsData, areasData] = await Promise.all([
        assignmentsApi.getAll().catch(() => []),
        reportsApi.getAll().catch(() => []),
        areasApi.getAll().catch(() => []),
      ]);

      if (Array.isArray(asigsData)) {
        setAssignments(
          asigsData.map((asig: any) => ({
            id: asig.id,
            title: asig.title,
            description: asig.description,
            periodType: asig.period_type,
            targetArea: asig.target_area?.name || 'TODOS',
            targetAreaId: asig.target_area_id || asig.target_area?.id || '',
            dueDate: typeof asig.due_date === 'string' ? asig.due_date.split('T')[0] : asig.due_date,
            status: asig.status,
          }))
        );
      } else {
        setAssignments([]);
      }

      if (Array.isArray(repsData)) {
        setReports(
          repsData.map((rep: any) => ({
            id: rep.id,
            practicanteName: rep.practicante?.full_name || 'Practicante',
            areaName: rep.practicante?.area?.name || 'General',
            title: rep.title,
            period: rep.assignment?.period_type || 'REPORTE',
            uploadDate: typeof rep.upload_date === 'string' ? rep.upload_date.split('T')[0] : rep.upload_date,
            fileSize: rep.file_size || '1.5 MB',
            fileUrl: rep.file_url,
            status: rep.status,
          }))
        );
      } else {
        setReports([]);
      }

      if (Array.isArray(areasData)) {
        setAreas(areasData);
      }
    } catch (err) {
      console.warn('Error al cargar datos:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useRealtimeSync(() => loadData(true));

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await assignmentsApi.create({
        title,
        description,
        period_type: periodType,
        due_date: dueDate,
        target_area_id: targetAreaId || null,
      });

      setShowModal(false);
      setTitle('');
      setDescription('');
      setTargetAreaId('');
      await loadData();
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al crear la solicitud de reporte');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkReviewed = async (id: string) => {
    try {
      await reportsApi.review(id, { status: 'REVISADO' });
      setReports((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: 'REVISADO' } : item))
      );
      setSelectedReport((prev) => (prev && prev.id === id ? { ...prev, status: 'REVISADO' } : prev));
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al marcar como revisado');
    }
  };

  const openEditAssignmentModal = (asig: ReportAssignment, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingAssignment(asig);
    setEditTitle(asig.title);
    setEditDescription(asig.description || '');
    setEditPeriodType(asig.periodType);
    setEditTargetAreaId(asig.targetAreaId || '');
    setEditDueDate(asig.dueDate);
  };

  const handleUpdateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAssignment) return;
    setSubmitting(true);

    try {
      await assignmentsApi.update(editingAssignment.id, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        period_type: editPeriodType,
        due_date: editDueDate,
        target_area_id: editTargetAreaId || null,
      });

      setEditingAssignment(null);
      await loadData();
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al actualizar la solicitud de reporte');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAssignment = async (id: string, title: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`¿Estás seguro de que deseas eliminar la solicitud de reporte "${title}"?`)) return;

    try {
      await assignmentsApi.delete(id);
      await loadData();
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al eliminar la solicitud');
    }
  };

  const handleDeleteReport = async (id: string, title: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!confirm(`¿Estás seguro de que deseas eliminar la entrega "${title}"?`)) return;

    try {
      await reportsApi.delete(id);
      setReports((prev) => prev.filter((r) => r.id !== id));
      if (selectedReport?.id === id) setSelectedReport(null);
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al eliminar el reporte');
    }
  };

  const modalData: DocumentModalData | null = selectedReport
    ? {
        id: selectedReport.id,
        title: selectedReport.title,
        type: 'REPORTE',
        subType: selectedReport.period,
        studentName: selectedReport.practicanteName,
        areaName: selectedReport.areaName,
        date: selectedReport.uploadDate,
        description: `Entrega oficial correspondiente al periodo ${selectedReport.period}. Documento técnico de actividades y reporte de estadía profesional.`,
        status: selectedReport.status,
        documentName: extractDocumentName(selectedReport.fileUrl, `${selectedReport.title.replace(/\s+/g, '_')}.pdf`),
        documentUrl: selectedReport.fileUrl,
        fileSize: selectedReport.fileSize,
      }
    : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans pb-16 md:pb-8">
      <Navbar role="admin" />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 space-y-5">
        
        <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Gestión de Reportes y Evaluaciones</h1>
            <p className="text-slate-500 text-xs mt-0.5">Asigna entregas periódicas con fecha límite conectadas a la base de datos</p>
          </div>
          
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="py-2.5 px-3.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Crear Solicitud de Reporte
          </button>
        </div>

        {showModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl p-5 shadow-lg space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">Crear Solicitud de Reporte</h3>
                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700 text-xs">✕</button>
              </div>

              <form onSubmit={handleCreateAssignment} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Título de la Entregable / Reporte *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ej. Reporte 1 - Avance Quincenal"
                    required
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Periodicidad *
                    </label>
                    <select
                      value={periodType}
                      onChange={(e) => setPeriodType(e.target.value as any)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs"
                    >
                      <option value="SEMANAL">Semanal</option>
                      <option value="QUINCENAL">Quincenal</option>
                      <option value="MENSUAL">Mensual</option>
                      <option value="FINAL">Reporte Final</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Fecha Límite *
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      required
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Área Destino
                  </label>
                  <select
                    value={targetAreaId}
                    onChange={(e) => setTargetAreaId(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs"
                  >
                    <option value="">Todas las áreas (General)</option>
                    {areas.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.career})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Instrucciones / Contenido Solicitado *
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Especifica qué información debe incluir el alumno..."
                    required
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs leading-relaxed"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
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
                    Publicar Solicitud
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Modificar Solicitud de Reporte */}
        {editingAssignment && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl p-5 shadow-lg space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">Modificar Solicitud de Reporte</h3>
                <button onClick={() => setEditingAssignment(null)} className="text-slate-400 hover:text-slate-700 text-xs">✕</button>
              </div>

              <form onSubmit={handleUpdateAssignment} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Título de la Entrega *</label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Descripción de Requisitos</label>
                  <textarea
                    rows={2}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Periodo *</label>
                    <select
                      value={editPeriodType}
                      onChange={(e) => setEditPeriodType(e.target.value as any)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                    >
                      <option value="SEMANAL">Semanal</option>
                      <option value="QUINCENAL">Quincenal</option>
                      <option value="MENSUAL">Mensual</option>
                      <option value="FINAL">Reporte Final</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Fecha Límite *</label>
                    <input
                      type="date"
                      required
                      value={editDueDate}
                      onChange={(e) => setEditDueDate(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Dirigido al Área / Departamento</label>
                  <select
                    value={editTargetAreaId}
                    onChange={(e) => setEditTargetAreaId(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  >
                    <option value="">Todas las Áreas</option>
                    {areas.map((area) => (
                      <option key={area.id} value={area.id}>
                        {area.name} ({area.career})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingAssignment(null)}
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

        {/* 1. SECCIÓN: SOLICITUDES / ACTIVIDADES PUBLICADAS POR EL ADMIN */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
            <span>Reportes Solicitados a Practicantes</span>
            <span className="text-[10px] text-slate-400 font-mono font-normal">{assignments.length} asignadas</span>
          </h2>

          {loading ? (
            <div className="py-8 text-center space-y-2">
              <Loader2 className="w-5 h-5 text-slate-400 animate-spin mx-auto" />
              <p className="text-xs text-slate-400">Cargando solicitudes...</p>
            </div>
          ) : assignments.length > 0 ? (
            <div className="space-y-2.5">
              {assignments.map((asig) => (
                <div
                  key={asig.id}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-slate-900 text-white text-[10px] font-bold rounded-md">
                        {asig.periodType}
                      </span>
                      <span className="font-bold text-slate-900">{asig.title}</span>
                      <span className="text-[10px] text-slate-500 font-medium">({asig.targetArea})</span>
                    </div>
                    {asig.description && <p className="text-slate-600 text-[11px] leading-relaxed">{asig.description}</p>}
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 border border-slate-200 rounded-lg font-mono text-[11px] text-rose-700 font-semibold">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Límite: {asig.dueDate}</span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => openEditAssignmentModal(asig, e)}
                      title="Modificar solicitud"
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-lg transition-all"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteAssignment(asig.id, asig.title, e)}
                      title="Eliminar solicitud"
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center space-y-2">
              <Inbox className="w-6 h-6 text-slate-300 mx-auto" />
              <h3 className="text-xs font-semibold text-slate-700">No hay solicitudes de reportes activas</h3>
              <p className="text-[11px] text-slate-400">Crea una solicitud para que los practicantes entreguen sus reportes.</p>
            </div>
          )}
        </div>

        {/* 2. SECCIÓN: ENTREGAS RECIBIDAS */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Documentos Entregados por Practicantes
          </h2>

          {loading ? (
            <div className="py-8 text-center space-y-2">
              <Loader2 className="w-5 h-5 text-slate-400 animate-spin mx-auto" />
              <p className="text-xs text-slate-400">Cargando entregas de practicantes...</p>
            </div>
          ) : reports.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  onClick={() => setSelectedReport(rep)}
                  className="bg-slate-50 hover:bg-slate-100/90 border border-slate-200 hover:border-slate-300 rounded-xl p-3.5 space-y-2.5 flex flex-col justify-between cursor-pointer transition-all hover:shadow-xs group"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 group-hover:text-blue-900 transition-colors text-xs">
                        {rep.practicanteName}
                      </span>
                      <span className="px-2 py-0.5 bg-slate-200 text-slate-700 text-[10px] font-semibold rounded-md">
                        {rep.period}
                      </span>
                    </div>

                    <h3 className="font-bold text-slate-900 text-xs">{rep.title}</h3>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                      <span>Subido: {rep.uploadDate}</span>
                      <span>{rep.fileSize}</span>
                    </div>

                    <p className="text-[11px] text-blue-600 group-hover:underline flex items-center gap-1 pt-0.5 font-medium">
                      <Eye className="w-3.5 h-3.5" /> Ver Reporte y Documento PDF
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/80">
                    {rep.status === 'REVISADO' ? (
                      <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Revisado
                      </span>
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMarkReviewed(rep.id);
                        }}
                        className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg text-[11px]"
                      >
                        Marcar Revisado
                      </button>
                    )}

                    <div className="flex items-center gap-1.5">
                      <span className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-semibold rounded-lg text-[11px] flex items-center gap-1 shadow-2xs">
                        <FileText className="w-3.5 h-3.5 text-rose-500" /> Abrir PDF
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteReport(rep.id, rep.title, e)}
                        title="Eliminar reporte"
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center space-y-2">
              <Inbox className="w-6 h-6 text-slate-300 mx-auto" />
              <h3 className="text-xs font-semibold text-slate-700">No se han recibido entregas de reportes</h3>
              <p className="text-[11px] text-slate-400">Cuando los practicantes suban sus archivos PDF aparecerán en esta sección.</p>
            </div>
          )}
        </div>

      </main>

      {/* MODAL DETALLE Y VISUALIZADOR PDF */}
      <DocumentPreviewModal
        isOpen={!!selectedReport}
        onClose={() => setSelectedReport(null)}
        data={modalData}
        onMarkReviewed={handleMarkReviewed}
        isAdmin={true}
      />
    </div>
  );
}
