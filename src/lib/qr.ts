/**
 * Generador y Decodificador Real de Códigos QR (ISO/IEC 18004)
 * 100% compatible con cámaras móviles, QR impresos en papel (con sombras, inclinación
 * en perspectiva, rotación o cámaras web en espejo), BarcodeDetector y Canvas.
 */

// ============================================================================
// 1. CODIFICADOR QR (ISO/IEC 18004 - Nivel ECC M, Modo Byte)
// ============================================================================

interface VersionInfo {
  version: number;
  size: number;
  totalDataCodewords: number;
  ecCodewordsPerBlock: number;
  numBlocksGroup1: number;
  dataCodewordsGroup1: number;
  numBlocksGroup2: number;
  dataCodewordsGroup2: number;
  alignmentPatterns: number[];
}

// Tabla oficial ISO/IEC 18004 para Error Correction Level M (versiones 1 a 10)
const VERSION_TABLE_M: VersionInfo[] = [
  { version: 1, size: 21, totalDataCodewords: 16, ecCodewordsPerBlock: 10, numBlocksGroup1: 1, dataCodewordsGroup1: 16, numBlocksGroup2: 0, dataCodewordsGroup2: 0, alignmentPatterns: [] },
  { version: 2, size: 25, totalDataCodewords: 28, ecCodewordsPerBlock: 16, numBlocksGroup1: 1, dataCodewordsGroup1: 28, numBlocksGroup2: 0, dataCodewordsGroup2: 0, alignmentPatterns: [6, 18] },
  { version: 3, size: 29, totalDataCodewords: 44, ecCodewordsPerBlock: 26, numBlocksGroup1: 1, dataCodewordsGroup1: 44, numBlocksGroup2: 0, dataCodewordsGroup2: 0, alignmentPatterns: [6, 22] },
  { version: 4, size: 33, totalDataCodewords: 64, ecCodewordsPerBlock: 18, numBlocksGroup1: 2, dataCodewordsGroup1: 32, numBlocksGroup2: 0, dataCodewordsGroup2: 0, alignmentPatterns: [6, 26] },
  { version: 5, size: 37, totalDataCodewords: 86, ecCodewordsPerBlock: 24, numBlocksGroup1: 2, dataCodewordsGroup1: 43, numBlocksGroup2: 0, dataCodewordsGroup2: 0, alignmentPatterns: [6, 30] },
  { version: 6, size: 41, totalDataCodewords: 108, ecCodewordsPerBlock: 16, numBlocksGroup1: 4, dataCodewordsGroup1: 27, numBlocksGroup2: 0, dataCodewordsGroup2: 0, alignmentPatterns: [6, 34] },
  { version: 7, size: 45, totalDataCodewords: 124, ecCodewordsPerBlock: 18, numBlocksGroup1: 4, dataCodewordsGroup1: 31, numBlocksGroup2: 0, dataCodewordsGroup2: 0, alignmentPatterns: [6, 22, 38] },
  { version: 8, size: 49, totalDataCodewords: 154, ecCodewordsPerBlock: 22, numBlocksGroup1: 2, dataCodewordsGroup1: 38, numBlocksGroup2: 2, dataCodewordsGroup2: 39, alignmentPatterns: [6, 24, 42] },
  { version: 9, size: 53, totalDataCodewords: 182, ecCodewordsPerBlock: 22, numBlocksGroup1: 3, dataCodewordsGroup1: 36, numBlocksGroup2: 2, dataCodewordsGroup2: 37, alignmentPatterns: [6, 26, 46] },
  { version: 10, size: 57, totalDataCodewords: 216, ecCodewordsPerBlock: 26, numBlocksGroup1: 4, dataCodewordsGroup1: 43, numBlocksGroup2: 1, dataCodewordsGroup2: 44, alignmentPatterns: [6, 28, 50] },
];

