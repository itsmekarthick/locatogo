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
    { id: "hitec-city", name: "HITEC City", lat: 17.4435, lng: 78.3772, radiusKm: 2.5, keywords: ["hitec", "hitech", "mindspace", "cyber towers"] },
    { id: "gachibowli", name: "Gachibowli", lat: 17.4401, lng: 78.3489, radiusKm: 2.8, keywords: ["gachibowli", "dlf"] },
    { id: "financial-district", name: "Financial District", lat: 17.4193, lng: 78.3385, radiusKm: 2.8, keywords: ["financial district", "nanakramguda", "nanakaramguda", "waverock"] },
    { id: "madhapur", name: "Madhapur", lat: 17.4483, lng: 78.3915, radiusKm: 2.2, keywords: ["madhapur", "kavuri"] },
    { id: "raidurg", name: "Raidurg Knowledge City", lat: 17.4339, lng: 78.3758, radiusKm: 2.0, keywords: ["raidurg", "knowledge city", "t-hub", "thub"] },
    { id: "kondapur", name: "Kondapur", lat: 17.4622, lng: 78.3568, radiusKm: 2.4, keywords: ["kondapur", "kothaguda"] },
    { id: "kokapet", name: "Kokapet & Neopolis", lat: 17.3924, lng: 78.3292, radiusKm: 2.8, keywords: ["kokapet", "neopolis", "gandipet"] },
    { id: "manikonda", name: "Manikonda", lat: 17.4050, lng: 78.3840, radiusKm: 2.2, keywords: ["manikonda", "shaikpet"] },
    { id: "jubilee-banjara", name: "Jubilee & Banjara Hills", lat: 17.4290, lng: 78.4250, radiusKm: 3.0, keywords: ["jubilee hills", "banjara hills", "road no"] },
    { id: "begumpet-somajiguda", name: "Begumpet & Somajiguda", lat: 17.4437, lng: 78.4631, radiusKm: 2.8, keywords: ["begumpet", "somajiguda", "ameerpet", "panjagutta", "secunderabad"] },
    { id: "kukatpally-miyapur", name: "Kukatpally & Miyapur", lat: 17.4948, lng: 78.3996, radiusKm: 3.4, keywords: ["kukatpally", "kphb", "miyapur", "bachupally"] },
    { id: "uppal-pocharam", name: "Uppal & Pocharam", lat: 17.4065, lng: 78.5591, radiusKm: 4.5, keywords: ["uppal", "pocharam", "nacharam", "habsiguda"] },
  ],
  chennai: [
    { id: "omr-perungudi", name: "OMR & Perungudi", lat: 12.9636, lng: 80.2468, radiusKm: 2.6, keywords: ["perungudi", "omr", "old mahabalipuram", "thoraipakkam", "okkiyam"] },
    { id: "taramani-tidel", name: "Taramani & TIDEL Park", lat: 12.9896, lng: 80.2484, radiusKm: 2.4, keywords: ["taramani", "tidel", "ascendas", "iit madras", "adyar"] },
    { id: "sholinganallur", name: "Sholinganallur & Karapakkam", lat: 12.9010, lng: 80.2279, radiusKm: 3.2, keywords: ["sholinganallur", "karapakkam", "elcot", "semmancheri"] },
    { id: "siruseri", name: "Siruseri & Navalur", lat: 12.8350, lng: 80.2220, radiusKm: 3.8, keywords: ["siruseri", "sipcot", "navalur", "navaloor", "kelambakkam", "padur"] },
    { id: "guindy", name: "Guindy & Olympia", lat: 13.0102, lng: 80.2157, radiusKm: 2.5, keywords: ["guindy", "olympia", "ekkattuthangal", "ramapuram"] },
    { id: "porur-dlf", name: "Porur & DLF IT Park", lat: 13.0213, lng: 80.1753, radiusKm: 3.2, keywords: ["porur", "dlf", "manapakkam", "nandambakkam", "maduravoyal"] },
    { id: "nungambakkam-cbd", name: "Nungambakkam & Anna Salai", lat: 13.0604, lng: 80.2496, radiusKm: 2.8, keywords: ["nungambakkam", "anna salai", "thousand lights", "teynampet", "mylapore", "egmore", "alwarpet"] },
    { id: "velachery", name: "Velachery & Pallikaranai", lat: 12.9755, lng: 80.2207, radiusKm: 2.6, keywords: ["velachery", "pallikaranai", "pallavaram"] },
    { id: "ambattur", name: "Ambattur & Anna Nagar", lat: 13.0920, lng: 80.1850, radiusKm: 3.5, keywords: ["ambattur", "kosmo", "anna nagar", "padi"] },
    { id: "tambaram-mepz", name: "Tambaram & GST Road", lat: 12.9249, lng: 80.1200, radiusKm: 3.5, keywords: ["tambaram", "mepz", "chromepet", "gst road", "perungalathur"] },
  ],
  mumbai: [
    { id: "bkc", name: "BKC", lat: 19.0653, lng: 72.8679, radiusKm: 2.2, keywords: ["bkc", "bandra kurla"] },
    { id: "powai", name: "Powai", lat: 19.1197, lng: 72.9051, radiusKm: 2.5, keywords: ["powai", "hiranandani", "chandivali"] },
    { id: "andheri-east", name: "Andheri East & SEEPZ", lat: 19.1136, lng: 72.8697, radiusKm: 2.6, keywords: ["andheri", "seepz", "midc", "marol", "chakala"] },
    { id: "lower-parel", name: "Lower Parel & Worli", lat: 19.0022, lng: 72.8286, radiusKm: 2.5, keywords: ["lower parel", "worli", "prabhadevi", "dadar", "peninsula"] },
    { id: "goregaon-malad", name: "Goregaon & Malad Mindspace", lat: 19.1680, lng: 72.8450, radiusKm: 3.0, keywords: ["goregaon", "malad", "mindspace", "nesco", "kandivali", "borivali"] },
    { id: "vikhroli-kanjurmarg", name: "Vikhroli & Kanjurmarg", lat: 19.1180, lng: 72.9290, radiusKm: 2.6, keywords: ["vikhroli", "kanjurmarg", "bhandup", "ghatkopar", "vidyavihar", "kurla"] },
    { id: "thane", name: "Thane", lat: 19.2000, lng: 72.9560, radiusKm: 3.8, keywords: ["thane", "wagle", "ghodbunder", "mira"] },
    { id: "airoli-ghansoli", name: "Airoli & Ghansoli", lat: 19.1450, lng: 72.9990, radiusKm: 3.2, keywords: ["airoli", "ghansoli", "millennium business park", "rabale"] },
    { id: "vashi-belapur", name: "Vashi, Belapur & Kharghar", lat: 19.0550, lng: 73.0150, radiusKm: 4.5, keywords: ["vashi", "belapur", "navi mumbai", "kharghar", "sanpada", "seawoods", "nerul"] },
    { id: "south-mumbai", name: "Nariman Point & Fort", lat: 18.9320, lng: 72.8280, radiusKm: 2.5, keywords: ["nariman point", "fort", "colaba", "churchgate", "cuffe parade", "bandra west"] },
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
