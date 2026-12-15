import { haversineKm, isValidCoords } from '../utils/geo.js';

const NOMINATIM_HEADERS = {
  'User-Agent': 'SafeHer-Women-Safety-Platform/1.0 (https://safeher-women-safety-sipra32.vercel.app)',
  'Accept-Language': 'en',
};

const CURATED_LOCATIONS = [
  // Odisha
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
    shortLabel: 'Saheed Nagar, Bhubaneswar, Odisha',
    city: 'Bhubaneswar',
    state: 'Odisha',
    country: 'India',
    lat: 20.2896,
    lng: 85.8453,
    keywords: ['saheed nagar', 'bhubaneswar', 'mahila', 'rupali'],
  },
  {
    label: 'Patia & KIIT Square, Bhubaneswar, Odisha, India',
    shortLabel: 'Patia, Bhubaneswar, Odisha',
    city: 'Bhubaneswar',
    state: 'Odisha',
    country: 'India',
    lat: 20.3533,
    lng: 85.8266,
    keywords: ['patia', 'kiit', 'infocity', 'bhubaneswar', 'chandrasekharpur', '751024'],
  },
  {
    label: 'Jayadev Vihar, Bhubaneswar, Odisha, India',
    shortLabel: 'Jayadev Vihar, Bhubaneswar, Odisha',
    city: 'Bhubaneswar',
    state: 'Odisha',
    country: 'India',
    lat: 20.2996,
    lng: 85.8241,
    keywords: ['jayadev vihar', 'nayapalli', 'bhubaneswar', 'kalinga'],
  },
  {
    label: 'Khandagiri Square, Bhubaneswar, Odisha, India',
    shortLabel: 'Khandagiri, Bhubaneswar, Odisha',
    city: 'Bhubaneswar',
    state: 'Odisha',
    country: 'India',
    lat: 20.2569,
    lng: 85.7792,
    keywords: ['khandagiri', 'baramunda', 'aiims', 'bhubaneswar'],
  },
  {
    label: 'Master Canteen & Railway Station, Bhubaneswar, Odisha, India',
    shortLabel: 'Master Canteen, Bhubaneswar, Odisha',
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
    label: 'Rourkela, Sundargarh, Odisha, India',
    shortLabel: 'Rourkela, Odisha',
    city: 'Rourkela',
    state: 'Odisha',
    country: 'India',
    lat: 22.2604,
    lng: 84.8536,
    keywords: ['rourkela', 'sundargarh', 'nit rourkela', 'odisha', '769001'],
  },
  {
    label: 'Sambalpur, Odisha, India',
    shortLabel: 'Sambalpur, Odisha',
    city: 'Sambalpur',
    state: 'Odisha',
    country: 'India',
    lat: 21.4669,
    lng: 83.9812,
    keywords: ['sambalpur', 'burla', 'odisha'],
  },
  {
    label: 'Berhampur (Brahmapur), Ganjam, Odisha, India',
    shortLabel: 'Berhampur, Odisha',
    city: 'Berhampur',
    state: 'Odisha',
    country: 'India',
    lat: 19.315,
    lng: 84.7941,
    keywords: ['berhampur', 'brahmapur', 'ganjam', 'odisha'],
  },
  {
    label: 'Koraput, Odisha, India',
    shortLabel: 'Koraput, Odisha',
    city: 'Koraput',
    state: 'Odisha',
    country: 'India',
    lat: 18.8135,
    lng: 82.7123,
    keywords: ['koraput', 'jeypore', 'sunabeda', 'semiliguda', 'odisha', '764020', '764021'],
  },

  // North India
  {
    label: 'Connaught Place, New Delhi, Delhi, India',
    shortLabel: 'Connaught Place, New Delhi, Delhi',
    city: 'New Delhi',
    state: 'Delhi',
    country: 'India',
    lat: 28.6315,
    lng: 77.2167,
    keywords: ['delhi', 'new delhi', 'connaught', 'ncr', '110001'],
  },
  {
    label: 'Gurugram Cyber City & Sector 18, Haryana, India',
    shortLabel: 'Gurugram, Haryana',
    city: 'Gurugram',
    state: 'Haryana',
    country: 'India',
    lat: 28.4595,
    lng: 77.0266,
    keywords: ['gurugram', 'gurgaon', 'cyber city', 'haryana'],
  },
  {
    label: 'Noida Sector 18, Gautam Buddha Nagar, Uttar Pradesh, India',
    shortLabel: 'Sector 18, Noida, Uttar Pradesh',
    city: 'Noida',
    state: 'Uttar Pradesh',
    country: 'India',
    lat: 28.5706,
    lng: 77.326,
    keywords: ['noida', 'sector 18', 'greater noida', 'uttar pradesh'],
  },
  {
    label: 'Jaipur, Rajasthan, India',
    shortLabel: 'Jaipur, Rajasthan',
    city: 'Jaipur',
    state: 'Rajasthan',
    country: 'India',
    lat: 26.9124,
    lng: 75.7873,
    keywords: ['jaipur', 'rajasthan', 'pink city', '302001'],
  },
  {
    label: 'Lucknow, Uttar Pradesh, India',
    shortLabel: 'Lucknow, Uttar Pradesh',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    country: 'India',
    lat: 26.8467,
    lng: 80.9462,
    keywords: ['lucknow', 'gomti nagar', 'hazratganj', 'uttar pradesh'],
  },
  {
    label: 'Varanasi, Uttar Pradesh, India',
    shortLabel: 'Varanasi, Uttar Pradesh',
    city: 'Varanasi',
    state: 'Uttar Pradesh',
    country: 'India',
    lat: 25.3176,
    lng: 82.9739,
    keywords: ['varanasi', 'banaras', 'kashi', 'uttar pradesh'],
  },
  {
    label: 'Chandigarh, India',
    shortLabel: 'Chandigarh, Chandigarh',
    city: 'Chandigarh',
    state: 'Chandigarh',
    country: 'India',
    lat: 30.7333,
    lng: 76.7794,
    keywords: ['chandigarh', 'punjab', 'mohali', 'panchkula'],
  },
  {
    label: 'Dehradun, Uttarakhand, India',
    shortLabel: 'Dehradun, Uttarakhand',
    city: 'Dehradun',
    state: 'Uttarakhand',
    country: 'India',
    lat: 30.3165,
    lng: 78.0322,
    keywords: ['dehradun', 'uttarakhand', 'mussoorie'],
  },
  {
    label: 'Srinagar, Jammu and Kashmir, India',
    shortLabel: 'Srinagar, Jammu & Kashmir',
    city: 'Srinagar',
    state: 'Jammu and Kashmir',
    country: 'India',
    lat: 34.0837,
    lng: 74.7973,
    keywords: ['srinagar', 'kashmir', 'jammu'],
  },

  // West & Central India
  {
    label: 'Bandra West, Mumbai, Maharashtra, India',
    shortLabel: 'Bandra West, Mumbai, Maharashtra',
    city: 'Mumbai',
    state: 'Maharashtra',
    country: 'India',
    lat: 19.0596,
    lng: 72.8295,
    keywords: ['mumbai', 'bandra', 'andheri', 'dadar', 'maharashtra', '400050'],
  },
  {
    label: 'Shivajinagar, Pune, Maharashtra, India',
    shortLabel: 'Shivajinagar, Pune, Maharashtra',
    city: 'Pune',
    state: 'Maharashtra',
    country: 'India',
    lat: 18.5308,
    lng: 73.8475,
    keywords: ['pune', 'shivajinagar', 'hinjewadi', 'maharashtra'],
  },
  {
    label: 'Nagpur, Maharashtra, India',
    shortLabel: 'Nagpur, Maharashtra',
    city: 'Nagpur',
    state: 'Maharashtra',
    country: 'India',
    lat: 21.1458,
    lng: 79.0882,
    keywords: ['nagpur', 'vidarbha', 'maharashtra'],
  },
  {
    label: 'Ahmedabad, Gujarat, India',
    shortLabel: 'Ahmedabad, Gujarat',
    city: 'Ahmedabad',
    state: 'Gujarat',
    country: 'India',
    lat: 23.0225,
    lng: 72.5714,
    keywords: ['ahmedabad', 'gujarat', 'navrangpura', '380001'],
  },
  {
    label: 'Surat, Gujarat, India',
    shortLabel: 'Surat, Gujarat',
    city: 'Surat',
    state: 'Gujarat',
    country: 'India',
    lat: 21.1702,
    lng: 72.8311,
    keywords: ['surat', 'gujarat'],
  },
  {
    label: 'Bhopal, Madhya Pradesh, India',
    shortLabel: 'Bhopal, Madhya Pradesh',
    city: 'Bhopal',
    state: 'Madhya Pradesh',
    country: 'India',
    lat: 23.2599,
    lng: 77.4126,
    keywords: ['bhopal', 'madhya pradesh'],
  },
  {
    label: 'Indore, Madhya Pradesh, India',
    shortLabel: 'Indore, Madhya Pradesh',
    city: 'Indore',
    state: 'Madhya Pradesh',
    country: 'India',
    lat: 22.7196,
    lng: 75.8577,
    keywords: ['indore', 'vijay nagar', 'madhya pradesh'],
  },
  {
    label: 'Raipur, Chhattisgarh, India',
    shortLabel: 'Raipur, Chhattisgarh',
    city: 'Raipur',
    state: 'Chhattisgarh',
    country: 'India',
    lat: 21.2514,
    lng: 81.6296,
    keywords: ['raipur', 'chhattisgarh'],
  },
  {
    label: 'Panaji, Goa, India',
    shortLabel: 'Panaji, Goa',
    city: 'Panaji',
    state: 'Goa',
    country: 'India',
    lat: 15.4909,
    lng: 73.8278,
    keywords: ['goa', 'panaji', 'margao'],
  },

  // South India
  {
    label: 'MG Road & Cubbon Park, Bengaluru, Karnataka, India',
    shortLabel: 'MG Road, Bengaluru, Karnataka',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    lat: 12.9716,
    lng: 77.5946,
    keywords: ['bengaluru', 'bangalore', 'mg road', 'cubbon', 'karnataka', '560001'],
  },
  {
    label: 'Indiranagar 100 Feet Road, Bengaluru, Karnataka, India',
    shortLabel: 'Indiranagar, Bengaluru, Karnataka',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    lat: 12.9784,
    lng: 77.6408,
    keywords: ['indiranagar', 'bengaluru', 'bangalore'],
  },
  {
    label: 'Hitec City & Madhapur, Hyderabad, Telangana, India',
    shortLabel: 'Madhapur, Hyderabad, Telangana',
    city: 'Hyderabad',
    state: 'Telangana',
    country: 'India',
    lat: 17.4486,
    lng: 78.3908,
    keywords: ['hyderabad', 'madhapur', 'hitec', 'telangana', '500081'],
  },
  {
    label: 'T. Nagar, Chennai, Tamil Nadu, India',
    shortLabel: 'T. Nagar, Chennai, Tamil Nadu',
    city: 'Chennai',
    state: 'Tamil Nadu',
    country: 'India',
    lat: 13.0418,
    lng: 80.2341,
    keywords: ['chennai', 'tamil nadu', 't nagar', '600017'],
  },
  {
    label: 'Coimbatore, Tamil Nadu, India',
    shortLabel: 'Coimbatore, Tamil Nadu',
    city: 'Coimbatore',
    state: 'Tamil Nadu',
    country: 'India',
    lat: 11.0168,
    lng: 76.9558,
    keywords: ['coimbatore', 'tamil nadu'],
  },
  {
    label: 'Kanyakumari, Tamil Nadu, India',
    shortLabel: 'Kanyakumari, Tamil Nadu',
    city: 'Kanyakumari',
    state: 'Tamil Nadu',
    country: 'India',
    lat: 8.0883,
    lng: 77.5385,
    keywords: ['kanyakumari', 'kanniyakumari', 'tamil nadu'],
  },
  {
    label: 'Kochi, Ernakulam, Kerala, India',
    shortLabel: 'Kochi, Kerala',
    city: 'Kochi',
    state: 'Kerala',
    country: 'India',
    lat: 9.9312,
    lng: 76.2673,
    keywords: ['kochi', 'cochin', 'ernakulam', 'kerala', '682001'],
  },
  {
    label: 'Thiruvananthapuram, Kerala, India',
    shortLabel: 'Thiruvananthapuram, Kerala',
    city: 'Thiruvananthapuram',
    state: 'Kerala',
    country: 'India',
    lat: 8.5241,
    lng: 76.9366,
    keywords: ['thiruvananthapuram', 'trivandrum', 'kerala'],
  },
  {
    label: 'Visakhapatnam, Andhra Pradesh, India',
    shortLabel: 'Visakhapatnam, Andhra Pradesh',
    city: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    country: 'India',
    lat: 17.6868,
    lng: 83.2185,
    keywords: ['visakhapatnam', 'vizag', 'andhra pradesh'],
  },

  // East & Northeast India
  {
    label: 'Park Street, Kolkata, West Bengal, India',
    shortLabel: 'Park Street, Kolkata, West Bengal',
    city: 'Kolkata',
    state: 'West Bengal',
    country: 'India',
    lat: 22.5551,
    lng: 88.3522,
    keywords: ['kolkata', 'park street', 'salt lake', 'west bengal', '700016'],
  },
  {
    label: 'Patna, Bihar, India',
    shortLabel: 'Patna, Bihar',
    city: 'Patna',
    state: 'Bihar',
    country: 'India',
    lat: 25.5941,
    lng: 85.1376,
    keywords: ['patna', 'bihar', '800001'],
  },
  {
    label: 'Ranchi, Jharkhand, India',
    shortLabel: 'Ranchi, Jharkhand',
    city: 'Ranchi',
    state: 'Jharkhand',
    country: 'India',
    lat: 23.3441,
    lng: 85.3096,
    keywords: ['ranchi', 'jharkhand', '834001'],
  },
  {
    label: 'Guwahati, Kamrup Metropolitan, Assam, India',
    shortLabel: 'Guwahati, Assam',
    city: 'Guwahati',
    state: 'Assam',
    country: 'India',
    lat: 26.1445,
    lng: 91.7362,
    keywords: ['guwahati', 'assam', 'dispur', 'kamrup', '781001'],
  },
  {
    label: 'Shillong, East Khasi Hills, Meghalaya, India',
    shortLabel: 'Shillong, Meghalaya',
    city: 'Shillong',
    state: 'Meghalaya',
    country: 'India',
    lat: 25.5788,
    lng: 91.8933,
    keywords: ['shillong', 'meghalaya'],
  },
  {
    label: 'Imphal, Manipur, India',
    shortLabel: 'Imphal, Manipur',
    city: 'Imphal',
    state: 'Manipur',
    country: 'India',
    lat: 24.817,
    lng: 93.9368,
    keywords: ['imphal', 'manipur'],
  },
  {
    label: 'Agartala, Tripura, India',
    shortLabel: 'Agartala, Tripura',
    city: 'Agartala',
    state: 'Tripura',
    country: 'India',
    lat: 23.8315,
    lng: 91.2868,
    keywords: ['agartala', 'tripura'],
  },
  {
    label: 'Gangtok, Sikkim, India',
    shortLabel: 'Gangtok, Sikkim',
    city: 'Gangtok',
    state: 'Sikkim',
    country: 'India',
    lat: 27.3314,
    lng: 88.6138,
    keywords: ['gangtok', 'sikkim'],
  },
];

