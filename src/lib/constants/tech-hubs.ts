import type { PreloadedJobOverrides } from "@/lib/jobs/preloaded";

export type TechHub = {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  flag: string;
  lat: number;
  lng: number;
  zoom: number;
};

export type CountryInfo = {
  name: string;
  code: string;
  flag: string;
  defaultHubId: string;
};

export const GLOBAL_COUNTRIES: CountryInfo[] = [
  { name: "All Countries", code: "ALL", flag: "🌐", defaultHubId: "bengaluru" },
  { name: "India", code: "IN", flag: "🇮🇳", defaultHubId: "bengaluru" },
  { name: "United States", code: "US", flag: "🇺🇸", defaultHubId: "silicon-valley" },
  { name: "United Kingdom", code: "GB", flag: "🇬🇧", defaultHubId: "london" },
  { name: "Canada", code: "CA", flag: "🇨🇦", defaultHubId: "toronto" },
  { name: "Singapore", code: "SG", flag: "🇸🇬", defaultHubId: "singapore" },
  { name: "Germany", code: "DE", flag: "🇩🇪", defaultHubId: "berlin" },
  { name: "France", code: "FR", flag: "🇫🇷", defaultHubId: "paris" },
  { name: "Netherlands", code: "NL", flag: "🇳🇱", defaultHubId: "amsterdam" },
  { name: "Ireland", code: "IE", flag: "🇮🇪", defaultHubId: "dublin" },
  { name: "UAE", code: "AE", flag: "🇦🇪", defaultHubId: "dubai" },
  { name: "Japan", code: "JP", flag: "🇯🇵", defaultHubId: "tokyo" },
  { name: "Australia", code: "AU", flag: "🇦🇺", defaultHubId: "sydney" },
];

export type UnifiedJob = {
  id: string;
  title: string;
  department?: string | null;
  location_name: string | null;
  workplace_type: "on_site" | "hybrid" | "remote" | null;
  experience_level?: string | null;
  salary_range?: string | null;
  apply_url: string;
  company_careers_url?: string | null;
  posted_at?: string | null;
  listing_id?: string;
  company_title?: string;
  company_slug?: string;
  company_type?: string | null;
  funding_stage?: string | null;
  locality?: string | null;
  city?: string | null;
  country_code?: string | null;
  role_category?: string | null;
  role_level?: string | null;
  is_fresher?: boolean;
  preloaded_fields?: PreloadedJobOverrides;
};

