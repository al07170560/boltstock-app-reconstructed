// Hash y verificación de PIN con PBKDF2-SHA256 (Web Crypto, sin dependencias).
const ITERACIONES = 120_000;
const LARGO_MIN = 4;
const LARGO_MAX = 8;

function aBase64(bytes: Uint8Array): string {
  let binario = '';
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario);
}

function desdeBase64(valor: string): Uint8Array {
  return Uint8Array.from(atob(valor), (c) => c.charCodeAt(0));
}

export function pinValido(pin: unknown): pin is string {
  return typeof pin === 'string' && /^\d+$/.test(pin)
    && pin.length >= LARGO_MIN && pin.length <= LARGO_MAX;
}

async function derivar(pin: string, sal: Uint8Array, iteraciones: number): Promise<Uint8Array> {
  const clave = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: sal, iterations: iteraciones, hash: 'SHA-256' },
    clave,
    256,
  );
  return new Uint8Array(bits);
}

export async function hashPin(pin: string): Promise<string> {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const derivado = await derivar(pin, sal, ITERACIONES);
  return `pbkdf2$${ITERACIONES}$${aBase64(sal)}$${aBase64(derivado)}`;
}

export async function verificarPin(pin: string, almacenado: string): Promise<boolean> {
  const partes = almacenado.split('$');
  if (partes.length !== 4 || partes[0] !== 'pbkdf2') return false;
  const iteraciones = Number(partes[1]);
  if (!Number.isInteger(iteraciones) || iteraciones < 10_000) return false;
  const sal = desdeBase64(partes[2]);
  const esperado = desdeBase64(partes[3]);
  const obtenido = await derivar(pin, sal, iteraciones);
  if (obtenido.length !== esperado.length) return false;
  let diferencia = 0;
  for (let i = 0; i < esperado.length; i += 1) diferencia |= obtenido[i] ^ esperado[i];
  return diferencia === 0;
}
