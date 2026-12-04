import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { GlobalTechExplorer } from "@/components/global-tech-explorer";
import { ALL_COMPANIES, loadHubInitialData, loadHubView } from "@/lib/atlas/hub-engine";
import { GLOBAL_TECH_HUBS, GLOBAL_COUNTRIES, TECH_SECTORS } from "@/lib/constants/tech-hubs";

export async function generateStaticParams() {
  return GLOBAL_TECH_HUBS.map((hub) => ({
    country: hub.countryCode.toLowerCase(),
    city: hub.id,
  }));
}

type Props = {
  params: Promise<{ country: string; city: string }>;
  searchParams: Promise<{ q?: string; type?: string; stage?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { country, city } = await params;
  const countryCode = country.toUpperCase();
  const hub = GLOBAL_TECH_HUBS.find(
    (h) =>
      h.id === city.toLowerCase() ||
      h.name.toLowerCase().replace(/[^a-z0-9]/g, "-") === city.toLowerCase()
  );

  const countryInfo = GLOBAL_COUNTRIES.find((c) => c.code === countryCode);

  const cityName = hub ? hub.name : city.charAt(0).toUpperCase() + city.slice(1);
  const countryName = countryInfo ? countryInfo.name : countryCode;

  const title = `${cityName} Tech Companies, Startups & Live Jobs (${countryName}) | LocaToGo`;
  const description = `Interactive tech directory & startup map of verified IT companies, SaaS unicorns, AI ventures, and active jobs in ${cityName}, ${countryName}. Direct application links.`;

  return {
    title,
    description,
    keywords: [
      `${cityName} tech companies`,
      `${cityName} startups`,
      `${cityName} technology jobs`,
      `${countryName} tech companies`,
      `${cityName} tech hub`,
      `open jobs in ${cityName}`,
      `hiring in ${cityName}`,
      `${cityName} software jobs`,
      `software engineering jobs in ${cityName}`,
      `${cityName} startup jobs`,
      `remote jobs in ${cityName}`,
      `latest tech jobs in ${cityName}`,
      `${cityName} tech careers`,
      `${cityName} IT jobs`,
    ],
    alternates: {
      canonical: `/hub/${country.toLowerCase()}/${city.toLowerCase()}`,
    },
    openGraph: {
      title,
      description,
      url: `/hub/${country.toLowerCase()}/${city.toLowerCase()}`,
      siteName: "LocaToGo",
      images: [
        {
          url: `/api/og?title=${encodeURIComponent(cityName)}%20Tech%20Atlas&category=Tech%20Hub&locality=${encodeURIComponent(countryName)}`,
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
        `/api/og?title=${encodeURIComponent(cityName)}%20Tech%20Atlas&category=Tech%20Hub&locality=${encodeURIComponent(countryName)}`,
      ],
    },
  };
}

export default async function HubPage({ params, searchParams }: Props) {
  const { country, city } = await params;
  const countryCode = country.toUpperCase();

  const hub = GLOBAL_TECH_HUBS.find(
    (h) =>
      h.id === city.toLowerCase() ||
      h.name.toLowerCase().replace(/[^a-z0-9]/g, "-") === city.toLowerCase()
  );

  if (!hub) {
    notFound();
  }

  const filters = await searchParams;
  const type = TECH_SECTORS.some((sector) => sector.id === filters.type) ? filters.type! : "all";
  const [initialData, hubCompanies] = await Promise.all([
    loadHubInitialData(hub, { type, query: filters.q }),
    loadHubView(ALL_COMPANIES(hub.id))
      .then(({ view }) => view.sorted("jobs").slice(0, 200))
      .catch((error) => {
        console.error(`Tech Atlas companies for ${hub.id} failed:`, error);
        return [];
      }),
  ]);
  const totals = initialData && !initialData.filters.type && !initialData.filters.query ? initialData.stats : null;

  // JSON-LD structured data for Google Search
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${hub.name} Tech Companies and Startups`,
    description: `Directory of top tech employers, startups, and AI labs in ${hub.name}, ${hub.country}.`,
    itemListElement: hubCompanies.slice(0, 15).map((comp, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "Organization",
        name: comp.title,
        description: comp.short_description,
        url: comp.website,
        address: {
          "@type": "PostalAddress",
          addressLocality: comp.city,
          addressCountry: comp.country_code,
        },
      },
    })),
  };

  return (
    <>
      {/* Search Engine Structured Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Main Interactive Map & Directory pre-focused on this hub */}
      <GlobalTechExplorer
        initialData={initialData}
        currentHub={hub.id}
        initialType={type}
        initialSearchQuery={filters.q || ""}
      />

      {/* SEO Static Content Block for Search Crawlers */}
      <section className="sr-only" aria-label={`Tech Directory index for ${hub.name}`}>
        <h1>
          {hub.name} Tech Ecosystem & Live Startups Job Board ({hub.country})
        </h1>
        <p>
          {totals
            ? `Discover ${totals.companies.toLocaleString("en-US")} leading tech companies and ${totals.roles.toLocaleString("en-US")} active jobs in ${hub.name}, ${hub.country}.`
            : `Discover leading tech companies and active jobs in ${hub.name}, ${hub.country}.`}
        </p>
        <nav aria-label="Breadcrumb">
          <Link href="/">Home</Link> &gt; <span>{hub.country}</span> &gt; <span>{hub.name}</span>
        </nav>
        <ul>
          {hubCompanies.map((c) => (
            <li key={c.id}>
              <h2>{c.title}</h2>
              <p>{c.short_description}</p>
              <p>Location: {c.address_line_1}, {c.locality}, {c.city}, {c.country_code}</p>
              {c.website && <a href={c.website}>Website</a>}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