export const GLOBAL_TECH_HUBS: TechHub[] = [
  { id: "bengaluru", name: "Bengaluru", country: "India", countryCode: "IN", flag: "🇮🇳", lat: 12.9716, lng: 77.5946, zoom: 12 },
  { id: "hyderabad", name: "Hyderabad", country: "India", countryCode: "IN", flag: "🇮🇳", lat: 17.4399, lng: 78.375, zoom: 12 },
  { id: "delhi-ncr", name: "Delhi NCR", country: "India", countryCode: "IN", flag: "🇮🇳", lat: 28.4988, lng: 77.0898, zoom: 12 },
  { id: "mumbai", name: "Mumbai", country: "India", countryCode: "IN", flag: "🇮🇳", lat: 19.0689, lng: 72.8695, zoom: 12 },
  { id: "chennai", name: "Chennai", country: "India", countryCode: "IN", flag: "🇮🇳", lat: 12.9658, lng: 80.2458, zoom: 12 },
  { id: "pune", name: "Pune", country: "India", countryCode: "IN", flag: "🇮🇳", lat: 18.5912, lng: 73.7389, zoom: 12 },
  { id: "kolkata", name: "Kolkata", country: "India", countryCode: "IN", flag: "🇮🇳", lat: 22.5726, lng: 88.4339, zoom: 12 },
  { id: "kochi", name: "Kochi", country: "India", countryCode: "IN", flag: "🇮🇳", lat: 10.0159, lng: 76.3639, zoom: 13 },
  { id: "silicon-valley", name: "Silicon Valley & SF", country: "United States", countryCode: "US", flag: "🇺🇸", lat: 37.7749, lng: -122.4194, zoom: 11 },
  { id: "new-york", name: "New York City", country: "United States", countryCode: "US", flag: "🇺🇸", lat: 40.7128, lng: -74.006, zoom: 12 },
  { id: "seattle", name: "Seattle", country: "United States", countryCode: "US", flag: "🇺🇸", lat: 47.6062, lng: -122.3321, zoom: 12 },
  { id: "austin", name: "Austin", country: "United States", countryCode: "US", flag: "🇺🇸", lat: 30.2672, lng: -97.7431, zoom: 12 },
  { id: "boston", name: "Boston", country: "United States", countryCode: "US", flag: "🇺🇸", lat: 42.3601, lng: -71.0589, zoom: 12 },
  { id: "los-angeles", name: "Los Angeles", country: "United States", countryCode: "US", flag: "🇺🇸", lat: 34.0522, lng: -118.2437, zoom: 12 },
  { id: "chicago", name: "Chicago", country: "United States", countryCode: "US", flag: "🇺🇸", lat: 41.8781, lng: -87.6298, zoom: 12 },
  { id: "denver", name: "Denver", country: "United States", countryCode: "US", flag: "🇺🇸", lat: 39.7392, lng: -104.9903, zoom: 12 },
  { id: "atlanta", name: "Atlanta", country: "United States", countryCode: "US", flag: "🇺🇸", lat: 33.7490, lng: -84.3880, zoom: 12 },
  { id: "san-diego", name: "San Diego", country: "United States", countryCode: "US", flag: "🇺🇸", lat: 32.7157, lng: -117.1611, zoom: 12 },
  { id: "london", name: "London", country: "United Kingdom", countryCode: "GB", flag: "🇬🇧", lat: 51.5074, lng: -0.1278, zoom: 12 },
  { id: "toronto", name: "Toronto", country: "Canada", countryCode: "CA", flag: "🇨🇦", lat: 43.6532, lng: -79.3832, zoom: 12 },
  { id: "vancouver", name: "Vancouver", country: "Canada", countryCode: "CA", flag: "🇨🇦", lat: 49.2827, lng: -123.1207, zoom: 12 },
  { id: "montreal", name: "Montreal", country: "Canada", countryCode: "CA", flag: "🇨🇦", lat: 45.5017, lng: -73.5673, zoom: 12 },
  { id: "waterloo", name: "Waterloo", country: "Canada", countryCode: "CA", flag: "🇨🇦", lat: 43.4643, lng: -80.5204, zoom: 12 },
  { id: "ottawa", name: "Ottawa", country: "Canada", countryCode: "CA", flag: "🇨🇦", lat: 45.4215, lng: -75.6972, zoom: 12 },
  { id: "calgary", name: "Calgary", country: "Canada", countryCode: "CA", flag: "🇨🇦", lat: 51.0447, lng: -114.0719, zoom: 12 },
  { id: "berlin", name: "Berlin", country: "Germany", countryCode: "DE", flag: "🇩🇪", lat: 52.52, lng: 13.405, zoom: 12 },
  { id: "munich", name: "Munich", country: "Germany", countryCode: "DE", flag: "🇩🇪", lat: 48.1351, lng: 11.5820, zoom: 12 },
  { id: "frankfurt", name: "Frankfurt", country: "Germany", countryCode: "DE", flag: "🇩🇪", lat: 50.1109, lng: 8.6821, zoom: 12 },
  { id: "hamburg", name: "Hamburg", country: "Germany", countryCode: "DE", flag: "🇩🇪", lat: 53.5511, lng: 9.9937, zoom: 12 },
  { id: "singapore", name: "Singapore", country: "Singapore", countryCode: "SG", flag: "🇸🇬", lat: 1.3521, lng: 103.8198, zoom: 12 },
  { id: "dubai", name: "Dubai", country: "United Arab Emirates", countryCode: "AE", flag: "🇦🇪", lat: 25.2048, lng: 55.2708, zoom: 12 },
  { id: "abu-dhabi", name: "Abu Dhabi", country: "United Arab Emirates", countryCode: "AE", flag: "🇦🇪", lat: 24.4539, lng: 54.3773, zoom: 12 },
  { id: "sharjah", name: "Sharjah", country: "United Arab Emirates", countryCode: "AE", flag: "🇦🇪", lat: 25.3462, lng: 55.4209, zoom: 12 },
  { id: "ras-al-khaimah", name: "Ras Al Khaimah", country: "United Arab Emirates", countryCode: "AE", flag: "🇦🇪", lat: 25.7895, lng: 55.9432, zoom: 12 },
  { id: "paris", name: "Paris", country: "France", countryCode: "FR", flag: "🇫🇷", lat: 48.8566, lng: 2.3522, zoom: 12 },
  { id: "lyon", name: "Lyon", country: "France", countryCode: "FR", flag: "🇫🇷", lat: 45.7640, lng: 4.8357, zoom: 12 },
  { id: "toulouse", name: "Toulouse", country: "France", countryCode: "FR", flag: "🇫🇷", lat: 43.6047, lng: 1.4442, zoom: 12 },
  { id: "bordeaux", name: "Bordeaux", country: "France", countryCode: "FR", flag: "🇫🇷", lat: 44.8378, lng: -0.5792, zoom: 12 },
  { id: "marseille", name: "Marseille", country: "France", countryCode: "FR", flag: "🇫🇷", lat: 43.2965, lng: 5.3698, zoom: 12 },
  { id: "nantes", name: "Nantes", country: "France", countryCode: "FR", flag: "🇫🇷", lat: 47.2184, lng: -1.5536, zoom: 12 },
  { id: "amsterdam", name: "Amsterdam", country: "Netherlands", countryCode: "NL", flag: "🇳🇱", lat: 52.3676, lng: 4.9041, zoom: 12 },
  { id: "rotterdam", name: "Rotterdam", country: "Netherlands", countryCode: "NL", flag: "🇳🇱", lat: 51.9225, lng: 4.47917, zoom: 12 },
  { id: "eindhoven", name: "Eindhoven", country: "Netherlands", countryCode: "NL", flag: "🇳🇱", lat: 51.4416, lng: 5.4697, zoom: 12 },
  { id: "dublin", name: "Dublin", country: "Ireland", countryCode: "IE", flag: "🇮🇪", lat: 53.3498, lng: -6.2603, zoom: 12 },
  { id: "cork", name: "Cork", country: "Ireland", countryCode: "IE", flag: "🇮🇪", lat: 51.8985, lng: -8.4756, zoom: 12 },
  { id: "tokyo", name: "Tokyo", country: "Japan", countryCode: "JP", flag: "🇯🇵", lat: 35.6762, lng: 139.6503, zoom: 12 },
  { id: "osaka", name: "Osaka", country: "Japan", countryCode: "JP", flag: "🇯🇵", lat: 34.6937, lng: 135.5023, zoom: 12 },
  { id: "sydney", name: "Sydney", country: "Australia", countryCode: "AU", flag: "🇦🇺", lat: -33.8688, lng: 151.2093, zoom: 12 },
  { id: "melbourne", name: "Melbourne", country: "Australia", countryCode: "AU", flag: "🇦🇺", lat: -37.8136, lng: 144.9631, zoom: 12 },
  { id: "brisbane", name: "Brisbane", country: "Australia", countryCode: "AU", flag: "🇦🇺", lat: -27.4698, lng: 153.0251, zoom: 12 },
];

