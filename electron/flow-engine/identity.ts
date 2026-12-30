import crypto from 'node:crypto';
import selfsigned from 'selfsigned';

export interface Identity {
  id: string;
  name: string;
  /** PEM certificate and private key. */
  cert: string;
  key: string;
  /** SHA-256 hex of the DER certificate. */
  fp: string;
}

export function fingerprintOfDer(der: Buffer): string {
  return crypto.createHash('sha256').update(der).digest('hex');
}

export function fingerprintOfPem(pem: string): string {
  return fingerprintOfDer(new crypto.X509Certificate(pem).raw);
}

export async function createIdentity(name: string): Promise<Identity> {
  const id = crypto.randomUUID();
  const pems = await selfsigned.generate([{ name: 'commonName', value: `flow-${id}` }], {
    notAfterDate: new Date(Date.now() + 3650 * 86_400_000),
    keySize: 2048,
    algorithm: 'sha256'
  });
  return { id, name, cert: pems.cert, key: pems.private, fp: fingerprintOfPem(pems.cert) };
}

/** What the dialling computer sends in place of its nonce, until the other has sent its own. */
export const commitmentTo = (nonce: string) => crypto.createHash('sha256').update(nonce).digest('hex');

/** 6-digit short authentication string; see docs/design/flow-protocol.md. */
export function computeSas(fpA: string, fpB: string, nonceGuest: string, nonceHost: string): string {
  const fps = [fpA, fpB].sort().join('');
  const digest = crypto.createHash('sha256').update(fps + nonceGuest + nonceHost).digest();
  return String(digest.readUInt32BE(0) % 1_000_000).padStart(6, '0');
}
