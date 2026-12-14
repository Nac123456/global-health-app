import crypto from 'crypto';

const MASTER_SECRET = (process.env.PII_ENCRYPTION_KEY || 'GLIFE_KONG_YASINEE_MASTER_KEY_32B!').padEnd(32, '0').slice(0, 32);

export function encryptForVault(plainText: string): string {
  try {
    if (!plainText || plainText.startsWith('VAULT_V1:')) return plainText;
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(MASTER_SECRET, 'utf8'), iv);
    const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `VAULT_V1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
  } catch {
    return plainText;
  }
}

export function decryptAtRest(cipherPayload: string | null | undefined): string {
  if (!cipherPayload) return '';
  if (!cipherPayload.startsWith('VAULT_V1:')) return cipherPayload;
  try {
    const parts = cipherPayload.split(':');
    if (parts.length !== 4) return cipherPayload;
    const iv = Buffer.from(parts[1], 'hex');
    const tag = Buffer.from(parts[2], 'hex');
    const encrypted = Buffer.from(parts[3], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(MASTER_SECRET, 'utf8'), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
  } catch {
    return '[ข้อมูลถูกเข้ารหัสลับ]';
  }
}

export function decryptFromVault(cipherPayload: string, ownerPasscode?: string): string | null {
  const resolvedPasscode = String(ownerPasscode || process.env.GLIFE_VAULT_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || 'glife-vault-default-key');
  const validPass = (process.env.GLIFE_OWNER_PASSCODE || 'KONG-YASINEE-2026').trim();
  if (resolvedPasscode.trim() !== validPass) return null;
  return decryptAtRest(cipherPayload);
}

export function detectIntrusionThreat(inputText: string): { isThreat: boolean; reason: string } {
  const suspiciousPatterns = [
    /(\bunion\b.*\bselect\b|\bdrop\s+table\b|\bdelete\s+from\b|--\s|;\s*shutdown)/i,
    /(<script\b|javascript:|onerror=|onload=)/i,
    /(\.\.\/|\.\.\\|\/etc\/passwd|cmd\.exe|powershell\.exe)/i,
  ];
  for (const regex of suspiciousPatterns) {
    if (regex.test(inputText)) {
      return { isThreat: true, reason: `ตรวจพบรูปแบบการโจมตีระบบ (${regex.source})` };
    }
  }
  return { isThreat: false, reason: 'SAFE' };
}