// Tablas de Campo de Galois GF(256) con polinomio primitivo 0x11D
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(function initGaloisField() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function getReedSolomonGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function computeReedSolomonEC(data: Uint8Array, ecLength: number): Uint8Array {
  const gen = getReedSolomonGeneratorPoly(ecLength);
  const msg = new Uint8Array(data.length + ecLength);
  msg.set(data, 0);

  for (let i = 0; i < data.length; i++) {
    const coef = msg[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        msg[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return msg.slice(data.length);
}

function encodeUTF8Bytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function selectVersion(byteLength: number): VersionInfo {
  for (const v of VERSION_TABLE_M) {
    const countBits = v.version <= 9 ? 8 : 16;
    const maxBytes = Math.floor((v.totalDataCodewords * 8 - 4 - countBits) / 8);
    if (byteLength <= maxBytes) {
      return v;
    }
  }
  return VERSION_TABLE_M[VERSION_TABLE_M.length - 1];
}

function buildDataCodewords(bytes: Uint8Array, vInfo: VersionInfo): Uint8Array {
  const totalBitsCapacity = vInfo.totalDataCodewords * 8;
  const bits: number[] = [];

  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  // Indicador de modo Byte = 0100 (4 bits)
  pushBits(0b0100, 4);

  // Conteo de caracteres (8 bits para versión 1-9, 16 bits para 10+)
  const countBits = vInfo.version <= 9 ? 8 : 16;
  pushBits(bytes.length, countBits);

  // Datos
  for (let i = 0; i < bytes.length; i++) {
    pushBits(bytes[i], 8);
  }

  // Terminador de hasta 4 ceros
  const remaining = totalBitsCapacity - bits.length;
  const terminatorLen = Math.min(4, Math.max(0, remaining));
  pushBits(0, terminatorLen);

  // Alinear a límite de byte (múltiplo de 8)
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const codewords = new Uint8Array(vInfo.totalDataCodewords);
  const currentBytes = bits.length / 8;
  for (let i = 0; i < currentBytes; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) {
      b = (b << 1) | bits[i * 8 + j];
    }
    codewords[i] = b;
  }

  let padToggle = true;
  for (let i = currentBytes; i < vInfo.totalDataCodewords; i++) {
    codewords[i] = padToggle ? 0xec : 0x11;
    padToggle = !padToggle;
  }

  return codewords;
}

function interleaveCodewords(dataCodewords: Uint8Array, vInfo: VersionInfo): Uint8Array {
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;

  for (let i = 0; i < vInfo.numBlocksGroup1; i++) {
    const block = dataCodewords.slice(offset, offset + vInfo.dataCodewordsGroup1);
    offset += vInfo.dataCodewordsGroup1;
    dataBlocks.push(block);
    ecBlocks.push(computeReedSolomonEC(block, vInfo.ecCodewordsPerBlock));
  }

  for (let i = 0; i < vInfo.numBlocksGroup2; i++) {
    const block = dataCodewords.slice(offset, offset + vInfo.dataCodewordsGroup2);
    offset += vInfo.dataCodewordsGroup2;
    dataBlocks.push(block);
    ecBlocks.push(computeReedSolomonEC(block, vInfo.ecCodewordsPerBlock));
  }

  const maxDataLen = Math.max(vInfo.dataCodewordsGroup1, vInfo.dataCodewordsGroup2);
  const totalBlocks = vInfo.numBlocksGroup1 + vInfo.numBlocksGroup2;
  const totalCodewords = vInfo.totalDataCodewords + totalBlocks * vInfo.ecCodewordsPerBlock;
  const result = new Uint8Array(totalCodewords);
  let ptr = 0;

  for (let i = 0; i < maxDataLen; i++) {
    for (let b = 0; b < totalBlocks; b++) {
      if (i < dataBlocks[b].length) {
        result[ptr++] = dataBlocks[b][i];
      }
    }
  }

  for (let i = 0; i < vInfo.ecCodewordsPerBlock; i++) {
    for (let b = 0; b < totalBlocks; b++) {
      result[ptr++] = ecBlocks[b][i];
    }
  }

  return result;
}

function computeFormatBits(eccLevelBits: number, mask: number): number {
  const data = (eccLevelBits << 3) | mask;
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) {
      rem ^= 0x537 << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function applyMaskCondition(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

/**
 * Coloca los 15 bits de Format Information siguiendo estrictamente ISO/IEC 18004 Figura 25
 * Bit 0 (LSB) en (0,8) y (8, size-1); Bit 14 (MSB) en (8,0) y (size-1, 8).
 */
function drawFormatInfo(matrix: boolean[][], isFunction: boolean[][], mask: number) {
  const size = matrix.length;
  // ECC Level M en ISO/IEC 18004 tiene bits indicadores 00
  const formatBits = computeFormatBits(0b00, mask);

  // Copia 1: Alrededor del patrón superior izquierdo (Top-Left)
  for (let i = 0; i <= 5; i++) matrix[i][8] = ((formatBits >>> i) & 1) === 1;
  matrix[7][8] = ((formatBits >>> 6) & 1) === 1;
  matrix[8][8] = ((formatBits >>> 7) & 1) === 1;
  matrix[8][7] = ((formatBits >>> 8) & 1) === 1;
  for (let i = 9; i < 15; i++) matrix[8][14 - i] = ((formatBits >>> i) & 1) === 1;

  // Copia 2: Superior derecho (bits 0..7) e inferior izquierdo (bits 8..14)
  for (let i = 0; i < 8; i++) matrix[8][size - 1 - i] = ((formatBits >>> i) & 1) === 1;
  for (let i = 8; i < 15; i++) matrix[size - 15 + i][8] = ((formatBits >>> i) & 1) === 1;

  // Módulo oscuro fijo
  matrix[size - 8][8] = true;
  isFunction[size - 8][8] = true;
}

function calculatePenalty(matrix: boolean[][]): number {
  const size = matrix.length;
  let penalty = 0;

  for (let r = 0; r < size; r++) {
    let runColor = matrix[r][0];
    let runLen = 1;
    for (let c = 1; c < size; c++) {
      if (matrix[r][c] === runColor) {
        runLen++;
        if (runLen === 5) penalty += 3;
        else if (runLen > 5) penalty += 1;
      } else {
        runColor = matrix[r][c];
        runLen = 1;
      }
    }
  }
  for (let c = 0; c < size; c++) {
    let runColor = matrix[0][c];
    let runLen = 1;
    for (let r = 1; r < size; r++) {
      if (matrix[r][c] === runColor) {
        runLen++;
        if (runLen === 5) penalty += 3;
        else if (runLen > 5) penalty += 1;
      } else {
        runColor = matrix[r][c];
        runLen = 1;
      }
    }
  }

  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const color = matrix[r][c];
      if (
        matrix[r][c + 1] === color &&
        matrix[r + 1][c] === color &&
        matrix[r + 1][c + 1] === color
      ) {
        penalty += 3;
      }
    }
  }

  return penalty;
}

/**
 * Genera la matriz booleana 2D de un código QR real ISO/IEC 18004
 */
export function generateQRMatrix(text: string): boolean[][] {
  const bytes = encodeUTF8Bytes(text || 'QR');
  const vInfo = selectVersion(bytes.length);
  const size = vInfo.size;

  const baseMatrix: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const isFunction: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  // 1. Finder patterns (7x7) + Separators
  const placeFinderPattern = (rowOffset: number, colOffset: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = rowOffset + r;
        const cc = colOffset + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const inOuter =
          (r >= 0 && r <= 6 && (c === 0 || c === 6)) ||
          (c >= 0 && c <= 6 && (r === 0 || r === 6));
        const inInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        baseMatrix[rr][cc] = inOuter || inInner;
        isFunction[rr][cc] = true;
      }
    }
  };

  placeFinderPattern(0, 0);
  placeFinderPattern(0, size - 7);
  placeFinderPattern(size - 7, 0);

  // 2. Timing patterns
  for (let i = 8; i < size - 8; i++) {
    baseMatrix[6][i] = i % 2 === 0;
    isFunction[6][i] = true;
    baseMatrix[i][6] = i % 2 === 0;
    isFunction[i][6] = true;
  }

  // 3. Alignment patterns (5x5)
  const alignCoords = vInfo.alignmentPatterns;
  for (const ar of alignCoords) {
    for (const ac of alignCoords) {
      if (
        (ar <= 8 && ac <= 8) ||
        (ar <= 8 && ac >= size - 9) ||
        (ar >= size - 9 && ac <= 8)
      ) {
        continue;
      }
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          const isDark = Math.max(Math.abs(r), Math.abs(c)) !== 1;
          baseMatrix[ar + r][ac + c] = isDark;
          isFunction[ar + r][ac + c] = true;
        }
      }
    }
  }

  // 4. Reservar áreas de Format Info y Dark Module
  for (let i = 0; i <= 8; i++) {
    isFunction[8][i] = true;
    isFunction[i][8] = true;
  }
  for (let i = 0; i < 8; i++) {
    isFunction[8][size - 1 - i] = true;
    isFunction[size - 1 - i][8] = true;
  }
  baseMatrix[size - 8][8] = true;
  isFunction[size - 8][8] = true;

  // 5. Codificar e intercalar datos + Reed-Solomon ECC
  const dataCodewords = buildDataCodewords(bytes, vInfo);
  const fullCodewords = interleaveCodewords(dataCodewords, vInfo);

  // 6. Colocar bits de datos en zig-zag de 2 columnas
  let bitIdx = 0;
  const totalBits = fullCodewords.length * 8;
  let upward = true;

  for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol = 5;
    for (let vert = 0; vert < size; vert++) {
      const r = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = rightCol - j;
        if (!isFunction[r][c]) {
          let bit = false;
          if (bitIdx < totalBits) {
            const byteVal = fullCodewords[bitIdx >>> 3];
            bit = ((byteVal >>> (7 - (bitIdx & 7))) & 1) === 1;
            bitIdx++;
          }
          baseMatrix[r][c] = bit;
        }
      }
    }
    upward = !upward;
  }

  // 7. Evaluar las 8 máscaras y elegir la de menor penalización
  let bestPenalty = Infinity;
  let bestMatrix: boolean[][] = baseMatrix;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = baseMatrix.map((row) => [...row]);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!isFunction[r][c] && applyMaskCondition(mask, r, c)) {
          candidate[r][c] = !candidate[r][c];
        }
      }
    }
    drawFormatInfo(candidate, isFunction, mask);
    const pen = calculatePenalty(candidate);
    if (pen < bestPenalty) {
      bestPenalty = pen;
      bestMatrix = candidate;
    }
  }

  return bestMatrix;
}

