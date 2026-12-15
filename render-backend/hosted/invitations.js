import { createHash, randomBytes } from "node:crypto";

export function invitationHash(value) {
  if (typeof value !== "string" || value.length > 128) return null;
  const code = value.trim();
  if (!/^[a-f0-9]{32}$/i.test(code)) return null;
  return createHash("sha256").update(code.toLowerCase()).digest("hex");
}

export function issueInvitation(db, now = Date.now()) {
  const code = randomBytes(16).toString("hex");
  const expiresAt = now + 24 * 60 * 60 * 1000;
  db.prepare("DELETE FROM invitations WHERE expires_at <= ?").run(now);
  db.prepare("INSERT INTO invitations (code_hash, expires_at) VALUES (?, ?)")
    .run(invitationHash(code), expiresAt);
  return { code, expiresAt };
}
