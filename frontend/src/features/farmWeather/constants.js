export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh',
  'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry',
  'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal',
];

// Same values as the Profile Settings farm form.
export const SOIL_TYPES = ['Alluvial', 'Black', 'Red', 'Laterite', 'Sandy', 'Clay', 'Loamy', 'Peaty'];
export const IRRIGATION_TYPES = ['Canal', 'Borewell', 'Well', 'Rain-fed', 'Drip Irrigation', 'Pond / Tank', 'Other'];
export const AREA_UNITS = ['Acres', 'Hectares', 'Bigha', 'Gunta'];

// Highest first.
export const LEVELS = ['high', 'medium', 'low'];

export const RISK_LABEL = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  clear: 'No warnings',
  unknown: 'Cannot confirm',
};

export const HAZARD_LABEL = {
  cyclone: 'Cyclone',
  heavy_rain: 'Heavy rain',
  flood: 'Flood',
  strong_wind: 'Strong wind',
  thunderstorm: 'Thunderstorm / lightning',
  heatwave: 'Heatwave',
  cold_wave: 'Cold wave / frost',
  drought: 'Drought',
  other: 'Other',
};

export const HAZARD_ADVICE = {
  cyclone: 'Stay indoors or move to the nearest cyclone shelter if told to. Secure equipment, move livestock to safety and keep your phone charged.',
  heavy_rain: 'Clear field drainage, postpone spraying and fertiliser, and move harvested produce under cover.',
  flood: 'Move people, livestock and produce to higher ground. Switch off pumps and stay away from flooded channels.',
  strong_wind: 'Support tall crops, secure sheds and loose sheets, and stay away from trees and power lines.',
  thunderstorm: 'Stop field work and get inside a building. Keep away from trees, open fields, pumps and metal objects.',
  heatwave: 'Irrigate early morning or evening, avoid field work from 12 to 4 PM, and give workers water and shade.',
  cold_wave: 'Give a light irrigation in the evening, cover nurseries and protect livestock from the cold.',
  drought: 'Save water, mulch to keep soil moisture and water only at critical growth stages.',
  other: '',
};

export function describeWeather(code) {
  if (code === 0) return 'Clear';
  if (code <= 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code <= 48) return 'Fog';
  if (code <= 57) return 'Drizzle';
  if (code <= 67) return 'Rain';
  if (code <= 77) return 'Snow';
  if (code <= 82) return 'Rain showers';
  if (code <= 86) return 'Snow showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Unknown';
}

export function formatArea(area, unit = 'Acres') {
  if (area === null || area === undefined || area === '') return 'Not provided';
  // Older profiles stored the unit inside the value, e.g. "2-5 Acres".
  return /[a-z]/i.test(String(area)) ? String(area) : `${area} ${unit || 'Acres'}`;
}

export function formatDateTime(value) {
  return value
    ? new Date(value).toLocaleString('en-IN', {
        day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata',
      })
    : '';
}
