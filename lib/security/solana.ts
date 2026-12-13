import { createPublicKey, randomBytes, verify } from 'node:crypto';

const BASE58_ALPHABET =
  '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const BASE58_MAP = new Map<string, number>(
  BASE58_ALPHABET.split('').map((char, index) => [char, index])
);

// DER SubjectPublicKeyInfo prefix for raw 32-byte Ed25519 public key (RFC 8410)
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

/**
 * Decodes a Base58 string into raw bytes. Throws on invalid characters.
 */
export function decodeBase58(input: string): Uint8Array {
  if (!input || typeof input !== 'string') {
    throw new Error('Base58 input must be a non-empty string');
  }

  let leadingZeros = 0;
  while (leadingZeros < input.length && input[leadingZeros] === '1') {
    leadingZeros += 1;
  }

  const size = Math.ceil((input.length * 733) / 1000) + 1;
  const bytes = new Uint8Array(size);

  for (let i = leadingZeros; i < input.length; i += 1) {
    const value = BASE58_MAP.get(input[i]);
    if (value === undefined) {
      throw new Error('Invalid Base58 character');
    }
    let carry = value;
    for (let j = size - 1; j >= 0; j -= 1) {
      carry += 58 * bytes[j];
      bytes[j] = carry % 256;
      carry = Math.floor(carry / 256);
    }
  }

  let firstNonZero = 0;
  while (firstNonZero < bytes.length && bytes[firstNonZero] === 0) {
    firstNonZero += 1;
  }

  const result = new Uint8Array(leadingZeros + (bytes.length - firstNonZero));
  result.fill(0, 0, leadingZeros);
  result.set(bytes.slice(firstNonZero), leadingZeros);
  return result;
}

export function encodeBase58(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';

  let leadingZeros = 0;
  while (leadingZeros < bytes.length && bytes[leadingZeros] === 0) {
    leadingZeros += 1;
  }

  const digits = [0];
  for (let i = leadingZeros; i < bytes.length; i += 1) {
    let carry = bytes[i];
    for (let j = 0; j < digits.length; j += 1) {
      carry += digits[j] << 8;
      digits[j] = carry % 58;
      carry = Math.floor(carry / 58);
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = Math.floor(carry / 58);
    }
  }

  let out = '1'.repeat(leadingZeros);
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    out += BASE58_ALPHABET[digits[i]];
  }
  return out;
}

export function isValidSolanaAddress(address: string): boolean {
  try {
    const decoded = decodeBase58(address.trim());
    return decoded.length === 32;
  } catch {
    return false;
  }
}

export function generateVerificationNonce(): string {
  return randomBytes(24).toString('hex');
}

export function buildWalletVerificationMessage(params: {
  domain: string;
  userId: string;
  address: string;
  nonce: string;
  issuedAt: string;
  expiresAt: string;
}): string {
  return [
    'PumpTek Wallet Ownership Verification',
    `Domain: ${params.domain}`,
    `Account ID: ${params.userId}`,
    `Solana Address: ${params.address}`,
    `Nonce: ${params.nonce}`,
    `Issued At: ${params.issuedAt}`,
    `Expires At: ${params.expiresAt}`,
    'Statement: Signing this message proves ownership of this public address on PumpTek. No funds or transactions are authorized.',
  ].join('\n');
}

function decodeSignatureBytes(signature: string): Uint8Array {
  const trimmed = signature.trim();
  // Support Base58 (64 bytes), Base64 (64 bytes), or Hex (128 hex chars)
  if (/^[0-9a-fA-F]{128}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  try {
    const b58 = decodeBase58(trimmed);
    if (b58.length === 64) return b58;
  } catch {
    // fallback to base64
  }
  const b64 = Buffer.from(trimmed, 'base64');
  if (b64.length === 64) return b64;
  throw new Error('Signature must decode to 64 Ed25519 bytes');
}

/**
 * Verifies an Ed25519 signed message against a Solana Base58 public key server-side.
 */
export function verifySolanaSignature(params: {
  address: string;
  message: string;
  signature: string;
}): boolean {
  try {
    const publicKeyBytes = decodeBase58(params.address.trim());
    if (publicKeyBytes.length !== 32) return false;

    const signatureBytes = decodeSignatureBytes(params.signature);
    if (signatureBytes.length !== 64) return false;

    const spkiDer = Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(publicKeyBytes)]);
    const keyObject = createPublicKey({
      key: spkiDer,
      format: 'der',
      type: 'spki',
    });

    return verify(
      null,
      Buffer.from(params.message, 'utf8'),
      keyObject,
      Buffer.from(signatureBytes)
    );
  } catch {
    return false;
  }
}
