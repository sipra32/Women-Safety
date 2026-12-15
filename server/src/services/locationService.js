import { haversineKm, isValidCoords } from '../utils/geo.js';

const NOMINATIM_HEADERS = {
  'User-Agent': 'SafeHer-Women-Safety-Platform/1.0 (https://safeher-women-safety-sipra32.vercel.app)',
  'Accept-Language': 'en',
};

const CURATED_LOCATIONS = [
  {
    label: 'Bhubaneswar, Khordha, Odisha, India',
    shortLabel: 'Bhubaneswar, Odisha',
    city: 'Bhubaneswar',
    state: 'Odisha',
    country: 'India',
    lat: 20.2961,
    lng: 85.8245,
    keywords: ['bhubaneswar', 'bbsr', 'odisha', 'khordha'],
  },
  {
    label: 'Saheed Nagar, Bhubaneswar, Odisha, India',
    shortLabel: 'Saheed Nagar, Bhubaneswar',
    city: 'Bhubaneswar',
    state: 'Odisha',
    country: 'India',
    lat: 20.2896,
    lng: 85.8453,
    keywords: ['saheed nagar', 'bhubaneswar', 'mahila', 'ruppali'],
  },
  {
    label: 'Patia & KIIT Square, Bhubaneswar, Odisha, India',
    shortLabel: 'Patia, Bhubaneswar',
    city: 'Bhubaneswar',
    state: 'Odisha',
    country: 'India',
    lat: 20.3533,
    lng: 85.8266,
    keywords: ['patia', 'kiit', 'infocity', 'bhubaneswar', 'chandrasekharpur'],
  },
  {
    label: 'Jayadev Vihar, Bhubaneswar, Odisha, India',
    shortLabel: 'Jayadev Vihar, Bhubaneswar',
    city: 'Bhubaneswar',
    state: 'Odisha',
    country: 'India',
    lat: 20.2996,
    lng: 85.8241,
    keywords: ['jayadev vihar', 'nayapalli', 'bhubaneswar', 'kalinga'],
  },
  {
    label: 'Khandagiri Square, Bhubaneswar, Odisha, India',
    shortLabel: 'Khandagiri, Bhubaneswar',
    city: 'Bhubaneswar',
    state: 'Odisha',
    country: 'India',
    lat: 20.2569,
    lng: 85.7792,
    keywords: ['khandagiri', 'baramunda', 'aiims', 'bhubaneswar'],
  },
  {
    label: 'Master Canteen & Railway Station, Bhubaneswar, Odisha, India',
    shortLabel: 'Master Canteen, Bhubaneswar',
    city: 'Bhubaneswar',
    state: 'Odisha',
    country: 'India',
    lat: 20.2669,
    lng: 85.8436,
    keywords: ['master canteen', 'station', 'unit 1', 'unit 6', 'bhubaneswar'],
  },
  {
    label: 'Cuttack, Odisha, India',
    shortLabel: 'Cuttack, Odisha',
    city: 'Cuttack',
    state: 'Odisha',
    country: 'India',
    lat: 20.4625,
    lng: 85.883,
    keywords: ['cuttack', 'odisha', 'buxi bazar'],
  },
  {
    label: 'Puri, Odisha, India',
    shortLabel: 'Puri, Odisha',
    city: 'Puri',
    state: 'Odisha',
    country: 'India',
    lat: 19.8135,
    lng: 85.8312,
    keywords: ['puri', 'odisha'],
  },
  {
    label: 'MG Road & Cubbon Park, Bengaluru, Karnataka, India',
    shortLabel: 'MG Road, Bengaluru',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    lat: 12.9716,
    lng: 77.5946,
    keywords: ['bengaluru', 'bangalore', 'mg road', 'cubbon', 'karnataka'],
  },
  {
    label: 'Indiranagar 100 Feet Road, Bengaluru, Karnataka, India',
    shortLabel: 'Indiranagar, Bengaluru',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    lat: 12.9784,
    lng: 77.6408,
    keywords: ['indiranagar', 'bengaluru', 'bangalore'],
  },
  {
    label: 'Connaught Place, New Delhi, Delhi, India',
    shortLabel: 'Connaught Place, New Delhi',
    city: 'New Delhi',
    state: 'Delhi',
    country: 'India',
    lat: 28.6315,
    lng: 77.2167,
    keywords: ['delhi', 'new delhi', 'connaught', 'ncr'],
  },
  {
    label: 'Bandra West, Mumbai, Maharashtra, India',
    shortLabel: 'Bandra West, Mumbai',
    city: 'Mumbai',
    state: 'Maharashtra',
    country: 'India',
    lat: 19.0596,
    lng: 72.8295,
    keywords: ['mumbai', 'bandra', 'andheri', 'maharashtra'],
  },
  {
    label: 'Hitec City & Madhapur, Hyderabad, Telangana, India',
    shortLabel: 'Madhapur, Hyderabad',
    city: 'Hyderabad',
    state: 'Telangana',
    country: 'India',
    lat: 17.4486,
    lng: 78.3908,
    keywords: ['hyderabad', 'madhapur', 'hitec', 'telangana'],
  },
  {
    label: 'Park Street, Kolkata, West Bengal, India',
    shortLabel: 'Park Street, Kolkata',
    city: 'Kolkata',
    state: 'West Bengal',
    country: 'India',
    lat: 22.5551,
    lng: 88.3522,
    keywords: ['kolkata', 'park street', 'west bengal'],
  },
  {
    label: 'T. Nagar, Chennai, Tamil Nadu, India',
    shortLabel: 'T. Nagar, Chennai',
    city: 'Chennai',
    state: 'Tamil Nadu',
    country: 'India',
    lat: 13.0418,
    lng: 80.2341,
    keywords: ['chennai', 'tamil nadu', 't nagar'],
  },
  {
    label: 'Shivajinagar, Pune, Maharashtra, India',
    shortLabel: 'Shivajinagar, Pune',
    city: 'Pune',
    state: 'Maharashtra',
    country: 'India',
    lat: 18.5308,
    lng: 73.8475,
    keywords: ['pune', 'shivajinagar', 'maharashtra'],
  },
];

