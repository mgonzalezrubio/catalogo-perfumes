/**
 * La llave de GitHub se guarda cifrada en este navegador (AES-GCM) con la contraseña del panel.
 * La contraseña no se guarda en ninguna parte y la llave descifrada solo vive en memoria.
 */
const NAME = `llave:${document.body.dataset.base}`;
const ROUNDS = 600_000;

interface Saved { salt: string; iv: string; data: string; owner: string; repo: string }

const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const decode = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function keyFrom(password: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export function saved(): Saved | null {
  try { return JSON.parse(localStorage.getItem(NAME) ?? 'null'); } catch { return null; }
}

export async function lock(token: string, password: string, owner: string, repo: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(password, salt), new TextEncoder().encode(token));
  localStorage.setItem(NAME, JSON.stringify({ salt: encode(salt), iv: encode(iv), data: encode(new Uint8Array(data)), owner, repo } satisfies Saved));
}

export async function unlock(password: string): Promise<string> {
  const box = saved();
  if (!box) throw new Error('Este navegador todavía no está conectado.');
  try {
    const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(box.iv) }, await keyFrom(password, decode(box.salt)), decode(box.data));
    return new TextDecoder().decode(data);
  } catch {
    throw new Error('Esa no es la contraseña.');
  }
}

export const forget = () => localStorage.removeItem(NAME);

export function weakness(password: string): string {
  if (password.length < 12) return 'Usa al menos 12 caracteres. Una frase de cuatro palabras funciona muy bien.';
  if (/^(.)\1*$/.test(password) || /^(1234|contrase|password|qwerty)/i.test(password)) return 'Esa contraseña es muy fácil de adivinar.';
  return '';
}
