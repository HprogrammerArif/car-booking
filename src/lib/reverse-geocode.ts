/** Point to address, through Mapbox (browser side). */

export type Pt = { lat: number; lng: number };
export type Place = { address: string; countryCode: string | null };
type Props = { name?: string; full_address?: string; place_formatted?: string; country_code?: string; context?: { country?: { country_code?: string } } };

/** The first feature from a Mapbox reverse lookup, or null when it found nothing. */
async function reverseLookup(endpoint: string, { lat, lng }: Pt, token: string): Promise<Place | null> {
  try {
    const url = new URL(endpoint);
    url.search = new URLSearchParams({ longitude: String(lng), latitude: String(lat), language: "en", access_token: token }).toString();
    const res = await fetch(url);
    if (!res.ok) return null;
    const body = (await res.json()) as { features?: { properties: Props }[] };
    const p = body.features?.[0]?.properties;
    if (!p) return null;
    const address = p.full_address ?? [p.name, p.place_formatted].filter(Boolean).join(", ");
    if (address.length < 3) return null;
    const code = p.context?.country?.country_code ?? p.country_code;
    return { address: address.slice(0, 300), countryCode: code ? code.toUpperCase() : null };
  } catch {
    return null;
  }
}

/**
 * The address and country at a point. Tries the same search the address box
 * uses, which knows streets and places; away from those it finds nothing, so
 * then the geocoder names the town, region or country instead.
 */
export async function placeAt(point: Pt, token: string): Promise<Place> {
  return (
    (await reverseLookup("https://api.mapbox.com/search/searchbox/v1/reverse", point, token)) ??
    (await reverseLookup("https://api.mapbox.com/search/geocode/v6/reverse", point, token)) ??
    { address: `Dropped pin near ${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`, countryCode: null }
  );
}
