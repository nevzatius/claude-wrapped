// Minimal ZIP reader (stored + deflate) using the built-in DecompressionStream.
// Enough for the claude.ai export; no third-party code, nothing leaves the device.

function u16(v, o) { return v.getUint16(o, true); }
function u32(v, o) { return v.getUint32(o, true); }

export function listZip(buffer) {
  const v = new DataView(buffer);
  let eocd = -1;
  for (let i = buffer.byteLength - 22; i >= Math.max(0, buffer.byteLength - 65557); i--) {
    if (u32(v, i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('not-a-zip');
  const count = u16(v, eocd + 10);
  let p = u32(v, eocd + 16);
  const entries = [];
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (u32(v, p) !== 0x02014b50) throw new Error('bad-zip');
    const method = u16(v, p + 10);
    const compSize = u32(v, p + 20);
    const nameLen = u16(v, p + 28);
    const extraLen = u16(v, p + 30);
    const commentLen = u16(v, p + 32);
    const localOffset = u32(v, p + 42);
    const name = dec.decode(new Uint8Array(buffer, p + 46, nameLen));
    entries.push({ name, method, compSize, localOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

export async function readZipEntry(buffer, entry) {
  const v = new DataView(buffer);
  const o = entry.localOffset;
  if (u32(v, o) !== 0x04034b50) throw new Error('bad-zip');
  const start = o + 30 + u16(v, o + 26) + u16(v, o + 28);
  const data = new Uint8Array(buffer, start, entry.compSize);
  if (entry.method === 0) return new TextDecoder().decode(data);
  if (entry.method !== 8) throw new Error('unsupported-zip-method');
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new TextDecoder().decode(await new Response(stream).arrayBuffer());
}

// Returns { 'conversations.json': text, 'projects.json': text } (whichever exist)
export async function readExportZip(buffer, wanted = ['conversations.json', 'projects.json']) {
  const out = {};
  for (const e of listZip(buffer)) {
    const base = e.name.split('/').pop();
    if (wanted.includes(base) && !out[base]) out[base] = await readZipEntry(buffer, e);
  }
  return out;
}
