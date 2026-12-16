/**
 * Reglerna för vad webbläsaren får hämta och köra på sidan (Content-Security-Policy, docs/sakerhet.md).
 * Skript körs bara om de bär förfrågans slumpade engångsnyckel: ett skript som någon lyckas smyga in i
 * en text gör det inte. Nyckeln görs i src/proxy.ts, och Next sätter den själv på sina egna skript.
 */
export function cspFor(nonce: string, dev = false): string {
  return [
    "default-src 'self'",
    // 'strict-dynamic': det som ett godkänt skript hämtar får köras. I utveckling behöver React eval.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // Stilmallar ska bära nyckeln. Stil direkt på ett element behövs för kundens färger (docs/utseende.md).
    dev ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`,
    ...(dev ? [] : ["style-src-attr 'unsafe-inline'"]),
    // Bilder: appens egna, förhandsvisningen av ett foto i mobilen (blob:) och små inbäddade bilder (data:).
    "img-src 'self' blob: data:",
    "font-src 'self'",
    // Anrop: appen själv, och uppladdningen av filer som går direkt till Vercels fillagring (docs/dokument.md).
    "connect-src 'self' https://vercel.com https://*.blob.vercel-storage.com",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}
