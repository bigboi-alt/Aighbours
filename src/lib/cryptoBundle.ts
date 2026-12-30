import { VeinAppState } from '../types/vein';

interface PortableBundle {
  format: 'vein-portable-v1';
  exportedAt: string;
  encrypted: boolean;
  salt?: string;
  iv?: string;
  ciphertext?: string;
  payload?: Partial<VeinAppState>;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(str: string): Uint8Array {
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations: 150000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function exportPortableBundle(
  state: VeinAppState,
  passphrase?: string,
): Promise<string> {
  const payload: Partial<VeinAppState> = {
    profile: state.profile,
    styles: state.styles,
    skills: state.skills,
    mcps: state.mcps,
    ai: state.ai,
  };

  if (!passphrase || !passphrase.trim()) {
    const bundle: PortableBundle = {
      format: 'vein-portable-v1',
      exportedAt: new Date().toISOString(),
      encrypted: false,
      payload,
    };
    return JSON.stringify(bundle, null, 2);
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const encryptedBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    plaintext,
  );

  const bundle: PortableBundle = {
    format: 'vein-portable-v1',
    exportedAt: new Date().toISOString(),
    encrypted: true,
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encryptedBuf)),
  };
  return JSON.stringify(bundle, null, 2);
}

export async function importPortableBundle(
  rawJson: string,
  passphrase?: string,
): Promise<Partial<VeinAppState>> {
  const parsed = JSON.parse(rawJson) as PortableBundle;
  if (parsed.format !== 'vein-portable-v1') {
    throw new Error('Unrecognized bundle format. Expected vein-portable-v1.');
  }

  if (!parsed.encrypted) {
    if (!parsed.payload) throw new Error('Bundle is missing payload.');
    return parsed.payload;
  }

  if (!passphrase || !passphrase.trim()) {
    throw new Error('PASS_REQUIRED');
  }
  if (!parsed.salt || !parsed.iv || !parsed.ciphertext) {
    throw new Error('Encrypted bundle is malformed.');
  }

  const salt = fromBase64(parsed.salt);
  const iv = fromBase64(parsed.iv);
  const ciphertext = fromBase64(parsed.ciphertext);
  const key = await deriveKey(passphrase, salt);
  try {
    const decryptedBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
      key,
      ciphertext.buffer as ArrayBuffer,
    );
    const json = new TextDecoder().decode(decryptedBuf);
    return JSON.parse(json) as Partial<VeinAppState>;
  } catch {
    throw new Error('Incorrect passphrase or corrupted bundle.');
  }
}
