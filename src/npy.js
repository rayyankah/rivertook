// Reads the .npy format that the satellite archive returns.
const TYPES = { '|u1': Uint8Array, '<u2': Uint16Array, '<i2': Int16Array, '<f4': Float32Array, '<f8': Float64Array };

export function readNpy(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] !== 0x93 || String.fromCharCode(...bytes.slice(1, 6)) !== 'NUMPY') throw new Error('Not a .npy file');
  const view = new DataView(buffer);
  const long = bytes[6] >= 2;
  const start = long ? 12 : 10;
  const size = long ? view.getUint32(8, true) : view.getUint16(8, true);
  const head = new TextDecoder('latin1').decode(bytes.slice(start, start + size));
  const type = /'descr':\s*'([^']+)'/.exec(head)?.[1];
  const shape = /'shape':\s*\(([^)]*)\)/.exec(head)[1].split(',').map(s => s.trim()).filter(Boolean).map(Number);
  if (!TYPES[type]) throw new Error(`Unknown number type ${type}`);
  if (/'fortran_order':\s*True/.test(head)) throw new Error('Column order is not supported');
  return { shape, data: new TYPES[type](buffer.slice(start + size)) };
}