// Official 24x7 Women & Emergency Helplines mapped across every State & UT in India
const STATE_HELPLINE_MAP = {
  odisha: { unit: 'Odisha Police ERSS & Mahila Helpline (Mo Sarkar / 181 Sakhi)', phone: '112 / 181 / 1091' },
  delhi: { unit: 'Delhi Police Himmat & 181 Women Helpline Cell', phone: '112 / 1091 / 181' },
  karnataka: { unit: 'Karnataka Police ERSS & Vanitha Sahayavani', phone: '112 / 1091 / 181' },
  maharashtra: { unit: 'Maharashtra Damini Squad & Bharosa Cell', phone: '112 / 103 / 1091' },
  rajasthan: { unit: 'Rajasthan Garima Women Helpline & Abhay Command Center', phone: '112 / 1090 / 181' },
  assam: { unit: 'Assam Police Sishu & Mahila Suraksha / 181 Sakhi', phone: '112 / 181 / 1091' },
  kerala: { unit: 'Kerala Police Pink Patrol & Mithra 181 Helpline', phone: '112 / 1515 / 181' },
  'uttar pradesh': { unit: 'UP Police Women Power Line 1090 & 112 ERSS', phone: '1090 / 112 / 181' },
  telangana: { unit: 'Telangana Police SHE Teams & Bharosa Center', phone: '112 / 100 / 181' },
  'tamil nadu': { unit: 'Tamil Nadu Kavalan SOS & 181 Women Helpline', phone: '112 / 1091 / 181' },
  'west bengal': { unit: 'West Bengal Police Women Grievance Cell & 1091', phone: '112 / 1091 / 100' },
  gujarat: { unit: 'Gujarat Abhayam 181 Women Helpline & SHE Team', phone: '181 / 112 / 1091' },
  'madhya pradesh': { unit: 'MP Police Urja Mahila Help Desk & Dial 100/112', phone: '112 / 1090 / 181' },
  bihar: { unit: 'Bihar Police Dial 112 & Mahila Help Desk', phone: '112 / 181 / 1091' },
  jharkhand: { unit: 'Jharkhand Shakti App & Mahila Helpline Desk', phone: '112 / 181 / 1091' },
  chhattisgarh: { unit: 'Chhattisgarh Abhivyakti Women Safety Desk', phone: '112 / 181 / 1091' },
  haryana: { unit: 'Haryana Durga Shakti Rapid Action & 1091 Desk', phone: '112 / 1091 / 181' },
  punjab: { unit: 'Punjab Police Sanjh & Shakti 112 Women Helpline', phone: '112 / 181 / 1091' },
  chandigarh: { unit: 'Chandigarh Police Swayam & Women Cell', phone: '112 / 1091 / 181' },
  uttarakhand: { unit: 'Uttarakhand Gaura Shakti & 112 Women Desk', phone: '112 / 1090 / 181' },
  'himachal pradesh': { unit: 'Himachal Guddiya Helpline 1515 & 112 ERSS', phone: '112 / 1515 / 181' },
  'jammu and kashmir': { unit: 'J&K Police Women Safety Squad & 181 Sakhi', phone: '112 / 181 / 1091' },
  ladakh: { unit: 'Ladakh Police ERSS & One-Stop Crisis Center', phone: '112 / 181 / 1091' },
  goa: { unit: 'Goa Police Pink Force & 1091 Women Helpline', phone: '112 / 1091 / 181' },
  'andhra pradesh': { unit: 'Andhra Pradesh Disha SOS & 181 Women Helpline', phone: '112 / 181 / 100' },
  meghalaya: { unit: 'Meghalaya Police Women Desk & 181 Sakhi', phone: '112 / 181 / 1091' },
  manipur: { unit: 'Manipur Police Women Cell & 181 Sakhi', phone: '112 / 181 / 1091' },
  tripura: { unit: 'Tripura Police Women Help Desk & 181', phone: '112 / 181 / 1091' },
  sikkim: { unit: 'Sikkim Police Women Helpline & One-Stop Center', phone: '112 / 181 / 1091' },
  'arunachal pradesh': { unit: 'Arunachal Police Women Cell & 181 Helpline', phone: '112 / 181 / 1091' },
  nagaland: { unit: 'Nagaland Police 181 Women Helpline & ERSS', phone: '112 / 181 / 1091' },
  mizoram: { unit: 'Mizoram Police 181 Sakhi & ERSS Dispatch', phone: '112 / 181 / 1091' },
  puducherry: { unit: 'Puducherry Police Women Safety Cell & 112', phone: '112 / 1091 / 181' },
  'andaman and nicobar islands': { unit: 'Andaman & Nicobar Police Women Desk & 112', phone: '112 / 181 / 1091' },
  lakshadweep: { unit: 'Lakshadweep Police ERSS & 181 Helpline', phone: '112 / 181 / 1091' },
  'dadra and nagar haveli and daman and diu': { unit: 'DNH & DD Police Women Helpline & 181', phone: '112 / 181 / 1091' },
};