export const TECH_SECTORS = [
  { id: "all", name: "All Sectors", icon: "🌐" },
  { id: "product_saas", name: "Product & SaaS", icon: "☁️" },
  { id: "tech_giant_mnc", name: "Tech Giants & GCC", icon: "🏛️" },
  { id: "it_services_consulting", name: "IT Services & Consulting", icon: "💻" },
  { id: "deeptech_hardware", name: "DeepTech & Hardware", icon: "⚡" },
  { id: "startup", name: "Startups", icon: "🚀" },
  { id: "vc_accelerator", name: "VC & Accelerators", icon: "📈" },
];

// A hub is a domain: its companies are the listings with that domain_id. Slugs match except for these.
const HUB_DOMAIN_SLUG_OVERRIDES: Record<string, string> = {
  bengaluru: "bangalore",
  "delhi-ncr": "delhi",
  "silicon-valley": "siliconvalley",
};

export function hubDomainSlug(hubId: string): string {
  return HUB_DOMAIN_SLUG_OVERRIDES[hubId] ?? hubId;
}

export function hubIdForDomainSlug(domainSlug: string): string | undefined {
  const override = Object.entries(HUB_DOMAIN_SLUG_OVERRIDES).find(([, slug]) => slug === domainSlug)?.[0];
  const hubId = override ?? domainSlug;
  return GLOBAL_TECH_HUBS.some((hub) => hub.id === hubId) ? hubId : undefined;
}

export const TECH_STAGES = [
  "all",
  "GCC",
  "Unicorn",
  "Public",
  "Series C+",
  "Series B",
  "Series A",
  "Seed",
  "Bootstrapped",
];

