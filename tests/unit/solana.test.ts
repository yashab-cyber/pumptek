import { generateKeyPairSync, sign } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  buildWalletVerificationMessage,
  decodeBase58,
  encodeBase58,
  generateVerificationNonce,
  isValidSolanaAddress,
  verifySolanaSignature,
} from '@/lib/security/solana';

describe('Solana Base58 & Ed25519 Verification', () => {
  it('encodes and decodes 32-byte public keys accurately', () => {
    const { publicKey } = generateKeyPairSync('ed25519');
    const spki = publicKey.export({ format: 'der', type: 'spki' });
    const rawPubKey = spki.subarray(spki.length - 32);

    const address = encodeBase58(rawPubKey);
    expect(isValidSolanaAddress(address)).toBe(true);
    expect(Buffer.from(decodeBase58(address))).toEqual(rawPubKey);
  });

  it('rejects invalid Base58 addresses and wrong-length keys', () => {
    expect(isValidSolanaAddress('')).toBe(false);
    expect(isValidSolanaAddress('0OIl_invalid_chars')).toBe(false);
    expect(isValidSolanaAddress(encodeBase58(new Uint8Array(16)))).toBe(false);
  });

  it('verifies a genuine Ed25519 signed challenge and rejects tampered messages or wrong keys', () => {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    const spki = publicKey.export({ format: 'der', type: 'spki' });
    const rawPubKey = spki.subarray(spki.length - 32);
    const address = encodeBase58(rawPubKey);

    const nonce = generateVerificationNonce();
    expect(nonce.length).toBe(48);

    const message = buildWalletVerificationMessage({
      domain: 'pumptek.local',
      userId: '11111111-1111-4111-8111-111111111111',
      address,
      nonce,
      issuedAt: '2026-12-14T00:00:00.000Z',
      expiresAt: '2026-12-14T00:05:00.000Z',
    });

    const sigBytes = sign(null, Buffer.from(message, 'utf8'), privateKey);
    const sigBase58 = encodeBase58(sigBytes);
    const sigBase64 = sigBytes.toString('base64');

    expect(
      verifySolanaSignature({ address, message, signature: sigBase58 })
    ).toBe(true);
    expect(
      verifySolanaSignature({ address, message, signature: sigBase64 })
    ).toBe(true);

    // Tampered message fails
    expect(
      verifySolanaSignature({
        address,
        message: message + '\nExtra',
        signature: sigBase58,
      })
    ).toBe(false);

    // Wrong key fails
    const otherKey = generateKeyPairSync('ed25519').publicKey;
    const otherSpki = otherKey.export({ format: 'der', type: 'spki' });
    const otherAddress = encodeBase58(otherSpki.subarray(otherSpki.length - 32));
    expect(
      verifySolanaSignature({
        address: otherAddress,
        message,
        signature: sigBase58,
      })
    ).toBe(false);
  });
});
