'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { QrCode, ClipboardList, FileText, User, LogOut, CheckSquare, AlertTriangle, Sliders, Layers } from 'lucide-react';
import { authApi } from '@/lib/api';

interface NavbarProps {
  role?: 'practicante' | 'admin';
}

export default function Navbar({ role = 'practicante' }: NavbarProps) {
  const pathname = usePathname();
  const isPracticante = role === 'practicante';

  // Eliminar cualquier badge/barra flotante inyectada por Netlify que tape la navegación inferior
  useEffect(() => {
    const hideNetlifyElements = () => {
      if (typeof document === 'undefined') return;
      const selectors = [
        'div[data-netlify-deploy-drawer]',
        'netlify-drawer',
        'iframe[src*="netlify"]',
        'a[href*="netlify.com"]',
        '[id*="netlify"]',
        '[class*="netlify"]',
      ];
      selectors.forEach((sel) => {
        document.querySelectorAll<HTMLElement>(sel).forEach((el) => {
          el.style.setProperty('display', 'none', 'important');
          el.style.setProperty('visibility', 'hidden', 'important');
          el.style.setProperty('pointer-events', 'none', 'important');
        });
      });

      // Buscar elementos fijos en la parte inferior que contengan el texto "Powered by Netlify"
      document.querySelectorAll<HTMLElement>('body > div, body > a, body > aside, body > iframe').forEach((el) => {
        const text = (el.textContent || '').toLowerCase();
        const html = (el.outerHTML || '').toLowerCase();
        if (text.includes('powered by netlify') || html.includes('netlify.com') || html.includes('netlify-drawer')) {
          el.style.setProperty('display', 'none', 'important');
          el.style.setProperty('visibility', 'hidden', 'important');
          el.style.setProperty('pointer-events', 'none', 'important');
        }
      });
    };

    hideNetlifyElements();
    const observer = new MutationObserver(hideNetlifyElements);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
        
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900 text-sm tracking-tight">
          <div className="w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center">
            <QrCode className="w-4 h-4" />
          </div>
          <span>InternTrack <span className="text-slate-400 font-normal">Pro</span></span>
        </Link>

        {/* NAVEGACIÓN DESKTOP */}
        <nav className="hidden md:flex items-center gap-1">
          {isPracticante ? (
            <>
              <Link
                href="/practicante/dashboard"
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  pathname.includes('/practicante/dashboard')
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                Mi Panel
              </Link>
              <Link
                href="/practicante/scan"
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  pathname.includes('/practicante/scan')
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                Escanear QR
              </Link>
              <Link
                href="/practicante/justificaciones"
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  pathname.includes('/practicante/justificaciones')
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                Justificaciones
              </Link>
              <Link
                href="/practicante/reportes"
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  pathname.includes('/practicante/reportes')
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                Reportes
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/admin/dashboard"
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  pathname.includes('/admin/dashboard')
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                Jornadas
              </Link>
              <Link
                href="/admin/areas"
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  pathname.includes('/admin/areas')
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                Áreas / Grupos
              </Link>
              <Link
                href="/admin/justificaciones"
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  pathname.includes('/admin/justificaciones')
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                Justificaciones
              </Link>
              <Link
                href="/admin/reportes"
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  pathname.includes('/admin/reportes')
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                Reportes
              </Link>
              <Link
                href="/admin/invitaciones"
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  pathname.includes('/admin/invitaciones')
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                Códigos
              </Link>
              <Link
                href="/admin/configuracion"
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  pathname.includes('/admin/configuracion')
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                Reglas
              </Link>
              <Link
                href="/admin/qr-display"
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  pathname.includes('/admin/qr-display')
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                QR
              </Link>
            </>
          )}
        </nav>

        {/* User profile & Logout */}
        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span className="hidden sm:inline font-medium text-slate-900">
            {isPracticante ? 'Practicante' : 'Admin'}
          </span>
          <button
            type="button"
            onClick={() => authApi.logout()}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
            title="Cerrar sesión"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* MOBILE BOTTOM NAV ADMIN */}
      {!isPracticante && (
        <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-50 px-1 py-1.5 flex justify-around items-center text-[10px]">
          <Link
            href="/admin/dashboard"
            className={`flex flex-col items-center py-1 px-1 font-medium ${
              pathname.includes('/admin/dashboard') ? 'text-slate-900 font-bold' : 'text-slate-400'
            }`}
          >
            <CheckSquare className="w-4 h-4 mb-0.5" />
            Jornadas
          </Link>
          <Link
            href="/admin/areas"
            className={`flex flex-col items-center py-1 px-1 font-medium ${
              pathname.includes('/admin/areas') ? 'text-slate-900 font-bold' : 'text-slate-400'
            }`}
          >
            <Layers className="w-4 h-4 mb-0.5" />
            Áreas
          </Link>
          <Link
            href="/admin/justificaciones"
            className={`flex flex-col items-center py-1 px-1 font-medium ${
              pathname.includes('/admin/justificaciones') ? 'text-slate-900 font-bold' : 'text-slate-400'
            }`}
          >
            <AlertTriangle className="w-4 h-4 mb-0.5" />
            Faltas
          </Link>
          <Link
            href="/admin/reportes"
            className={`flex flex-col items-center py-1 px-1 font-medium ${
              pathname.includes('/admin/reportes') ? 'text-slate-900 font-bold' : 'text-slate-400'
            }`}
          >
            <FileText className="w-4 h-4 mb-0.5" />
            Reportes
          </Link>
          <Link
            href="/admin/invitaciones"
            className={`flex flex-col items-center py-1 px-1 font-medium ${
              pathname.includes('/admin/invitaciones') ? 'text-slate-900 font-bold' : 'text-slate-400'
            }`}
          >
            <User className="w-4 h-4 mb-0.5" />
            Códigos
          </Link>
          <Link
            href="/admin/configuracion"
            className={`flex flex-col items-center py-1 px-1 font-medium ${
              pathname.includes('/admin/configuracion') ? 'text-slate-900 font-bold' : 'text-slate-400'
            }`}
          >
            <Sliders className="w-4 h-4 mb-0.5" />
            Reglas
          </Link>
          <Link
            href="/admin/qr-display"
            className={`flex flex-col items-center py-1 px-1.5 font-bold rounded-lg ${
              pathname.includes('/admin/qr-display') ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            <QrCode className="w-4 h-4 mb-0.5" />
            QR
          </Link>
        </div>
      )}

      {/* MOBILE BOTTOM NAV PRACTICANTE */}
      {isPracticante && (
        <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-50 px-2 py-1.5 flex justify-around items-center text-[10px]">
          <Link
            href="/practicante/dashboard"
            className={`flex flex-col items-center py-1 px-2 font-medium ${
              pathname.includes('/practicante/dashboard') ? 'text-slate-900 font-bold' : 'text-slate-400'
            }`}
          >
            <ClipboardList className="w-5 h-5 mb-0.5" />
            Inicio
          </Link>
          <Link
            href="/practicante/scan"
            className={`flex flex-col items-center py-1 px-3 font-bold text-white bg-slate-900 rounded-xl shadow-sm ${
              pathname.includes('/practicante/scan') ? 'ring-2 ring-slate-400' : ''
            }`}
          >
            <QrCode className="w-5 h-5 mb-0.5" />
            Escanear
          </Link>
          <Link
            href="/practicante/justificaciones"
            className={`flex flex-col items-center py-1 px-2 font-medium ${
              pathname.includes('/practicante/justificaciones') ? 'text-slate-900 font-bold' : 'text-slate-400'
            }`}
          >
            <AlertTriangle className="w-5 h-5 mb-0.5" />
            Faltas
          </Link>
          <Link
            href="/practicante/reportes"
            className={`flex flex-col items-center py-1 px-2 font-medium ${
              pathname.includes('/practicante/reportes') ? 'text-slate-900 font-bold' : 'text-slate-400'
            }`}
          >
            <FileText className="w-5 h-5 mb-0.5" />
            Reportes
          </Link>
        </div>
      )}
    </header>
  );
}