export const KNOWN_HUB_LOCALITIES: Record<string, { slug: string; name: string }[]> = {
  "bengaluru": [
    { slug: "whitefield", name: "Whitefield & ITPB" },
    { slug: "koramangala", name: "Koramangala" },
    { slug: "electronic-city", name: "Electronic City" },
    { slug: "outer-ring-road", name: "Outer Ring Road (ORR)" },
    { slug: "bellandur", name: "Bellandur & Ecospace" },
    { slug: "indiranagar", name: "Indiranagar" },
    { slug: "hsr-layout", name: "HSR Layout" },
    { slug: "manyata", name: "Manyata Tech Park" },
    { slug: "marathahalli", name: "Marathahalli" },
    { slug: "hebbal", name: "Hebbal" },
    { slug: "mg-road", name: "MG Road & CBD" },
    { slug: "domlur", name: "Domlur & Embassy GolfLinks" },
    { slug: "bagmane", name: "Bagmane & CV Raman Nagar" },
    { slug: "mahadevapura", name: "Mahadevapura & Hoodi" },
    { slug: "sarjapur-road", name: "Sarjapur Road" },
    { slug: "btm-layout", name: "BTM Layout" },
    { slug: "jp-nagar", name: "JP Nagar" },
    { slug: "jayanagar", name: "Jayanagar" },
    { slug: "bannerghatta-road", name: "Bannerghatta Road & IBC" },
    { slug: "malleshwaram", name: "Malleshwaram & Rajajinagar" },
    { slug: "yeshwanthpur", name: "Yeshwanthpur & Peenya" },
    { slug: "yelahanka", name: "Yelahanka & North Bengaluru" },
    { slug: "banashankari", name: "Banashankari & Global Village" },
    { slug: "adugodi", name: "Adugodi" },
  ],
  "hyderabad": [
    { slug: "hitec-city", name: "HITEC City" },
    { slug: "gachibowli", name: "Gachibowli" },
    { slug: "financial-district", name: "Financial District" },
    { slug: "madhapur", name: "Madhapur" },
    { slug: "raidurg", name: "Raidurg Knowledge City" },
    { slug: "kondapur", name: "Kondapur" },
    { slug: "kokapet", name: "Kokapet & Neopolis" },
    { slug: "manikonda", name: "Manikonda" },
    { slug: "jubilee-hills", name: "Jubilee Hills" },
    { slug: "banjara-hills", name: "Banjara Hills" },
    { slug: "begumpet", name: "Begumpet & Somajiguda" },
    { slug: "kukatpally", name: "Kukatpally & Miyapur" },
    { slug: "uppal", name: "Uppal & Pocharam" },
    { slug: "secunderabad", name: "Secunderabad" },
  ],
  "delhi-ncr": [
    { slug: "cyber-city", name: "Cyber City (Gurugram)" },
    { slug: "sector-62-noida", name: "Sector 62 (Noida)" },
    { slug: "golf-course-road", name: "Golf Course Road" },
    { slug: "udyog-vihar", name: "Udyog Vihar" },
  ],
  "mumbai": [
    { slug: "bkc", name: "Bandra Kurla Complex (BKC)" },
    { slug: "powai", name: "Powai & Hiranandani" },
    { slug: "lower-parel", name: "Lower Parel & Worli" },
    { slug: "andheri-east", name: "Andheri East & SEEPZ" },
    { slug: "goregaon", name: "Goregaon East & NESCO" },
    { slug: "malad", name: "Malad Mindspace" },
    { slug: "vikhroli", name: "Vikhroli & Kanjurmarg" },
    { slug: "thane", name: "Thane" },
    { slug: "airoli", name: "Airoli Mindspace" },
    { slug: "vashi", name: "Vashi & Navi Mumbai" },
    { slug: "belapur", name: "Belapur & Kharghar" },
    { slug: "nariman-point", name: "Nariman Point & Fort" },
    { slug: "bandra-west", name: "Bandra West" },
  ],
  "pune": [
    { slug: "hinjewadi", name: "Hinjewadi IT Park" },
    { slug: "kharadi", name: "Kharadi EON Free Zone" },
    { slug: "magarpatta", name: "Magarpatta Cybercity" },
    { slug: "baner", name: "Baner & Balewadi" },
  ],
  "chennai": [
    { slug: "omr", name: "OMR IT Corridor" },
    { slug: "taramani", name: "Taramani & TIDEL Park" },
    { slug: "perungudi", name: "Perungudi" },
    { slug: "thoraipakkam", name: "Thoraipakkam" },
    { slug: "sholinganallur", name: "Sholinganallur & Karapakkam" },
    { slug: "siruseri", name: "Siruseri SIPCOT IT Park" },
    { slug: "guindy", name: "Guindy Industrial Estate" },
    { slug: "porur", name: "Porur & DLF IT Park" },
    { slug: "nungambakkam", name: "Nungambakkam & Anna Salai" },
    { slug: "velachery", name: "Velachery" },
    { slug: "ambattur", name: "Ambattur & Anna Nagar" },
    { slug: "adyar", name: "Adyar & IITM Research Park" },
    { slug: "tambaram", name: "Tambaram & MEPZ" },
  ],
  "kolkata": [
    { slug: "sector-v", name: "Sector V, Salt Lake" },
    { slug: "new-town", name: "New Town & Rajarhat" },
  ],
  "kochi": [
    { slug: "infopark", name: "Infopark Kochi" },
    { slug: "kakkanad", name: "Kakkanad SmartCity" },
  ],
  "silicon-valley": [
    { slug: "soma", name: "SoMa" },
    { slug: "mission", name: "Mission District" },
    { slug: "financial-district", name: "Financial District" },
    { slug: "south-sf", name: "South San Francisco" },
  ],
  "new-york": [
    { slug: "midtown", name: "Midtown" },
    { slug: "flatiron", name: "Flatiron" },
    { slug: "hudson-yards", name: "Hudson Yards" },
    { slug: "chelsea", name: "Chelsea" },
  ],
  "seattle": [
    { slug: "downtown", name: "Downtown" },
    { slug: "bellevue", name: "Bellevue" },
    { slug: "pioneer-square", name: "Pioneer Square" },
  ],
  "austin": [
    { slug: "downtown", name: "Downtown" },
    { slug: "barton-hills", name: "Barton Hills" },
  ],
  "boston": [
    { slug: "fenway", name: "Fenway-Kenmore" },
    { slug: "cambridge", name: "Cambridge" },
    { slug: "somerville", name: "Somerville" },
  ],
  "los-angeles": [
    { slug: "west-la", name: "West LA" },
    { slug: "culver-city", name: "Culver City" },
    { slug: "west-adams", name: "West Adams" },
  ],
  "chicago": [
    { slug: "fulton-market", name: "Fulton Market" },
    { slug: "loop", name: "The Loop" },
    { slug: "river-north", name: "River North" },
  ],
  "denver": [
    { slug: "lodo", name: "LoDo" },
    { slug: "rino", name: "RiNo" },
    { slug: "boulder", name: "Boulder" },
  ],
  "atlanta": [
    { slug: "midtown", name: "Midtown" },
    { slug: "buckhead", name: "Buckhead" },
    { slug: "tech-square", name: "Tech Square" },
  ],
  "san-diego": [
    { slug: "utc-la-jolla", name: "UTC / La Jolla" },
    { slug: "downtown-sd", name: "Downtown" },
    { slug: "sorrento-valley", name: "Sorrento Valley" },
  ],
  "london": [
    { slug: "shoreditch", name: "Silicon Roundabout / Shoreditch" },
    { slug: "soho", name: "Soho & Fitzrovia" },
    { slug: "city", name: "City of London" },
  ],
  "toronto": [
    { slug: "downtown-to", name: "Downtown Toronto" },
    { slug: "king-west", name: "King West" },
    { slug: "financial-district", name: "Financial District" },
  ],
  "vancouver": [
    { slug: "downtown", name: "Downtown Vancouver" },
    { slug: "yaletown", name: "Yaletown" },
  ],
  "montreal": [
    { slug: "mile-end", name: "Mile End" },
    { slug: "downtown", name: "Downtown Montreal" },
  ],
  "waterloo": [
    { slug: "innovation-district", name: "Innovation District" },
  ],
  "ottawa": [
    { slug: "kanata", name: "Kanata North" },
    { slug: "downtown", name: "Downtown Ottawa" },
  ],
  "calgary": [
    { slug: "downtown", name: "Downtown Calgary" },
  ],
  "berlin": [
    { slug: "mitte", name: "Mitte" },
    { slug: "kreuzberg", name: "Kreuzberg" },
    { slug: "prenzlauer-berg", name: "Prenzlauer Berg" },
  ],
  "munich": [
    { slug: "schwabing", name: "Schwabing" },
    { slug: "maxvorstadt", name: "Maxvorstadt" },
  ],
  "frankfurt": [
    { slug: "innenstadt", name: "Innenstadt & Bankenviertel" },
    { slug: "sachsenhausen", name: "Sachsenhausen" },
  ],
  "hamburg": [
    { slug: "hafencity", name: "HafenCity" },
    { slug: "altona", name: "Altona" },
  ],
  "singapore": [
    { slug: "marina-bay", name: "Marina Bay & Downtown" },
    { slug: "one-north", name: "One-North & Buona Vista" },
    { slug: "tanjong-pagar", name: "Tanjong Pagar" },
    { slug: "raffles-place", name: "Raffles Place" },
    { slug: "changi-business-park", name: "Changi Business Park" },
    { slug: "jurong", name: "Jurong Innovation District" },
  ],
  "paris": [
    { slug: "station-f", name: "Station F / 13th Arr." },
    { slug: "sentier", name: "Silicon Sentier" },
    { slug: "la-defense", name: "La Défense" },
  ],
  "lyon": [
    { slug: "confluence", name: "La Confluence" },
    { slug: "part-dieu", name: "Part-Dieu" },
  ],
  "toulouse": [
    { slug: "centre-ville", name: "Centre Ville" },
  ],
  "bordeaux": [
    { slug: "euratlantique", name: "Euratlantique" },
  ],
  "marseille": [
    { slug: "euromediterranee", name: "Euroméditerranée" },
  ],
  "nantes": [
    { slug: "ile-de-nantes", name: "Île de Nantes" },
  ],
  "amsterdam": [
    { slug: "zuidas", name: "Zuidas Financial Dist." },
    { slug: "centrum", name: "Centrum" },
    { slug: "amsterdam-noord", name: "Amsterdam-Noord" },
  ],
  "rotterdam": [
    { slug: "kop-van-zuid", name: "Kop van Zuid" },
    { slug: "centrum", name: "Centrum" },
  ],
  "eindhoven": [
    { slug: "brainport", name: "High Tech Campus / Brainport" },
    { slug: "strijp-s", name: "Strijp-S" },
  ],
  "dublin": [
    { slug: "silicon-docks", name: "Silicon Docks / Grand Canal" },
    { slug: "docklands", name: "North Wall Docklands" },
  ],
  "cork": [
    { slug: "city-centre", name: "City Centre" },
    { slug: "mahon", name: "Mahon Tech Park" },
  ],
  "dubai": [
    { slug: "difc", name: "DIFC" },
    { slug: "internet-city", name: "Dubai Internet City" },
    { slug: "downtown-dubai", name: "Downtown Dubai" },
  ],
  "abu-dhabi": [
    { slug: "adgm", name: "Abu Dhabi Global Market (ADGM)" },
    { slug: "masdar-city", name: "Masdar City" },
    { slug: "hub71", name: "Hub71" },
  ],
  "sharjah": [
    { slug: "srti-park", name: "SRTI Park" },
  ],
  "ras-al-khaimah": [
    { slug: "rakez", name: "RAKEZ Free Zone" },
  ],
  "tokyo": [
    { slug: "shibuya", name: "Shibuya Bit Valley" },
    { slug: "roppongi", name: "Roppongi Hills" },
    { slug: "marunouchi", name: "Marunouchi" },
  ],
  "osaka": [
    { slug: "umeda", name: "Umeda" },
    { slug: "namba", name: "Namba" },
  ],
  "sydney": [
    { slug: "tech-central", name: "Tech Central / Surry Hills" },
    { slug: "barangaroo", name: "Barangaroo" },
    { slug: "cbd", name: "Sydney CBD" },
  ],
  "melbourne": [
    { slug: "cbd", name: "Melbourne CBD" },
    { slug: "richmond", name: "Richmond & Cremorne" },
  ],
  "brisbane": [
    { slug: "cbd", name: "Brisbane CBD" },
    { slug: "fortitude-valley", name: "Fortitude Valley" },
  ],
};

