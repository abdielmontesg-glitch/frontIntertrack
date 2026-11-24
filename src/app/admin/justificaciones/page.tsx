'use client';

import { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import { CheckCircle2, XCircle, Clock, FileText, AlertTriangle, Inbox, Loader2, Eye, Trash2 } from 'lucide-react';
import { justificationsApi } from '@/lib/api';
import { extractDocumentName } from '@/lib/formatters';
import { useRealtimeSync } from '@/lib/realtime';
import DocumentPreviewModal, { DocumentModalData } from '@/components/DocumentPreviewModal';

export interface JustificationItem {
  id: string;
  practicanteName: string;
  areaName: string;
  date: string;
  reason: string;
  type: 'RETARDO' | 'FALTA';
  documentName?: string;
  documentUrl?: string;
  status: 'PENDIENTE' | 'APROBADO' | 'RECHAZADO';
}

export default function AdminJustificacionesPage() {
  const [justifications, setJustifications] = useState<JustificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedJustification, setSelectedJustification] = useState<JustificationItem | null>(null);

  const loadData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const data = await justificationsApi.getAll();
      if (Array.isArray(data)) {
        setJustifications(
          data.map((j: any) => ({
            id: j.id,
            practicanteName: j.practicante?.full_name || 'Practicante',
            areaName: j.practicante?.area?.name || 'General',
            date: typeof j.date === 'string' ? j.date.split('T')[0] : j.date,
            reason: j.reason,
            type: j.type,
            documentName: extractDocumentName(j.document_url, `justificante_${j.type?.toLowerCase() || 'incidencia'}.pdf`),
            documentUrl: j.document_url,
            status: j.status,
          }))
        );
      } else {
        setJustifications([]);
      }
    } catch (err) {
      console.warn('Error al cargar justificantes:', err);
      setJustifications([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useRealtimeSync(() => loadData(true));

  const handleApprove = async (id: string) => {
    try {
      await justificationsApi.review(id, { status: 'APROBADO' });
      setJustifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: 'APROBADO' } : item))
      );
      setSelectedJustification((prev) => (prev && prev.id === id ? { ...prev, status: 'APROBADO' } : prev));
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al aprobar el justificante');
    }
  };

  const handleReject = async (id: string) => {
    try {
      await justificationsApi.review(id, { status: 'RECHAZADO' });
      setJustifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: 'RECHAZADO' } : item))
      );
      setSelectedJustification((prev) => (prev && prev.id === id ? { ...prev, status: 'RECHAZADO' } : prev));
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al rechazar el justificante');
    }
  };

  const handleDelete = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!confirm('¿Estás seguro de que deseas eliminar este justificante del sistema?')) return;
    try {
      await justificationsApi.delete(id);
      setJustifications((prev) => prev.filter((item) => item.id !== id));
      if (selectedJustification?.id === id) {
        setSelectedJustification(null);
      }
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al eliminar el justificante');
    }
  };

  const pendingCount = justifications.filter((j) => j.status === 'PENDIENTE').length;

  const modalData: DocumentModalData | null = selectedJustification
    ? {
        id: selectedJustification.id,
        title: `Justificante de Incidencia: ${selectedJustification.type}`,
        type: 'JUSTIFICANTE',
        subType: selectedJustification.type,
        studentName: selectedJustification.practicanteName,
        areaName: selectedJustification.areaName,
        date: selectedJustification.date,
        reason: selectedJustification.reason,
        status: selectedJustification.status,
        documentName: selectedJustification.documentName || `justificante_${selectedJustification.type.toLowerCase()}_${selectedJustification.date}.pdf`,
        documentUrl: selectedJustification.documentUrl,
        fileSize: '1.2 MB',
      }
    : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans pb-16 md:pb-8">
      <Navbar role="admin" />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 space-y-5">
        
        {/* Header */}
        <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Revisión de Justificaciones</h1>
            <p className="text-slate-500 text-xs mt-0.5">Dictamen de incidencias y faltas justificadas registradas en la base de datos</p>
          </div>
          <span className="px-3 py-1 bg-amber-100 text-amber-800 text-xs font-semibold rounded-full">
            {pendingCount} Pendientes
          </span>
        </div>

        {/* List of Justifications for Admin */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Solicitudes de Alumnos</h2>
            <span className="text-[11px] text-slate-400">Haz clic en cualquier tarjeta para ver el expediente y el PDF</span>
          </div>

          {loading ? (
            <div className="py-12 text-center space-y-2">
              <Loader2 className="w-6 h-6 text-slate-400 animate-spin mx-auto" />
              <p className="text-xs text-slate-400">Cargando solicitudes de la base de datos...</p>
            </div>
          ) : justifications.length > 0 ? (
            <div className="space-y-3">
              {justifications.map((j) => (
                <div
                  key={j.id}
                  onClick={() => setSelectedJustification(j)}
                  className="bg-slate-50 hover:bg-slate-100/90 border border-slate-200 hover:border-slate-300 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs cursor-pointer transition-all hover:shadow-xs group"
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 group-hover:text-blue-900 transition-colors">
                        {j.practicanteName}
                      </span>
                      <span className="px-2 py-0.5 bg-slate-200 text-slate-700 text-[10px] font-bold rounded-md">
                        {j.type}
                      </span>
                      <span className="text-slate-500 text-[11px] font-mono">{j.date}</span>
                      <span className="text-[10px] text-slate-400 bg-white px-1.5 py-0.5 rounded border border-slate-200">
                        Área: {j.areaName}
                      </span>
                    </div>

                    <p className="text-slate-600 leading-relaxed line-clamp-2">{j.reason}</p>

                    <div className="flex items-center gap-3 pt-0.5">
                      {j.documentName ? (
                        <span className="text-rose-600 text-[11px] flex items-center gap-1 font-mono font-semibold">
                          <FileText className="w-3.5 h-3.5" /> {j.documentName}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[11px] flex items-center gap-1 font-mono">
                          <FileText className="w-3.5 h-3.5" /> Comprobante adjunto
                        </span>
                      )}
                      <span className="text-[10px] text-blue-600 group-hover:underline flex items-center gap-1">
                        <Eye className="w-3 h-3" /> Ver Detalle y PDF
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end flex-shrink-0">
                    {j.status === 'PENDIENTE' && (
                      <span className="px-2.5 py-1 bg-amber-100 text-amber-800 font-semibold text-[11px] rounded-md">
                        Pendiente
                      </span>
                    )}
                    {j.status === 'APROBADO' && (
                      <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 font-semibold text-[11px] rounded-md">
                        Justificada
                      </span>
                    )}
                    {j.status === 'RECHAZADO' && (
                      <span className="px-2.5 py-1 bg-rose-100 text-rose-800 font-semibold text-[11px] rounded-md">
                        Rechazada
                      </span>
                    )}

                    {j.status === 'PENDIENTE' ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleApprove(j.id);
                          }}
                          className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg text-xs"
                        >
                          Aprobar
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleReject(j.id);
                          }}
                          className="px-3 py-1.5 bg-slate-200 hover:bg-rose-100 hover:text-rose-700 text-slate-700 font-semibold rounded-lg text-xs"
                        >
                          Rechazar
                        </button>
                        <button
                          onClick={(e) => handleDelete(j.id, e)}
                          title="Eliminar justificante"
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={(e) => handleDelete(j.id, e)}
                        title="Eliminar justificante"
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all ml-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center space-y-2">
              <Inbox className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="text-sm font-semibold text-slate-700">No hay justificaciones registradas</h3>
              <p className="text-xs text-slate-400">Cuando los practicantes envíen justificantes de retardos o inasistencias aparecerán aquí.</p>
            </div>
          )}
        </div>

      </main>

      {/* MODAL DETALLE Y VISUALIZADOR PDF */}
      <DocumentPreviewModal
        isOpen={!!selectedJustification}
        onClose={() => setSelectedJustification(null)}
        data={modalData}
        onApprove={handleApprove}
        onReject={handleReject}
        isAdmin={true}
      />
    </div>
  );
}
