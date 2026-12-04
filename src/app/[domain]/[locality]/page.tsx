import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { GlobalTechExplorer } from "@/components/global-tech-explorer";
import { ALL_COMPANIES, loadHubInitialData, loadHubView } from "@/lib/atlas/hub-engine";
import type { HubCompany } from "@/lib/atlas/hub-model";
import { GLOBAL_TECH_HUBS, KNOWN_HUB_LOCALITIES } from "@/lib/constants/tech-hubs";


export const revalidate = 3600;

const LOCALITY_COORDS: Record<string, { lat: number; lng: number; zoom: number }> = {
  "whitefield": { lat: 12.9698, lng: 77.75, zoom: 14 },
  "koramangala": { lat: 12.9352, lng: 77.6245, zoom: 14 },
  "electronic-city": { lat: 12.8452, lng: 77.6602, zoom: 14 },
  "outer-ring-road": { lat: 12.9279, lng: 77.6833, zoom: 14 },
  "bellandur": { lat: 12.926, lng: 77.6762, zoom: 14 },
  "indiranagar": { lat: 12.9784, lng: 77.6408, zoom: 14 },
  "hsr-layout": { lat: 12.9121, lng: 77.6446, zoom: 14 },
  "adugodi": { lat: 12.9438, lng: 77.6074, zoom: 14 },
  "manyata": { lat: 13.0489, lng: 77.62, zoom: 14 },
  "marathahalli": { lat: 12.9591, lng: 77.6974, zoom: 14 },
  "hebbal": { lat: 13.0358, lng: 77.597, zoom: 14 },
  "mg-road": { lat: 12.9754, lng: 77.6024, zoom: 14 },
  "domlur": { lat: 12.9606, lng: 77.6417, zoom: 14 },
  "bagmane": { lat: 12.9858, lng: 77.6631, zoom: 14 },
  "mahadevapura": { lat: 12.9866, lng: 77.6978, zoom: 14 },
  "sarjapur-road": { lat: 12.912, lng: 77.696, zoom: 14 },
  "btm-layout": { lat: 12.9166, lng: 77.6101, zoom: 14 },
  "jp-nagar": { lat: 12.9081, lng: 77.5959, zoom: 14 },
  "jayanagar": { lat: 12.925, lng: 77.5938, zoom: 14 },
  "bannerghatta-road": { lat: 12.9015, lng: 77.5998, zoom: 14 },
  "malleshwaram": { lat: 13.0031, lng: 77.5643, zoom: 14 },
  "yeshwanthpur": { lat: 13.025, lng: 77.54, zoom: 14 },
  "yelahanka": { lat: 13.1007, lng: 77.5963, zoom: 14 },
  "banashankari": { lat: 12.922, lng: 77.545, zoom: 14 },
  "hitec-city": { lat: 17.4435, lng: 78.3772, zoom: 14 },
  "gachibowli": { lat: 17.4401, lng: 78.3489, zoom: 14 },
  "financial-district": { lat: 17.4156, lng: 78.3428, zoom: 14 },
  "madhapur": { lat: 17.4483, lng: 78.3915, zoom: 14 },
  "raidurg": { lat: 17.4339, lng: 78.3758, zoom: 14 },
  "kondapur": { lat: 17.4622, lng: 78.3568, zoom: 14 },
  "kokapet": { lat: 17.3924, lng: 78.3292, zoom: 14 },
  "manikonda": { lat: 17.405, lng: 78.384, zoom: 14 },
  "jubilee-hills": { lat: 17.4326, lng: 78.4071, zoom: 14 },
  "banjara-hills": { lat: 17.4256, lng: 78.4426, zoom: 14 },
  "begumpet": { lat: 17.4437, lng: 78.4631, zoom: 14 },
  "kukatpally": { lat: 17.4948, lng: 78.3996, zoom: 14 },
  "uppal": { lat: 17.4065, lng: 78.5591, zoom: 14 },
  "secunderabad": { lat: 17.4399, lng: 78.4983, zoom: 14 },
  "cyber-city": { lat: 28.495, lng: 77.089, zoom: 14 },
  "sector-62-noida": { lat: 28.6258, lng: 77.3653, zoom: 14 },
  "bkc": { lat: 19.0657, lng: 72.8687, zoom: 14 },
  "powai": { lat: 19.1176, lng: 72.906, zoom: 14 },
  "lower-parel": { lat: 18.9977, lng: 72.8311, zoom: 14 },
  "andheri-east": { lat: 19.1136, lng: 72.8697, zoom: 14 },
  "goregaon": { lat: 19.1551, lng: 72.852, zoom: 14 },
  "malad": { lat: 19.1828, lng: 72.8364, zoom: 14 },
  "vikhroli": { lat: 19.1116, lng: 72.9278, zoom: 14 },
  "thane": { lat: 19.2, lng: 72.956, zoom: 14 },
  "airoli": { lat: 19.1579, lng: 72.999, zoom: 14 },
  "vashi": { lat: 19.0771, lng: 72.9986, zoom: 14 },
  "belapur": { lat: 19.033, lng: 73.0297, zoom: 14 },
  "nariman-point": { lat: 18.9281, lng: 72.824, zoom: 14 },
  "bandra-west": { lat: 19.0596, lng: 72.8295, zoom: 14 },
  "hinjewadi": { lat: 18.5913, lng: 73.7389, zoom: 14 },
  "kharadi": { lat: 18.5514, lng: 73.9348, zoom: 14 },
  "magarpatta": { lat: 18.5158, lng: 73.9272, zoom: 14 },
  "baner": { lat: 18.559, lng: 73.7868, zoom: 14 },
  "omr": { lat: 12.901, lng: 80.2279, zoom: 14 },
  "taramani": { lat: 12.9863, lng: 80.2432, zoom: 14 },
  "perungudi": { lat: 12.9636, lng: 80.2468, zoom: 14 },
  "thoraipakkam": { lat: 12.941, lng: 80.236, zoom: 14 },
  "sholinganallur": { lat: 12.901, lng: 80.2279, zoom: 14 },
  "siruseri": { lat: 12.8285, lng: 80.2185, zoom: 14 },
  "guindy": { lat: 13.0102, lng: 80.2157, zoom: 14 },
  "porur": { lat: 13.0213, lng: 80.1753, zoom: 14 },
  "nungambakkam": { lat: 13.0604, lng: 80.2496, zoom: 14 },
  "velachery": { lat: 12.9755, lng: 80.2207, zoom: 14 },
  "ambattur": { lat: 13.0956, lng: 80.1657, zoom: 14 },
  "adyar": { lat: 12.9906, lng: 80.2422, zoom: 14 },
  "tambaram": { lat: 12.9249, lng: 80.12, zoom: 14 },
  "sector-v": { lat: 22.5804, lng: 88.4378, zoom: 14 },
  "infopark": { lat: 10.0104, lng: 76.3608, zoom: 14 },
};

