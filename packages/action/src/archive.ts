import { crc32, InflateRaw, inflateRawSync } from 'node:zlib';
import { createHash } from 'node:crypto';

export const limit = 1024 * 1024;
export const digest = (bytes: Buffer | string) =>
  createHash('sha256').update(bytes).digest('hex');
export function requireCheck(value: unknown, code: string): asserts value {
  if (!value) throw new Error(code);
}

// Consume one ordinary ZIP member in memory. No filesystem extraction, extras,
// comments, ZIP64, multiple directories, prefixes or trailing data.
export function receiptBytes(zip: Buffer, expectedDigest: string) {
  const end = zip.length - 22;
  requireCheck(
    end >= 76 && zip.length <= limit + 1024 && digest(zip) === expectedDigest,
    'ARCHIVE_INTEGRITY',
  );
  const u16 = (p: number) => zip.readUInt16LE(p);
  const u32 = (p: number) => zip.readUInt32LE(p);
  const name = Buffer.from('receipt.json');
  requireCheck(
    u32(end) === 0x06054b50 &&
      u32(end + 4) === 0 &&
      u16(end + 8) === 1 &&
      u16(end + 10) === 1 &&
      u16(end + 20) === 0,
    'ARCHIVE_DIRECTORY',
  );
  const c = u32(end + 16);
  requireCheck(
    c >= 30 + name.length &&
      c + 46 + name.length === end &&
      u32(end + 12) === end - c &&
      u32(c) === 0x02014b50,
    'ARCHIVE_DIRECTORY',
  );
  const flags = u16(c + 8),
    method = u16(c + 10),
    crc = u32(c + 16),
    size = u32(c + 20),
    raw = u32(c + 24);
  const mode = u32(c + 38) >>> 16;
  requireCheck(
    !(flags & ~0x808) &&
      [0, 8].includes(method) &&
      raw > 0 &&
      raw <= limit &&
      size <= limit + 512 &&
      (!(mode & 0xf000) || (mode & 0xf000) === 0x8000) &&
      !(u32(c + 38) & 0x18) &&
      u16(c + 28) === name.length &&
      u32(c + 30) === 0 &&
      u16(c + 34) === 0 &&
      u32(c + 42) === 0 &&
      zip.subarray(c + 46, end).equals(name),
    'ARCHIVE_ENTRY',
  );
  const start = 30 + name.length;
  requireCheck(
    u32(0) === 0x04034b50 &&
      u16(6) === flags &&
      u16(8) === method &&
      u16(26) === name.length &&
      u16(28) === 0 &&
      zip.subarray(30, start).equals(name),
    'ARCHIVE_LOCAL',
  );
  const tail = start + size;
  if (flags & 8) {
    requireCheck(
      c === tail + 16 &&
        u32(tail) === 0x08074b50 &&
        u32(tail + 4) === crc &&
        u32(tail + 8) === size &&
        u32(tail + 12) === raw &&
        u32(14) === 0 &&
        u32(18) === 0 &&
        u32(22) === 0,
      'ARCHIVE_DESCRIPTOR',
    );
  } else
    requireCheck(
      c === tail && u32(14) === crc && u32(18) === size && u32(22) === raw,
      'ARCHIVE_SIZES',
    );
  const compressed = zip.subarray(start, tail);
  let bytes = compressed;
  if (method === 8) {
    // Raw inflate stops at the first stream. Check the input count as well as the output.
    const result: unknown = inflateRawSync(compressed, {
      info: true,
      maxOutputLength: raw,
    });
    requireCheck(
      result instanceof Object &&
        'engine' in result &&
        result.engine instanceof InflateRaw &&
        result.engine.bytesWritten === size &&
        'buffer' in result &&
        Buffer.isBuffer(result.buffer),
      'ARCHIVE_CONTENT',
    );
    bytes = result.buffer;
  }
  requireCheck(bytes.length === raw && crc32(bytes) === crc, 'ARCHIVE_CONTENT');
  return bytes;
}