export function getStateEmergencyMeta(stateName = '', cityName = '') {
  const key = String(stateName || '').trim().toLowerCase();
  const matched =
    STATE_HELPLINE_MAP[key] ||
    Object.entries(STATE_HELPLINE_MAP).find(([k]) => key.includes(k) || k.includes(key))?.[1];

  const area = cityName || stateName || 'Your Location';
  return {
    state: stateName || 'India',
    city: area,
    unitName: matched?.unit || `${area} 112 ERSS & 181 Women Helpline Control`,
    statePhone: matched?.phone || '112 / 181 / 1091',
    nationalPolice: '112 / 100',
    womenHelpline: '181 / 1091',
    ncwHelpline: '7827170170',
    ambulance: '108 / 102',
    railwayHelpline: '182 / 139',
    cyberHelpline: '1930',
  };
}

export function buildAnchoredEmergencyDesks(lat, lng, city = 'Local District', state = '') {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!isValidCoords(numLat, numLng)) return [];

  const meta = getStateEmergencyMeta(state, city);
  const areaLabel = [city, state].filter(Boolean).join(', ') || 'Active Area';
  return [
    {
      id: `nat_erss_${numLat.toFixed(3)}_${numLng.toFixed(3)}`,
      name: `${meta.unitName} (${city})`,
      type: 'helpline_hub',
      address: `Rapid Dispatch Zone for ${areaLabel} · 24x7 National Emergency (112) & Women Helpline (181)`,
      city,
      state: state || 'India',
      lat: Number(numLat.toFixed(6)),
      lng: Number(numLng.toFixed(6)),
      radiusM: 1200,
      phone: meta.statePhone,
      hours: '24x7 National & State ERSS',
      isActive: true,
      isNationalProtocol: true,
      distanceKm: 0,
    },
    {
      id: `nat_ncw_${numLat.toFixed(3)}_${numLng.toFixed(3)}`,
      name: `NCW 24x7 Women Crisis & Sakhi One-Stop Desk (${city})`,
      type: 'support_center',
      address: `${areaLabel} · National Commission for Women (7827170170) & Sakhi One-Stop Center Coordination`,
      city,
      state: state || 'India',
      lat: Number((numLat + 0.0025).toFixed(6)),
      lng: Number((numLng + 0.0025).toFixed(6)),
      radiusM: 800,
      phone: '7827170170 / 181',
      hours: '24x7 Pan-India',
      isActive: true,
      isNationalProtocol: true,
      distanceKm: 0.35,
    },
  ];
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function cleanAdminName(value = '') {
  return String(value)
    .replace(/\s*\(M\.Corp\.?\)/gi, '')
    .replace(/\s*\(M\)/gi, '')
    .replace(/\s+Municipal Corporation$/i, '')
    .replace(/\bBhubaneshwar\b/gi, 'Bhubaneswar')
    .trim();
}