function matchLocality(c: HubCompany, localitySlug: string): boolean {
  const q = localitySlug.toLowerCase().replace(/-/g, " ").trim();
  const text = `${c.title || ""} ${c.locality || ""} ${c.address_line_1 || ""} ${c.short_description || ""}`.toLowerCase();
  if (text.includes(q)) return true;
  if (q === "whitefield" && (text.includes("itpb") || text.includes("itpl") || text.includes("epip") || text.includes("international tech park") || text.includes("kadugodi"))) return true;
  if (q === "electronic city" && (text.includes("ecity") || text.includes("e-city") || text.includes("electronics city") || text.includes("bommasandra"))) return true;
  if (q === "outer ring road" && (text.includes("orr") || text.includes("kadubeesanahalli") || text.includes("bellandur") || text.includes("devarabisanahalli") || text.includes("ecospace") || text.includes("ecoworld"))) return true;
  if (q === "hsr layout" && text.includes("hsr")) return true;
  if (q === "mg road" && (text.includes("cbd") || text.includes("brigade road") || text.includes("ashok nagar") || text.includes("richmond") || text.includes("lavelle") || text.includes("ulsoor"))) return true;
  if (q === "domlur" && (text.includes("embassy golflinks") || text.includes("egl"))) return true;
  if (q === "bagmane" && (text.includes("cv raman nagar") || text.includes("c.v. raman"))) return true;
  if (q === "mahadevapura" && (text.includes("doddanakundi") || text.includes("doddanekkundi") || text.includes("hoodi") || text.includes("brookefield") || text.includes("kr puram"))) return true;
  if (q === "sarjapur road" && (text.includes("sarjapur") || text.includes("kaikondrahalli") || text.includes("carmelaram"))) return true;
  if (q === "btm layout" && text.includes("btm")) return true;
  if (q === "bannerghatta road" && (text.includes("bannerghatta") || text.includes("ibc knowledge"))) return true;
  if (q === "malleshwaram" && (text.includes("malleswaram") || text.includes("rajajinagar") || text.includes("sadashivanagar"))) return true;
  if (q === "yeshwanthpur" && (text.includes("peenya") || text.includes("world trade center"))) return true;
  if (q === "yelahanka" && (text.includes("devanahalli") || text.includes("aerospace"))) return true;
  if (q === "banashankari" && (text.includes("kengeri") || text.includes("global village") || text.includes("basavanagudi"))) return true;
  if (q === "marathahalli" && (text.includes("yemalur") || text.includes("varthur") || text.includes("munnekollal"))) return true;
  if (q === "manyata" && (text.includes("nagawara") || text.includes("nagavara"))) return true;
  if (q === "hitec city" && (text.includes("hitec") || text.includes("hitech") || text.includes("cyberabad") || text.includes("madhapur") || text.includes("knowledge city"))) return true;
  if (q === "financial district" && (text.includes("nanakramguda") || text.includes("nanakaramguda") || text.includes("waverock"))) return true;
  if (q === "begumpet" && (text.includes("somajiguda") || text.includes("ameerpet") || text.includes("panjagutta"))) return true;
  if (q === "kukatpally" && (text.includes("kphb") || text.includes("miyapur") || text.includes("bachupally"))) return true;
  if (q === "uppal" && (text.includes("pocharam") || text.includes("nacharam"))) return true;
  if (q === "kokapet" && (text.includes("neopolis") || text.includes("gandipet"))) return true;
  if (q === "hinjewadi" && (text.includes("hinjewadi") || text.includes("hinjawadi") || text.includes("rajiv gandhi infotech"))) return true;
  if (q === "bkc" && (text.includes("bkc") || text.includes("bandra kurla"))) return true;
  if (q === "lower parel" && (text.includes("worli") || text.includes("prabhadevi") || text.includes("dadar"))) return true;
  if (q === "andheri east" && (text.includes("seepz") || text.includes("midc") || text.includes("marol") || text.includes("chakala"))) return true;
  if (q === "goregaon" && (text.includes("nesco") || text.includes("ram mandir"))) return true;
  if (q === "vikhroli" && (text.includes("kanjurmarg") || text.includes("bhandup") || text.includes("ghatkopar"))) return true;
  if (q === "vashi" && (text.includes("sanpada") || text.includes("navi mumbai"))) return true;
  if (q === "belapur" && (text.includes("kharghar") || text.includes("seawoods") || text.includes("nerul"))) return true;
  if (q === "airoli" && (text.includes("ghansoli") || text.includes("rabale") || text.includes("millennium business park"))) return true;
  if (q === "nariman point" && (text.includes("fort") || text.includes("colaba") || text.includes("churchgate"))) return true;
  if (q === "omr" && (text.includes("omr") || text.includes("old mahabalipuram") || text.includes("sholinganallur") || text.includes("taramani") || text.includes("siruseri") || text.includes("perungudi") || text.includes("thoraipakkam"))) return true;
  if (q === "taramani" && (text.includes("tidel") || text.includes("ascendas"))) return true;
  if (q === "sholinganallur" && (text.includes("karapakkam") || text.includes("elcot"))) return true;
  if (q === "siruseri" && (text.includes("sipcot") || text.includes("navalur") || text.includes("navaloor") || text.includes("kelambakkam"))) return true;
  if (q === "guindy" && (text.includes("olympia") || text.includes("ekkattuthangal"))) return true;
  if (q === "porur" && (text.includes("dlf") || text.includes("manapakkam") || text.includes("maduravoyal"))) return true;
  if (q === "nungambakkam" && (text.includes("anna salai") || text.includes("thousand lights") || text.includes("teynampet") || text.includes("egmore"))) return true;
  if (q === "ambattur" && (text.includes("kosmo") || text.includes("anna nagar"))) return true;
  if (q === "adyar" && (text.includes("iitm") || text.includes("research park"))) return true;
  if (q === "tambaram" && (text.includes("mepz") || text.includes("chromepet") || text.includes("pallavaram"))) return true;
  return false;
}

