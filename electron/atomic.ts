/** Atomic file writes so a crash or power loss mid-write cannot leave truncated JSON or exports. */
import fs from 'node:fs';
import path from 'node:path';

export function writeFileAtomic(file: string, content: string | Uint8Array, mode?: number): void {
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const temp = path.join(dir, `.${path.basename(file)}.${process.pid}.${Date.now()}.tmp`);
  let fd: number | undefined;
  try {
    fd = fs.openSync(temp, 'w', mode);
    const data = typeof content === 'string' ? Buffer.from(content, 'utf8') : content;
    let offset = 0;
    while (offset < data.byteLength) {
      offset += fs.writeSync(fd, data, offset, data.byteLength - offset);
    }
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;
    fs.renameSync(temp, file);
  } catch (err) {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch { /* ignore close error */ }
    }
    try { fs.unlinkSync(temp); } catch { /* temp may not exist */ }
    throw err;
  }
}

export type JsonRead =
  | { status: 'ok'; value: unknown }
  | { status: 'missing' }
  /** Moved to `movedTo`, so that nothing is written over what was there. */
  | { status: 'corrupt'; movedTo: string }
  | { status: 'unreadable'; error: string };

/** Reads a JSON file. One that cannot be understood, or that `valid` refuses, is moved aside. */
export function readJsonFile(file: string, valid: (value: unknown) => boolean = () => true): JsonRead {
  let text: string;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (e) {
    const error = e as NodeJS.ErrnoException;
    return error.code === 'ENOENT' ? { status: 'missing' } : { status: 'unreadable', error: error.message };
  }
  try {
    const value: unknown = JSON.parse(text);
    if (valid(value)) return { status: 'ok', value };
  } catch { /* moved aside below */ }
  const movedTo = `${file}.corrupt-${Date.now()}`;
  try {
    fs.renameSync(file, movedTo);
  } catch (e) {
    return { status: 'unreadable', error: (e as Error).message };
  }
  return { status: 'corrupt', movedTo };
}