function extractCityFromNominatim(addr = {}, fallbackName = '') {
  const candidate =
    addr.city ||
    addr.town ||
    addr.village ||
    addr.municipality ||
    addr.city_district ||
    addr.state_district ||
    addr.county ||
    addr.suburb ||
    fallbackName.split(',')[0]?.trim() ||
    'India';
  return cleanAdminName(candidate) || 'India';
}

function formatExactShortAddress(addr = {}, displayName = '', poiName = '') {
  const leadName = cleanAdminName(
    poiName ||
      addr.tourism ||
      addr.historic ||
      addr.amenity ||
      addr.building ||
      addr.railway ||
      addr.aeroway ||
      addr.road ||
      addr.neighbourhood ||
      addr.suburb ||
      addr.residential ||
      addr.village ||
      addr.hamlet ||
      addr.town ||
      ''
  );

  const locality = cleanAdminName(
    addr.suburb || addr.neighbourhood || addr.village || addr.hamlet || addr.town || addr.city_district || ''
  );

  const city = extractCityFromNominatim(addr, displayName);
  const state = cleanAdminName(addr.state || '');
  const postcode = addr.postcode ? String(addr.postcode).trim() : '';

  const parts = [];
  for (const piece of [leadName, locality, city, state, postcode]) {
    if (!piece) continue;
    const normalized = piece.toLowerCase();
    if (!parts.some((p) => p.toLowerCase() === normalized)) {
      parts.push(piece);
    }
  }

  if (parts.length > 0) {
    return parts.slice(0, 4).join(', ');
  }
  return displayName.split(',').slice(0, 3).map((s) => s.trim()).filter(Boolean).join(', ');
}

