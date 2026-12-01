import fs from 'node:fs';
import path from 'node:path';

// Standard IEEE 802.3 CRC-32 lookup table so this works across all Node 20+ versions
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

async function computeFileCrc32AndSize(
  filePath: string
): Promise<{ crc32: number; size: number }> {
  return new Promise((resolve, reject) => {
    let crc = 0xffffffff;
    let size = 0;
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk: Buffer | string) => {
      const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
      size += buf.length;
      for (let i = 0; i < buf.length; i++) {
        crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
      }
    });
    stream.on('end', () => resolve({ crc32: (crc ^ 0xffffffff) >>> 0, size }));
    stream.on('error', reject);
  });
}

function toDosTimeAndDate(date: Date): { dosTime: number; dosDate: number } {
  const seconds = Math.floor(date.getSeconds() / 2);
  const minutes = date.getMinutes();
  const hours = date.getHours();
  const day = date.getDate();
  const month = date.getMonth() + 1;
  const year = Math.max(1980, date.getFullYear()) - 1980;
  return {
    dosTime: (hours << 11) | (minutes << 5) | seconds,
    dosDate: (year << 9) | (month << 5) | day,
  };
}

/**
 * Streams a collection of already-compressed media files into a valid ZIP archive
 * using STORE (method 0) so large media files bundle instantly with constant memory.
 */
export async function createZipArchiveFromFiles(
  filePaths: string[],
  outputZipPath: string
): Promise<void> {
  const out = fs.createWriteStream(outputZipPath);

  const writeChunk = (buf: Buffer): Promise<void> =>
    new Promise((resolve, reject) => {
      if (out.write(buf)) {
        resolve();
      } else {
        out.once('drain', resolve);
        out.once('error', reject);
      }
    });

  const centralHeaders: Buffer[] = [];
  let offset = 0;
  const usedNames = new Set<string>();
  const { dosTime, dosDate } = toDosTimeAndDate(new Date());

  try {
    for (const filePath of filePaths) {
      let baseName = path.basename(filePath);
      if (usedNames.has(baseName)) {
        const ext = path.extname(baseName);
        const stem = path.basename(baseName, ext);
        let counter = 2;
        while (usedNames.has(`${stem} (${counter})${ext}`)) {
          counter++;
        }
        baseName = `${stem} (${counter})${ext}`;
      }
      usedNames.add(baseName);

      const nameBuf = Buffer.from(baseName, 'utf8');
      const { crc32, size } = await computeFileCrc32AndSize(filePath);

      // Local file header (30 bytes + filename)
      const localHeader = Buffer.alloc(30);
      localHeader.writeUInt32LE(0x04034b50, 0); // signature
      localHeader.writeUInt16LE(20, 4); // version needed
      localHeader.writeUInt16LE(0x0800, 6); // UTF-8 flag
      localHeader.writeUInt16LE(0, 8); // compression method: STORE
      localHeader.writeUInt16LE(dosTime, 10);
      localHeader.writeUInt16LE(dosDate, 12);
      localHeader.writeUInt32LE(crc32, 14);
      localHeader.writeUInt32LE(size, 18);
      localHeader.writeUInt32LE(size, 22);
      localHeader.writeUInt16LE(nameBuf.length, 26);
      localHeader.writeUInt16LE(0, 28); // extra length

      await writeChunk(localHeader);
      await writeChunk(nameBuf);

      // Stream file contents directly into output archive
      await new Promise<void>((resolve, reject) => {
        const readStream = fs.createReadStream(filePath);
        readStream.on('data', (chunk: Buffer | string) => {
          const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
          if (!out.write(buf)) {
            readStream.pause();
            out.once('drain', () => readStream.resume());
          }
        });
        readStream.on('end', resolve);
        readStream.on('error', reject);
      });

      // Central directory header (46 bytes + filename)
      const central = Buffer.alloc(46 + nameBuf.length);
      central.writeUInt32LE(0x02014b50, 0);
      central.writeUInt16LE(20, 4); // version made by
      central.writeUInt16LE(20, 6); // version needed
      central.writeUInt16LE(0x0800, 8); // UTF-8 flag
      central.writeUInt16LE(0, 10); // STORE
      central.writeUInt16LE(dosTime, 12);
      central.writeUInt16LE(dosDate, 14);
      central.writeUInt32LE(crc32, 16);
      central.writeUInt32LE(size, 20);
      central.writeUInt32LE(size, 24);
      central.writeUInt16LE(nameBuf.length, 28);
      central.writeUInt16LE(0, 30);
      central.writeUInt16LE(0, 32);
      central.writeUInt16LE(0, 34);
      central.writeUInt16LE(0, 36);
      central.writeUInt32LE(0, 38);
      central.writeUInt32LE(offset, 42);
      nameBuf.copy(central, 46);
      centralHeaders.push(central);

      offset += 30 + nameBuf.length + size;
    }

    const centralDirOffset = offset;
    let centralDirSize = 0;
    for (const h of centralHeaders) {
      await writeChunk(h);
      centralDirSize += h.length;
    }

    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(0, 4);
    eocd.writeUInt16LE(0, 6);
    eocd.writeUInt16LE(centralHeaders.length, 8);
    eocd.writeUInt16LE(centralHeaders.length, 10);
    eocd.writeUInt32LE(centralDirSize, 12);
    eocd.writeUInt32LE(centralDirOffset, 16);
    eocd.writeUInt16LE(0, 20);
    await writeChunk(eocd);

    await new Promise<void>((resolve, reject) => {
      out.end(() => resolve());
      out.on('error', reject);
    });
  } catch (err) {
    out.destroy();
    throw err;
  }
}
