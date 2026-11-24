'use client';

import { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import { Plus, Bus, Thermometer, Inbox, Loader2, FileText, Eye, Edit2, Trash2, Upload } from 'lucide-react';
import { justificationsApi, authApi, uploadApi } from '@/lib/api';
import { extractDocumentName } from '@/lib/formatters';
import { useRealtimeSync } from '@/lib/realtime';
import DocumentPreviewModal, { DocumentModalData } from '@/components/DocumentPreviewModal';

export interface JustificationItem {
  id: string;
  date: string;
  reason: string;
  type: 'RETARDO' | 'FALTA';
  documentName?: string;
  documentUrl?: string;
  status: 'PENDIENTE' | 'APROBADO' | 'RECHAZADO';
}

export default function JustificacionesPage() {
  const [justifications, setJustifications] = useState<JustificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [selectedJustification, setSelectedJustification] = useState<JustificationItem | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [type, setType] = useState<'RETARDO' | 'FALTA'>('RETARDO');
  const [subType, setSubType] = useState('Transporte de Empresa / Tráfico');
  const [reason, setReason] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [file, setFile] = useState<File | null>(null);

  // Modal para Editar Justificante
  const [editingJustification, setEditingJustification] = useState<JustificationItem | null>(null);
  const [editType, setEditType] = useState<'RETARDO' | 'FALTA'>('RETARDO');
  const [editReason, setEditReason] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editFile, setEditFile] = useState<File | null>(null);

  const loadData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const user = authApi.getCurrentUser();
      if (user) setCurrentUser(user);

      const data = await justificationsApi.getAll();
      if (Array.isArray(data)) {
        setJustifications(
          data.map((j: any) => ({
            id: j.id,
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      let documentUrl: string | undefined = undefined;
      if (file) {
        const uploadRes = await uploadApi.upload(file);
        documentUrl = uploadRes.url;
      }

      await justificationsApi.create({
        date,
        type,
        reason: `[${subType}] ${reason}`,
        document_url: documentUrl,
      });

      setShowModal(false);
      setReason('');
      setFile(null);
      await loadData();
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al enviar la justificación');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (j: JustificationItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingJustification(j);
    setEditType(j.type);
    setEditReason(j.reason);
    setEditDate(j.date);
    setEditFile(null);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingJustification) return;
    setSubmitting(true);

    try {
      let documentUrl = editingJustification.documentUrl;
      if (editFile) {
        const uploadRes = await uploadApi.upload(editFile);
        documentUrl = uploadRes.url;
      }

      await justificationsApi.update(editingJustification.id, {
        date: editDate,
        type: editType,
        reason: editReason,
        document_url: documentUrl,
      });

      setEditingJustification(null);
      await loadData();
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al actualizar el justificante');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('¿Estás seguro de que deseas eliminar esta solicitud de justificante?')) return;

    try {
      await justificationsApi.delete(id);
      await loadData();
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al eliminar el justificante');
    }
  };

  const modalData: DocumentModalData | null = selectedJustification
    ? {
        id: selectedJustification.id,
        title: `Justificante de Incidencia: ${selectedJustification.type}`,
        type: 'JUSTIFICANTE',
        subType: selectedJustification.type,
        studentName: currentUser?.full_name || 'Practicante',
        matricula: currentUser?.matricula || undefined,
        areaName: currentUser?.area?.name || undefined,
        career: currentUser?.area?.career || undefined,
        date: selectedJustification.date,
        reason: selectedJustification.reason,
        status: selectedJustification.status,
        documentName: selectedJustification.documentName || `justificante_${selectedJustification.type.toLowerCase()}_${selectedJustification.date}.pdf`,
        documentUrl: selectedJustification.documentUrl,
        fileSize: '1.2 MB',
      }
    : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans pb-20 md:pb-8">
      <Navbar role="practicante" />

      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-6 space-y-5">
        
        <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <h1 className="text-base font-bold text-slate-900">Justificaciones</h1>
            <p className="text-slate-500 text-xs mt-0.5">Retardos por fuerza mayor o Faltas médicas</p>
          </div>

          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Nueva
          </button>
        </div>

        {showModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 w-full max-w-sm rounded-2xl p-5 shadow-lg space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">Registrar Justificante</h3>
                <button onClick={() => setShowModal(false)} className="text-slate-400 text-xs">✕</button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Tipo de Situación *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setType('RETARDO');
                        setSubType('Transporte de Empresa / Tráfico');
                      }}
                      className={`p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all ${
                        type === 'RETARDO'
                          ? 'border-slate-900 bg-slate-900 text-white font-semibold'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <Bus className="w-4 h-4 mb-1" />
                      <span className="text-xs font-bold block">1. Retardo</span>
                      <span className="text-[9px] opacity-80 block">Llegó tarde al escaneo</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setType('FALTA');
                        setSubType('Salud / Cita Médica / Personal');
                      }}
                      className={`p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all ${
                        type === 'FALTA'
                          ? 'border-slate-900 bg-slate-900 text-white font-semibold'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <Thermometer className="w-4 h-4 mb-1" />
                      <span className="text-xs font-bold block">2. Inasistencia</span>
                      <span className="text-[9px] opacity-80 block">No asistió al día</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Motivo Específico *
                  </label>
                  <select
                    value={subType}
                    onChange={(e) => setSubType(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs"
                  >
                    {type === 'RETARDO' ? (
                      <>
                        <option value="Transporte de la empresa se descompuso">Transporte de la empresa se descompuso</option>
                        <option value="Tráfico severo / Accidente vial">Tráfico severo / Accidente vial</option>
                        <option value="Falla técnica en escáner QR de empresa">Falla técnica en escáner QR de empresa</option>
                      </>
                    ) : (
                      <>
                        <option value="Incapacidad médica / Enfermedad">Incapacidad médica / Enfermedad</option>
                        <option value="Cita o trámite institucional">Cita o trámite institucional</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Fecha Afectada *</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Explicación *</label>
                  <textarea
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Explica qué sucedió..."
                    required
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs leading-relaxed"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Comprobante Adjunto (Opcional)</label>
                  <label className="border border-dashed border-slate-300 bg-slate-50 rounded-xl p-3 text-center cursor-pointer block hover:bg-slate-100 transition-colors">
                    <span className="text-xs text-slate-600 font-medium block">
                      {file ? file.name : 'Seleccionar comprobante PDF / Foto'}
                    </span>
                    <input
                      type="file"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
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
                    Enviar
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal para Editar Justificante */}
        {editingJustification && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl p-5 shadow-lg space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">Modificar Justificante</h3>
                <button onClick={() => setEditingJustification(null)} className="text-slate-400 hover:text-slate-700 text-xs">✕</button>
              </div>

              <form onSubmit={handleUpdate} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Tipo de Incidencia</label>
                    <select
                      value={editType}
                      onChange={(e) => setEditType(e.target.value as any)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                    >
                      <option value="RETARDO">Retardo</option>
                      <option value="FALTA">Falta / Inasistencia</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Fecha</label>
                    <input
                      type="date"
                      required
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Motivo / Explicación Detallada</label>
                  <textarea
                    rows={3}
                    required
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Reemplazar Comprobante (Opcional)</label>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    onChange={(e) => setEditFile(e.target.files?.[0] || null)}
                    className="w-full p-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingJustification(null)}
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

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Solicitudes Registradas</h2>
            <span className="text-[10px] text-slate-400">Clic para ver documento</span>
          </div>

          {loading ? (
            <div className="py-8 text-center space-y-2">
              <Loader2 className="w-5 h-5 text-slate-400 animate-spin mx-auto" />
              <p className="text-xs text-slate-400">Cargando tus solicitudes...</p>
            </div>
          ) : justifications.length > 0 ? (
            justifications.map((j) => (
              <div
                key={j.id}
                onClick={() => setSelectedJustification(j)}
                className="bg-slate-50 hover:bg-slate-100/90 border border-slate-200 hover:border-slate-300 rounded-xl p-3.5 space-y-2 text-xs cursor-pointer transition-all hover:shadow-xs group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-slate-200 text-slate-800 font-semibold text-[10px] rounded-md">
                      {j.type}
                    </span>
                    <span className="font-semibold text-slate-900">{j.date}</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {j.status === 'PENDIENTE' && (
                      <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-semibold rounded-md">
                        En Revisión
                      </span>
                    )}
                    {j.status === 'APROBADO' && (
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-semibold rounded-md">
                        Justificada
                      </span>
                    )}
                    {j.status === 'RECHAZADO' && (
                      <span className="px-2 py-0.5 bg-rose-100 text-rose-800 text-[10px] font-semibold rounded-md">
                        Rechazada
                      </span>
                    )}

                    {j.status === 'PENDIENTE' && (
                      <div className="flex items-center gap-1 ml-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={(e) => openEditModal(j, e)}
                          title="Modificar justificación"
                          className="p-1 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-md transition-all"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDelete(j.id, e)}
                          title="Eliminar justificación"
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <p className="text-slate-600 leading-relaxed text-xs">{j.reason}</p>

                <div className="flex items-center justify-between pt-1 border-t border-slate-200/60">
                  {j.documentName ? (
                    <span className="text-rose-600 text-[11px] flex items-center gap-1 font-mono font-medium">
                      <FileText className="w-3.5 h-3.5" /> {j.documentName}
                    </span>
                  ) : (
                    <span className="text-slate-400 text-[11px] flex items-center gap-1 font-mono">
                      <FileText className="w-3.5 h-3.5" /> Comprobante adjunto
                    </span>
                  )}

                  <span className="text-[11px] text-blue-600 group-hover:underline flex items-center gap-1 font-medium">
                    <Eye className="w-3 h-3" /> Ver Detalle y PDF
                  </span>
                </div>
              </div>
            ))
          ) : (
            <div className="py-8 text-center space-y-2">
              <Inbox className="w-6 h-6 text-slate-300 mx-auto" />
              <h3 className="text-xs font-semibold text-slate-700">Sin justificantes solicitados</h3>
              <p className="text-[11px] text-slate-400">Si tuviste un retardo o falta justificada, pulsa en "Nueva" para solicitar revisión.</p>
            </div>
          )}
        </div>

      </main>

      {/* MODAL DETALLE Y VISUALIZADOR PDF */}
      <DocumentPreviewModal
        isOpen={!!selectedJustification}
        onClose={() => setSelectedJustification(null)}
        data={modalData}
        isAdmin={false}
      />
    </div>
  );
}
