'use client';

import { useEffect, useRef } from 'react';

const CHANNEL_NAME = 'interntrack_realtime_sync';
const STORAGE_KEY = 'interntrack_last_mutation_ts';

/**
 * Notifica a todas las pestañas abiertas que hubo un cambio en la base de datos
 */
export function notifyRealtimeMutation() {
  if (typeof window === 'undefined') return;
  const ts = String(Date.now());
  try {
    localStorage.setItem(STORAGE_KEY, ts);
  } catch {}
  try {
    if ('BroadcastChannel' in window) {
      const bc = new BroadcastChannel(CHANNEL_NAME);
      bc.postMessage({ type: 'MUTATION', timestamp: ts });
      bc.close();
    }
  } catch {}
}

/**
 * Hook de sincronización en tiempo real (Polling silencioso + Revalidación al enfocar + BroadcastChannel)
 * Actualiza los datos automáticamente sin recargar la página y sin mostrar spinners de carga.
 */
export function useRealtimeSync(onRefresh: () => void, intervalMs = 4000) {
  const refreshRef = useRef(onRefresh);

  useEffect(() => {
    refreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const triggerRefresh = () => {
      if (document.visibilityState === 'visible') {
        refreshRef.current();
      }
    };

    // 1. Polling silencioso cada 4 segundos para detectar cambios hechos desde otros dispositivos (ej. celular -> admin)
    const timer = setInterval(triggerRefresh, intervalMs);

    // 2. Revalidar al instante cuando el usuario regresa a la pestaña o ventana
    const handleFocus = () => triggerRefresh();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshRef.current();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    // 3. Revalidar al instante entre pestañas del mismo navegador vía Storage y BroadcastChannel
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        refreshRef.current();
      }
    };
    window.addEventListener('storage', handleStorage);

    let bc: BroadcastChannel | null = null;
    try {
      if ('BroadcastChannel' in window) {
        bc = new BroadcastChannel(CHANNEL_NAME);
        bc.onmessage = () => {
          refreshRef.current();
        };
      }
    } catch {}

    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('storage', handleStorage);
      if (bc) {
        try {
          bc.close();
        } catch {}
      }
    };
  }, [intervalMs]);
}