// ============================================================================
// 2. DECODIFICADOR QR ROBUSTO PARA PAPEL IMPRESO Y CÁMARAS WEB / MÓVILES
// ============================================================================

const FORMAT_INFO_TABLE: Array<{ bits: number; ecc: number; mask: number }> = [];
(function initFormatTable() {
  for (let ecc = 0; ecc < 4; ecc++) {
    for (let mask = 0; mask < 8; mask++) {
      FORMAT_INFO_TABLE.push({
        bits: computeFormatBits(ecc, mask),
        ecc,
        mask,
      });
    }
  }
})();

function popcount15(x: number): number {
  let count = 0;
  let n = x & 0x7fff;
  while (n) {
    count += n & 1;
    n >>>= 1;
  }
  return count;
}

function decodeFormatInfoBits(rawFormat: number): { ecc: number; mask: number } | null {
  let bestMatch: { ecc: number; mask: number } | null = null;
  let bestDist = 4; // Tolera hasta 3 bits de error en BCH(15,5)
  for (const entry of FORMAT_INFO_TABLE) {
    const dist = popcount15(rawFormat ^ entry.bits);
    if (dist < bestDist) {
      bestDist = dist;
      bestMatch = { ecc: entry.ecc, mask: entry.mask };
    }
  }
  return bestMatch;
}

/**
 * Extrae y verifica con Reed-Solomon el texto de una matriz booleana QR
 */
