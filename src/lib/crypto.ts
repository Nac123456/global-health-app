import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const SECRET_KEY = Buffer.from(
  process.env.PII_ENCRYPTION_KEY || '12345678901234567890123456789012',
  'utf8'
);

export function encryptSensitiveId(plainText: string): { encrypted: string; hash: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, SECRET_KEY, iv);

  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  const hash = crypto.createHash('sha256').update(plainText).digest('hex');

  return {
    encrypted: `${iv.toString('hex')}:${authTag}:${encrypted}`,
    hash,
  };
}

export function decryptSensitiveId(cipherPayload: string): string {
  const [ivHex, authTagHex, encryptedHex] = cipherPayload.split(':');
  if (!ivHex || !authTagHex || !encryptedHex) {
    throw new Error('Invalid encrypted payload format');
  }

  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    SECRET_KEY,
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));

  let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}