async function fetchWithTimeout(url, options = {}, timeoutMs = 4000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function extractCityFromNominatim(addr = {}, fallbackName = '') {
  return (
    addr.city ||
    addr.town ||
    addr.municipality ||
    addr.county ||
    addr.state_district ||
    addr.suburb ||
    fallbackName.split(',')[0]?.trim() ||
    'Unknown'
  );
}

function formatShortAddress(addr = {}, displayName = '') {
  const parts = [
    addr.neighbourhood || addr.suburb || addr.road || addr.amenity,
    addr.city || addr.town || addr.state_district,
    addr.state,
  ].filter(Boolean);
  if (parts.length > 0) {
    return [...new Set(parts)].join(', ');
  }
  return displayName.split(',').slice(0, 3).join(',').trim();
}

export async function searchLocations(query) {
  const q = String(query || '').trim();
  if (!q) return [];
  const lower = q.toLowerCase();

  const localMatches = CURATED_LOCATIONS.filter(
    (loc) =>
      loc.label.toLowerCase().includes(lower) ||
      loc.city.toLowerCase().includes(lower) ||
      loc.keywords.some((k) => k.includes(lower) || lower.includes(k))
  ).map((loc) => ({
    label: loc.label,
    shortLabel: loc.shortLabel,
    city: loc.city,
    state: loc.state,
    country: loc.country,
    lat: loc.lat,
    lng: loc.lng,
    source: 'directory',
  }));

  let liveMatches = [];
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&q=${encodeURIComponent(q)}`;
    const res = await fetchWithTimeout(url, { headers: NOMINATIM_HEADERS }, 4000);
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json)) {
        liveMatches = json
          .map((item) => {
            const lat = Number(item.lat);
            const lng = Number(item.lon);
            if (!isValidCoords(lat, lng)) return null;
            const addr = item.address || {};
            return {
              label: item.display_name,
              shortLabel: formatShortAddress(addr, item.display_name),
              city: extractCityFromNominatim(addr, item.display_name),
              state: addr.state || '',
              country: addr.country || '',
              lat: Number(lat.toFixed(6)),
              lng: Number(lng.toFixed(6)),
              source: 'openstreetmap',
            };
          })
          .filter(Boolean);
      }
    }
  } catch {
    // Fallback gracefully to local directory when offline or rate-limited
  }

  // Merge: put exact/curated neighborhood matches and live OSM matches without duplicates
  const combined = [...liveMatches];
  for (const local of localMatches) {
    const tooClose = combined.some(
      (item) => haversineKm(item.lat, item.lng, local.lat, local.lng) < 0.8
    );
    if (!tooClose) {
      combined.push(local);
    }
  }

  return combined.slice(0, 8);
}

export async function reverseGeocode(lat, lng) {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!isValidCoords(numLat, numLng)) {
    return null;
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(numLat)}&lon=${encodeURIComponent(numLng)}&addressdetails=1`;
    const res = await fetchWithTimeout(url, { headers: NOMINATIM_HEADERS }, 4000);
    if (res.ok) {
      const data = await res.json();
      if (data && data.display_name) {
        const addr = data.address || {};
        return {
          lat: numLat,
          lng: numLng,
          label: data.display_name,
          shortLabel: formatShortAddress(addr, data.display_name),
          city: extractCityFromNominatim(addr, data.display_name),
          state: addr.state || '',
          source: 'openstreetmap',
        };
      }
    }
  } catch {
    // Fallback to nearest curated place
  }

  let nearest = null;
  let bestDist = Infinity;
  for (const loc of CURATED_LOCATIONS) {
    const d = haversineKm(numLat, numLng, loc.lat, loc.lng);
    if (d !== null && d < bestDist) {
      bestDist = d;
      nearest = loc;
    }
  }

  if (nearest && bestDist <= 35) {
    return {
      lat: numLat,
      lng: numLng,
      label: `${nearest.shortLabel} (~${bestDist} km) · ${numLat.toFixed(4)}, ${numLng.toFixed(4)}`,
      shortLabel: nearest.shortLabel,
      city: nearest.city,
      state: nearest.state,
      source: 'directory',
    };
  }

  return {
    lat: numLat,
    lng: numLng,
    label: `Coordinates ${numLat.toFixed(4)}, ${numLng.toFixed(4)}`,
    shortLabel: `${numLat.toFixed(4)}, ${numLng.toFixed(4)}`,
    city: 'Current Location',
    state: '',
    source: 'gps',
  };
}