export const KNOWN_HUB_COUNTS: Record<string, number> = {
  "bengaluru": 0,
  "delhi-ncr": 0,
  "mumbai": 0,
  "pune": 0,
  "chennai": 0,
  "hyderabad": 0,
  "kolkata": 0,
  "kochi": 0,
  "silicon-valley": 0,
  "new-york": 0,
  "seattle": 0,
  "austin": 0,
  "boston": 0,
  "los-angeles": 0,
  "chicago": 0,
  "denver": 0,
  "atlanta": 0,
  "san-diego": 0,
  "london": 0,
  "toronto": 0,
  "vancouver": 0,
  "montreal": 0,
  "waterloo": 0,
  "ottawa": 0,
  "calgary": 0,
  "berlin": 0,
  "munich": 0,
  "frankfurt": 0,
  "hamburg": 0,
  "singapore": 0,
  "dubai": 0,
  "abu-dhabi": 0,
  "sharjah": 0,
  "ras-al-khaimah": 0,
  "paris": 0,
  "lyon": 0,
  "toulouse": 0,
  "bordeaux": 0,
  "marseille": 0,
  "nantes": 0,
  "amsterdam": 0,
  "rotterdam": 0,
  "eindhoven": 0,
  "dublin": 0,
  "cork": 0,
  "tokyo": 0,
  "osaka": 0,
  "sydney": 0,
  "melbourne": 0,
  "brisbane": 0,
};

