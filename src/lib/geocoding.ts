export interface RisultatoIndirizzo {
    label: string;
    lat: number | null;
    lon: number | null;
    raw?: unknown;
  }
  
  async function fetchConTimeout(url: string, timeoutMs = 4000): Promise<Response | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
  
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
        },
      });
      if (!res.ok) return null;
      return res;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  
  export async function cercaIndirizziRoma(query: string): Promise<RisultatoIndirizzo[]> {
    const q = query.trim();
    if (q.length < 3) return [];
  
    const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&countrycodes=it&q=${encodeURIComponent(
      q.toLowerCase().includes('roma') ? q : `${q}, Roma`
    )}`;
  
    const resNom = await fetchConTimeout(nominatimUrl);
  
    if (resNom) {
      try {
        const items = await resNom.json();
        if (Array.isArray(items) && items.length > 0) {
          return items.map((item: any) => ({
            label: String(item.display_name || q),
            lat: item.lat != null ? Number(item.lat) : null,
            lon: item.lon != null ? Number(item.lon) : null,
            raw: item,
          }));
        }
      } catch {
        // Fallback locale
      }
    }
  
    return [
      {
        label: q,
        lat: null,
        lon: null,
      },
    ];
  }
  
  export async function cercaFeatureIndirizzi(query: string): Promise<any[]> {
    const risultati = await cercaIndirizziRoma(query);
    return risultati.map((r) => ({
      properties: {
        name: r.label,
        street: r.label,
        city: 'Roma',
      },
      geometry: {
        coordinates: r.lon != null && r.lat != null ? [r.lon, r.lat] : [12.4964, 41.9028],
      },
    }));
  }
  
  export default cercaIndirizziRoma;