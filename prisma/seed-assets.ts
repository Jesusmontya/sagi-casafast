import zlib from 'node:zlib';

/** PDF mínimo válido con una línea de texto (para documentos de demostración). */
export function pdfDemo(texto: string): Buffer {
  const t = texto.replace(/[()\\]/g, '');
  const stream = `BT /F1 16 Tf 60 760 Td (SAGI / CasaFast - Documento de demostracion) Tj 0 -28 Td /F1 12 Tf (${t}) Tj ET`;
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) out += `${String(off).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf: Buffer) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/**
 * Ilustración PNG generada (fachada estilizada) para las fotos de demostración.
 * `hue` 0–360 cambia el color; `variante` cambia la composición (fachada, sala, jardín, plano).
 */
export function pngDemo(hue: number, variante: 'fachada' | 'sala' | 'jardin' | 'plano' = 'fachada', w = 640, h = 420): Buffer {
  const hsl = (H: number, S: number, L: number) => {
    const a = S * Math.min(L, 1 - L);
    const f = (n: number) => { const k = (n + H / 30) % 12; return L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
  };
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      let c: number[];
      const horizon = h * 0.68;
      if (variante === 'plano') {
        const grid = x % 40 === 0 || y % 40 === 0;
        const wall = (Math.abs(x - 120) < 3 || Math.abs(x - 520) < 3 || Math.abs(y - 80) < 3 || Math.abs(y - 340) < 3 || (Math.abs(x - 330) < 3 && y > 80 && y < 260) || (Math.abs(y - 220) < 3 && x > 120 && x < 330)) && x >= 117 && x <= 523 && y >= 77 && y <= 343;
        c = wall ? [18, 52, 84] : grid ? [205, 220, 235] : [236, 242, 248];
      } else if (variante === 'sala') {
        const floor = y > h * 0.72;
        const sofa = y > h * 0.5 && y < h * 0.75 && x > w * 0.2 && x < w * 0.7;
        const windowR = x > w * 0.72 && x < w * 0.92 && y > h * 0.15 && y < h * 0.55;
        c = sofa ? hsl(hue, 0.35, 0.42) : windowR ? [200, 225, 245] : floor ? [170, 135, 100] : hsl(hue, 0.15, 0.9 - y / h / 6);
      } else if (variante === 'jardin') {
        const sky = y < horizon;
        const tree = Math.hypot(x - w * 0.3, y - h * 0.4) < 70 || Math.hypot(x - w * 0.7, y - h * 0.45) < 55;
        c = tree ? [46, 120, 70] : sky ? hsl(205, 0.6, 0.78 - y / h / 4) : [80 + (x % 7), 150, 80];
      } else {
        const sky = y < horizon;
        const house = x > w * 0.22 && x < w * 0.78 && y > h * 0.32 && y < horizon;
        const roof = y <= h * 0.32 && y > h * 0.12 && Math.abs(x - w / 2) < (y - h * 0.12) * 1.6 + 10;
        const door = x > w * 0.46 && x < w * 0.54 && y > h * 0.48 && y < horizon;
        const win = ((x > w * 0.28 && x < w * 0.4) || (x > w * 0.6 && x < w * 0.72)) && y > h * 0.4 && y < h * 0.54;
        c = door ? [90, 60, 40] : win ? [190, 220, 240] : house ? hsl(hue, 0.25, 0.82) : roof ? hsl(hue, 0.45, 0.35) : sky ? hsl(205, 0.55, 0.8 - y / h / 5) : [96, 140, 88];
      }
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}