export function matchesHub(
  c: { city?: string | null; locality?: string | null; address_line_1?: string | null; country_code?: string | null },
  hub: TechHub
): boolean {
  const cc = (c.country_code || "").trim().toUpperCase();
  if (cc && hub.countryCode && cc !== hub.countryCode) {
    return false;
  }

  const city = (c.city || "").toLowerCase().trim();
  const loc = (c.locality || "").toLowerCase().trim();
  const addr = (c.address_line_1 || "").toLowerCase().trim();

  if (hub.id === "bengaluru") {
    if (city.includes("bangalore") || city.includes("bengaluru") || loc.includes("bangalore") || loc.includes("bengaluru")) {
      return true;
    }
    // Exclude other distinct Indian and global hubs
    if (
      city.includes("hyderabad") ||
      city.includes("delhi") ||
      city.includes("gurugram") ||
      city.includes("gurgaon") ||
      city.includes("noida") ||
      city.includes("mumbai") ||
      city.includes("chennai") ||
      city.includes("pune") ||
      city.includes("kolkata") ||
      city.includes("kochi") ||
      loc.includes("hyderabad") ||
      loc.includes("delhi") ||
      loc.includes("gurugram") ||
      loc.includes("gurgaon") ||
      loc.includes("noida") ||
      loc.includes("mumbai") ||
      loc.includes("bkc") ||
      loc.includes("powai") ||
      loc.includes("chennai") ||
      loc.includes("omr") ||
      loc.includes("sholinganallur") ||
      loc.includes("pune") ||
      loc.includes("hinjewadi") ||
      loc.includes("kharadi") ||
      loc.includes("kolkata") ||
      loc.includes("salt lake") ||
      loc.includes("kochi") ||
      loc.includes("infopark") ||
      addr.includes("hyderabad") ||
      addr.includes("delhi") ||
      addr.includes("mumbai") ||
      addr.includes("chennai") ||
      addr.includes("pune") ||
      addr.includes("kolkata") ||
      addr.includes("kochi")
    ) {
      return false;
    }
    return !city; // default unassigned is bengaluru
  }

  if (hub.id === "hyderabad") {
    return (
      city.includes("hyderabad") ||
      loc.includes("hyderabad") ||
      loc.includes("hitec") ||
      loc.includes("gachibowli") ||
      loc.includes("madhapur") ||
      loc.includes("financial district") ||
      loc.includes("kondapur") ||
      addr.includes("hyderabad")
    );
  }

  if (hub.id === "delhi-ncr" || hub.id === "delhi") {
    return (
      city.includes("delhi") ||
      city.includes("gurugram") ||
      city.includes("gurgaon") ||
      city.includes("noida") ||
      loc.includes("delhi") ||
      loc.includes("gurugram") ||
      loc.includes("gurgaon") ||
      loc.includes("noida") ||
      loc.includes("cyber city") ||
      loc.includes("cyberhub") ||
      loc.includes("udyog vihar") ||
      addr.includes("delhi") ||
      addr.includes("gurugram") ||
      addr.includes("noida")
    );
  }

  if (hub.id === "mumbai") {
    return (
      city.includes("mumbai") ||
      city.includes("navi mumbai") ||
      city.includes("thane") ||
      loc.includes("mumbai") ||
      loc.includes("bkc") ||
      loc.includes("bandra") ||
      loc.includes("powai") ||
      loc.includes("lower parel") ||
      loc.includes("andheri") ||
      loc.includes("vikhroli") ||
      loc.includes("goregaon") ||
      loc.includes("ghansoli") ||
      addr.includes("mumbai")
    );
  }

  if (hub.id === "chennai") {
    return (
      city.includes("chennai") ||
      city.includes("madras") ||
      loc.includes("chennai") ||
      loc.includes("omr") ||
      loc.includes("sholinganallur") ||
      loc.includes("taramani") ||
      loc.includes("siruseri") ||
      loc.includes("guindy") ||
      loc.includes("perungudi") ||
      loc.includes("guduvanchery") ||
      loc.includes("tidel") ||
      addr.includes("chennai")
    );
  }

  if (hub.id === "pune") {
    return (
      city.includes("pune") ||
      loc.includes("pune") ||
      loc.includes("hinjewadi") ||
      loc.includes("kharadi") ||
      loc.includes("magarpatta") ||
      loc.includes("baner") ||
      loc.includes("balewadi") ||
      loc.includes("kalyani nagar") ||
      loc.includes("yerwada") ||
      addr.includes("pune")
    );
  }

  if (hub.id === "kolkata") {
    return (
      city.includes("kolkata") ||
      city.includes("calcutta") ||
      loc.includes("kolkata") ||
      loc.includes("salt lake") ||
      loc.includes("rajarhat") ||
      loc.includes("new town") ||
      loc.includes("sector v") ||
      addr.includes("kolkata")
    );
  }

  if (hub.id === "kochi") {
    return (
      city.includes("kochi") ||
      city.includes("cochin") ||
      loc.includes("kochi") ||
      loc.includes("infopark") ||
      loc.includes("kakkanad") ||
      loc.includes("smartcity") ||
      addr.includes("kochi")
    );
  }

  if (hub.id === "silicon-valley") {
    return (
      city.includes("san francisco") ||
      city.includes("mountain view") ||
      city.includes("palo alto") ||
      city.includes("sunnyvale") ||
      city.includes("san jose") ||
      city.includes("menlo park") ||
      loc.includes("silicon valley") ||
      loc.includes("bay area")
    );
  }

  if (hub.id === "new-york") return city.includes("new york") || city.includes("nyc") || loc.includes("manhattan") || loc.includes("brooklyn") || loc.includes("flatiron") || loc.includes("chelsea");
  if (hub.id === "seattle") return city.includes("seattle") || city.includes("bellevue") || city.includes("redmond") || loc.includes("seattle") || loc.includes("bellevue") || addr.includes("seattle");
  if (hub.id === "austin") return city.includes("austin") || loc.includes("austin") || addr.includes("austin");
  if (hub.id === "boston") return city.includes("boston") || city.includes("cambridge") || city.includes("somerville") || loc.includes("boston") || loc.includes("cambridge") || addr.includes("boston");
  if (hub.id === "los-angeles") return city.includes("los angeles") || city.includes("santa monica") || city.includes("culver city") || city.includes("glendale") || loc.includes("los angeles") || loc.includes("culver") || addr.includes("los angeles");
  if (hub.id === "chicago") return city.includes("chicago") || loc.includes("chicago") || addr.includes("chicago") || loc.includes("fulton market") || loc.includes("loop");
  if (hub.id === "denver") return city.includes("denver") || city.includes("boulder") || loc.includes("denver") || loc.includes("boulder") || addr.includes("denver");
  if (hub.id === "atlanta") return city.includes("atlanta") || loc.includes("atlanta") || addr.includes("atlanta") || loc.includes("midtown");
  if (hub.id === "san-diego") return city.includes("san diego") || city.includes("la jolla") || loc.includes("san diego") || addr.includes("san diego");
  if (hub.id === "london") return city.includes("london") || loc.includes("london") || addr.includes("london") || loc.includes("shoreditch");
  if (hub.id === "toronto") return city.includes("toronto") || loc.includes("toronto") || addr.includes("toronto");
  if (hub.id === "vancouver") return city.includes("vancouver") || loc.includes("vancouver") || addr.includes("vancouver");
  if (hub.id === "montreal") return city.includes("montreal") || loc.includes("montreal") || addr.includes("montreal");
  if (hub.id === "waterloo") return city.includes("waterloo") || city.includes("kitchener") || loc.includes("waterloo") || loc.includes("kitchener") || addr.includes("waterloo");
  if (hub.id === "ottawa") return city.includes("ottawa") || city.includes("kanata") || loc.includes("ottawa") || addr.includes("ottawa");
  if (hub.id === "calgary") return city.includes("calgary") || loc.includes("calgary") || addr.includes("calgary");
  if (hub.id === "berlin") return city.includes("berlin") || loc.includes("berlin") || addr.includes("berlin");
  if (hub.id === "munich") return city.includes("munich") || city.includes("münchen") || loc.includes("munich") || addr.includes("munich");
  if (hub.id === "frankfurt") return city.includes("frankfurt") || loc.includes("frankfurt") || addr.includes("frankfurt");
  if (hub.id === "hamburg") return city.includes("hamburg") || loc.includes("hamburg") || addr.includes("hamburg");
  if (hub.id === "singapore") return city.includes("singapore") || loc.includes("singapore") || addr.includes("singapore");
  if (hub.id === "dubai") return city.includes("dubai") || loc.includes("dubai");
  if (hub.id === "abu-dhabi") return city.includes("abu dhabi") || loc.includes("abu dhabi") || addr.includes("abu dhabi") || loc.includes("adgm") || loc.includes("hub71");
  if (hub.id === "sharjah") return city.includes("sharjah") || loc.includes("sharjah") || addr.includes("sharjah");
  if (hub.id === "ras-al-khaimah") return city.includes("ras al khaimah") || city.includes("rak") || loc.includes("ras al khaimah") || loc.includes("rakez");
  if (hub.id === "paris") return city.includes("paris") || loc.includes("paris") || addr.includes("paris");
  if (hub.id === "lyon") return city.includes("lyon") || loc.includes("lyon") || addr.includes("lyon");
  if (hub.id === "toulouse") return city.includes("toulouse") || loc.includes("toulouse") || addr.includes("toulouse");
  if (hub.id === "bordeaux") return city.includes("bordeaux") || loc.includes("bordeaux") || addr.includes("bordeaux");
  if (hub.id === "marseille") return city.includes("marseille") || loc.includes("marseille") || addr.includes("marseille");
  if (hub.id === "nantes") return city.includes("nantes") || loc.includes("nantes") || addr.includes("nantes");
  if (hub.id === "amsterdam") return city.includes("amsterdam") || loc.includes("amsterdam") || addr.includes("amsterdam");
  if (hub.id === "rotterdam") return city.includes("rotterdam") || loc.includes("rotterdam") || addr.includes("rotterdam");
  if (hub.id === "eindhoven") return city.includes("eindhoven") || loc.includes("eindhoven") || addr.includes("eindhoven");
  if (hub.id === "dublin") return city.includes("dublin") || loc.includes("dublin") || addr.includes("dublin");
  if (hub.id === "cork") return city.includes("cork") || loc.includes("cork") || addr.includes("cork");
  if (hub.id === "tokyo") return city.includes("tokyo") || loc.includes("tokyo") || addr.includes("tokyo") || loc.includes("shibuya");
  if (hub.id === "osaka") return city.includes("osaka") || loc.includes("osaka") || addr.includes("osaka");
  if (hub.id === "sydney") return city.includes("sydney") || loc.includes("sydney") || addr.includes("sydney") || loc.includes("surry hills");
  if (hub.id === "melbourne") return city.includes("melbourne") || loc.includes("melbourne") || addr.includes("melbourne");
  if (hub.id === "brisbane") return city.includes("brisbane") || loc.includes("brisbane") || addr.includes("brisbane");

  return city.includes(hub.name.toLowerCase()) || loc.includes(hub.name.toLowerCase());
}

