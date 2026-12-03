const KNOWN_BRAND_DOMAINS: Record<string, string> = {
  infosys: "infosys.com",
  wipro: "wipro.com",
  tcs: "tcs.com",
  "tata consultancy": "tcs.com",
  "tata elxsi": "tataelxsi.com",
  cognizant: "cognizant.com",
  accenture: "accenture.com",
  ibm: "ibm.com",
  microsoft: "microsoft.com",
  google: "google.com",
  amazon: "amazon.com",
  apple: "apple.com",
  meta: "meta.com",
  facebook: "meta.com",
  flipkart: "flipkart.com",
  swiggy: "swiggy.com",
  zomato: "zomato.com",
  uber: "uber.com",
  ola: "olacabs.com",
  razorpay: "razorpay.com",
  phonepe: "phonepe.com",
  paytm: "paytm.com",
  cred: "cred.club",
  zerodha: "zerodha.com",
  groww: "groww.in",
  postman: "postman.com",
  browserstack: "browserstack.com",
  freshworks: "freshworks.com",
  zoho: "zoho.com",
  inmobi: "inmobi.com",
  hasura: "hasura.io",
  zepto: "zeptonow.com",
  blinkit: "blinkit.com",
  bigbasket: "bigbasket.com",
  myntra: "myntra.com",
  nykaa: "nykaa.com",
  meesho: "meesho.com",
  cult: "cult.fit",
  "cult.fit": "cult.fit",
  "cure.fit": "cult.fit",
  starbucks: "starbucks.com",
  "third wave": "thirdwavecoffeeroasters.com",
  "blue tokai": "bluetokaicoffee.com",
  "cafe coffee day": "cafecoffeeday.com",
  manipal: "manipalhospitals.com",
  apollo: "apollohospitals.com",
  fortis: "fortishealthcare.com",
  narayana: "narayanahealth.org",
  hrudayalaya: "narayanahealth.org",
  euroschool: "euroschoolindia.com",
  aster: "asterhospitals.in",
  cloudnine: "cloudninecare.com",
  "sakra world": "sakraworldhospital.com",
  decathlon: "decathlon.in",
  ikea: "ikea.com",
  zara: "zara.com",
  "h&m": "hm.com",
  nike: "nike.com",
  adidas: "adidas.com",
  puma: "puma.com",
  hdfc: "hdfcbank.com",
  icici: "icicibank.com",
  sbi: "sbi.co.in",
  "state bank": "sbi.co.in",
  axis: "axisbank.com",
  kotak: "kotak.com",
  cisco: "cisco.com",
  intel: "intel.com",
  nvidia: "nvidia.com",
  amd: "amd.com",
  qualcomm: "qualcomm.com",
  oracle: "oracle.com",
  sap: "sap.com",
  salesforce: "salesforce.com",
  servicenow: "servicenow.com",
  adobe: "adobe.com",
  dell: "dell.com",
  hp: "hp.com",
  lenovo: "lenovo.com",
  bosch: "bosch.in",
  siemens: "siemens.com",
  honeywell: "honeywell.com",
  schneider: "se.com",
  abb: "abb.com",
  deloitte: "deloitte.com",
  pwc: "pwc.com",
  ey: "ey.com",
  kpmg: "kpmg.com",
  mckinsey: "mckinsey.com",
  bcg: "bcg.com",
  bain: "bain.com",
  goldman: "goldmansachs.com",
  "morgan stanley": "morganstanley.com",
  "jp morgan": "jpmorgan.com",
};

const graphemeSegmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

function knownBrandDomain(title?: string): string {
  if (!title) return "";
  const name = title.trim().toLowerCase();
  for (const [brand, domain] of Object.entries(KNOWN_BRAND_DOMAINS)) {
    if (name === brand || (name.startsWith(brand) && /^[^\p{L}\p{N}]/u.test(name.slice(brand.length)))) {
      return domain;
    }
  }
  return "";
}

export function getCompanyDomain(website?: string | null, title?: string): string {
  if (website?.trim()) {
    try {
      const value = website.trim();
      const parsed = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
      const host = parsed.hostname.replace(/^www\./, "").replace(/\.$/, "");
      if (host.includes(".") && !host.endsWith(".localhost")) return host;
    } catch {
      // An invalid website can still have a recognized brand name.
    }
  }
  return knownBrandDomain(title);
}

export function isKnownBrand(title?: string): boolean {
  return Boolean(knownBrandDomain(title));
}

export function getCompanyLogoUrl(website?: string | null, title?: string): string {
  const domain = getCompanyDomain(website, title);
  return domain ? `/api/company-logo?domain=${encodeURIComponent(domain)}&fallback=none` : "";
}

export function getCompanyInitials(title: string): string {
  const cleanTitle = title
    .replace(/\b(Pvt|Ltd|Limited|Technologies|Tech|Labs|Hospital|School|Cafe|Solutions)\b/gi, "")
    .trim();
  const segments = (value: string) => Array.from(
    graphemeSegmenter.segment(value),
    (item) => item.segment,
  ).filter((item) => /[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(item));
  const words = cleanTitle.split(/\s+/).filter((word) => segments(word).length > 0);
  const initials = words.length > 1
    ? `${segments(words[0])[0] ?? ""}${segments(words[1])[0] ?? ""}`
    : segments(words[0] || title).slice(0, 2).join("");
  return initials.toUpperCase() || "CO";
}