function mapOsmAmenityToResourceType(tags = {}) {
  if (tags.amenity === 'police') return 'police_desk';
  if (tags.amenity === 'hospital' || tags.amenity === 'clinic') return 'hospital';
  if (tags.amenity === 'social_facility' || tags.amenity === 'community_centre') return 'support_center';
  return 'safe_zone';
}

export async function discoverNearbyOsmSafetyResources(lat, lng, cityHint = 'Local Area') {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!isValidCoords(numLat, numLng)) return [];

  const query = `
    [out:json][timeout:6];
    (
      node["amenity"~"police|hospital|community_centre"](around:8000,${numLat},${numLng});
      way["amenity"~"police|hospital|community_centre"](around:8000,${numLat},${numLng});
    );
    out center 10;
  `;

  try {
    const res = await fetchWithTimeout(
      'https://overpass-api.de/api/interpreter',
      {
        method: 'POST',
        headers: {
          ...NOMINATIM_HEADERS,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: `data=${encodeURIComponent(query)}`,
      },
      5500
    );

    if (!res.ok) return [];
    const data = await res.json();
    const elements = Array.isArray(data?.elements) ? data.elements : [];

    const results = [];
    for (const el of elements) {
      const tags = el.tags || {};
      const elLat = Number(el.lat ?? el.center?.lat);
      const elLng = Number(el.lon ?? el.center?.lon);
      if (!tags.name || !isValidCoords(elLat, elLng)) continue;

      const streetParts = [
        tags['addr:housename'],
        tags['addr:street'],
        tags['addr:suburb'] || tags['addr:neighbourhood'],
        tags['addr:city'] || cityHint,
      ].filter(Boolean);

      results.push({
        externalId: `osm_${el.type}_${el.id}`,
        name: tags.name,
        type: mapOsmAmenityToResourceType(tags),
        address: streetParts.length > 0 ? streetParts.join(', ') : `${cityHint} (${elLat.toFixed(4)}, ${elLng.toFixed(4)})`,
        city: tags['addr:city'] || cityHint,
        lat: Number(elLat.toFixed(6)),
        lng: Number(elLng.toFixed(6)),
        radiusM: 400,
        phone: tags.phone || tags['contact:phone'] || (tags.amenity === 'police' ? '112 / 1091' : '108 / 112'),
        hours: tags.opening_hours || '24x7',
      });
    }

    return results.slice(0, 6);
  } catch {
    return [];
  }
}
