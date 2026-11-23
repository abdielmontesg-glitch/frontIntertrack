import Link from 'next/link';
import { QrCode, ShieldCheck, UserCheck, KeyRound, CheckCircle2 } from 'lucide-react';

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      
      {/* Top Bar Minimalista */}
      <header className="bg-white border-b border-slate-200 py-3.5 px-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
            <div className="w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <QrCode className="w-4 h-4" />
            </div>
            <span>InternTrack <span className="text-slate-400 font-normal">Pro</span></span>
          </div>
          <Link href="/login" className="text-xs font-semibold text-slate-700 hover:text-slate-900">
            Iniciar Sesión
          </Link>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-3xl mx-auto px-4 py-12 flex flex-col items-center justify-center text-center">
        
        <div className="space-y-3 max-w-xl">
          <span className="px-2.5 py-1 bg-slate-200 text-slate-700 rounded-full text-xs font-medium inline-block">
            Gestión de Prácticas y Estadías
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Control de asistencia digital por escaneo QR
          </h1>
          <p className="text-slate-600 text-sm leading-relaxed">
            Plataforma para el registro de entrada/salida mediante teléfono móvil, captura de bitácoras diarias y aprobación estricta de jornadas por supervisores.
          </p>
        </div>

        {/* Portales de Selección Limpios */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full mt-8 max-w-lg">
          
          <div className="bg-white border border-slate-200 rounded-2xl p-5 text-left shadow-sm flex flex-col justify-between space-y-4">
            <div>
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-900 flex items-center justify-center mb-3">
                <UserCheck className="w-5 h-5" />
              </div>
              <h2 className="text-base font-bold text-slate-900">Practicante</h2>
              <p className="text-slate-500 text-xs mt-1">
                Escanea el QR de la empresa con tu celular, redacta tu bitácora diaria y consulta tus horas.
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <Link
                href="/practicante/dashboard"
                className="block w-full py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-center text-xs rounded-xl transition-all"
              >
                Portal del Practicante
              </Link>
              <Link
                href="/register"
                className="block w-full py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium text-center text-xs rounded-xl transition-all"
              >
                Registro con Código
              </Link>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 text-left shadow-sm flex flex-col justify-between space-y-4">
            <div>
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-900 flex items-center justify-center mb-3">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h2 className="text-base font-bold text-slate-900">Administrador</h2>
              <p className="text-slate-500 text-xs mt-1">
                Aprueba jornadas, genera códigos de activación de alumnos y proyecta el QR de la empresa.
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <Link
                href="/admin/dashboard"
                className="block w-full py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-center text-xs rounded-xl transition-all"
              >
                Panel de Administración
              </Link>
              <Link
                href="/admin/qr-display"
                className="block w-full py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium text-center text-xs rounded-xl transition-all"
              >
                Ver QR Empresa
              </Link>
            </div>
          </div>

        </div>

      </main>
    </div>
  );
}
