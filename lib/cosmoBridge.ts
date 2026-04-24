/**
 * Optional external Cosmo / WunderGraph-style router. When COSMO_ROUTER_URL is set,
 * app/api/supergraph forwards the raw POST body to that URL and returns the response.
 * See README "Gateway bridge".
 *
 * Optional auth (never sent to the browser — server-only env):
 * - `COSMO_ROUTER_API_KEY` or `WUNDERGRAPH_API_KEY`: sent on the outbound proxy request.
 * - `COSMO_ROUTER_AUTH_STYLE`: `bearer` (default), `raw` (`Authorization: <key>`), or `x-api-key`.
 */
export function getCosmoRouterUrl(): string | null {
  const u = process.env.COSMO_ROUTER_URL?.trim();
  if (!u) return null;
  return u.replace(/\/$/, "");
}

export function isCosmoRouterConfigured(): boolean {
  return getCosmoRouterUrl() != null;
}

function cosmoRouterApiKeyRaw(): string | undefined {
  const k =
    process.env.COSMO_ROUTER_API_KEY?.trim() ||
    process.env.WUNDERGRAPH_API_KEY?.trim();
  return k || undefined;
}

/** True when an API key is configured for the Cosmo proxy (not the key value). */
export function isCosmoRouterApiKeyConfigured(): boolean {
  return Boolean(cosmoRouterApiKeyRaw());
}

/**
 * Headers to attach when POSTing to COSMO_ROUTER_URL. Empty if no key is set.
 * Style is controlled by COSMO_ROUTER_AUTH_STYLE.
 */
export function getCosmoRouterProxyHeaders(): Record<string, string> {
  const key = cosmoRouterApiKeyRaw();
  if (!key) return {};

  const style = (process.env.COSMO_ROUTER_AUTH_STYLE ?? "bearer").trim().toLowerCase();
  if (style === "raw") {
    return { Authorization: key };
  }
  if (style === "x-api-key") {
    return { "X-API-Key": key };
  }
  return { Authorization: `Bearer ${key}` };
}