type Props = {
  params: Promise<{ domain: string; locality: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { domain: rawHub, locality: rawLocality } = await params;
  const hubSlug = decodeURIComponent(rawHub).trim().toLowerCase();
  const locSlug = decodeURIComponent(rawLocality).trim().toLowerCase();

  const hub = GLOBAL_TECH_HUBS.find((h) => h.id === hubSlug || h.name.toLowerCase() === hubSlug);
  const localities = hub ? KNOWN_HUB_LOCALITIES[hub.id] || [] : [];
  const locInfo = localities.find((l) => l.slug === locSlug) || {
    slug: locSlug,
    name: locSlug
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" "),
  };

  if (!hub) {
    return { title: "Directory | LocaToGo" };
  }

  const title = `Tech Companies in ${locInfo.name}, ${hub.name} | Startups, GCCs & Jobs | LocaToGo`;
  const description = `Directory of verified technology companies, software development firms, and active hiring positions in ${locInfo.name}, ${hub.name}. View tech stacks, office locations, and career openings.`;
  const url = `https://locatogo.com/${hub.id}/${locSlug}`;

  return {
    title,
    description,
    alternates: {
      canonical: `/${hub.id}/${locSlug}`,
    },
    openGraph: {
      title,
      description,
      url,
      siteName: "LocaToGo",
      images: [
        {
          url: `/api/og?title=${encodeURIComponent(locInfo.name)}%20Tech%20Cluster&category=${encodeURIComponent(hub.name)}&locality=${encodeURIComponent(hub.country)}`,
          width: 1200,
          height: 630,
          alt: `${locInfo.name} Tech Directory`,
        },
      ],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`/api/og?title=${encodeURIComponent(locInfo.name)}%20Tech%20Cluster&category=${encodeURIComponent(hub.name)}&locality=${encodeURIComponent(hub.country)}`],
    },
  };
}