function mapNominatimResult(item) {
  const lat = Number(item.lat);
  const lng = Number(item.lon);
  if (!isValidCoords(lat, lng)) return null;
  const addr = item.address || {};
  const poiName = item.namedetails?.name || item.name || '';
  const city = extractCityFromNominatim(addr, item.display_name || poiName);
  return {
    label: item.display_name,
    shortLabel: formatExactShortAddress(addr, item.display_name || '', poiName),
    city,
    state: cleanAdminName(addr.state || ''),
    country: addr.country || 'India',
    postcode: addr.postcode || '',
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    source: 'openstreetmap',
  };
}

function mapPhotonResult(feature) {
  const coords = feature?.geometry?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!isValidCoords(lat, lng)) return null;
  const p = feature.properties || {};
  const city = cleanAdminName(p.city || p.town || p.village || p.district || p.county || p.state || 'India');
  const state = cleanAdminName(p.state || '');
  const primary = cleanAdminName(p.name || p.street || p.locality || p.district || city);
  const labelParts = [p.name, p.street, p.district || p.locality, p.city, p.state, p.postcode, p.country].filter(Boolean);
  const shortParts = [];
  for (const part of [primary, cleanAdminName(p.district || p.locality || ''), city, state, p.postcode]) {
    if (part && !shortParts.some((x) => x.toLowerCase() === part.toLowerCase())) {
      shortParts.push(part);
    }
  }
  return {
    label: [...new Set(labelParts)].join(', ') || `${city}, ${state}`,
    shortLabel: shortParts.slice(0, 4).join(', '),
    city,
    state,
    country: p.country || 'India',
    countryCode: (p.countrycode || '').toUpperCase(),
    postcode: p.postcode || '',
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    source: 'photon-osm',
  };
}

function mapArcGisCandidate(item) {
  const lat = Number(item?.location?.y);
  const lng = Number(item?.location?.x);
  if (!isValidCoords(lat, lng)) return null;
  const attrs = item.attributes || {};
  const matchName = cleanAdminName(attrs.Match_addr || item.address || '');
  const placeAddr = cleanAdminName(attrs.Place_addr || '');
  const city = cleanAdminName(attrs.City || attrs.Subregion || matchName || 'India') || 'India';
  const state = cleanAdminName(attrs.Region || '');
  const postcode = String(attrs.Postal || '').trim();
  const fullParts = [matchName, placeAddr, 'India'].filter(Boolean);
  const shortParts = [];
  const pushShort = (piece) => {
    const cleaned = String(piece || '').trim();
    if (!cleaned) return;
    const low = cleaned.toLowerCase();
    const alreadyInPrev = shortParts.some(
      (p) => p.toLowerCase() === low || p.toLowerCase().includes(low)
    );
    if (!alreadyInPrev) shortParts.push(cleaned);
  };
  for (const part of [matchName, city, state, postcode]) {
    pushShort(part);
  }
  return {
    label: [...new Set(fullParts)].join(', ') || matchName,
    shortLabel: shortParts.slice(0, 4).join(', '),
    city,
    state,
    country: 'India',
    postcode,
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    source: 'arcgis-india',
    _score: Number(item.score || 0),
    _isPoi: attrs.Addr_type === 'POI',
  };
}

async function searchViaArcGis(q) {
  try {
    const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=${encodeURIComponent(
      q
    )}&countryCode=IND&maxLocations=6&outFields=Match_addr,Place_addr,City,Subregion,Region,Postal,Type,Addr_type,Country&f=json`;
    const res = await fetchWithTimeout(url, {}, 3800);
    if (!res.ok) return [];
    const data = await res.json();
    const candidates = Array.isArray(data?.candidates) ? data.candidates : [];
    return candidates
      .filter((c) => Number(c.score || 0) >= 68)
      .map(mapArcGisCandidate)
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function searchViaNominatim(q, indiaOnly = true) {
  try {
    const countryParam = indiaOnly ? '&countrycodes=in' : '';
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&namedetails=1${countryParam}&dedupe=1&limit=8&q=${encodeURIComponent(q)}`;
    const res = await fetchWithTimeout(url, { headers: NOMINATIM_HEADERS }, 4000);
    if (!res.ok) return [];
    const json = await res.json();
    return Array.isArray(json) ? json.map(mapNominatimResult).filter(Boolean) : [];
  } catch {
    return [];
  }
}

