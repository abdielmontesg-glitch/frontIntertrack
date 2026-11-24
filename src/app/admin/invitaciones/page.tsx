'use client';

import { useState, useEffect, useCallback } from 'react';
import Navbar from '@/components/Navbar';
import { Plus, Copy, Check, Inbox, Loader2, Building2, Edit2, Trash2, RefreshCw, Sparkles } from 'lucide-react';
import { invitationsApi, areasApi } from '@/lib/api';
import { useRealtimeSync } from '@/lib/realtime';

export interface InvitationCode {
  id: string;
  code: string;
  createdAt: string;
  status: 'DISPONIBLE' | 'USADO' | 'REVOCADO';
  practicanteName?: string;
  areaName?: string;
  areaId?: string;
}

export default function InvitacionesPage() {
  const [invitations, setInvitations] = useState<InvitationCode[]>([]);
  const [areas, setAreas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [selectedAreaId, setSelectedAreaId] = useState<string>('');
  const [generatedCode, setGeneratedCode] = useState<string>('');
  const [generating, setGenerating] = useState(false);

  // Generador automático de código único del sistema (garantiza que nunca se repita con los existentes)
  const buildUniqueCode = useCallback(
    (currentPreview?: string) => {
      const existingSet = new Set(invitations.map((i) => i.code.toUpperCase()));
      if (currentPreview) existingSet.add(currentPreview.toUpperCase());

      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const year = new Date().getFullYear();
      let candidate = '';
      let attempts = 0;

      do {
        let suffix = '';
        for (let i = 0; i < 4; i++) {
          suffix += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        candidate = `ITP-${year}-${suffix}`;
        attempts++;
      } while (existingSet.has(candidate) && attempts < 500);

      return candidate;
    },
    [invitations]
  );

  const handleOpenGenerateModal = () => {
    setSelectedAreaId('');
    setGeneratedCode(buildUniqueCode());
    setShowModal(true);
  };

  const handleRegenerateAnotherCode = () => {
    setGeneratedCode((prev) => buildUniqueCode(prev));
  };

  // Estados para modificar invitación
  const [editingInvitation, setEditingInvitation] = useState<InvitationCode | null>(null);
  const [editAreaId, setEditAreaId] = useState<string>('');
  const [editInvStatus, setEditInvStatus] = useState<'DISPONIBLE' | 'REVOCADO'>('DISPONIBLE');
  const [updatingInv, setUpdatingInv] = useState<boolean>(false);

  const loadData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const data = await invitationsApi.getAll();
      if (Array.isArray(data)) {
        setInvitations(
          data.map((inv: any) => ({
            id: inv.id,
            code: inv.code,
            createdAt: inv.created_at ? inv.created_at.split('T')[0] : 'Hoy',
            status: inv.status,
            practicanteName: inv.assigned_to_user?.full_name,
            areaName: inv.area?.name,
            areaId: inv.area_id || inv.area?.id,
          }))
        );
      } else {
        setInvitations([]);
      }
    } catch (err) {
      console.warn('Error al cargar invitaciones:', err);
      setInvitations([]);
    } finally {
      setLoading(false);
    }

    try {
      const areasData = await areasApi.getAll();
      if (Array.isArray(areasData)) {
        setAreas(areasData);
      }
    } catch (err) {
      setAreas([]);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useRealtimeSync(() => loadData(true));

  const handleGenerateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const codeToSave = generatedCode || buildUniqueCode();
      await invitationsApi.create({
        area_id: selectedAreaId || undefined,
        code: codeToSave,
      } as any);
      setShowModal(false);
      setSelectedAreaId('');
      await loadData();
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al generar código');
    } finally {
      setGenerating(false);
    }
  };

  const copyToClipboard = (id: string, code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const revokeCode = async (id: string) => {
    if (!confirm('¿Seguro que deseas revocar este código de invitación?')) return;
    try {
      await invitationsApi.update(id, { status: 'REVOCADO' });
      setInvitations((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: 'REVOCADO' } : item))
      );
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al revocar el código');
    }
  };

  const handleOpenEdit = (inv: InvitationCode) => {
    setEditingInvitation(inv);
    setEditAreaId(inv.areaId || '');
    setEditInvStatus(inv.status === 'REVOCADO' ? 'REVOCADO' : 'DISPONIBLE');
  };

  const handleUpdateInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInvitation) return;
    setUpdatingInv(true);
    try {
      await invitationsApi.update(editingInvitation.id, {
        status: editInvStatus,
        area_id: editAreaId || null,
      } as any);
      setEditingInvitation(null);
      await loadData();
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al actualizar el código de invitación');
    } finally {
      setUpdatingInv(false);
    }
  };

  const deleteCode = async (id: string, code: string) => {
    if (!confirm(`¿Estás seguro de que deseas eliminar permanentemente el código ${code}? Esta acción no se puede deshacer.`)) return;
    try {
      await invitationsApi.delete(id);
      setInvitations((prev) => prev.filter((item) => item.id !== id));
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Error al eliminar el código de invitación');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans pb-12">
      <Navbar role="admin" />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-6 space-y-5">
        
        {/* Header */}
        <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Códigos de Invitación</h1>
            <p className="text-slate-500 text-xs mt-0.5">Códigos preautorizados para registro de practicantes en la base de datos</p>
          </div>

          <button
            type="button"
            onClick={handleOpenGenerateModal}
            className="py-2.5 px-3.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Generar Código
          </button>
        </div>

        {/* Modal Generar Código Automático del Sistema */}
        {showModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl p-5 shadow-lg space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">Código Generado por el Sistema</h3>
                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700 text-xs">✕</button>
              </div>

              <form onSubmit={handleGenerateCode} className="space-y-4">
                {/* Tarjeta del Código Generado Automáticamente con botón para generar otro */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl text-center space-y-3">
                  <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>Código Único Preautorizado (Sin Repetición)</span>
                  </div>

                  <div className="py-3 px-4 bg-white border-2 border-slate-900 rounded-xl font-mono text-2xl font-black text-slate-900 tracking-widest select-all shadow-2xs">
                    {generatedCode}
                  </div>

                  <div className="flex items-center justify-center">
                    <button
                      type="button"
                      onClick={handleRegenerateAnotherCode}
                      className="py-1.5 px-3 bg-slate-200/80 hover:bg-slate-300/80 text-slate-800 font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition-all"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-slate-600" />
                      <span>Generar otro código diferente</span>
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    El sistema verifica automáticamente que este código no exista ni se repita en la base de datos.
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Área Departamental Preasignada (Opcional)
                  </label>
                  <select
                    value={selectedAreaId}
                    onChange={(e) => setSelectedAreaId(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs"
                  >
                    <option value="">Sin área específica (Asignar después en Áreas / Grupos)</option>
                    {areas.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.career})
                      </option>
                    ))}
                  </select>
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
                    disabled={generating}
                    className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5"
                  >
                    {generating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Confirmar y Guardar Código</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* List of Codes */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Historial de Códigos</h2>

          {loading ? (
            <div className="py-12 text-center space-y-2">
              <Loader2 className="w-6 h-6 text-slate-400 animate-spin mx-auto" />
              <p className="text-xs text-slate-400">Cargando códigos de la base de datos...</p>
            </div>
          ) : invitations.length > 0 ? (
            <div className="space-y-2.5">
              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg font-mono font-bold text-slate-900 tracking-wider">
                      {inv.code}
                    </span>
                    <div>
                      <span className="font-semibold text-slate-900 block">
                        {inv.practicanteName || (inv.areaName ? `Disponible (${inv.areaName})` : 'Disponible (Sin asignar)')}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">Creado: {inv.createdAt}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                    {inv.status === 'DISPONIBLE' && (
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-semibold text-[10px] rounded-md">
                        Disponible
                      </span>
                    )}
                    {inv.status === 'USADO' && (
                      <span className="px-2 py-0.5 bg-slate-200 text-slate-700 font-semibold text-[10px] rounded-md">
                        Usado
                      </span>
                    )}
                    {inv.status === 'REVOCADO' && (
                      <span className="px-2 py-0.5 bg-rose-100 text-rose-800 font-semibold text-[10px] rounded-md">
                        Revocado
                      </span>
                    )}

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => copyToClipboard(inv.id, inv.code)}
                        className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 flex items-center gap-1"
                      >
                        {copiedId === inv.id ? (
                          <span className="text-emerald-700 font-bold">¡Copiado!</span>
                        ) : (
                          <>
                            <Copy className="w-3 h-3 text-slate-400" /> Copiar
                          </>
                        )}
                      </button>

                      {inv.status === 'DISPONIBLE' && (
                        <button
                          onClick={() => revokeCode(inv.id)}
                          className="px-2.5 py-1 bg-slate-200 hover:bg-rose-100 hover:text-rose-700 text-slate-600 text-xs font-semibold rounded-lg"
                        >
                          Revocar
                        </button>
                      )}

                      {inv.status !== 'USADO' && (
                        <button
                          onClick={() => handleOpenEdit(inv)}
                          title="Modificar área o estado"
                          className="p-1.5 hover:bg-slate-200 text-slate-700 rounded-lg inline-flex items-center transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        onClick={() => deleteCode(inv.id, inv.code)}
                        title="Eliminar código permanentemente"
                        className="p-1.5 hover:bg-rose-100 text-rose-600 rounded-lg inline-flex items-center transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center space-y-2">
              <Inbox className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="text-sm font-semibold text-slate-700">No hay códigos de invitación generados</h3>
              <p className="text-xs text-slate-400">Haz clic en "Generar Código" para crear uno para un nuevo practicante.</p>
            </div>
          )}
        </div>

        {/* Modal Modificar Código */}
        {editingInvitation && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl p-5 shadow-lg space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Modificar Código de Invitación</h3>
                  <p className="text-[11px] text-slate-500 font-mono">{editingInvitation.code}</p>
                </div>
                <button onClick={() => setEditingInvitation(null)} className="text-slate-400 hover:text-slate-700 text-xs">✕</button>
              </div>

              <form onSubmit={handleUpdateInvitation} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Área Departamental Preasignada
                  </label>
                  <select
                    value={editAreaId}
                    onChange={(e) => setEditAreaId(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs"
                  >
                    <option value="">Sin área específica (Asignar después)</option>
                    {areas.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.career})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Estado del Código
                  </label>
                  <select
                    value={editInvStatus}
                    onChange={(e) => setEditInvStatus(e.target.value as any)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs font-semibold"
                  >
                    <option value="DISPONIBLE">DISPONIBLE</option>
                    <option value="REVOCADO">REVOCADO</option>
                  </select>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingInvitation(null)}
                    className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={updatingInv}
                    className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5"
                  >
                    {updatingInv && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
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
