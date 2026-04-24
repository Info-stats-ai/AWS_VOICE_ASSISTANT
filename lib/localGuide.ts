/**
 * Local retail & nearby places — OpenStreetMap Nominatim (free, no API key).
 * Must send a valid User-Agent per OSM policy: set NOMINATIM_USER_AGENT in .env
 */

import type { LocalPlace } from "./types";

const DEFAULT_UA =
  "DealDive/1.0 (https://github.com/Info-stats-ai/AWS_VOICE_ASSISTANT; contact: live.onkar@gmail.com)";

export type NominatimResult = {
  place_id: string;
  lat: string;
  lon: string;
  type?: string;
  class?: string;
  name?: string;
  display_name: string;
};

function userAgent(): string {
  return process.env.NOMINATIM_USER_AGENT?.trim() || DEFAULT_UA;
}

/** Extract a short search phrase from free-form voice text */
export function buildPlaceQuery(
  transcript: string,
  lat?: number,
  lon?: number,
): string {
  const t = transcript
    .replace(/\b(find|show|list|get|me|the|a|an|for|where|is|are|can i)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (lat != null && lon != null && /\b(near me|around me|close to me|nearby me)\b/i.test(transcript)) {
    // Let Nominatim interpret category + world location via bounded search from API layer
    return t || "cafe";
  }
  return t || "cafe";
}

export function parseNominatimToPlaces(rows: NominatimResult[]): LocalPlace[] {
  return rows.map((r) => {
    const label = (r.name || r.display_name.split(",")[0] || "Place").trim();
    return {
      id: r.place_id,
      name: label,
      address: r.display_name,
      category: r.type && r.class ? `${r.class}/${r.type}` : r.class ?? "place",
      lat: parseFloat(r.lat),
      lon: parseFloat(r.lon),
      mapUrl: `https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lon}#map=16/${r.lat}/${r.lon}`,
    };
  });
}

/**
 * Nominatim search. If lat/lon provided, uses viewbox to bias "near you".
 * https://nominatim.org/release-docs/latest/api/Search/
 */
export async function searchPlaces(
  q: string,
  opts: { lat?: number; lon?: number },
): Promise<{ places: LocalPlace[]; requestUrl: string; backend: "nominatim" | "mock" }> {
  const limit = 8;
  if (!q.trim()) {
    return { places: mockPlaces("empty query"), requestUrl: "", backend: "mock" };
  }

  try {
    const base =
      "https://nominatim.openstreetmap.org/search?format=json&addressdetails=1";
    let url: string;
    if (opts.lat != null && opts.lon != null) {
      const d = 0.06;
      const minLat = opts.lat - d;
      const maxLat = opts.lat + d;
      const minLon = opts.lon - d;
      const maxLon = opts.lon + d;
      // viewbox: min_lon, max_lat, max_lon, min_lat
      const viewbox = `${minLon},${maxLat},${maxLon},${minLat}`;
      url = `${base}&q=${encodeURIComponent(q)}&limit=${limit}&viewbox=${viewbox}&bounded=1`;
    } else {
      url = `${base}&q=${encodeURIComponent(q)}&limit=${limit}`;
    }

    const res = await fetch(url, {
      headers: { "User-Agent": userAgent() },
      next: { revalidate: 0 },
    });
    if (!res.ok) {
      return {
        places: mockPlaces(q),
        requestUrl: url,
        backend: "mock",
      };
    }
    const data = (await res.json()) as NominatimResult[];
    if (!Array.isArray(data) || data.length === 0) {
      return { places: mockPlaces(q), requestUrl: url, backend: "mock" };
    }
    return {
      places: parseNominatimToPlaces(data).slice(0, limit),
      requestUrl: url,
      backend: "nominatim",
    };
  } catch {
    return { places: mockPlaces(q), requestUrl: "", backend: "mock" };
  }
}

function mockPlaces(seed: string): LocalPlace[] {
  const s = seed.slice(0, 20);
  return [
    {
      id: "mock-1",
      name: "City Market (demo)",
      address: `1 Main St (mock result for “${s}”)`,
      category: "shop/supermarket",
      lat: 37.78,
      lon: -122.4,
      mapUrl: "https://www.openstreetmap.org/#map=15/37.78/-122.40",
    },
    {
      id: "mock-2",
      name: "Neighborhood Cafe (demo)",
      address: `42 Oak Ave — demo data when offline / rate-limited`,
      category: "amenity/cafe",
      lat: 37.77,
      lon: -122.42,
      mapUrl: "https://www.openstreetmap.org/#map=15/37.77/-122.42",
    },
    {
      id: "mock-3",
      name: "Fuel & Go (demo)",
      address: `Highway 1 — add NOMINATIM_USER_AGENT for live OSM`,
      category: "amenity/fuel",
      lat: 37.76,
      lon: -122.41,
      mapUrl: "https://www.openstreetmap.org/#map=15/37.76/-122.41",
    },
  ];
}
