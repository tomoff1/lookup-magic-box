/** Clés API LookupDB : seule l'empreinte SHA-256 est stockée. */
export async function hashApiKey(key: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}
export function generateApiKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return "ldb_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
export function isWellFormedKey(key: string | null): key is string {
  return !!key && /^ldb_[0-9a-f]{48}$/.test(key);
}
