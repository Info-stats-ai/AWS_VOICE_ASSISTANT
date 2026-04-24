import { describe, it, expect, afterEach, beforeEach } from "vitest";
import {
  getCosmoRouterProxyHeaders,
  getCosmoRouterUrl,
  isCosmoRouterApiKeyConfigured,
  isCosmoRouterConfigured,
} from "./cosmoBridge";

describe("cosmoBridge", () => {
  let origUrl: string | undefined;
  let origKey: string | undefined;
  let origStyle: string | undefined;

  beforeEach(() => {
    origUrl = process.env.COSMO_ROUTER_URL;
    origKey = process.env.COSMO_ROUTER_API_KEY;
    origStyle = process.env.COSMO_ROUTER_AUTH_STYLE;
  });

  afterEach(() => {
    if (origUrl === undefined) delete process.env.COSMO_ROUTER_URL;
    else process.env.COSMO_ROUTER_URL = origUrl;
    if (origKey === undefined) delete process.env.COSMO_ROUTER_API_KEY;
    else process.env.COSMO_ROUTER_API_KEY = origKey;
    if (origStyle === undefined) delete process.env.COSMO_ROUTER_AUTH_STYLE;
    else process.env.COSMO_ROUTER_AUTH_STYLE = origStyle;
  });

  it("returns null and false when unset", () => {
    delete process.env.COSMO_ROUTER_URL;
    expect(getCosmoRouterUrl()).toBeNull();
    expect(isCosmoRouterConfigured()).toBe(false);
  });

  it("strips trailing slash and detects configured", () => {
    process.env.COSMO_ROUTER_URL = "https://router.example.com/gateway/";
    expect(getCosmoRouterUrl()).toBe("https://router.example.com/gateway");
    expect(isCosmoRouterConfigured()).toBe(true);
  });

  it("treats whitespace-only as unset", () => {
    process.env.COSMO_ROUTER_URL = "   ";
    expect(getCosmoRouterUrl()).toBeNull();
  });

  it("returns no proxy headers when API key unset", () => {
    delete process.env.COSMO_ROUTER_API_KEY;
    delete process.env.WUNDERGRAPH_API_KEY;
    delete process.env.COSMO_ROUTER_AUTH_STYLE;
    expect(getCosmoRouterProxyHeaders()).toEqual({});
    expect(isCosmoRouterApiKeyConfigured()).toBe(false);
  });

  it("sends Bearer by default when COSMO_ROUTER_API_KEY set", () => {
    delete process.env.COSMO_ROUTER_AUTH_STYLE;
    process.env.COSMO_ROUTER_API_KEY = "secret-token";
    expect(getCosmoRouterProxyHeaders()).toEqual({
      Authorization: "Bearer secret-token",
    });
    expect(isCosmoRouterApiKeyConfigured()).toBe(true);
  });

  it("supports WUNDERGRAPH_API_KEY alias", () => {
    delete process.env.COSMO_ROUTER_API_KEY;
    process.env.WUNDERGRAPH_API_KEY = "wg-key";
    expect(getCosmoRouterProxyHeaders()).toEqual({ Authorization: "Bearer wg-key" });
    expect(isCosmoRouterApiKeyConfigured()).toBe(true);
  });

  it("supports raw Authorization style", () => {
    process.env.COSMO_ROUTER_API_KEY = "rawvalue";
    process.env.COSMO_ROUTER_AUTH_STYLE = "raw";
    expect(getCosmoRouterProxyHeaders()).toEqual({ Authorization: "rawvalue" });
  });

  it("supports x-api-key style", () => {
    process.env.COSMO_ROUTER_API_KEY = "k";
    process.env.COSMO_ROUTER_AUTH_STYLE = "x-api-key";
    expect(getCosmoRouterProxyHeaders()).toEqual({ "X-API-Key": "k" });
  });
});