export async function searchLocations(query) {
  const q = String(query || '').trim();
  if (!q) return [];

  // Allow pasting direct "lat, lng" coordinates from Google Maps / GPS
  const coordMatch = q.match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (coordMatch) {
    const lat = Number(coordMatch[1]);
    const lng = Number(coordMatch[2]);
    if (isValidCoords(lat, lng)) {
      const resolved = await reverseGeocode(lat, lng);
      return resolved ? [{ ...resolved, country: 'India' }] : [];
    }
  }

  const lower = q.toLowerCase();

  const localMatches = CURATED_LOCATIONS.filter(
    (loc) =>
      loc.label.toLowerCase().includes(lower) ||
      loc.city.toLowerCase().includes(lower) ||
      loc.state.toLowerCase().includes(lower) ||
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

  // Run Nominatim (admin/streets/PIN) + ArcGIS (colleges/landmarks/POIs across India) in parallel
  const [nominatimIn, arcgisMatches] = await Promise.all([
    searchViaNominatim(q, true),
    searchViaArcGis(q),
  ]);

  let liveMatches = [];
  const highConfArcGisPoi = arcgisMatches.filter((a) => a._isPoi && a._score >= 82);

  if (highConfArcGisPoi.length > 0 && nominatimIn.length === 0) {
    liveMatches = [...arcgisMatches];
  } else if (nominatimIn.length > 0 && highConfArcGisPoi.length > 0) {
    liveMatches = [...highConfArcGisPoi, ...nominatimIn, ...arcgisMatches];
  } else if (nominatimIn.length > 0) {
    liveMatches = [...nominatimIn, ...arcgisMatches];
  } else if (arcgisMatches.length > 0) {
    liveMatches = [...arcgisMatches];
  }

  // Secondary live fallback: India-restricted Photon OSM geocoder (prevents returning wrong-country matches like Bangladesh/Netherlands)
  if (liveMatches.length === 0) {
    try {
      const pRes = await fetchWithTimeout(
        `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=22.5&lon=79&limit=8`,
        { headers: NOMINATIM_HEADERS },
        3500
      );
      if (pRes.ok) {
        const pJson = await pRes.json();
        const features = Array.isArray(pJson?.features) ? pJson.features : [];
        const queryTokens = lower.split(/\s+/).filter((t) => t.length >= 3);
        const indiaOnly = features
          .map(mapPhotonResult)
          .filter((item) => item && item.countryCode === 'IN')
          .filter((item) => {
            if (queryTokens.length === 0) return true;
            const hay = `${item.label} ${item.city} ${item.state}`.toLowerCase();
            return queryTokens.some((tok) => hay.includes(tok));
          });
        liveMatches = indiaOnly;
      }
    } catch {
      // Fallback gracefully below
    }
  }

  // Progressive city/town token fallback (e.g. an unmapped college inside a valid Indian town like "Koraput")
  if (liveMatches.length === 0 && q.includes(' ')) {
    const tokens = q.split(/\s+/).filter(Boolean);
    if (tokens.length >= 2) {
      const areaTail = tokens.slice(-1).join(' ');
      const [tailNom, tailArc] = await Promise.all([
        searchViaNominatim(areaTail, true),
        searchViaArcGis(areaTail),
      ]);
      liveMatches = [...tailNom, ...tailArc];
    }
  }

  // Global Nominatim fallback only if India queries returned nothing at all
  if (liveMatches.length === 0 && localMatches.length === 0) {
    liveMatches = await searchViaNominatim(q, false);
  }

  const combined = [];
  const pushUnique = (item) => {
    const { _score, _isPoi, countryCode, ...clean } = item;
    const dup = combined.some(
      (existing) =>
        existing.shortLabel.toLowerCase() === clean.shortLabel.toLowerCase() ||
        haversineKm(existing.lat, existing.lng, clean.lat, clean.lng) < 0.4
    );
    if (!dup) combined.push(clean);
  };

  // When searching an exact major city name (not a specific college/street/PIN), prioritize verified metro/district capital first
  const exactCityMatches = localMatches.filter(
    (loc) =>
      loc.city.toLowerCase() === lower ||
      (['bbsr', 'bangalore', 'vizag', 'trivandrum', 'cochin', 'kanniyakumari', 'kanyakumari', 'gurugram', 'gurgaon', 'delhi'].includes(lower) &&
        loc.shortLabel.toLowerCase().includes(lower.replace('kanniyakumari', 'kanyakumari').replace('bangalore', 'bengaluru').replace('bbsr', 'bhubaneswar')))
  );
  for (const item of exactCityMatches) pushUnique(item);
  for (const item of liveMatches) pushUnique(item);
  for (const local of localMatches) pushUnique(local);

  return combined.slice(0, 8);
}

export async function reverseGeocode(lat, lng) {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!isValidCoords(numLat, numLng)) {
    return null;
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(numLat)}&lon=${encodeURIComponent(numLng)}&addressdetails=1&namedetails=1`;
    const res = await fetchWithTimeout(url, { headers: NOMINATIM_HEADERS }, 4200);
    if (res.ok) {
      const data = await res.json();
      if (data && data.display_name) {
        const addr = data.address || {};
        const poiName = data.namedetails?.name || data.name || '';
        const city = extractCityFromNominatim(addr, data.display_name);
        return {
          lat: numLat,
          lng: numLng,
          label: data.display_name,
          shortLabel: formatExactShortAddress(addr, data.display_name, poiName),
          city,
          state: cleanAdminName(addr.state || ''),
          postcode: addr.postcode || '',
          source: 'openstreetmap',
        };
      }
    }
  } catch {
    // Try Photon reverse fallback next
  }

  try {
    const pRes = await fetchWithTimeout(
      `https://photon.komoot.io/reverse?lat=${encodeURIComponent(numLat)}&lon=${encodeURIComponent(numLng)}`,
      { headers: NOMINATIM_HEADERS },
      3500
    );
    if (pRes.ok) {
      const pJson = await pRes.json();
      const first = pJson?.features?.[0];
      if (first) {
        const mapped = mapPhotonResult(first);
        if (mapped) {
          return { ...mapped, lat: numLat, lng: numLng };
        }
      }
    }
  } catch {
    // Try ArcGIS reverse fallback next
  }

  try {
    const aRes = await fetchWithTimeout(
      `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?location=${numLng},${numLat}&f=json`,
      {},
      3500
    );
    if (aRes.ok) {
      const aJson = await aRes.json();
      const addr = aJson?.address;
      if (addr && (addr.Match_addr || addr.City || addr.District)) {
        const city = cleanAdminName(addr.City || addr.Subregion || addr.District || 'India');
        const state = cleanAdminName(addr.Region || '');
        const label = addr.LongLabel || addr.Match_addr || `${city}, ${state}`;
        const shortParts = [addr.Address || addr.Neighborhood || addr.District, city, state, addr.Postal].filter(Boolean);
        return {
          lat: numLat,
          lng: numLng,
          label,
          shortLabel: [...new Set(shortParts)].slice(0, 4).join(', '),
          city,
          state,
          postcode: addr.Postal || '',
          source: 'arcgis-india',
        };
      }
    }
  } catch {
    // Fallback to nearest curated Indian city/hub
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

  if (nearest && bestDist <= 60) {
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

function mapOsmAmenityToResourceType(amenity = '') {
  if (amenity === 'police') return 'police_desk';
  if (amenity === 'hospital' || amenity === 'clinic' || amenity === 'doctors') return 'hospital';
  if (amenity === 'social_facility' || amenity === 'community_centre') return 'support_center';
  return 'safe_zone';
}

function normalizePhoneByAmenity(amenity, tags = {}) {
  return (
    tags.phone ||
    tags['contact:phone'] ||
    (amenity === 'police' ? '112 / 1091' : amenity === 'hospital' || amenity === 'clinic' ? '108 / 112' : '181 / 112')
  );
}

function isNonHumanFacility(name = '') {
  return /\b(veterinary|vet\b|animal|cattle|pet\s+hospital)\b/i.test(String(name));
}

async function discoverViaArcGis(lat, lng, cityHint, stateHint) {
  try {
    const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?category=${encodeURIComponent(
      'Police Station,Hospital'
    )}&location=${lng},${lat}&maxLocations=8&outFields=PlaceName,Place_addr,City,Region,Type,Phone&f=json`;
    const res = await fetchWithTimeout(url, {}, 3800);
    if (!res.ok) return [];
    const data = await res.json();
    const candidates = Array.isArray(data?.candidates) ? data.candidates : [];
    const items = [];
    for (const c of candidates) {
      const fLat = Number(c?.location?.y);
      const fLng = Number(c?.location?.x);
      if (!isValidCoords(fLat, fLng)) continue;
      const dist = haversineKm(lat, lng, fLat, fLng);
      if (dist === null || dist > 30) continue;
      const attrs = c.attributes || {};
      const name = attrs.PlaceName || c.address || '';
      if (!name || isNonHumanFacility(name)) continue;
      const isPolice = String(attrs.Type || '').toLowerCase().includes('police');
      items.push({
        externalId: `arc_${fLat.toFixed(4)}_${fLng.toFixed(4)}`,
        name,
        type: isPolice ? 'police_desk' : 'hospital',
        address: attrs.Place_addr || `${cityHint}, ${stateHint}`.replace(/^,\s*|,\s*$/g, ''),
        city: cleanAdminName(attrs.City || cityHint),
        lat: Number(fLat.toFixed(6)),
        lng: Number(fLng.toFixed(6)),
        radiusM: isPolice ? 450 : 400,
        phone: attrs.Phone || (isPolice ? '112 / 1091' : '108 / 112'),
        hours: '24x7',
      });
    }
    return items;
  } catch {
    return [];
  }
}

async function discoverViaPhoton(lat, lng, cityHint, stateHint) {
  const d = 0.2; // ~22 km box
  const bbox = `${lng - d},${lat - d},${lng + d},${lat + d}`;
  const results = [];

  const fetchTag = async (q, tagValue) => {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&osm_tag=amenity:${tagValue}&bbox=${bbox}&lat=${lat}&lon=${lng}&limit=6`;
    const r = await fetchWithTimeout(url, { headers: NOMINATIM_HEADERS }, 3500);
    if (!r.ok) return [];
    const j = await r.json();
    return Array.isArray(j?.features) ? j.features : [];
  };

  const [polFeatures, hosFeatures] = await Promise.all([
    fetchTag('police', 'police').catch(() => []),
    fetchTag('hospital', 'hospital').catch(() => []),
  ]);

  for (const f of [...polFeatures, ...hosFeatures]) {
    const p = f.properties || {};
    const coords = f.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;
    if (p.osm_key && p.osm_key !== 'amenity') continue;
    const fLng = Number(coords[0]);
    const fLat = Number(coords[1]);
    if (!isValidCoords(fLat, fLng)) continue;
    const dist = haversineKm(lat, lng, fLat, fLng);
    if (dist === null || dist > 45) continue;

    const amenity = p.osm_value || (polFeatures.includes(f) ? 'police' : 'hospital');
    const name = p.name || (amenity === 'police' ? `${p.district || p.locality || cityHint} Police Station` : `${p.district || cityHint} Hospital`);
    if (isNonHumanFacility(name)) continue;
    const addrParts = [p.street, p.district || p.locality, cleanAdminName(p.city || cityHint), cleanAdminName(p.state || stateHint), p.postcode].filter(Boolean);

    results.push({
      externalId: `osm_${p.osm_type || 'N'}_${p.osm_id || `${fLat.toFixed(4)}_${fLng.toFixed(4)}`}`,
      name,
      type: mapOsmAmenityToResourceType(amenity),
      address: [...new Set(addrParts)].join(', ') || `${cityHint} (${fLat.toFixed(4)}, ${fLng.toFixed(4)})`,
      city: cleanAdminName(p.city || cityHint),
      lat: Number(fLat.toFixed(6)),
      lng: Number(fLng.toFixed(6)),
      radiusM: amenity === 'police' ? 450 : 400,
      phone: normalizePhoneByAmenity(amenity),
      hours: '24x7',
    });
  }

  return results;
}

async function discoverViaNominatim(lat, lng, cityHint, stateHint) {
  const d = 0.2;
  const viewbox = `${lng - d},${lat + d},${lng + d},${lat - d}`;
  const results = [];

  for (const amenity of ['police', 'hospital']) {
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&namedetails=1&bounded=1&viewbox=${viewbox}&amenity=${amenity}&limit=5`;
      const res = await fetchWithTimeout(url, { headers: NOMINATIM_HEADERS }, 3500);
      if (!res.ok) continue;
      const list = await res.json();
      if (!Array.isArray(list)) continue;

      for (const item of list) {
        const elLat = Number(item.lat);
        const elLng = Number(item.lon);
        if (!isValidCoords(elLat, elLng)) continue;
        const dist = haversineKm(lat, lng, elLat, elLng);
        if (dist === null || dist > 45) continue;
        const addr = item.address || {};
        const name =
          item.namedetails?.name ||
          item.name ||
          addr.amenity ||
          item.display_name?.split(',')[0]?.trim() ||
          `${cityHint} ${amenity === 'police' ? 'Police Station' : 'Hospital'}`;

        results.push({
          externalId: `osm_${item.osm_type || 'n'}_${item.osm_id || item.place_id}`,
          name,
          type: mapOsmAmenityToResourceType(amenity),
          address: formatExactShortAddress(addr, item.display_name || '', name),
          city: extractCityFromNominatim(addr, cityHint),
          lat: Number(elLat.toFixed(6)),
          lng: Number(elLng.toFixed(6)),
          radiusM: amenity === 'police' ? 450 : 400,
          phone: normalizePhoneByAmenity(amenity),
          hours: '24x7',
        });
      }
    } catch {
      // ignore timeout per amenity
    }
  }

  return results;
}

export async function discoverNearbyOsmSafetyResources(lat, lng, cityHint = 'Local Area', stateHint = '') {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!isValidCoords(numLat, numLng)) return [];

  // Run fast Photon POI search & short Overpass query in parallel; use Nominatim if sparse
  const overpassQuery = `
    [out:json][timeout:3];
    (
      node["amenity"~"police|hospital|community_centre"](around:10000,${numLat},${numLng});
      way["amenity"~"police|hospital|community_centre"](around:10000,${numLat},${numLng});
    );
    out center 8;
  `;

  const overpassPromise = fetchWithTimeout(
    'https://overpass-api.de/api/interpreter',
    {
      method: 'POST',
      headers: {
        ...NOMINATIM_HEADERS,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: `data=${encodeURIComponent(overpassQuery)}`,
    },
    3200
  )
    .then(async (res) => {
      if (!res.ok) return [];
      const data = await res.json();
      const elements = Array.isArray(data?.elements) ? data.elements : [];
      const items = [];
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
        items.push({
          externalId: `osm_${el.type}_${el.id}`,
          name: tags.name,
          type: mapOsmAmenityToResourceType(tags.amenity),
          address: streetParts.length > 0 ? streetParts.join(', ') : `${cityHint} (${elLat.toFixed(4)}, ${elLng.toFixed(4)})`,
          city: tags['addr:city'] || cityHint,
          lat: Number(elLat.toFixed(6)),
          lng: Number(elLng.toFixed(6)),
          radiusM: 400,
          phone: normalizePhoneByAmenity(tags.amenity, tags),
          hours: tags.opening_hours || '24x7',
        });
      }
      return items;
    })
    .catch(() => []);

  const [arcItems, photonItems, overpassItems] = await Promise.all([
    discoverViaArcGis(numLat, numLng, cityHint, stateHint).catch(() => []),
    discoverViaPhoton(numLat, numLng, cityHint, stateHint).catch(() => []),
    overpassPromise,
  ]);

  let merged = [...arcItems, ...overpassItems, ...photonItems].filter(
    (item) => !isNonHumanFacility(item.name)
  );

  if (merged.length < 3) {
    const nominatimItems = await discoverViaNominatim(numLat, numLng, cityHint, stateHint).catch(() => []);
    merged = [...merged, ...nominatimItems].filter((item) => !isNonHumanFacility(item.name));
  }

  // Deduplicate by ID or very close coordinates + same name
  const unique = [];
  const seenIds = new Set();
  for (const item of merged) {
    if (seenIds.has(item.externalId)) continue;
    const duplicateLoc = unique.some(
      (u) =>
        u.name.toLowerCase() === item.name.toLowerCase() ||
        haversineKm(u.lat, u.lng, item.lat, item.lng) < 0.08
    );
    if (duplicateLoc) continue;
    seenIds.add(item.externalId);
    unique.push(item);
  }

  return unique.slice(0, 8);
}
