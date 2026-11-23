'use client';

import React, { useMemo } from 'react';
import { generateQRMatrix } from '@/lib/qr';

interface QRCodeGraphicProps {
  value: string;
  size?: number;
  quietZone?: number;
  darkColor?: string;
  lightColor?: string;
  className?: string;
}

export default function QRCodeGraphic({
  value,
  size = 208,
  quietZone = 4,
  darkColor = '#000000',
  lightColor = '#ffffff',
  className = '',
}: QRCodeGraphicProps) {
  const matrix = useMemo(() => generateQRMatrix(value || 'QR-STATIC-OFFICIAL-POINT-2026'), [value]);
  const moduleCount = matrix.length;
  const totalModules = moduleCount + quietZone * 2;

  // Construir el path SVG de todos los módulos oscuros con precisión entera
  const pathData = useMemo(() => {
    const ops: string[] = [];
    for (let r = 0; r < moduleCount; r++) {
      for (let c = 0; c < moduleCount; c++) {
        if (matrix[r][c]) {
          const x = c + quietZone;
          const y = r + quietZone;
          ops.push(`M${x},${y}h1v1h-1z`);
        }
      }
    }
    return ops.join('');
  }, [matrix, moduleCount, quietZone]);

  return (
    <div
      className={`inline-flex items-center justify-center bg-white rounded-xl overflow-hidden select-none ${className}`}
      style={{ width: size, height: size, backgroundColor: lightColor }}
      title={`QR: ${value}`}
    >
      <svg
        viewBox={`0 0 ${totalModules} ${totalModules}`}
        width={size}
        height={size}
        shapeRendering="crispEdges"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full block"
      >
        <rect width={totalModules} height={totalModules} fill={lightColor} />
        <path d={pathData} fill={darkColor} />
      </svg>
    </div>
  );
}

/**
 * Dibuja un código QR de alto contraste y póster informativo en Canvas HTML5 y lo descarga como PNG
 */
export function downloadQRPosterAsPNG(options: {
  value: string;
  companyName: string;
  subtitle?: string;
  modeLabel?: string;
  filename?: string;
}) {
  const {
    value,
    companyName,
    subtitle = 'Escanea aquí tu entrada y salida diaria',
    modeLabel = 'QR Oficial • InternTrack Pro Verified GPS',
    filename = `QR_${companyName.replace(/\s+/g, '_')}.png`,
  } = options;

  const matrix = generateQRMatrix(value || 'QR-STATIC-OFFICIAL-POINT-2026');
  const moduleCount = matrix.length;
  // Zona blanca silenciosa amplia (5 módulos) para máxima legibilidad en papel impreso
  const quietZone = 5;
  const totalModules = moduleCount + quietZone * 2;

  const canvas = document.createElement('canvas');
  const width = 900;
  const height = 1160;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Fondo blanco puro para impresión nítida
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Marco interior punteado
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(45, 45, width - 90, height - 90);
  ctx.setLineDash([]);

  // Encabezado
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PUNTO OFICIAL DE CONTROL DE ASISTENCIA', width / 2, 125);

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 44px sans-serif';
  ctx.fillText(companyName, width / 2, 185);

  ctx.fillStyle = '#475569';
  ctx.font = '500 24px sans-serif';
  ctx.fillText(subtitle, width / 2, 230);

  // Contenedor del QR con margen blanco amplio y borde exterior separado de la zona silenciosa
  const qrBoxSize = Math.floor(560 / totalModules) * totalModules;
  const qrBoxX = Math.floor((width - qrBoxSize) / 2);
  const qrBoxY = 285;

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(qrBoxX - 16, qrBoxY - 16, qrBoxSize + 32, qrBoxSize + 32, 24);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);

  // Dibujar módulos del QR en negro puro (#000000) con alineación exacta de píxeles
  const scale = Math.floor(qrBoxSize / totalModules);
  ctx.fillStyle = '#000000';
  for (let r = 0; r < moduleCount; r++) {
    for (let c = 0; c < moduleCount; c++) {
      if (matrix[r][c]) {
        const x = qrBoxX + (c + quietZone) * scale;
        const y = qrBoxY + (r + quietZone) * scale;
        ctx.fillRect(x, y, scale, scale);
      }
    }
  }

  // Pie de póster con token y verificación
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(modeLabel, width / 2, 935);

  ctx.fillStyle = '#475569';
  ctx.font = '18px monospace';
  ctx.fillText(`Token ID: ${value}`, width / 2, 980);

  ctx.fillStyle = '#64748b';
  ctx.font = '16px sans-serif';
  ctx.fillText('Abre el portal del Practicante en tu móvil y apunta la cámara a este código QR', width / 2, 1035);

  // Descargar PNG
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
}
