import type { Metadata } from "next";
import { GlobalTechExplorer } from "@/components/global-tech-explorer";
import { loadHubInitialData } from "@/lib/atlas/hub-engine";
import { GLOBAL_TECH_HUBS, TECH_SECTORS } from "@/lib/constants/tech-hubs";

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  const hubSlug = params.hub?.toLowerCase();
  const hub = hubSlug ? GLOBAL_TECH_HUBS.find((h) => h.id === hubSlug) : null;

  const title = hub 
    ? `${hub.name} Tech Companies, Startups & Live Jobs | LocaToGo`
    : "Global Tech Atlas: Tech Companies, Startups & Live Jobs | LocaToGo";

  const description = hub
    ? `Explore tech companies, MNC GCCs, AI labs, startups, and live job openings across ${hub.name} and the ${hub.country} region on an interactive map.`
    : "Search a live map of technology companies, startups, AI ventures, MNC GCCs, and active jobs across global tech hubs.";

  return {
    title,
    description,
    keywords: [
      "technology companies by city",
      "startup map",
      "global tech companies",
      "AI companies",
      "SaaS startups",
      "GCC companies",
      "tech jobs by location",
      "Bengaluru tech companies",
      "New York tech companies",
      "open tech jobs",
      hub ? `${hub.name} tech companies` : "",
      hub ? `${hub.name} startups` : "",
      hub ? `open jobs in ${hub.name}` : "",
      hub ? `hiring in ${hub.name}` : "",
      hub ? `${hub.name} software jobs` : "",
      hub ? `software engineering jobs in ${hub.name}` : "",
      hub ? `${hub.name} startup jobs` : "",
      hub ? `remote jobs in ${hub.name}` : "",
      hub ? `latest tech jobs in ${hub.name}` : "",
      hub ? `${hub.name} tech careers` : "",
    ].filter(Boolean),
    authors: [{ name: "LocaToGo" }],
    creator: "LocaToGo",
    publisher: "LocaToGo",
    robots: { index: true, follow: true },
    alternates: {
      canonical: hub ? `/${hub.id}` : "/map",
    },
    openGraph: {
      title,
      description,
      url: hub ? `/${hub.id}` : "/map",
      siteName: "LocaToGo",
      images: [
        {
          url: hub 
            ? `/api/og?title=${encodeURIComponent(hub.name)}%20Tech%20Atlas&category=Tech%20Hub&locality=${encodeURIComponent(hub.country)}`
            : "/api/og?title=LocaToGo%20Tech%20Atlas&category=Global%20Directory",
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
      type: "website",
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [
        hub 
          ? `/api/og?title=${encodeURIComponent(hub.name)}%20Tech%20Atlas&category=Tech%20Hub&locality=${encodeURIComponent(hub.country)}`
          : "/api/og?title=LocaToGo%20Tech%20Atlas&category=Global%20Directory",
      ],
    },
  };
}

type Props = {
  searchParams: Promise<{ q?: string; type?: string; stage?: string; hub?: string }>;
};

export const revalidate = 300;

export default async function Home({ searchParams }: Props) {
  const params = await searchParams;
  const hub = GLOBAL_TECH_HUBS.find((h) => h.id === params.hub?.toLowerCase()) ?? GLOBAL_TECH_HUBS[0];
  const type = TECH_SECTORS.some((sector) => sector.id === params.type) ? params.type! : "all";
  const initialData = await loadHubInitialData(hub, { type, query: params.q });
  const featuredCompanies = initialData?.list.page.items ?? [];

  return (
    <>
      {/* 1. Fast Interactive Client Atlas Application */}
      <GlobalTechExplorer
        initialData={initialData}
        currentHub={hub.id}
        initialType={type}
        initialSearchQuery={params.q || ""}
      />

      {/* 2. Semantic Crawlable SSR Architecture for Search Engines & Robots */}
      <section className="sr-only" aria-label="Global Tech Atlas Directory Index">
        <h1>LocaToGo — Global Tech Atlas &amp; Startup Directory</h1>
        <p>
          Interactive directory and live ecosystem map of technology companies,
          MNC Global Capability Centers (GCCs), artificial intelligence labs, SaaS enterprises, and funded startups
          with real-time verified hiring positions.
        </p>

        {/* Index of Top Metro Tech Hubs */}
        <h2>Explore Top Metro Tech Hubs</h2>
        <nav aria-label="Metro Tech Hubs">
          <ul>
            <li><a href="/bengaluru">Bengaluru Tech Companies &amp; Startup Directory</a></li>
            <li><a href="/hyderabad">Hyderabad Tech Companies &amp; HITEC City GCCs</a></li>
            <li><a href="/delhi-ncr">Delhi NCR, Gurugram &amp; Noida Tech Companies</a></li>
            <li><a href="/mumbai">Mumbai &amp; BKC Tech Companies &amp; FinTech Hubs</a></li>
            <li><a href="/pune">Pune Tech Companies &amp; Hinjewadi IT Park</a></li>
            <li><a href="/chennai">Chennai Tech Companies &amp; OMR IT Corridor</a></li>
            <li><a href="/kolkata">Kolkata Tech Companies &amp; Salt Lake Sector V</a></li>
            <li><a href="/kochi">Kochi Tech Companies &amp; Infopark Startups</a></li>
            <li><a href="/silicon-valley">Silicon Valley &amp; San Francisco Tech Companies</a></li>
            <li><a href="/new-york">New York City Tech Companies &amp; FinTech Hubs</a></li>
            <li><a href="/seattle">Seattle Tech Companies &amp; Cloud Giants</a></li>
            <li><a href="/austin">Austin Tech Companies &amp; Silicon Hills Startups</a></li>
            <li><a href="/boston">Boston Tech Companies &amp; Innovation Cluster</a></li>
            <li><a href="/los-angeles">Los Angeles Tech Companies &amp; Silicon Beach</a></li>
            <li><a href="/london">London Tech Companies &amp; FinTech Ventures</a></li>
          </ul>
        </nav>

        {/* Index of Top Verified Tech Companies with links to /company/[slug] */}
        <h2>Featured Tech Companies &amp; Open Positions</h2>
        <ul>
          {featuredCompanies.slice(0, 40).map((c) => (
            <li key={c.id}>
              <article>
                <h3><a href={`/company/${c.slug}`}>{c.title}</a></h3>
                <p>{c.short_description}</p>
                <p>Location: {c.locality ? `${c.locality}, ` : ""}{c.city || "Bengaluru"}</p>
                <p>Type: {(c.company_type || "Tech").replace(/_/g, " ")} | Stage: {c.funding_stage || "Established"}</p>
                {(c.active_jobs_count ?? 0) > 0 && <p>Openings: {c.active_jobs_count} verified jobs</p>}
              </article>
            </li>
          ))}
        </ul>

        {/* Structured Data JSON-LD */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "WebSite",
                  "@id": "https://locatogo.com/#website",
                  "url": "https://locatogo.com",
                  "name": "LocaToGo",
                  "description": "Global Tech Atlas & Startup Directory",
                  "potentialAction": {
                    "@type": "SearchAction",
                    "target": "https://locatogo.com/?q={search_term_string}",
                    "query-input": "required name=search_term_string",
                  },
                },
                {
                  "@type": "ItemList",
                  "itemListElement": featuredCompanies.slice(0, 30).map((c, index) => ({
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
