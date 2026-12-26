import { createHmac } from "node:crypto";

export function verifyDocumentOwnerToken(jobId: string, token: string | null) {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;
  const secret = process.env.SARVAM_API_KEY?.trim() || "skillsathi-document-session";
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  if (signature !== expected) return false;
  try {
    const decoded = Buffer.from(payload, "base64url").toString();
    return decoded.startsWith(`${jobId}.`);
  } catch {
    return false;
  }
}