/** City names that place a company in a hub; shared by the company list and the filter counts so both agree. */
const HUB_CITY_TERMS: Record<string, string[]> = {
  bengaluru: ["bangalore", "bengaluru"],
  bangalore: ["bangalore", "bengaluru"],
  "delhi-ncr": ["delhi", "gurugram", "noida"],
  delhi: ["delhi", "gurugram", "noida"],
  mumbai: ["mumbai"],
  chennai: ["chennai"],
  pune: ["pune"],
  hyderabad: ["hyderabad"],
  kolkata: ["kolkata"],
  kochi: ["kochi"],
  "silicon-valley": ["san francisco", "palo alto", "mountain view", "sunnyvale", "san jose", "menlo park"],
  siliconvalley: ["san francisco", "palo alto", "mountain view", "sunnyvale", "san jose", "menlo park"],
  "new-york": ["new york", "brooklyn", "manhattan"],
  seattle: ["seattle", "bellevue", "redmond"],
  austin: ["austin"],
  boston: ["boston", "cambridge", "somerville"],
  "los-angeles": ["los angeles", "santa monica", "culver city", "glendale"],
  chicago: ["chicago"],
  denver: ["denver", "boulder"],
  atlanta: ["atlanta"],
  "san-diego": ["san diego", "la jolla", "san marcos"],
  london: ["london"],
  toronto: ["toronto"],
  berlin: ["berlin"],
  singapore: ["singapore"],
  paris: ["paris"],
  amsterdam: ["amsterdam"],
  dublin: ["dublin"],
  tokyo: ["tokyo"],
  sydney: ["sydney"],
  dubai: ["dubai"],
  "abu-dhabi": ["abu dhabi", "abudhabi"],
  abudhabi: ["abu dhabi", "abudhabi"],
  sharjah: ["sharjah"],
  "ras-al-khaimah": ["ras al khaimah", "rak"],
  melbourne: ["melbourne"],
  brisbane: ["brisbane"],
  vancouver: ["vancouver", "burnaby", "richmond"],
  montreal: ["montreal"],
  waterloo: ["waterloo", "kitchener"],
  ottawa: ["ottawa"],
  calgary: ["calgary"],
  munich: ["munich"],
  frankfurt: ["frankfurt"],
  hamburg: ["hamburg"],
  rotterdam: ["rotterdam"],
  eindhoven: ["eindhoven"],
  cork: ["cork"],
  osaka: ["osaka"],
  lyon: ["lyon"],
  toulouse: ["toulouse"],
  bordeaux: ["bordeaux"],
  marseille: ["marseille"],
  nantes: ["nantes"],
};

/** Lowercase city terms for a hub id; an unknown id falls back to its own name. */
export function hubCityTerms(hubId: string): string[] {
  const id = hubId.trim().toLowerCase();
  const known = HUB_CITY_TERMS[id];
  if (known) return known;
  const fallback = id.replace(/-/g, " ").replace(/[^a-z0-9 ]/g, "").trim();
  return fallback ? [fallback] : [];
}