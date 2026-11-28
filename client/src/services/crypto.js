// Web Crypto API service for transaction signing and verification

/**
 * Generate an ECDSA P-256 key pair for transaction signing.
 * @returns {Promise<CryptoKeyPair>} The generated key pair.
 */
export async function generateKeyPair() {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'ECDSA',
      namedCurve: 'P-256',
    },
    true, // extractable
    ['sign', 'verify']
  );
  return keyPair;
}

/**
 * Sign transaction data with an ECDSA private key.
 * @param {CryptoKey} privateKey - The ECDSA private key.
 * @param {object} transactionData - The transaction data to sign.
 * @returns {Promise<string>} The signature as a base64 string.
 */
export async function signTransaction(privateKey, transactionData) {
  const encoder = new TextEncoder();
  const data = encoder.encode(JSON.stringify(transactionData));

  const signature = await crypto.subtle.sign(
    {
      name: 'ECDSA',
      hash: { name: 'SHA-256' },
    },
    privateKey,
    data
  );

  return bufferToBase64(signature);
}

/**
 * Verify an ECDSA signature.
 * @param {CryptoKey} publicKey - The ECDSA public key.
 * @param {string} signature - The signature as a base64 string.
 * @param {object} data - The original data that was signed.
 * @returns {Promise<boolean>} Whether the signature is valid.
 */
export async function verifySignature(publicKey, signature, data) {
  const encoder = new TextEncoder();
  const encodedData = encoder.encode(JSON.stringify(data));
  const signatureBuffer = base64ToBuffer(signature);

  const isValid = await crypto.subtle.verify(
    {
      name: 'ECDSA',
      hash: { name: 'SHA-256' },
    },
    publicKey,
    signatureBuffer,
    encodedData
  );

  return isValid;
}

/**
 * Hash data using SHA-256.
 * @param {string|object} data - The data to hash.
 * @returns {Promise<string>} The hash as a hex string.
 */
export async function hashData(data) {
  const encoder = new TextEncoder();
  const encoded = encoder.encode(typeof data === 'string' ? data : JSON.stringify(data));
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
  return bufferToHex(hashBuffer);
}

/**
 * Export a CryptoKey to JWK format for storage.
 * @param {CryptoKey} key - The key to export.
 * @returns {Promise<JsonWebKey>} The key in JWK format.
 */
export async function exportKey(key) {
  return crypto.subtle.exportKey('jwk', key);
}

/**
 * Import a JWK key for ECDSA operations.
 * @param {JsonWebKey} jwk - The key in JWK format.
 * @param {'sign'|'verify'} usage - Whether the key is for signing or verifying.
 * @returns {Promise<CryptoKey>} The imported CryptoKey.
 */
export async function importKey(jwk, usage) {
  const usages = usage === 'sign' ? ['sign'] : ['verify'];
  return crypto.subtle.importKey(
    'jwk',
    jwk,
    {
      name: 'ECDSA',
      namedCurve: 'P-256',
    },
    true,
    usages
  );
}

/**
 * Export a key pair to storable JWK format.
 * @param {CryptoKeyPair} keyPair
 * @returns {Promise<{ publicKey: JsonWebKey, privateKey: JsonWebKey }>}
 */
export async function exportKeyPair(keyPair) {
  const [publicKey, privateKey] = await Promise.all([
    exportKey(keyPair.publicKey),
    exportKey(keyPair.privateKey),
  ]);
  return { publicKey, privateKey };
}

/**
 * Import a key pair from stored JWK format.
 * @param {{ publicKey: JsonWebKey, privateKey: JsonWebKey }} stored
 * @returns {Promise<{ publicKey: CryptoKey, privateKey: CryptoKey }>}
 */
export async function importKeyPair(stored) {
  const [publicKey, privateKey] = await Promise.all([
    importKey(stored.publicKey, 'verify'),
    importKey(stored.privateKey, 'sign'),
  ]);
  return { publicKey, privateKey };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function bufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
}

function base64ToBuffer(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function bufferToHex(buffer) {
  const bytes = new Uint8Array(buffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
