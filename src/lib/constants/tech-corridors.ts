export type TechCorridor = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radiusKm: number;
  keywords: string[];
};

export const HUB_CORRIDORS: Record<string, TechCorridor[]> = {
  bengaluru: [
    { id: "indiranagar", name: "Indiranagar", lat: 12.9784, lng: 77.6408, radiusKm: 2.2, keywords: ["indiranagar", "100 feet", "domlur", "hal"] },
    { id: "orr-bellandur", name: "ORR Bellandur", lat: 12.9279, lng: 77.6762, radiusKm: 3.2, keywords: ["bellandur", "outer ring", "orr", "kadubeesanahalli", "sarjapur", "devarabisanahalli", "ecospace", "ecoworld"] },
    { id: "koramangala", name: "Koramangala", lat: 12.9352, lng: 77.6245, radiusKm: 2.2, keywords: ["koramangala", "ejipura", "madiwala"] },
    { id: "hsr", name: "HSR Layout", lat: 12.9121, lng: 77.6446, radiusKm: 2.2, keywords: ["hsr", "agara", "bommanahalli"] },
    { id: "whitefield", name: "Whitefield", lat: 12.9698, lng: 77.7500, radiusKm: 3.8, keywords: ["whitefield", "itpl", "mahadevapura", "brookefield", "hoodi", "bagmane"] },
  ],
  hyderabad: [
    { id: "hitec-city", name: "HITEC City", lat: 17.4435, lng: 78.3772, radiusKm: 2.5, keywords: ["hitec", "hitech", "mindspace", "cyber towers", "raidurg"] },
    { id: "gachibowli", name: "Gachibowli", lat: 17.4401, lng: 78.3489, radiusKm: 2.8, keywords: ["gachibowli", "dlf", "kondapur"] },
    { id: "financial-district", name: "Financial District", lat: 17.4193, lng: 78.3418, radiusKm: 2.8, keywords: ["financial district", "nanakramguda", "waverock"] },
    { id: "madhapur", name: "Madhapur", lat: 17.4486, lng: 78.3908, radiusKm: 2.2, keywords: ["madhapur", "jubilee", "banjara", "kavuri"] },
  ],
  "silicon-valley": [
    { id: "soma", name: "SoMa", lat: 37.7785, lng: -122.4056, radiusKm: 2.2, keywords: ["soma", "south of market", "san francisco", "market st"] },
    { id: "mission", name: "Mission & Dogpatch", lat: 37.7599, lng: -122.4148, radiusKm: 2.4, keywords: ["mission", "dogpatch", "potrero"] },
    { id: "palo-alto", name: "Palo Alto", lat: 37.4419, lng: -122.1430, radiusKm: 3.5, keywords: ["palo alto", "stanford", "menlo"] },
    { id: "mountain-view", name: "Mountain View", lat: 37.3861, lng: -122.0839, radiusKm: 3.8, keywords: ["mountain view", "sunnyvale", "cupertino"] },
  ],
  london: [
    { id: "shoreditch", name: "Shoreditch", lat: 51.5255, lng: -0.0784, radiusKm: 2.0, keywords: ["shoreditch", "old street", "silicon roundabout", "hackney"] },
    { id: "kings-cross", name: "King's Cross", lat: 51.5319, lng: -0.1233, radiusKm: 2.0, keywords: ["king's cross", "kings cross", "camden", "euston"] },
    { id: "soho", name: "Soho & Fitzrovia", lat: 51.5136, lng: -0.1365, radiusKm: 1.8, keywords: ["soho", "fitzrovia", "holborn", "covent"] },
    { id: "canary-wharf", name: "Canary Wharf", lat: 51.5054, lng: -0.0235, radiusKm: 2.2, keywords: ["canary wharf", "docklands", "isle of dogs"] },
  ],
  "new-york": [
    { id: "soho-nyc", name: "SoHo & Tribeca", lat: 40.7233, lng: -74.0030, radiusKm: 1.8, keywords: ["soho", "tribeca", "hudson square"] },
    { id: "flatiron", name: "Flatiron & Chelsea", lat: 40.7411, lng: -73.9897, radiusKm: 1.8, keywords: ["flatiron", "chelsea", "union square", "silicon alley"] },
    { id: "midtown", name: "Midtown", lat: 40.7549, lng: -73.9840, radiusKm: 2.0, keywords: ["midtown", "hudson yards", "bryant"] },
    { id: "dumbo", name: "DUMBO", lat: 40.7033, lng: -73.9881, radiusKm: 1.8, keywords: ["dumbo", "brooklyn", "williamsburg"] },
  ],
};

export type HubPassportMeta = {
  timeZone: string;
  stampCode: string;
  climate: string;
  tagline: string;
};

export const HUB_PASSPORT_META: Record<string, HubPassportMeta> = {
  bengaluru: { timeZone: "Asia/Kolkata", stampCode: "BLR", climate: "24°C · Breezy", tagline: "ORR, Indiranagar & AI startups" },
  hyderabad: { timeZone: "Asia/Kolkata", stampCode: "HYD", climate: "28°C · Clear", tagline: "HITEC City & global R&D hubs" },
  "silicon-valley": { timeZone: "America/Los_Angeles", stampCode: "SFO", climate: "17°C · Coastal", tagline: "SoMa to Palo Alto frontier labs" },
  "new-york": { timeZone: "America/New_York", stampCode: "NYC", climate: "14°C · Crisp", tagline: "Fintech, media & Flatiron teams" },
  london: { timeZone: "Europe/London", stampCode: "LDN", climate: "12°C · Overcast", tagline: "Shoreditch & King's Cross scaleups" },
  singapore: { timeZone: "Asia/Singapore", stampCode: "SIN", climate: "30°C · Tropical", tagline: "APAC headquarters & deep tech" },
  berlin: { timeZone: "Europe/Berlin", stampCode: "BER", climate: "11°C · Cool", tagline: "Mitte & Kreuzberg product studios" },
  toronto: { timeZone: "America/Toronto", stampCode: "YYZ", climate: "10°C · Brisk", tagline: "AI research & enterprise SaaS" },
  paris: { timeZone: "Europe/Paris", stampCode: "PAR", climate: "13°C · Mild", tagline: "Station F & European AI labs" },
  amsterdam: { timeZone: "Europe/Amsterdam", stampCode: "AMS", climate: "11°C · Breezy", tagline: "Fintech & developer tooling" },
  dublin: { timeZone: "Europe/Dublin", stampCode: "DUB", climate: "10°C · Mist", tagline: "Silicon Docks EMEA engineering" },
  dubai: { timeZone: "Asia/Dubai", stampCode: "DXB", climate: "29°C · Sunny", tagline: "DIFC & MENA cloud scaleups" },
  tokyo: { timeZone: "Asia/Tokyo", stampCode: "TYO", climate: "16°C · Clear", tagline: "Shibuya robotics & consumer tech" },
  sydney: { timeZone: "Australia/Sydney", stampCode: "SYD", climate: "22°C · Sunny", tagline: "Surry Hills & APAC SaaS" },
};
