'use client';

import { useState } from 'react';
import Link from 'next/link';
import { QrCode, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { authApi, invitationsApi } from '@/lib/api';

export default function RegisterPage() {
  const [invitationCode, setInvitationCode] = useState('');
  const [isValidCode, setIsValidCode] = useState<boolean | null>(null);
  const [validatingCode, setValidatingCode] = useState(false);
  const [areaInfo, setAreaInfo] = useState<{ name?: string; career?: string } | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [matricula, setMatricula] = useState('');
  const [university, setUniversity] = useState('UTEQ');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleVerifyCode = async () => {
    const code = invitationCode.trim();
    if (!code) {
      setError('Por favor ingresa un código de invitación.');
      return;
    }
    setValidatingCode(true);
    setError(null);
    setIsValidCode(null);

    try {
      const res = await invitationsApi.validate(code);
      if (res && res.valid) {
        setIsValidCode(true);
        setAreaInfo(res.area || null);
        setError(null);
      } else {
        setIsValidCode(false);
        setAreaInfo(null);
        setError(res?.error || 'El código no es válido o ya fue utilizado.');
      }
    } catch (err: any) {
      console.warn('Error al validar código en backend:', err);
      setIsValidCode(false);
      setAreaInfo(null);
      const msg = err.response?.data?.error || err.response?.data?.message || 'Código de invitación no encontrado o ya utilizado en la base de datos.';
      setError(msg);
    } finally {
      setValidatingCode(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidCode) {
      setError('Debes ingresar y validar un código de invitación válido antes de registrarte.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await authApi.registerPracticante({
        invitation_code: invitationCode.trim(),
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        matricula: matricula.trim(),
        university: university.trim(),
      });
      setSubmitted(true);
    } catch (err: any) {
      console.error('Error al registrar practicante:', err);
      const msg = err.response?.data?.error || err.response?.data?.message || err?.message || 'Error al comunicarse con el servidor.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-center items-center px-4 py-12 font-sans">
      
      {/* Header */}
      <Link href="/" className="flex items-center gap-2 font-bold text-slate-900 text-base mb-8">
        <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
          <QrCode className="w-5 h-5" />
        </div>
        <span>InternTrack <span className="text-slate-400 font-normal">Pro</span></span>
      </Link>

      <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        
        {submitted ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">Registro Exitoso</h2>
            <p className="text-slate-500 text-xs leading-relaxed">
              Tu cuenta ha sido creada exitosamente vinculada a tu Área de Estadías. Ahora puedes iniciar sesión con tu correo y contraseña.
            </p>
            <Link
              href="/login"
              className="block w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-all text-center"
            >
              Ir a Iniciar Sesión
            </Link>
          </div>
        ) : (
          <>
            <div className="mb-5">
              <h2 className="text-lg font-bold text-slate-900">Crear Cuenta de Practicante</h2>
              <p className="text-slate-500 text-xs mt-1">
                Ingresa el <strong className="text-slate-800">Código de Invitación Preautorizado</strong> que te otorgó el Administrador.
              </p>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-rose-700 text-xs">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              
              {/* OBLIGATORIO: Código de Invitación de Registro */}
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-1">
                <label className="block text-xs font-bold text-amber-900">
                  Código Preautorizado (Obligatorio) *
                </label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    value={invitationCode}
                    onChange={(e) => {
                      setInvitationCode(e.target.value.toUpperCase());
                      setIsValidCode(null);
                      setError(null);
                    }}
                    onBlur={() => {
                      if (invitationCode.trim().length >= 4 && isValidCode === null && !validatingCode) {
                        handleVerifyCode();
                      }
                    }}
                    placeholder="Ej. ITP-2026-X89A"
                    required
                    className="w-full pl-3 pr-20 py-2 bg-white border border-amber-300 rounded-lg text-slate-900 font-mono uppercase text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyCode}
                    disabled={validatingCode || !invitationCode.trim()}
                    className="absolute right-1 px-2.5 py-1 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-[11px] font-semibold rounded-md flex items-center gap-1 transition-all"
                  >
                    {validatingCode ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                    <span>Validar</span>
                  </button>
                </div>

                {isValidCode === true && (
                  <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg text-[11px] text-emerald-800 font-medium space-y-0.5">
                    <p className="font-bold flex items-center gap-1 text-emerald-900">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Código válido y disponible
                    </p>
                    <p>Área: <strong>{areaInfo?.name || 'Área General'}</strong> {areaInfo?.career ? `• ${areaInfo.career}` : ''}</p>
                  </div>
                )}
                {isValidCode === false && (
                  <p className="text-[11px] text-rose-700 font-semibold pt-0.5 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 text-rose-600" /> {error || 'Código inválido o ya utilizado.'}
                  </p>
                )}
              </div>

              {/* Nombre */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre Completo *
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Juan Pérez López"
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              {/* Matrícula */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Matrícula Estudiantil *
                </label>
                <input
                  type="text"
                  value={matricula}
                  onChange={(e) => setMatricula(e.target.value)}
                  placeholder="202310045"
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              {/* Universidad */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Universidad / Institución *
                </label>
                <input
                  type="text"
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  placeholder="Ej. UTEQ, ITQ, UPQ, etc."
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              {/* Email para futuros logins */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Correo Electrónico (para Login) *
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="juan.perez@alumnos.edu.mx"
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              {/* Password para futuros logins */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contraseña (para Login) *
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={!isValidCode || loading}
                className={`w-full py-3 px-4 rounded-xl font-semibold text-xs transition-all mt-2 flex items-center justify-center gap-2 ${
                  isValidCode && !loading
                    ? 'bg-slate-900 hover:bg-slate-800 text-white shadow-sm'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                <span>{loading ? 'Creando cuenta...' : 'Crear Mi Cuenta'}</span>
              </button>
            </form>

            <div className="mt-5 text-center text-xs text-slate-500 pt-4 border-t border-slate-100">
              ¿Ya estás registrado?{' '}
              <Link href="/login" className="text-slate-900 font-semibold hover:underline">
                Iniciar Sesión
              </Link>
            </div>
          </>
        )}

      </div>
    </div>
  );
}