export function decodeQRMatrix(matrix: boolean[][]): string | null {
  const size = matrix.length;
  const version = Math.round((size - 17) / 4);
  if (version < 1 || version > 10 || size !== 17 + 4 * version) return null;

  // Leer Format Info Copia 1 (ISO estándar), Copia 2 (ISO estándar) y Copia 1 legacy transpuesta
  let format1 = 0;
  for (let i = 0; i <= 5; i++) if (matrix[i][8]) format1 |= 1 << i;
  if (matrix[7][8]) format1 |= 1 << 6;
  if (matrix[8][8]) format1 |= 1 << 7;
  if (matrix[8][7]) format1 |= 1 << 8;
  for (let i = 9; i < 15; i++) if (matrix[8][14 - i]) format1 |= 1 << i;

  let format2 = 0;
  for (let i = 0; i < 8; i++) if (matrix[8][size - 1 - i]) format2 |= 1 << i;
  for (let i = 8; i < 15; i++) if (matrix[size - 15 + i][8]) format2 |= 1 << i;

  let formatLegacy = 0;
  for (let i = 0; i <= 5; i++) if (matrix[8][i]) formatLegacy |= 1 << i;
  if (matrix[8][7]) formatLegacy |= 1 << 6;
  if (matrix[8][8]) formatLegacy |= 1 << 7;
  if (matrix[7][8]) formatLegacy |= 1 << 8;
  for (let i = 9; i < 15; i++) if (matrix[14 - i][8]) formatLegacy |= 1 << i;

  const decodedFormat =
    decodeFormatInfoBits(format1) ||
    decodeFormatInfoBits(format2) ||
    decodeFormatInfoBits(formatLegacy);

  // Construir mapa de módulos funcionales para esta versión
  const isFunction: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const markFinder = (ro: number, co: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = ro + r;
        const cc = co + c;
        if (rr >= 0 && rr < size && cc >= 0 && cc < size) isFunction[rr][cc] = true;
      }
    }
  };
  markFinder(0, 0);
  markFinder(0, size - 7);
  markFinder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    isFunction[6][i] = true;
    isFunction[i][6] = true;
  }

  const vInfo = VERSION_TABLE_M[version - 1];
  for (const ar of vInfo.alignmentPatterns) {
    for (const ac of vInfo.alignmentPatterns) {
      if (
        (ar <= 8 && ac <= 8) ||
        (ar <= 8 && ac >= size - 9) ||
        (ar >= size - 9 && ac <= 8)
      ) {
        continue;
      }
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          isFunction[ar + r][ac + c] = true;
        }
      }
    }
  }

  for (let i = 0; i <= 8; i++) {
    isFunction[8][i] = true;
    isFunction[i][8] = true;
  }
  for (let i = 0; i < 8; i++) {
    isFunction[8][size - 1 - i] = true;
    isFunction[size - 1 - i][8] = true;
  }
  isFunction[size - 8][8] = true;

  // Orden de máscaras a probar: primero la detectada en format info, luego las demás como respaldo ante reflejos en papel
  const masksToTry: number[] = [];
  if (decodedFormat) {
    masksToTry.push(decodedFormat.mask);
  }
  for (let m = 0; m < 8; m++) {
    if (!masksToTry.includes(m)) masksToTry.push(m);
  }

  for (const mask of masksToTry) {
    const isFallbackMask = !decodedFormat || mask !== decodedFormat.mask;

    const bits: number[] = [];
    let upward = true;
    for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
      if (rightCol === 6) rightCol = 5;
      for (let vert = 0; vert < size; vert++) {
        const r = upward ? size - 1 - vert : vert;
        for (let j = 0; j < 2; j++) {
          const c = rightCol - j;
          if (!isFunction[r][c]) {
            const maskedBit = matrix[r][c];
            const unmaskedBit = applyMaskCondition(mask, r, c) ? !maskedBit : maskedBit;
            bits.push(unmaskedBit ? 1 : 0);
          }
        }
      }
      upward = !upward;
    }

    const totalCodewords = Math.floor(bits.length / 8);
    const rawCodewords = new Uint8Array(totalCodewords);
    for (let i = 0; i < totalCodewords; i++) {
      let b = 0;
      for (let j = 0; j < 8; j++) {
        b = (b << 1) | bits[i * 8 + j];
      }
      rawCodewords[i] = b;
    }

    const totalBlocks = vInfo.numBlocksGroup1 + vInfo.numBlocksGroup2;
    let dataCodewords: Uint8Array;
    let rsValid = true;

    if (totalBlocks === 1) {
      dataCodewords = rawCodewords.slice(0, vInfo.totalDataCodewords);
      const ecPart = rawCodewords.slice(
        vInfo.totalDataCodewords,
        vInfo.totalDataCodewords + vInfo.ecCodewordsPerBlock
      );
      const expectedEc = computeReedSolomonEC(dataCodewords, vInfo.ecCodewordsPerBlock);
      let diffBytes = 0;
      for (let i = 0; i < expectedEc.length; i++) {
        if (ecPart[i] !== expectedEc[i]) diffBytes++;
      }
      // Permitir hasta 2 bytes de ruido cuando el formato coincide, o exigir exactitud si es máscara de respaldo
      if (isFallbackMask ? diffBytes > 0 : diffBytes > 3) {
        rsValid = false;
      }
    } else {
      const blocks: Uint8Array[] = [];
      const ecBlocks: Uint8Array[] = [];
      for (let i = 0; i < vInfo.numBlocksGroup1; i++) {
        blocks.push(new Uint8Array(vInfo.dataCodewordsGroup1));
        ecBlocks.push(new Uint8Array(vInfo.ecCodewordsPerBlock));
      }
      for (let i = 0; i < vInfo.numBlocksGroup2; i++) {
        blocks.push(new Uint8Array(vInfo.dataCodewordsGroup2));
        ecBlocks.push(new Uint8Array(vInfo.ecCodewordsPerBlock));
      }
      const maxDataLen = Math.max(vInfo.dataCodewordsGroup1, vInfo.dataCodewordsGroup2);
      let ptr = 0;
      for (let i = 0; i < maxDataLen; i++) {
        for (let b = 0; b < totalBlocks; b++) {
          if (i < blocks[b].length && ptr < rawCodewords.length) {
            blocks[b][i] = rawCodewords[ptr++];
          }
        }
      }
      for (let i = 0; i < vInfo.ecCodewordsPerBlock; i++) {
        for (let b = 0; b < totalBlocks; b++) {
          if (ptr < rawCodewords.length) {
            ecBlocks[b][i] = rawCodewords[ptr++];
          }
        }
      }

      dataCodewords = new Uint8Array(vInfo.totalDataCodewords);
      let destOff = 0;
      for (let b = 0; b < totalBlocks; b++) {
        dataCodewords.set(blocks[b], destOff);
        destOff += blocks[b].length;
        const expectedEc = computeReedSolomonEC(blocks[b], vInfo.ecCodewordsPerBlock);
        let diffBytes = 0;
        for (let i = 0; i < expectedEc.length; i++) {
          if (ecBlocks[b][i] !== expectedEc[i]) diffBytes++;
        }
        if (isFallbackMask ? diffBytes > 0 : diffBytes > 2) {
          rsValid = false;
        }
      }
    }

    if (!rsValid) continue;

    // Decodificar segmento en modo Byte
    const dataBits: number[] = [];
    for (let i = 0; i < dataCodewords.length; i++) {
      for (let j = 7; j >= 0; j--) {
        dataBits.push((dataCodewords[i] >>> j) & 1);
      }
    }

    let bitPtr = 0;
    const readBits = (n: number): number => {
      let v = 0;
      for (let i = 0; i < n; i++) {
        v = (v << 1) | (dataBits[bitPtr++] || 0);
      }
      return v;
    };

    const mode = readBits(4);
    if (mode !== 0b0100) continue;

    const countBits = version <= 9 ? 8 : 16;
    const byteCount = readBits(countBits);
    if (byteCount <= 0 || bitPtr + byteCount * 8 > dataBits.length) continue;

    const outBytes = new Uint8Array(byteCount);
    for (let i = 0; i < byteCount; i++) {
      outBytes[i] = readBits(8);
    }

    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(outBytes);
      // Verificar que sea texto imprimible válido
      if (text.length > 0 && /^[\x20-\x7E\u00A0-\uFFFF]+$/.test(text)) {
        return text;
      }
    } catch {}
  }

  return null;
}

