// G8+ Bluetooth OTA over Web Bluetooth: a port of tools/g8ota.py `_flash` (protocol: claude-re/OTA_PROTOCOL.md).
// Pure logic + a transport interface, so the same code runs in the browser and in Node (web/selftest.mjs).

export const RESPONSE_TIMEOUT_MS = 3000;
export const MAX_SAME_BLOCK = 5;
export const WRITE_SLICE = 20;
export const MAX_SIZE = 0xFFFFFF;
// Bytes 4..15 of every G8+ Bluetooth ota.bin we have (34 builds + stock 2.20). The MFi image differs here.
export const BT_SIGNATURE = '7a7408f0a6bf8d31c0584e9c';
export const BT_SIZE = 393908;
export const KNOWN = { '8e5d2d0c49eecbc9': 'official stock 2.20' };  // sha256 prefix of ota.bin

export const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');

export function crc16xmodem(data) {
  let crc = 0;
  for (const byte of data) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
  }
  return crc;
}

export function frame(cmd, payload = new Uint8Array(0)) {
  if (cmd < 0 || cmd > 0xFF || payload.length > 252) throw new Error('command or payload is outside the frame format');
  const out = new Uint8Array(payload.length + 3);
  out.set([payload.length + 3, cmd, 0]);
  out.set(payload, 3);
  return out;
}

export function startPayload(data) {
  if (data.length > MAX_SIZE) throw new Error('firmware exceeds the 24-bit size limit');
  const c = crc16xmodem(data), n = data.length;
  return Uint8Array.of(c >> 8, c & 0xFF, (n >> 16) & 0xFF, (n >> 8) & 0xFF, n & 0xFF);
}

const be32 = (d, i) => ((d[i] << 24) >>> 0) + (d[i + 1] << 16) + (d[i + 2] << 8) + d[i + 3];

export function parseNotification(d) {
  if (d.length < 3) throw new Error('response is shorter than its command header');
  const cmd = d[1];
  if (cmd === 0x50 || cmd === 0x53) return { cmd, status: d[2] };
  if (cmd === 0x51) {
    if (d.length < 5) throw new Error('0x51 response is too short for block size');
    return { cmd, status: d[2], blockSize: (d[3] << 8) | d[4] };
  }
  if (cmd === 0x52) {
    if (d.length < 8) throw new Error('0x52 response is too short for next offset');
    return { cmd, status: d[3], nextOffset: be32(d, 4) };
  }
  throw new Error('unexpected response command 0x' + cmd.toString(16).padStart(2, '0'));
}

export function blockIndex(nextOffset, blockSize) {
  if (nextOffset < 0 || blockSize <= 0) throw new Error('invalid next offset or block size');
  return Math.floor((nextOffset + blockSize - 1) / blockSize);
}

