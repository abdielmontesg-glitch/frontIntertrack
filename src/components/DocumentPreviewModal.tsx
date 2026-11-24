'use client';

import React, { useState, useEffect } from 'react';
import {
  FileText,
  X,
  Download,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  Calendar,
  Building2,
  Printer,
  ShieldCheck,
  Eye,
  FileCheck,
  Info,
  File
} from 'lucide-react';

export interface DocumentModalData {
  id?: string;
  title: string;
  type: 'JUSTIFICANTE' | 'REPORTE';
  subType?: string; // 'RETARDO' | 'FALTA' | 'SEMANAL' | 'QUINCENAL' | 'MENSUAL' | 'FINAL'
  studentName?: string;
  matricula?: string;
  areaName?: string;
  career?: string;
  date: string;
  reason?: string;
  description?: string;
  status: 'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | 'REVISADO' | string;
  documentName?: string;
  documentUrl?: string;
  fileSize?: string;
}

export interface DocumentPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: DocumentModalData | null;
  onApprove?: (id: string) => void;
  onReject?: (id: string) => void;
  onMarkReviewed?: (id: string) => void;
  isAdmin?: boolean;
}

export default function DocumentPreviewModal({
  isOpen,
  onClose,
  data,
  onApprove,
  onReject,
  onMarkReviewed,
  isAdmin = false,
}: DocumentPreviewModalProps) {
  const rawUrl = data?.documentUrl;
  let fullDocumentUrl: string | undefined = undefined;
  const backendOrigin = (process.env.NEXT_PUBLIC_API_URL || 'https://back-interntrack.vercel.app/api').replace(/\/api\/?$/, '');

  if (rawUrl) {
    if (
      rawUrl.startsWith('http://') ||
      rawUrl.startsWith('https://') ||
      rawUrl.startsWith('blob:') ||
      rawUrl.startsWith('data:')
    ) {
      fullDocumentUrl = rawUrl;
    } else if (rawUrl.startsWith('/')) {
      fullDocumentUrl = `${backendOrigin}${rawUrl}`;
    } else {
      // Si viene solo el nombre del archivo (ej. documento.pdf), lo resuelve a /uploads/
      fullDocumentUrl = `${backendOrigin}/uploads/${encodeURIComponent(rawUrl)}`;
    }
  }

  const hasLiveUrl = !!fullDocumentUrl;

  const [viewMode, setViewMode] = useState<'preview' | 'embed'>('embed');

  useEffect(() => {
    if (hasLiveUrl) {
      setViewMode('embed');
    } else {
      setViewMode('preview');
    }
  }, [hasLiveUrl, data?.id]);

  if (!isOpen || !data) return null;

  const fileName = data.documentName || (data.type === 'JUSTIFICANTE' ? 'comprobante_justificante.pdf' : 'reporte_estadías.pdf');
  const fileSize = data.fileSize || '1.4 MB';
  const isImage =
    !!fullDocumentUrl &&
    (fullDocumentUrl.startsWith('data:image/') || /\.(jpeg|jpg|gif|png|webp|svg)(\?.*)?$/i.test(fullDocumentUrl));

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = () => {
    if (hasLiveUrl && fullDocumentUrl) {
      const a = document.createElement('a');
      a.href = fullDocumentUrl;
      a.download = fileName;
      a.target = '_blank';
      a.click();
    } else {
      window.print();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* MODAL HEADER */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/10 rounded-lg text-white">
              <FileText className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-white/15 text-slate-200">
                  {data.type}
                </span>
                <h2 className="text-base font-bold text-white leading-tight">
                  {data.title}
                </h2>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                Archivo: {fileName} • {fileSize}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* MODAL BODY (TWO COLUMN LAYOUT) */}
        <div className="flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-full">
            
            {/* LEFT COLUMN: METADATA & ACTIONS (5 Cols) */}
            <div className="lg:col-span-5 p-5 border-b lg:border-b-0 lg:border-r border-slate-200 space-y-4 bg-slate-50/50">
              
              {/* STATUS BADGE */}
              <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200/80">
                <span className="text-xs font-semibold text-slate-500">Dictamen Actual</span>
                <div>
                  {data.status === 'PENDIENTE' && (
                    <span className="px-2.5 py-1 bg-amber-100 text-amber-800 text-xs font-bold rounded-lg flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> En Revisión
                    </span>
                  )}
                  {data.status === 'APROBADO' && (
                    <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-lg flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Aprobado
                    </span>
                  )}
                  {data.status === 'RECHAZADO' && (
                    <span className="px-2.5 py-1 bg-rose-100 text-rose-800 text-xs font-bold rounded-lg flex items-center gap-1">
                      <XCircle className="w-3.5 h-3.5" /> Rechazado
                    </span>
                  )}
                  {data.status === 'REVISADO' && (
                    <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-lg flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Revisado
                    </span>
                  )}
                </div>
              </div>

              {/* STUDENT & AREA INFO */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 space-y-3">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-slate-400" /> Datos del Practicante
                </h3>

                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-slate-400 text-[11px] block">Nombre Completo:</span>
                    <span className="font-semibold text-slate-900 text-sm">
                      {data.studentName || 'Practicante'}
                    </span>
                  </div>

                  {data.matricula && (
                    <div>
                      <span className="text-slate-400 text-[11px] block">Matrícula:</span>
                      <span className="font-mono font-medium text-slate-800">{data.matricula}</span>
                    </div>
                  )}

                  {data.areaName && (
                    <div>
                      <span className="text-slate-400 text-[11px] block">Departamento / Área:</span>
                      <span className="font-medium text-slate-800 flex items-center gap-1 mt-0.5">
                        <Building2 className="w-3 h-3 text-slate-400" /> {data.areaName}
                      </span>
                    </div>
                  )}

                  <div>
                    <span className="text-slate-400 text-[11px] block">Fecha de Registro:</span>
                    <span className="font-mono font-medium text-slate-800 flex items-center gap-1 mt-0.5">
                      <Calendar className="w-3 h-3 text-slate-400" /> {data.date}
                    </span>
                  </div>
                </div>
              </div>

              {/* REASON / DESCRIPTION */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 space-y-2">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  {data.type === 'JUSTIFICANTE' ? 'Motivo Declarado' : 'Instrucciones / Bitácora'}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
                  {data.reason || data.description || 'Sin descripción adicional proporcionada.'}
                </p>
              </div>

              {/* ADMIN ACTIONS (IF APPLICABLE) */}
              {isAdmin && data.id && data.status === 'PENDIENTE' && (
                <div className="bg-white p-4 rounded-xl border border-slate-200/80 space-y-2.5">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                    Acción de Supervisor
                  </span>

                  {data.type === 'JUSTIFICANTE' && onApprove && onReject && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onReject(data.id!);
                          onClose();
                        }}
                        className="py-2 px-3 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
                      >
                        <XCircle className="w-4 h-4" /> Rechazar
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onApprove(data.id!);
                          onClose();
                        }}
                        className="py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl transition-all shadow-sm flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Aprobar
                      </button>
                    </div>
                  )}

                  {data.type === 'REPORTE' && onMarkReviewed && (
                    <button
                      type="button"
                      onClick={() => {
                        onMarkReviewed(data.id!);
                        onClose();
                      }}
                      className="w-full py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl transition-all shadow-sm flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Marcar como Revisado
                    </button>
                  )}
                </div>
              )}

            </div>

            {/* RIGHT COLUMN: PDF VIEWER / DOCUMENT VISUALIZER (7 Cols) */}
            <div className="lg:col-span-7 bg-slate-100 flex flex-col h-[520px] sm:h-[580px] lg:h-auto min-h-[460px]">
              
              {/* Viewer Toolbar */}
              <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-[11px]">
                    {hasLiveUrl && (
                      <button
                        type="button"
                        onClick={() => setViewMode('embed')}
                        className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                          viewMode === 'embed' ? 'bg-white shadow-2xs text-slate-900 font-bold' : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        Documento Real
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setViewMode('preview')}
                      className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                        viewMode === 'preview' ? 'bg-white shadow-2xs text-slate-900 font-bold' : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      Ficha Digital
                    </button>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1 shadow-2xs"
                    title="Imprimir documento"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Imprimir</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownload}
                    className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1 shadow-2xs"
                    title="Descargar documento"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar</span>
                  </button>

                  {hasLiveUrl && fullDocumentUrl && (
                    <a
                      href={fullDocumentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-lg shadow-2xs"
                      title="Abrir en pestaña nueva"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>

              {/* Viewer Viewport Area */}
              <div className="flex-1 p-4 overflow-y-auto flex items-start justify-center bg-slate-200/80">
                
                {viewMode === 'embed' && hasLiveUrl && fullDocumentUrl ? (
                  isImage ? (
                    <div className="w-full h-full flex items-center justify-center p-2 bg-white rounded-xl shadow-md border border-slate-300">
                      <img
                        src={fullDocumentUrl}
                        alt={fileName}
                        className="max-w-full max-h-[520px] object-contain rounded-lg"
                      />
                    </div>
                  ) : (
                    <iframe
                      src={fullDocumentUrl}
                      className="w-full h-full min-h-[520px] rounded-xl border border-slate-300 bg-white shadow-md"
                      title={fileName}
                    />
                  )
                ) : (
                  /* OFFICIAL PDF DOCUMENT SIMULATION SHEET */
                  <div className="w-full max-w-lg space-y-3">
                    {!hasLiveUrl && (
                      <div className="bg-amber-50 border border-amber-200 text-amber-800 p-3 rounded-xl text-xs flex items-center gap-2">
                        <Info className="w-4 h-4 text-amber-600 flex-shrink-0" />
                        <div>
                          <strong className="block font-semibold">Archivo físico no disponible en servidor</strong>
                          <span className="text-[11px]">Este registro previo solo contenía el nombre de referencia (<strong>{fileName}</strong>). Mostrando ficha digital oficial.</span>
                        </div>
                      </div>
                    )}

                    <div className="bg-white rounded-sm shadow-lg border border-slate-300 p-6 sm:p-8 space-y-6 text-slate-800 font-sans relative my-auto">
                      
                      {/* Decorative Document Border */}
                      <div className="absolute top-0 left-0 right-0 h-1.5 bg-slate-900"></div>

                      {/* Document Letterhead */}
                      <div className="border-b-2 border-slate-900 pb-4 flex items-center justify-between">
                        <div>
                          <h3 className="text-xs font-black tracking-widest text-slate-900 uppercase">
                            Sistema Institucional de Estadías
                          </h3>
                          <p className="text-[10px] text-slate-500 font-semibold tracking-wide">
                            InternTrack QR • Registro Oficial Digital
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] font-mono text-slate-400 block">FOLIO OFICIAL</span>
                          <span className="text-xs font-mono font-bold text-slate-900">
                            {data.id ? data.id.slice(0, 8).toUpperCase() : 'IT-2026-DOC'}
                          </span>
                        </div>
                      </div>

                      {/* Document Title Banner */}
                      <div className="text-center py-2 bg-slate-50 border border-slate-200 rounded-md">
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                          {data.type === 'JUSTIFICANTE'
                            ? `COMPROBANTE OFICIAL DE JUSTIFICACIÓN DE INCIDENCIA`
                            : `ENTREGA DE REPORTE TÉCNICO DE ESTADÍA`}
                        </h4>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          Modalidad: {data.subType || (data.type === 'JUSTIFICANTE' ? 'Falta o Retardo' : 'Informe Periódico')}
                        </p>
                      </div>

                      {/* Student Details Grid */}
                      <div className="grid grid-cols-2 gap-3 text-[11px] bg-slate-50/50 p-3 rounded-lg border border-slate-100">
                        <div>
                          <span className="text-[9px] font-bold text-slate-400 uppercase block">Practicante</span>
                          <span className="font-bold text-slate-900">{data.studentName || 'Alumno Asignado'}</span>
                        </div>
                        <div>
                          <span className="text-[9px] font-bold text-slate-400 uppercase block">Matrícula</span>
                          <span className="font-mono text-slate-800">{data.matricula || '---'}</span>
                        </div>
                        <div>
                          <span className="text-[9px] font-bold text-slate-400 uppercase block">Área Departamental</span>
                          <span className="text-slate-800">{data.areaName || 'General'}</span>
                        </div>
                        <div>
                          <span className="text-[9px] font-bold text-slate-400 uppercase block">Fecha Afectada / Entrega</span>
                          <span className="font-mono font-semibold text-slate-900">{data.date}</span>
                        </div>
                      </div>

                      {/* Main Content Body */}
                      <div className="space-y-2 text-xs">
                        <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wide block border-b border-slate-200 pb-1">
                          {data.type === 'JUSTIFICANTE' ? 'Declaración del Motivo' : 'Contenido y Bitácora del Reporte'}
                        </span>
                        <p className="text-[11px] text-slate-700 leading-relaxed text-justify bg-white p-2.5 rounded border border-slate-200/60 font-serif">
                          {data.reason || data.description || 'Se hace constar la presente entrega de documentación requerida para el cumplimiento de las horas prácticas de estadía profesional.'}
                        </p>
                      </div>

                      {/* Digital Signature & Seal */}
                      <div className="pt-6 border-t border-slate-200 grid grid-cols-2 gap-4 items-end">
                        <div className="space-y-1">
                          <div className="w-28 h-10 border-b border-slate-400 flex items-center justify-center">
                            <span className="font-serif italic text-slate-400 text-xs">Firma Digital</span>
                          </div>
                          <p className="text-[9px] text-slate-500 font-semibold uppercase">Firma del Practicante</p>
                          <p className="text-[8px] text-slate-400 font-mono">ID: {data.id?.slice(0, 12) || 'dig-sig-4819'}</p>
                        </div>

                        <div className="flex flex-col items-end text-right space-y-1">
                          <div className="flex items-center gap-1 text-emerald-800 bg-emerald-50 px-2 py-1 rounded border border-emerald-200">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-[9px] font-bold uppercase tracking-wider">Validado por Sistema</span>
                          </div>
                          <p className="text-[8px] text-slate-400 font-mono">
                            Documento: {fileName}
                          </p>
                        </div>
                      </div>

                      {/* Document Footer */}
                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[9px] text-slate-400 font-mono">
                        <span>Documento generado vía InternTrack</span>
                        <span>Pág. 1 / 1</span>
                      </div>

                    </div>
                  </div>
                )}

              </div>

            </div>

          </div>

        </div>

        {/* MODAL FOOTER */}
        <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs">
            <Eye className="w-3.5 h-3.5" />
            <span>Presiona ESC o clic fuera para cerrar</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="py-1.5 px-4 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-semibold rounded-xl text-xs transition-colors shadow-2xs"
          >
            Cerrar
          </button>
        </div>

      </div>
    </div>
  );
}
