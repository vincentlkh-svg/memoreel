import type { GpsCoords } from '../types';

interface PlaceEntry {
  name: string;
  lat: number;
  lng: number;
  radiusKm: number;
}

/**
 * 100% offline local gazetteer covering Hong Kong districts/landmarks and
 * popular travel destinations across Asia, Europe, Oceania, and North America.
 */
const OFFLINE_PLACES: PlaceEntry[] = [
  // Hong Kong — fine-grained districts & landmarks
  { name: '香港・中環', lat: 22.2819, lng: 114.1583, radiusKm: 1.6 },
  { name: '香港・太平山頂', lat: 22.2711, lng: 114.1499, radiusKm: 1.3 },
  { name: '香港・上環', lat: 22.2865, lng: 114.1502, radiusKm: 1.3 },
  { name: '香港・銅鑼灣', lat: 22.2801, lng: 114.1849, radiusKm: 1.6 },
  { name: '香港・灣仔', lat: 22.2778, lng: 114.1728, radiusKm: 1.5 },
  { name: '香港・尖沙咀', lat: 22.2974, lng: 114.1722, radiusKm: 1.8 },
  { name: '香港・西九龍', lat: 22.3016, lng: 114.1578, radiusKm: 1.6 },
  { name: '香港・旺角', lat: 22.3193, lng: 114.1694, radiusKm: 1.8 },
  { name: '香港・深水埗', lat: 22.3307, lng: 114.1622, radiusKm: 1.8 },
  { name: '香港・啟德／九龍城', lat: 22.3232, lng: 114.1984, radiusKm: 2.5 },
  { name: '香港・觀塘', lat: 22.3121, lng: 114.2259, radiusKm: 2.5 },
  { name: '香港・赤柱', lat: 22.2187, lng: 114.2121, radiusKm: 2.6 },
  { name: '香港・淺水灣', lat: 22.2364, lng: 114.1972, radiusKm: 2.0 },
  { name: '香港・石澳', lat: 22.2305, lng: 114.2521, radiusKm: 2.8 },
  { name: '香港・香港仔／南區', lat: 22.2478, lng: 114.1558, radiusKm: 3.0 },
  { name: '香港・西貢', lat: 22.3814, lng: 114.2705, radiusKm: 6.0 },
  { name: '香港・清水灣', lat: 22.2886, lng: 114.2889, radiusKm: 3.5 },
  { name: '香港・沙田', lat: 22.3814, lng: 114.1886, radiusKm: 4.5 },
  { name: '香港・大埔', lat: 22.4508, lng: 114.1642, radiusKm: 5.0 },
  { name: '香港・荃灣', lat: 22.3707, lng: 114.1141, radiusKm: 3.8 },
  { name: '香港・屯門', lat: 22.3908, lng: 113.9725, radiusKm: 5.5 },
  { name: '香港・元朗', lat: 22.4445, lng: 114.0222, radiusKm: 6.0 },
  { name: '香港・東涌／大嶼山', lat: 22.2892, lng: 113.9412, radiusKm: 8.5 },
  { name: '香港・香港迪士尼', lat: 22.313, lng: 114.0413, radiusKm: 2.2 },
  { name: '香港・長洲', lat: 22.2089, lng: 114.0292, radiusKm: 2.6 },
  { name: '香港・南丫島', lat: 22.2121, lng: 114.1173, radiusKm: 3.2 },
  { name: '香港', lat: 22.3193, lng: 114.1694, radiusKm: 28 },

  // Macau & Greater Bay Area
  { name: '澳門', lat: 22.1987, lng: 113.5439, radiusKm: 12 },
  { name: '深圳', lat: 22.5431, lng: 114.0579, radiusKm: 30 },
  { name: '廣州', lat: 23.1291, lng: 113.2644, radiusKm: 35 },
  { name: '珠海', lat: 22.2707, lng: 113.5767, radiusKm: 25 },

  // Japan
  { name: '日本・東京', lat: 35.6762, lng: 139.6503, radiusKm: 32 },
  { name: '日本・橫濱', lat: 35.4437, lng: 139.638, radiusKm: 18 },
  { name: '日本・鎌倉', lat: 35.3192, lng: 139.5467, radiusKm: 12 },
  { name: '日本・河口湖／富士山', lat: 35.4982, lng: 138.7686, radiusKm: 25 },
  { name: '日本・箱根', lat: 35.2324, lng: 139.1069, radiusKm: 15 },
  { name: '日本・京都', lat: 35.0116, lng: 135.7681, radiusKm: 22 },
  { name: '日本・大阪', lat: 34.6937, lng: 135.5023, radiusKm: 24 },
  { name: '日本・奈良', lat: 34.6851, lng: 135.8048, radiusKm: 15 },
  { name: '日本・神戶', lat: 34.6901, lng: 135.1956, radiusKm: 18 },
  { name: '日本・札幌', lat: 43.0618, lng: 141.3545, radiusKm: 30 },
  { name: '日本・小樽', lat: 43.1907, lng: 140.9947, radiusKm: 15 },
  { name: '日本・富良野', lat: 43.3421, lng: 142.3832, radiusKm: 25 },
  { name: '日本・福岡', lat: 33.5902, lng: 130.4017, radiusKm: 25 },
  { name: '日本・沖繩', lat: 26.2124, lng: 127.6809, radiusKm: 45 },
  { name: '日本・名古屋', lat: 35.1815, lng: 136.9066, radiusKm: 28 },
  { name: '日本・輕井澤', lat: 36.3489, lng: 138.6345, radiusKm: 18 },

  // Taiwan
  { name: '台灣・台北', lat: 25.033, lng: 121.5654, radiusKm: 24 },
  { name: '台灣・九份／瑞芳', lat: 25.1098, lng: 121.8452, radiusKm: 10 },
  { name: '台灣・台中', lat: 24.1477, lng: 120.6736, radiusKm: 26 },
  { name: '台灣・台南', lat: 22.9997, lng: 120.227, radiusKm: 24 },
  { name: '台灣・高雄', lat: 22.6273, lng: 120.3014, radiusKm: 26 },
  { name: '台灣・花蓮', lat: 23.9872, lng: 121.6015, radiusKm: 30 },
  { name: '台灣・墾丁', lat: 21.9449, lng: 120.7976, radiusKm: 20 },

  // Korea & Southeast Asia
  { name: '韓國・首爾', lat: 37.5665, lng: 126.978, radiusKm: 30 },
  { name: '韓國・釜山', lat: 35.1796, lng: 129.0756, radiusKm: 25 },
  { name: '韓國・濟州島', lat: 33.4996, lng: 126.5312, radiusKm: 40 },
  { name: '泰國・曼谷', lat: 13.7563, lng: 100.5018, radiusKm: 32 },
  { name: '泰國・清邁', lat: 18.7883, lng: 98.9853, radiusKm: 28 },
  { name: '泰國・布吉', lat: 7.8804, lng: 98.3923, radiusKm: 30 },
  { name: '新加坡', lat: 1.3521, lng: 103.8198, radiusKm: 25 },
  { name: '馬來西亞・吉隆坡', lat: 3.139, lng: 101.6869, radiusKm: 28 },
  { name: '馬來西亞・檳城', lat: 5.4141, lng: 100.3288, radiusKm: 22 },
  { name: '越南・峴港', lat: 16.0544, lng: 108.2022, radiusKm: 25 },

  // Global favorites
  { name: '英國・倫敦', lat: 51.5072, lng: -0.1276, radiusKm: 35 },
  { name: '法國・巴黎', lat: 48.8566, lng: 2.3522, radiusKm: 30 },
  { name: '意大利・羅馬', lat: 41.9028, lng: 12.4964, radiusKm: 28 },
  { name: '瑞士・蘇黎世', lat: 47.3769, lng: 8.5417, radiusKm: 28 },
  { name: '澳洲・悉尼', lat: -33.8688, lng: 151.2093, radiusKm: 35 },
  { name: '澳洲・墨爾本', lat: -37.8136, lng: 144.9631, radiusKm: 35 },
  { name: '加拿大・溫哥華', lat: 49.2827, lng: -123.1207, radiusKm: 35 },
  { name: '加拿大・多倫多', lat: 43.6532, lng: -79.3832, radiusKm: 35 },
  { name: '美國・紐約', lat: 40.7128, lng: -74.006, radiusKm: 35 },
  { name: '美國・三藩市', lat: 37.7749, lng: -122.4194, radiusKm: 30 },
  { name: '美國・洛杉磯', lat: 34.0522, lng: -118.2437, radiusKm: 40 },
];