export default async function LocalityDirectoryPage({ params }: Props) {
  const { domain: rawHub, locality: rawLocality } = await params;
  const hubSlug = decodeURIComponent(rawHub).trim().toLowerCase();
  const locSlug = decodeURIComponent(rawLocality).trim().toLowerCase();

  const hub = GLOBAL_TECH_HUBS.find((h) => h.id === hubSlug || h.name.toLowerCase() === hubSlug);
  if (!hub) {
    redirect("/");
  }

  const localities = KNOWN_HUB_LOCALITIES[hub.id] || [];
  const locInfo = localities.find((l) => l.slug === locSlug) || {
    slug: locSlug,
    name: locSlug
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" "),
  };

  // The explorer opens on the hub; the crawlable list below names every hub company matching this locality.
  const [initialData, hubCompanies] = await Promise.all([
    loadHubInitialData(hub),
    loadHubView(ALL_COMPANIES(hub.id))
      .then(({ view }) => view.sorted("jobs"))
      .catch((error) => {
        console.error(`Tech Atlas companies for ${hub.id} failed:`, error);
        return [];
      }),
  ]);
  const localityCompanies = hubCompanies.filter((c) => matchLocality(c, locSlug));
  // If few direct locality matches, fall back to top hub companies so page is never empty
  const displayCompanies = localityCompanies.length > 0 ? localityCompanies.slice(0, 100) : hubCompanies.slice(0, 20);

  return (
    <>
      {/* 1. Fast Interactive Client Atlas Application Pre-Centered on this Locality */}
      <GlobalTechExplorer initialData={initialData} currentHub={hub.id} />

      {/* 2. Semantic Crawlable SSR Architecture for Search Engines & Robots */}
      <section className="sr-only" aria-label={`${locInfo.name} Tech Directory`}>
        {/* Breadcrumb Hierarchy */}
        <nav aria-label="Breadcrumb">
          <ol itemScope itemType="https://schema.org/BreadcrumbList">
            <li itemProp="itemListElement" itemScope itemType="https://schema.org/ListItem">
              <a itemProp="item" href="/">
                <span itemProp="name">LocaToGo</span>
              </a>
              <meta itemProp="position" content="1" />
            </li>
            <li> › </li>
            <li itemProp="itemListElement" itemScope itemType="https://schema.org/ListItem">
              <a itemProp="item" href={`/${hub.id}`}>
                <span itemProp="name">{hub.name}</span>
              </a>
              <meta itemProp="position" content="2" />
            </li>
            <li> › </li>
            <li itemProp="itemListElement" itemScope itemType="https://schema.org/ListItem">
              <a itemProp="item" href={`/${hub.id}/${locSlug}`}>
                <span itemProp="name">{locInfo.name}</span>
              </a>
              <meta itemProp="position" content="3" />
            </li>
          </ol>
        </nav>

        <h1>Tech Companies in {locInfo.name}, {hub.name}</h1>
        <p>
          Directory of technology companies, MNC engineering centers, AI ventures, and high-growth startups
          located in {locInfo.name}, {hub.name}, {hub.country}.
        </p>

        {/* Index of Tech Companies in this Locality */}
        <h2>Companies in {locInfo.name}</h2>
        <ul>
          {displayCompanies.map((c) => (
            <li key={c.id}>
              <article itemScope itemType="https://schema.org/Organization">
                <h3 itemProp="name">
                  <a href={`/company/${c.slug}`}>{c.title}</a>
                </h3>
                <p itemProp="description">{c.short_description}</p>
                <p>
                  Address: {c.address_line_1 ? `${c.address_line_1}, ` : ""}{c.locality ? `${c.locality}, ` : ""}{c.city || hub.name}
                </p>
                <p>
                  Type: {(c.company_type || "Tech").replace(/_/g, " ")} | Stage: {c.funding_stage || "Product"}
                </p>
                {(c.active_jobs_count ?? 0) > 0 && (
                  <p>Openings: {c.active_jobs_count} verified roles</p>
                )}
              </article>
            </li>
          ))}
        </ul>

        {/* Neighboring Localities */}
        {localities.length > 0 && (
          <div>
            <h2>Other Popular Tech Clusters in {hub.name}</h2>
            <ul>
              {localities
                .filter((l) => l.slug !== locSlug)
                .map((l) => (
                  <li key={l.slug}>
                    <a href={`/${hub.id}/${l.slug}`}>
                      Tech Companies in {l.name}
                    </a>
                  </li>
                ))}
            </ul>
          </div>
        )}

        {/* JSON-LD Schema */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "CollectionPage",
                  "@id": `https://locatogo.com/${hub.id}/${locSlug}#webpage`,
                  "url": `https://locatogo.com/${hub.id}/${locSlug}`,
                  "name": `Tech Companies in ${locInfo.name}, ${hub.name}`,
                  "description": `Verified tech companies, startups, and live jobs in ${locInfo.name}.`,
                },
                {
                  "@type": "ItemList",
                  "name": `Companies in ${locInfo.name}, ${hub.name}`,
                  "itemListElement": displayCompanies.slice(0, 25).map((c, index) => ({
                    "@type": "ListItem",
                    "position": index + 1,
                    "item": {
                      "@type": "Organization",
                      "name": c.title,
                      "url": `https://locatogo.com/company/${c.slug}`,
                      "description": c.short_description,
                    },
                  })),
                },
              ],
            }),
          }}
        />
      </section>
    </>
  );
}