// ---------- zip (only what the official zips need: one entry ota.bin, stored or deflate) ----------
const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
export function crc32(data) {
  let c = 0xFFFFFFFF;
  for (const b of data) c = CRC32_TABLE[(c ^ b) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

async function inflateRaw(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function unzipOtaBin(zip) {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  let eocd = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 22 - 0xFFFF); i--) if (v.getUint32(i, true) === 0x06054b50 && i + 22 + v.getUint16(i + 20, true) === zip.length) { eocd = i; break; }
  if (eocd < 0) throw new Error('not a zip file (no end-of-directory record)');
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  for (let e = 0; e < count; e++) {
    if (p + 46 > zip.length || v.getUint32(p, true) !== 0x02014b50) throw new Error('broken zip central directory');
    const flags = v.getUint16(p + 8, true), method = v.getUint16(p + 10, true), crc = v.getUint32(p + 16, true);
    const csize = v.getUint32(p + 20, true), usize = v.getUint32(p + 24, true);
    const nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(zip.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + xlen + clen;
    if (name.split('/').pop() !== 'ota.bin') continue;  // like g8tui.py: Path(name).name
    if (flags & 1) throw new Error('ota.bin is encrypted in the zip');
    if (usize > MAX_SIZE) throw new Error('ota.bin exceeds 0xFFFFFF bytes');
    if (local + 30 > zip.length || v.getUint32(local, true) !== 0x04034b50) throw new Error('broken zip local header');
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const raw = zip.subarray(start, start + csize);
    if (raw.length !== csize) throw new Error('zip is truncated');
    let data;
    if (method === 0) data = raw.slice();
    else if (method === 8) data = await inflateRaw(raw);
    else throw new Error('unsupported zip compression method ' + method);
    if (data.length !== usize) throw new Error('ota.bin size does not match the zip directory');
    if (crc32(data) !== crc) throw new Error('ota.bin CRC-32 does not match the zip (damaged file)');
    return data;
  }
  throw new Error('zip does not contain ota.bin');
}

// name: file name; bytes: file contents. Returns ota.bin bytes (same rules as g8ota.py load_firmware).
export async function loadFirmware(name, bytes) {
  const isZip = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4B && bytes[2] === 3 && bytes[3] === 4;
  let data;
  if (isZip) data = await unzipOtaBin(bytes);
  else if (name.toLowerCase().endsWith('.bin')) data = bytes;
  else throw new Error('input must be a zip containing ota.bin or a .bin file');
  if (!data.length) throw new Error('firmware file is empty');
  if (data.length > MAX_SIZE) throw new Error('firmware exceeds 0xFFFFFF bytes');
  return data;
}

// Checks beyond g8ota.py: refuse anything that is not a G8+ Bluetooth image (e.g. an MFi zip).
export function checkImage(name, data) {
  const problems = [], notes = [];
  if (/\bmfi\b/i.test(name)) problems.push('file name says MFi: this page is only for the G8+ Bluetooth');
  if (data.length < 16 || hex(data.subarray(4, 16)) !== BT_SIGNATURE)
    problems.push('bytes 4-15 do not match the G8+ Bluetooth firmware header (wrong controller or not a firmware image)');
  if (data.length !== BT_SIZE) problems.push(`size ${data.length} B is not a G8+ Bluetooth image (${BT_SIZE} B)`);
  return { problems, notes };
}

export async function sha256hex(data) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', data)));
}

// ---------- the transfer ----------
// transport: { writeControl(u8), writeData(u8), nextNotification(timeoutMs) -> u8 | null, ... }
// Writes are awaited one at a time (like the app: next write after the previous one's callback).
// hooks: { log(s), progress(done, total), sleep(ms), delayMs, shouldAbort() }
export async function flash(transport, data, hooks = {}) {
  const log = hooks.log || (() => {});
  const sleep = hooks.sleep || (ms => new Promise(r => setTimeout(r, ms)));
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const check = () => { if (hooks.shouldAbort && hooks.shouldAbort()) throw new Error('cancelled by the user'); };

  async function response(expected) {
    const deadline = now() + RESPONSE_TIMEOUT_MS;
    for (;;) {
      const raw = await transport.nextNotification(Math.max(deadline - now(), 0));  // queued ones come back at once
      if (!raw) {
        if (now() >= deadline) throw new Error(`timed out waiting for 0x${expected.toString(16)} response`);
        continue;
      }
      if (raw.length >= 2 && raw[1] === expected) {
        const parsed = parseNotification(raw);
        if (parsed.status !== 0) throw new Error(`controller returned status ${parsed.status} for 0x${expected.toString(16)}`);
        return parsed;
      }
      log('ignored notification: ' + hex(raw));
    }
  }
  const command = (cmd, payload) => transport.writeControl(frame(cmd, payload));

  check();  // last safe point: nothing has been sent to the controller yet
  await command(0x50, startPayload(data));
  await response(0x50);
  await command(0x51);
  const blockSize = (await response(0x51)).blockSize;
  if (blockSize === 0) throw new Error('controller reported a zero block size');
  const blocks = Math.ceil(data.length / blockSize);
  log(`Block size ${blockSize}, ${blocks} blocks`);
  let index = 0, lastIndex = -1, same = 0, acked = 0, writes = 0;
  const t0 = now();
  try {
  while (index < blocks) {
    check();
    same = index === lastIndex ? same + 1 : 0;
    if (same > MAX_SAME_BLOCK) throw new Error(`controller asked for block ${index} more than ${MAX_SAME_BLOCK} times`);
    if (same) log(`controller asked for block ${index} again`);
    lastIndex = index;
    const piece = data.subarray(index * blockSize, (index + 1) * blockSize);
    for (let off = 0; off < piece.length; off += WRITE_SLICE) {
      await transport.writeData(piece.slice(off, off + WRITE_SLICE));
      writes++;
      if (hooks.delayMs) await sleep(hooks.delayMs);
    }
    const ack = await response(0x52);
    acked = ack.nextOffset;
    if (acked > data.length || (acked % blockSize && acked !== data.length))
      throw new Error(`controller acked offset ${acked}, not a block boundary or the end (${data.length} B)`);
    index = blockIndex(ack.nextOffset, blockSize);
    if (index % 100 === 0 && index !== lastIndex) log(`acked ${acked} B (block ${index}/${blocks}), ${((now() - t0) / 1000).toFixed(1)} s`);
    if (hooks.progress) hooks.progress(Math.min(ack.nextOffset, data.length), data.length);
  }
  } catch (e) {
    // DOMException.message (Web Bluetooth errors) is read-only: wrap instead of editing it.
    const msg = (e && e.message) || String(e);
    throw new Error(`${msg} [at block ${index}/${blocks}, last ack ${acked} B, ${writes} data writes, ${((now() - t0) / 1000).toFixed(1)} s into data]`, { cause: e });
  }
  if (acked !== data.length) throw new Error(`transfer ended at ${acked} B of ${data.length} B; not committing`);
  // A cancel that arrives now is ignored on purpose: the whole image is sent, so committing (0x53, which the
  // controller CRC-checks) is safer than leaving it half in update mode.
  if (hooks.shouldAbort && hooks.shouldAbort()) log('Cancel came after the last block: finishing the update instead.');
  await sleep(100);
  await command(0x53);
  await response(0x53);
}

// ---------- simulated controller (dry run in the page, and web/selftest.mjs) ----------
// Mirrors tools/webflash_check.py FakeController: block size 400, asks for block 3 once more the first time.
export function fakeTransport({ blockSize = 400, resendBlock = 3, onWrite = null } = {}) {
  const queue = [], waiters = [];
  let expected = null, received = [], got = 0, resent = false;
  const notify = bytes => { const w = waiters.shift(); if (w) w(bytes); else queue.push(bytes); };
  const t = {
    image: null,
    async writeControl(v) {
      if (onWrite) onWrite('C', v);
      const cmd = v[1];
      if (cmd === 0x50) { expected = { crc: (v[3] << 8) | v[4], len: (v[5] << 16) | (v[6] << 8) | v[7] }; notify(Uint8Array.of(3, 0x50, 0)); }
      else if (cmd === 0x51) notify(Uint8Array.of(5, 0x51, 0, blockSize >> 8, blockSize & 0xFF));
      else if (cmd === 0x53) {
        const img = new Uint8Array(got); let o = 0; for (const r of received) { img.set(r, o); o += r.length; }
        t.image = img;
        const ok = expected && img.length === expected.len && crc16xmodem(img) === expected.crc;
        notify(Uint8Array.of(3, 0x53, ok ? 0 : 1));
      }
    },
    async writeData(v) {
      if (onWrite) onWrite('D', v);
      received.push(v.slice()); got += v.length;
      const blockStart = Math.floor((got - 1) / blockSize) * blockSize;
      if (got % blockSize === 0 || got === expected.len) {
        const idx = blockStart / blockSize;
        if (idx === resendBlock && !resent) {  // drop this block and ask for it again
          resent = true;
          let drop = got - blockStart;
          while (drop > 0) { const r = received.pop(); got -= r.length; drop -= r.length; }
          notify(Uint8Array.of(8, 0x52, 0, 0, ...be32bytes(blockStart)));
        } else notify(Uint8Array.of(8, 0x52, 0, 0, ...be32bytes(got)));
      }
    },
    nextNotification(timeoutMs) {
      if (queue.length) return Promise.resolve(queue.shift());
      return new Promise(resolve => {
        const w = v => { clearTimeout(timer); resolve(v); };
        const timer = setTimeout(() => { const i = waiters.indexOf(w); if (i >= 0) waiters.splice(i, 1); resolve(null); }, timeoutMs);
        waiters.push(w);
      });
    },
  };
  return t;
}
const be32bytes = n => [(n >>> 24) & 0xFF, (n >>> 16) & 0xFF, (n >>> 8) & 0xFF, n & 0xFF];