function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const c =
    s1 * s1 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * s2 * s2;
  return 2 * R * Math.atan2(Math.sqrt(c), Math.sqrt(1 - c));
}

export function formatGpsCoords(gps: GpsCoords): string {
  const ns = gps.lat >= 0 ? 'N' : 'S';
  const ew = gps.lng >= 0 ? 'E' : 'W';
  return `${Math.abs(gps.lat).toFixed(2)}°${ns}, ${Math.abs(gps.lng).toFixed(2)}°${ew}`;
}

/**
 * Instant, 100% local offline location lookup from EXIF GPS coordinates.
 */
export function resolveOfflineLocation(gps?: GpsCoords): string | undefined {
  if (!gps) return undefined;
  let best: { name: string; dist: number; radius: number } | null = null;
  for (const p of OFFLINE_PLACES) {
    const dist = haversineKm(gps.lat, gps.lng, p.lat, p.lng);
    if (dist <= p.radiusKm) {
      // Prefer tighter radius (more specific neighborhood/landmark) first, then closer distance
      if (
        !best ||
        p.radiusKm < best.radius ||
        (p.radiusKm === best.radius && dist < best.dist)
      ) {
        best = { name: p.name, dist, radius: p.radiusKm };
      }
    }
  }
  return best ? best.name : formatGpsCoords(gps);
}

/**
 * Optional on-demand reverse geocoding via OpenStreetMap Nominatim (Traditional Chinese)
 * when user explicitly clicks "線上精準解析地點".
 */
export async function reverseGeocodeOnline(gps: GpsCoords): Promise<string | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      gps.lat
    )}&lon=${encodeURIComponent(gps.lng)}&accept-language=zh-Hant,zh-HK,en`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      address?: Record<string, string>;
      name?: string;
    };
    const addr = data.address;
    if (!addr) return data.name || null;

    const area =
      addr.attraction ||
      addr.tourism ||
      addr.suburb ||
      addr.neighbourhood ||
      addr.district ||
      addr.town ||
      addr.village;
    const city = addr.city || addr.county || addr.state || addr.country;

    if (city && area && city !== area) return `${city}・${area}`;
    return area || city || data.name || null;
  } catch {
    return null;
  }
}