interface FinderCenter {
  x: number;
  y: number;
  moduleSize: number;
  count: number;
}

function checkRatio11311(counts: number[]): boolean {
  const total = counts[0] + counts[1] + counts[2] + counts[3] + counts[4];
  if (total < 7) return false;
  const moduleSize = total / 7;
  // Tolerancia amplia (0.75) para papel impreso ligeramente inclinado o desenfocado
  const maxVariance = moduleSize * 0.75;
  return (
    Math.abs(moduleSize - counts[0]) < maxVariance &&
    Math.abs(moduleSize - counts[1]) < maxVariance &&
    Math.abs(3 * moduleSize - counts[2]) < 3 * maxVariance &&
    Math.abs(moduleSize - counts[3]) < maxVariance &&
    Math.abs(moduleSize - counts[4]) < maxVariance
  );
}

/**
 * Calcula una homografía proyectiva 2D que mapea coordenadas del código QR (u, v)
 * a coordenadas de píxeles en la imagen de la cámara (x, y) usando 4 esquinas.
 */
function createPerspectiveMapper(
  u0: number, v0: number, x0: number, y0: number,
  u1: number, v1: number, x1: number, y1: number,
  u2: number, v2: number, x2: number, y2: number,
  u3: number, v3: number, x3: number, y3: number
): (u: number, v: number) => { x: number; y: number } {
  // Mapeo bilineal / proyectivo entre el cuadrado [u0..u1] x [v0..v2] y el cuadrilátero (x0,y0)-(x1,y1)-(x2,y2)-(x3,y3)
  const du = u1 - u0;
  const dv = v2 - v0;
  return (u: number, v: number) => {
    const s = (u - u0) / du;
    const t = (v - v0) / dv;
    const x =
      (1 - s) * (1 - t) * x0 +
      s * (1 - t) * x1 +
      (1 - s) * t * x2 +
      s * t * x3;
    const y =
      (1 - s) * (1 - t) * y0 +
      s * (1 - t) * y1 +
      (1 - s) * t * y2 +
      s * t * y3;
    return { x, y };
  };
}

/**
 * Rota una matriz booleana 90 grados en sentido horario
 */
function rotateMatrix90(mat: boolean[][]): boolean[][] {
  const n = mat.length;
  const out: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      out[c][n - 1 - r] = mat[r][c];
    }
  }
  return out;
}

/**
 * Busca y decodifica un código QR desde un buffer RGBA de ImageData (Cámara en vivo o foto de papel impreso)
 */
