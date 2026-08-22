const crypto = require('crypto');

/**
 * Field-level encryption for sensitive values stored in MongoDB (currently:
 * User.access_token / User.refresh_token). AES-256-GCM gives us both
 * confidentiality and tamper detection (the auth tag fails to verify if the
 * ciphertext was altered), which a plain AES-CBC scheme would not.
 *
 * ENCRYPTION_KEY must be a 64-char hex string (32 raw bytes). Generate one
 * with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
 *
 * Encrypted values are stored as "iv:authTag:ciphertext" (all hex), so the
 * field stays a plain String in the schema — no shape change needed.
 */

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96-bit IV is the recommended size for GCM

function getKey() {
  const hex = process.env.ENCRYPTION_KEY;
  if (!hex || hex.length !== 64) {
    throw new Error(
      'ENCRYPTION_KEY must be set to a 64-character hex string (32 bytes). ' +
        'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
    );
  }
  return Buffer.from(hex, 'hex');
}

/**
 * Encrypts a UTF-8 string. Returns null unchanged (so callers can freely
 * pass through null/undefined token fields without extra branching).
 */
function encrypt(plainText) {
  if (plainText === null || plainText === undefined) return null;

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);

  const ciphertext = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${iv.toString('hex')}:${authTag.toString('hex')}:${ciphertext.toString('hex')}`;
}

/**
 * Decrypts a value produced by encrypt(). Returns null for null/undefined
 * input. Throws if the value is malformed or has been tampered with (auth
 * tag mismatch) — callers should let this bubble up as a 500, since it
 * means either data corruption or the wrong ENCRYPTION_KEY is configured.
 */
function decrypt(storedValue) {
  if (storedValue === null || storedValue === undefined) return null;

  const parts = String(storedValue).split(':');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted value (expected "iv:authTag:ciphertext").');
  }
  const [ivHex, authTagHex, ciphertextHex] = parts;

  const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));

  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(ciphertextHex, 'hex')),
    decipher.final(),
  ]);

  return plaintext.toString('utf8');
}

module.exports = { encrypt, decrypt };
