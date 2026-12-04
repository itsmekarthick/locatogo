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
    { id: "indiranagar", name: "Indiranagar", lat: 12.9784, lng: 77.6408, radiusKm: 2.2, keywords: ["indiranagar", "100 feet", "hal", "jeevan bima"] },
    { id: "orr-bellandur", name: "ORR Bellandur", lat: 12.9279, lng: 77.6762, radiusKm: 3.2, keywords: ["bellandur", "outer ring", "orr", "kadubeesanahalli", "devarabisanahalli", "ecospace", "ecoworld", "embassy techvillage"] },
    { id: "koramangala", name: "Koramangala", lat: 12.9352, lng: 77.6245, radiusKm: 2.2, keywords: ["koramangala", "ejipura", "madiwala", "adugodi"] },
    { id: "hsr", name: "HSR Layout", lat: 12.9121, lng: 77.6446, radiusKm: 2.4, keywords: ["hsr", "agara", "bommanahalli"] },
    { id: "whitefield", name: "Whitefield & ITPB", lat: 12.9698, lng: 77.7500, radiusKm: 3.8, keywords: ["whitefield", "itpl", "itpb", "epip", "hoodi", "kadugodi", "brookefield", "kundalahalli"] },
    { id: "electronic-city", name: "Electronic City", lat: 12.8452, lng: 77.6602, radiusKm: 3.8, keywords: ["electronic city", "electronics city", "ecity", "e-city", "bommasandra", "neeladri"] },
    { id: "manyata-hebbal", name: "Manyata & Hebbal", lat: 13.0458, lng: 77.6195, radiusKm: 3.2, keywords: ["manyata", "hebbal", "nagawara", "nagavara", "thanisandra", "sahakara nagar", "jakkur"] },
    { id: "mg-road-cbd", name: "MG Road & CBD", lat: 12.9754, lng: 77.6024, radiusKm: 2.4, keywords: ["mg road", "brigade road", "cbd", "ashok nagar", "richmond", "lavelle", "ulsoor", "vasanth nagar", "cubbon"] },
    { id: "domlur-egl", name: "Domlur & EGL", lat: 12.9606, lng: 77.6417, radiusKm: 2.0, keywords: ["domlur", "embassy golflinks", "egl", "challaghatta", "kodihalli"] },
    { id: "bagmane-mahadevapura", name: "Bagmane & Mahadevapura", lat: 12.9866, lng: 77.6790, radiusKm: 3.2, keywords: ["bagmane", "cv raman nagar", "mahadevapura", "doddanakundi", "kr puram", "rmz infinity", "old madras"] },
    { id: "marathahalli", name: "Marathahalli", lat: 12.9591, lng: 77.6974, radiusKm: 2.4, keywords: ["marathahalli", "munnekollal", "varthur", "yemalur"] },
    { id: "sarjapur-road", name: "Sarjapur Road", lat: 12.9120, lng: 77.6960, radiusKm: 3.2, keywords: ["sarjapur", "kaikondrahalli", "carmelaram", "kasavanahalli", "harlur"] },
    { id: "jp-nagar-btm", name: "JP Nagar, BTM & Jayanagar", lat: 12.9150, lng: 77.5960, radiusKm: 3.2, keywords: ["jp nagar", "jayanagar", "btm", "bannerghatta", "ibc", "basavanagudi"] },
    { id: "yeshwanthpur-peenya", name: "Yeshwanthpur, Peenya & Malleshwaram", lat: 13.0150, lng: 77.5450, radiusKm: 4.0, keywords: ["yeshwanthpur", "peenya", "malleshwaram", "malleswaram", "rajajinagar", "world trade center"] },
    { id: "yelahanka-north", name: "Yelahanka & North Bengaluru", lat: 13.1007, lng: 77.5963, radiusKm: 4.2, keywords: ["yelahanka", "devanahalli", "aerospace", "kogilu"] },
    { id: "banashankari-kengeri", name: "Banashankari & Global Village", lat: 12.9220, lng: 77.5300, radiusKm: 3.8, keywords: ["banashankari", "kengeri", "global village", "rr nagar", "rajarajeshwari"] },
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
