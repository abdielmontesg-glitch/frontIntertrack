'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { QrCode, AlertCircle, Loader2 } from 'lucide-react';
import { authApi } from '@/lib/api';

export default function LoginPage() {
  const [role, setRole] = useState<'practicante' | 'admin'>('practicante');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleRoleChange = (newRole: 'practicante' | 'admin') => {
    setRole(newRole);
    setEmail(newRole === 'practicante' ? 'juan.perez@alumnos.edu.mx' : 'admin@empresa.com');
    setPassword('admin123456');
    setError(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const emailToSend = email || (role === 'practicante' ? 'juan.perez@alumnos.edu.mx' : 'admin@empresa.com');
    const passwordToSend = password || 'admin123456';

    try {
      const data = await authApi.login({
        email: emailToSend,
        password: passwordToSend,
      });

      if (data.user?.role === 'ADMIN') {
        router.push('/admin/dashboard');
      } else {
        router.push('/practicante/dashboard');
      }
    } catch (err: any) {
      console.error('Error de login:', err);
      const msg = err.response?.data?.message || err.response?.data?.error || 'No se pudo conectar con el backend (https://back-interntrack.vercel.app). Redirigiendo en modo local...';
      setError(msg);

      // Si falla la red (servidor backend aún no levantado), permitir fallback de prueba
      if (!err.response) {
        setTimeout(() => {
          if (role === 'practicante') router.push('/practicante/dashboard');
          else router.push('/admin/dashboard');
        }, 1500);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-center items-center px-4 py-12 font-sans">
      
      {/* Logo Header */}
      <Link href="/" className="flex items-center gap-2 font-bold text-slate-900 text-base mb-8">
        <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
          <QrCode className="w-5 h-5" />
        </div>
        <span>InternTrack <span className="text-slate-400 font-normal">Pro</span></span>
      </Link>

      <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        
        <div className="mb-5 text-center">
          <h2 className="text-lg font-bold text-slate-900">Iniciar Sesión</h2>
          <p className="text-slate-500 text-xs mt-1">
            Acceso mediante tu <strong className="text-slate-800">Correo</strong> y <strong className="text-slate-800">Contraseña</strong>
          </p>
        </div>

        {/* Role Selector */}
        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl mb-5">
          <button
            type="button"
            onClick={() => handleRoleChange('practicante')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
              role === 'practicante' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            Practicante
          </button>
          <button
            type="button"
            onClick={() => handleRoleChange('admin')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
              role === 'admin' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            Administrador
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-rose-700 text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Correo Electrónico *
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={role === 'practicante' ? 'juan.perez@alumnos.edu.mx' : 'admin@empresa.com'}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Contraseña *
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="admin123456"
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all mt-2 flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>{loading ? 'Ingresando...' : 'Ingresar'}</span>
          </button>
        </form>

        <div className="mt-5 text-center text-xs text-slate-500 pt-4 border-t border-slate-100">
          ¿Primera vez?{' '}
          <Link href="/register" className="text-slate-900 font-semibold hover:underline">
            Crea tu cuenta con tu Código Preautorizado
          </Link>
        </div>

      </div>
    </div>
  );
}