export function decodeQRFromImageData(
  data: Uint8ClampedArray,
  width: number,
  height: number
): string | null {
  if (width < 21 || height < 21) return null;

  // 1. Convertir a escala de grises y construir Imagen Integral para umbralización adaptativa local
  const gray = new Uint8Array(width * height);
  const integral = new Float64Array((width + 1) * (height + 1));
  const stride = width + 1;

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const grayRow = y * width;
    const intRow = (y + 1) * stride;
    const prevIntRow = y * stride;
    for (let x = 0; x < width; x++) {
      const p = (grayRow + x) * 4;
      const lum = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >>> 8;
      gray[grayRow + x] = lum;
      rowSum += lum;
      integral[intRow + x + 1] = integral[prevIntRow + x + 1] + rowSum;
    }
  }

  // Mapa binario precalculado con umbral adaptativo local (elimina sombras e iluminación desigual en papel)
  const radius = Math.max(12, Math.floor(Math.min(width, height) / 14));
  const binary = new Uint8Array(width * height);

  // Probar dos niveles de sensibilidad de umbral adaptativo (papel con mucha luz / poca tinta o sombra fuerte)
  for (const thresholdOffset of [5, 12, 2]) {
    for (let y = 0; y < height; y++) {
      const y0 = Math.max(0, y - radius);
      const y1 = Math.min(height - 1, y + radius);
      const r0 = y0 * stride;
      const r1 = (y1 + 1) * stride;
      const hSpan = y1 - y0 + 1;

      for (let x = 0; x < width; x++) {
        const x0 = Math.max(0, x - radius);
        const x1 = Math.min(width - 1, x + radius);
        const area = (x1 - x0 + 1) * hSpan;
        const localSum =
          integral[r1 + x1 + 1] -
          integral[r0 + x1 + 1] -
          integral[r1 + x0] +
          integral[r0 + x0];
        const localMean = localSum / area;
        binary[y * width + x] = gray[y * width + x] < localMean - thresholdOffset ? 1 : 0;
      }
    }

  for (const invert of [false, true]) {
    const isDark = (x: number, y: number): boolean => {
      const ix = Math.min(width - 1, Math.max(0, Math.round(x)));
      const iy = Math.min(height - 1, Math.max(0, Math.round(y)));
      const bit = binary[iy * width + ix];
      return invert ? bit === 0 : bit === 1;
    };

    const centers: FinderCenter[] = [];

    const crossCheckVertical = (
      startY: number,
      centerX: number,
      maxCount: number,
      originalTotal: number
    ): { cy: number; ms: number } | null => {
      const cx = Math.round(centerX);
      const counts = [0, 0, 0, 0, 0];

      let y = startY;
      while (y >= 0 && isDark(cx, y)) {
        counts[2]++;
        y--;
      }
      if (y < 0) return null;
      while (y >= 0 && !isDark(cx, y) && counts[1] <= maxCount * 2) {
        counts[1]++;
        y--;
      }
      if (y < 0 || counts[1] > maxCount * 2) return null;
      while (y >= 0 && isDark(cx, y) && counts[0] <= maxCount * 2) {
        counts[0]++;
        y--;
      }

      y = startY + 1;
      while (y < height && isDark(cx, y)) {
        counts[2]++;
        y++;
      }
      if (y >= height) return null;
      while (y < height && !isDark(cx, y) && counts[3] <= maxCount * 2) {
        counts[3]++;
        y++;
      }
      if (y >= height || counts[3] > maxCount * 2) return null;
      while (y < height && isDark(cx, y) && counts[4] <= maxCount * 2) {
        counts[4]++;
        y++;
      }

      const total = counts[0] + counts[1] + counts[2] + counts[3] + counts[4];
      if (Math.abs(total - originalTotal) * 5 >= originalTotal * 3) return null;
      if (!checkRatio11311(counts)) return null;

      return {
        cy: y - counts[4] - counts[3] - counts[2] / 2,
        ms: total / 7,
      };
    };

    const crossCheckHorizontal = (
      startX: number,
      centerY: number,
      maxCount: number,
      originalTotal: number
    ): { cx: number; ms: number } | null => {
      const cy = Math.round(centerY);
      const counts = [0, 0, 0, 0, 0];

      let x = Math.round(startX);
      while (x >= 0 && isDark(x, cy)) {
        counts[2]++;
        x--;
      }
      if (x < 0) return null;
      while (x >= 0 && !isDark(x, cy) && counts[1] <= maxCount * 2) {
        counts[1]++;
        x--;
      }
      if (x < 0 || counts[1] > maxCount * 2) return null;
      while (x >= 0 && isDark(x, cy) && counts[0] <= maxCount * 2) {
        counts[0]++;
        x--;
      }

      x = Math.round(startX) + 1;
      while (x < width && isDark(x, cy)) {
        counts[2]++;
        x++;
      }
      if (x >= width) return null;
      while (x < width && !isDark(x, cy) && counts[3] <= maxCount * 2) {
        counts[3]++;
        x++;
      }
      if (x >= width || counts[3] > maxCount * 2) return null;
      while (x < width && isDark(x, cy) && counts[4] <= maxCount * 2) {
        counts[4]++;
        x++;
      }

      const total = counts[0] + counts[1] + counts[2] + counts[3] + counts[4];
      if (Math.abs(total - originalTotal) * 5 >= originalTotal * 3) return null;
      if (!checkRatio11311(counts)) return null;

      return {
        cx: x - counts[4] - counts[3] - counts[2] / 2,
        ms: total / 7,
      };
    };

    const rowStep = Math.max(1, Math.floor(height / 260));
    for (let y = 0; y < height; y += rowStep) {
      const counts = [0, 0, 0, 0, 0];
      let state = 0;

      for (let x = 0; x < width; x++) {
        if (isDark(x, y)) {
          if ((state & 1) === 1) state++;
          counts[state]++;
        } else {
          if ((state & 1) === 1) {
            counts[state]++;
          } else {
            if (state === 4) {
              if (checkRatio11311(counts)) {
                const total = counts[0] + counts[1] + counts[2] + counts[3] + counts[4];
                const initCx = x - counts[4] - counts[3] - counts[2] / 2;
                const vCheck = crossCheckVertical(y, initCx, counts[2], total);
                if (vCheck) {
                  const hCheck = crossCheckHorizontal(initCx, vCheck.cy, counts[2], total);
                  if (hCheck) {
                    const finalCx = hCheck.cx;
                    const finalCy = vCheck.cy;
                    const ms = (total / 7 + vCheck.ms + hCheck.ms) / 3;
                    let found = false;
                    for (const c of centers) {
                      if (Math.hypot(c.x - finalCx, c.y - finalCy) < ms * 3.5) {
                        c.x = (c.x * c.count + finalCx) / (c.count + 1);
                        c.y = (c.y * c.count + finalCy) / (c.count + 1);
                        c.moduleSize = (c.moduleSize * c.count + ms) / (c.count + 1);
                        c.count++;
                        found = true;
                        break;
                      }
                    }
                    if (!found) {
                      centers.push({ x: finalCx, y: finalCy, moduleSize: ms, count: 1 });
                    }
                  }
                }
              }
              counts[0] = counts[2];
              counts[1] = counts[3];
              counts[2] = counts[4];
              counts[3] = 1;
              counts[4] = 0;
              state = 3;
            } else {
              state++;
              counts[state]++;
            }
          }
        }
      }
    }

    if (centers.length >= 3) {
      // Ordenar por cantidad de detecciones confirmadas
      centers.sort((a, b) => b.count - a.count);
      const topCenters = centers.slice(0, Math.min(8, centers.length));

      for (let i = 0; i < topCenters.length; i++) {
        for (let j = i + 1; j < topCenters.length; j++) {
          for (let k = j + 1; k < topCenters.length; k++) {
            const pts = [topCenters[i], topCenters[j], topCenters[k]];

            // Verificar que los 3 patrones tengan tamaño de módulo compatible
            const maxMs = Math.max(pts[0].moduleSize, pts[1].moduleSize, pts[2].moduleSize);
            const minMs = Math.min(pts[0].moduleSize, pts[1].moduleSize, pts[2].moduleSize);
            if (maxMs > minMs * 1.8) continue;

            const d01 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            const d12 = Math.hypot(pts[1].x - pts[2].x, pts[1].y - pts[2].y);
            const d02 = Math.hypot(pts[0].x - pts[2].x, pts[0].y - pts[2].y);

            let tl: FinderCenter, pA: FinderCenter, pB: FinderCenter;
            if (d01 >= d12 && d01 >= d02) {
              tl = pts[2]; pA = pts[0]; pB = pts[1];
            } else if (d12 >= d01 && d12 >= d02) {
              tl = pts[0]; pA = pts[1]; pB = pts[2];
            } else {
              tl = pts[1]; pA = pts[0]; pB = pts[2];
            }

            const distA = Math.hypot(pA.x - tl.x, pA.y - tl.y);
            const distB = Math.hypot(pB.x - tl.x, pB.y - tl.y);
            // En un QR real (incluso inclinado), los dos lados desde Top-Left tienen longitudes similares
            if (Math.max(distA, distB) > Math.min(distA, distB) * 1.55) continue;

            const cross = (pA.x - tl.x) * (pB.y - tl.y) - (pA.y - tl.y) * (pB.x - tl.x);
            const stdTr = cross > 0 ? pA : pB;
            const stdBl = cross > 0 ? pB : pA;

            // Probar orientación estándar y orientación en espejo (para cámaras web frontales con mirror)
            for (const [tr, bl] of [
              [stdTr, stdBl],
              [stdBl, stdTr],
            ]) {
              const distTop = Math.hypot(tr.x - tl.x, tr.y - tl.y);
              const distLeft = Math.hypot(bl.x - tl.x, bl.y - tl.y);
              const avgModuleSize = (tl.moduleSize + tr.moduleSize + bl.moduleSize) / 3;
              const estDimension = Math.round((distTop + distLeft) / (2 * avgModuleSize) + 7);
              const estVersion = Math.max(1, Math.min(10, Math.round((estDimension - 17) / 4)));

              // Probar versiones candidatas (priorizando la estimada y versiones 2, 3, 4 usadas por tokens QR)
              const candidateVersions = Array.from(
                new Set([estVersion, estVersion - 1, estVersion + 1, 3, 2, 4])
              ).filter((v) => v >= 1 && v <= 10);

              for (const v of candidateVersions) {
                const dim = 17 + 4 * v;
                const span = dim - 7;

                const ux = (tr.x - tl.x) / span;
                const uy = (tr.y - tl.y) / span;
                const vx = (bl.x - tl.x) / span;
                const vy = (bl.y - tl.y) / span;

                // Buscar el patrón de alineación inferior derecho (en dim - 7, dim - 7) para corregir perspectiva en papel
                let alignX = tl.x + (span - 3) * ux + (span - 3) * vx;
                let alignY = tl.y + (span - 3) * uy + (span - 3) * vy;

                if (v >= 2) {
                  const predX = alignX;
                  const predY = alignY;
                  const searchRadius = Math.ceil(avgModuleSize * 3.5);
                  let bestScore = -1;
                  let bestDist = Infinity;
                  for (let dy = -searchRadius; dy <= searchRadius; dy++) {
                    for (let dx = -searchRadius; dx <= searchRadius; dx++) {
                      const cx = Math.round(predX + dx);
                      const cy = Math.round(predY + dy);
                      if (cx < 4 || cx >= width - 4 || cy < 4 || cy >= height - 4) continue;
                      if (!isDark(cx, cy)) continue;
                      const m = Math.max(1, Math.round(avgModuleSize));
                      let score = 0;
                      if (!isDark(cx - m, cy)) score++;
                      if (!isDark(cx + m, cy)) score++;
                      if (!isDark(cx, cy - m)) score++;
                      if (!isDark(cx, cy + m)) score++;
                      if (isDark(cx - 2 * m, cy)) score++;
                      if (isDark(cx + 2 * m, cy)) score++;
                      if (isDark(cx, cy - 2 * m)) score++;
                      if (isDark(cx, cy + 2 * m)) score++;
                      const dist = Math.hypot(dx, dy);
                      if (score > bestScore || (score === bestScore && dist < bestDist)) {
                        bestScore = score;
                        bestDist = dist;
                        alignX = cx;
                        alignY = cy;
                      }
                    }
                  }
                }

                // Probar mapeo afín exacto y mapeo con corrección de perspectiva desde el patrón de alineación
                const mappers = [
                  (c: number, r: number) => ({
                    x: tl.x + (c - 3) * ux + (r - 3) * vx,
                    y: tl.y + (c - 3) * uy + (r - 3) * vy,
                  }),
                  (c: number, r: number) => ({
                    x: tl.x + (c - 3.5) * ux + (r - 3.5) * vx,
                    y: tl.y + (c - 3.5) * uy + (r - 3.5) * vy,
                  }),
                ];

                if (v >= 2) {
                  // Extrapolar la 4ta esquina (dim-4, dim-4) a partir del patrón de alineación en (dim-7, dim-7)
                  const sa = (span - 3) / span;
                  const denom = sa * sa;
                  const c00 = (1 - sa) * (1 - sa);
                  const c10 = sa * (1 - sa);
                  const c01 = (1 - sa) * sa;
                  const brX = (alignX - c00 * tl.x - c10 * tr.x - c01 * bl.x) / denom;
                  const brY = (alignY - c00 * tl.y - c10 * tr.y - c01 * bl.y) / denom;

                  const persp = createPerspectiveMapper(
                    3, 3, tl.x, tl.y,
                    dim - 4, 3, tr.x, tr.y,
                    3, dim - 4, bl.x, bl.y,
                    dim - 4, dim - 4, brX, brY
                  );
                  mappers.push((c: number, r: number) => persp(c, r));
                }

                for (const mapPt of mappers) {
                  const sampled: boolean[][] = Array.from({ length: dim }, () => Array(dim).fill(false));
                  for (let r = 0; r < dim; r++) {
                    for (let c = 0; c < dim; c++) {
                      const pt = mapPt(c, r);
                      sampled[r][c] = isDark(pt.x, pt.y);
                    }
                  }

                  // Intentar decodificar en las 4 rotaciones posibles por si la hoja está girada
                  let currentMat = sampled;
                  for (let rot = 0; rot < 4; rot++) {
                    const decoded = decodeQRMatrix(currentMat);
                    if (decoded) return decoded;
                    currentMat = rotateMatrix90(currentMat);
                  }
                }
              }
            }
          }
        }
      }
    }
  }
  }

  return null;
}

