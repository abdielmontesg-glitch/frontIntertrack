'use client';

import { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import { UploadCloud, CheckCircle2, Calendar, Inbox, Loader2, FileText, Eye, Trash2 } from 'lucide-react';
import { assignmentsApi, reportsApi, authApi, uploadApi } from '@/lib/api';
import { extractDocumentName } from '@/lib/formatters';
import { useRealtimeSync } from '@/lib/realtime';
import DocumentPreviewModal, { DocumentModalData } from '@/components/DocumentPreviewModal';

export interface ReportItem {
  id: string;
  assignmentId?: string;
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
  dueDate: string;
  status: 'ACTIVA' | 'CERRADA';
}

export default function ReportesPage() {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [assignments, setAssignments] = useState<ReportAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<ReportAssignment | null>(null);
  const [selectedReport, setSelectedReport] = useState<ReportItem | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [file, setFile] = useState<File | null>(null);

  const loadData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const user = authApi.getCurrentUser();
      if (user) setCurrentUser(user);

      const [asigsData, repsData] = await Promise.all([
        assignmentsApi.getAll().catch(() => []),
        reportsApi.getAll().catch(() => []),
      ]);

      if (Array.isArray(asigsData)) {
        setAssignments(
          asigsData.map((asig: any) => ({
            id: asig.id,
            title: asig.title,
            description: asig.description,
            periodType: asig.period_type,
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
            assignmentId: rep.assignment_id,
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
    } catch (err) {
      console.warn('Error al cargar reportes:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useRealtimeSync(() => loadData(true));

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssignment) return;
    setSubmitting(true);

    try {
      let fileUrl = `${selectedAssignment.title.replace(/\s+/g, '_')}.pdf`;
      let fileSize = '1.8 MB';

      if (file) {
        const uploadRes = await uploadApi.upload(file);
        fileUrl = uploadRes.url;
        fileSize = `${(file.size / 1024 / 1024).toFixed(1)} MB`;
      }

      await reportsApi.submit({
        assignment_id: selectedAssignment.id,
        title: selectedAssignment.title,
        file_url: fileUrl,
        file_size: fileSize,
      });

      setSelectedAssignment(null);
      setFile(null);
      await loadData();
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al enviar el reporte');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteReport = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('¿Estás seguro de que deseas eliminar esta entrega de reporte? Podrás subir una nueva entrega.')) return;

    try {
      await reportsApi.delete(id);
      await loadData();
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
        studentName: currentUser?.full_name || 'Practicante',
        matricula: currentUser?.matricula || undefined,
        areaName: currentUser?.area?.name || undefined,
        career: currentUser?.area?.career || undefined,
        date: selectedReport.uploadDate,
        description: `Reporte de estadías correspondiente al periodo ${selectedReport.period}. Registro oficial entregado por el practicante.`,
        status: selectedReport.status,
        documentName: extractDocumentName(selectedReport.fileUrl, `${selectedReport.title.replace(/\s+/g, '_')}.pdf`),
        documentUrl: selectedReport.fileUrl,
        fileSize: selectedReport.fileSize,
      }
    : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans pb-20 md:pb-8">
      <Navbar role="practicante" />

      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-6 space-y-5">
        
        <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm">
          <h1 className="text-base font-bold text-slate-900">Actividades y Reportes Solicitados</h1>
          <p className="text-slate-500 text-xs mt-0.5">
            Entregas asignadas por el Administrador con fecha límite en la base de datos
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Tareas Pendientes de Entrega
          </h2>

          {loading ? (
            <div className="py-8 text-center space-y-2">
              <Loader2 className="w-5 h-5 text-slate-400 animate-spin mx-auto" />
              <p className="text-xs text-slate-400">Cargando tareas asignadas...</p>
            </div>
          ) : assignments.length > 0 ? (
            <div className="space-y-3">
              {assignments.map((asig) => {
                const entregado = reports.some(
                  (r) => r.assignmentId === asig.id || r.title === asig.title
                );

                return (
                  <div
                    key={asig.id}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 bg-slate-900 text-white font-bold text-[10px] rounded-md">
                        {asig.periodType}
                      </span>

                      <span className="text-[11px] font-mono text-rose-700 font-semibold flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" /> Límite: {asig.dueDate}
                      </span>
                    </div>

                    <h3 className="font-bold text-slate-900 text-sm">{asig.title}</h3>
                    <p className="text-slate-600 leading-relaxed text-xs">{asig.description}</p>

                    <div className="pt-2 flex justify-end">
                      {entregado ? (
                        <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-semibold rounded-lg flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Entregado
                        </span>
                      ) : (
                        <button
                          onClick={() => setSelectedAssignment(asig)}
                          className="py-2 px-3.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all"
                        >
                          Subir Documento PDF →
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-8 text-center space-y-2">
              <Inbox className="w-6 h-6 text-slate-300 mx-auto" />
              <h3 className="text-xs font-semibold text-slate-700">Sin tareas ni reportes asignados</h3>
              <p className="text-[11px] text-slate-400">Cuando tu supervisor o administrador publique una solicitud de reporte aparecerá aquí.</p>
            </div>
          )}
        </div>

        {selectedAssignment && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 w-full max-w-sm rounded-2xl p-5 shadow-lg space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Entregar: {selectedAssignment.title}</h3>
                  <span className="text-[10px] text-rose-700 font-mono font-semibold">
                    Fecha Límite: {selectedAssignment.dueDate}
                  </span>
                </div>
                <button onClick={() => setSelectedAssignment(null)} className="text-slate-400 text-xs">✕</button>
              </div>

              <form onSubmit={handleUpload} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Archivo de Reporte (PDF / DOCX) *
                  </label>
                  <label className="border border-dashed border-slate-300 bg-slate-50 rounded-xl p-4 text-center cursor-pointer hover:bg-slate-100 block transition-colors">
                    <UploadCloud className="w-5 h-5 text-slate-500 mx-auto mb-1" />
                    <span className="text-xs text-slate-600 font-medium block">
                      {file ? file.name : 'Seleccionar archivo PDF'}
                    </span>
                    <input
                      type="file"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                      className="hidden"
                      required
                    />
                  </label>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedAssignment(null)}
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
                    Confirmar Entrega
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Mis Entregas Realizadas
            </h2>
            <span className="text-[10px] text-slate-400">Clic para ver documento</span>
          </div>

          {loading ? (
            <div className="py-8 text-center space-y-2">
              <Loader2 className="w-5 h-5 text-slate-400 animate-spin mx-auto" />
              <p className="text-xs text-slate-400">Cargando tus entregas...</p>
            </div>
          ) : reports.length > 0 ? (
            <div className="space-y-2.5">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  onClick={() => setSelectedReport(rep)}
                  className="bg-slate-50 hover:bg-slate-100/90 border border-slate-200 hover:border-slate-300 rounded-xl p-3.5 space-y-2 text-xs cursor-pointer transition-all hover:shadow-xs group"
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 bg-slate-200 text-slate-800 font-semibold text-[10px] rounded-md">
                      {rep.period}
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono">Entregado el: {rep.uploadDate}</span>
                  </div>

                  <h3 className="font-bold text-slate-900 group-hover:text-blue-900 transition-colors text-xs">
                    {rep.title}
                  </h3>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/60">
                    <span className="text-[11px] text-slate-500">{rep.fileSize}</span>
                    <div className="flex items-center gap-2">
                      {rep.status === 'REVISADO' ? (
                        <span className="text-[11px] font-semibold text-emerald-700">✓ Revisado por Supervisor</span>
                      ) : (
                        <>
                          <span className="text-[11px] font-semibold text-amber-700">En Espera de Revisión</span>
                          <button
                            onClick={(e) => handleDeleteReport(rep.id, e)}
                            title="Eliminar entrega para corregir o resubir"
                            className="p-1 hover:bg-rose-100 text-rose-600 rounded transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="pt-0.5 flex items-center justify-between text-blue-600 group-hover:underline text-[11px] font-medium">
                    <span className="flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" /> Ver Reporte y Documento PDF
                    </span>
                    <span className="text-slate-400 font-mono text-[10px]">PDF</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center space-y-2">
              <Inbox className="w-6 h-6 text-slate-300 mx-auto" />
              <h3 className="text-xs font-semibold text-slate-700">Aún no has entregado reportes</h3>
              <p className="text-[11px] text-slate-400">Cuando subas un documento PDF aparecerá en este registro con su estado de revisión.</p>
            </div>
          )}
        </div>

      </main>

      {/* MODAL DETALLE Y VISUALIZADOR PDF */}
      <DocumentPreviewModal
        isOpen={!!selectedReport}
        onClose={() => setSelectedReport(null)}
        data={modalData}
        isAdmin={false}
      />
    </div>
  );
}