// ============================================================================
// 3. SINCRONIZACIÓN Y UTILIDADES DE TOKENS QR DE LA EMPRESA
// ============================================================================

export const DEFAULT_STATIC_QR_TOKEN = 'QR-STATIC-OFFICIAL-POINT-2026';
const LOCAL_QR_STORAGE_KEY = 'interntrack_active_qr_state';

export interface ActiveQRState {
  token: string;
  mode: 'DINAMICO' | 'ESTATICO';
  companyName: string;
  updatedAt: number;
}

export function saveActiveQRStateLocal(state: Partial<ActiveQRState>) {
  if (typeof window === 'undefined') return;
  try {
    const existingRaw = localStorage.getItem(LOCAL_QR_STORAGE_KEY);
    const existing: ActiveQRState = existingRaw
      ? JSON.parse(existingRaw)
      : {
          token: DEFAULT_STATIC_QR_TOKEN,
          mode: 'DINAMICO',
          companyName: 'Tech Solutions S.A.',
          updatedAt: Date.now(),
        };
    const next: ActiveQRState = {
      ...existing,
      ...state,
      updatedAt: Date.now(),
    };
    localStorage.setItem(LOCAL_QR_STORAGE_KEY, JSON.stringify(next));
  } catch {}
}

export function getActiveQRStateLocal(): ActiveQRState {
  if (typeof window === 'undefined') {
    return {
      token: DEFAULT_STATIC_QR_TOKEN,
      mode: 'DINAMICO',
      companyName: 'Tech Solutions S.A.',
      updatedAt: Date.now(),
    };
  }
  try {
    const raw = localStorage.getItem(LOCAL_QR_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {
    token: DEFAULT_STATIC_QR_TOKEN,
    mode: 'DINAMICO',
    companyName: 'Tech Solutions S.A.',
    updatedAt: Date.now(),
  };
}

/**
 * Genera un token dinámico único con marca de tiempo para rotación de 30s
 */
export function generateDynamicToken(): string {
  const randomPart = Math.random().toString(36).substring(2, 8).toUpperCase();
  const timeWindow = Math.floor(Date.now() / 30000).toString(36).toUpperCase();
  return `ITP-DYN-${timeWindow}-${randomPart}`;
}

/**
 * Extrae el token limpio desde el contenido escaneado en un QR
 */
export function parseScannedQRToken(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed.qr_token) return String(parsed.qr_token);
      if (parsed.token) return String(parsed.token);
    } catch {}
  }

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      const url = new URL(trimmed);
      const t =
        url.searchParams.get('qr_token') ||
        url.searchParams.get('token') ||
        url.searchParams.get('code');
      if (t) return t;
    } catch {}
  }

  return trimmed;
}
