import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { GlobalTechExplorer } from "@/components/global-tech-explorer";
import { loadHubInitialData } from "@/lib/atlas/hub-engine";
import { GLOBAL_TECH_HUBS, KNOWN_HUB_LOCALITIES, type TechHub } from "@/lib/constants/tech-hubs";

export async function generateStaticParams() {
  const params: { domain: string }[] = [];
  
  // Pre-generate routes for all main global tech hubs
  GLOBAL_TECH_HUBS.forEach((hub) => {
    params.push({ domain: hub.id });
  });

  // Pre-generate routes for known hub localities (e.g., /whitefield, /hitec-city)
  Object.values(KNOWN_HUB_LOCALITIES).forEach((localities) => {
    localities.forEach((loc) => {
      params.push({ domain: loc.slug });
    });
  });

  return params;
}

export const revalidate = 3600; // Cache and revalidate every hour for high performance


type Props = {
  params: Promise<{ domain: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { domain: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug).trim().toLowerCase();

  const hub = GLOBAL_TECH_HUBS.find(
    (h) => h.id === slug || h.name.toLowerCase() === slug
  );

  if (hub) {
    const title = `${hub.name} Tech Companies, GCCs & Startups Directory | LocaToGo`;
    const description = `Explore verified tech companies, Global Capability Centers (GCCs), artificial intelligence labs, SaaS ventures, and live open jobs in ${hub.name}, ${hub.country}. Complete directory with office addresses, tech stacks, and direct career links.`;
    const url = `https://locatogo.com/${hub.id}`;

    return {
      title,
      description,
      keywords: [
        `${hub.name} tech companies`,
        `${hub.name} startups`,
        `${hub.name} tech hub`,
        `open jobs in ${hub.name}`,
        `hiring in ${hub.name}`,
        `${hub.name} software jobs`,
        `software engineering jobs in ${hub.name}`,
        `${hub.name} startup jobs`,
        `remote jobs in ${hub.name}`,
        `latest tech jobs in ${hub.name}`,
        `${hub.name} tech careers`,
        `${hub.name} IT companies`,
        `${hub.country} tech directory`,
      ],
      alternates: {
        canonical: `/${hub.id}`,
      },
      openGraph: {
        title,
        description,
        url,
        siteName: "LocaToGo",
        images: [
          {
            url: `/api/og?title=${encodeURIComponent(hub.name)}%20Tech%20Atlas&category=Tech%20Hub&locality=${encodeURIComponent(hub.country)}`,
            width: 1200,
            height: 630,
            alt: `${hub.name} Tech Directory`,
          },
        ],
        type: "website",
        locale: "en_US",
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [`/api/og?title=${encodeURIComponent(hub.name)}%20Tech%20Atlas&category=Tech%20Hub&locality=${encodeURIComponent(hub.country)}`],
      },
    };
  }

  return {
    title: "LocaToGo | Tech Atlas & Startup Directory",
    description: "Explore verified tech ecosystems, companies, and jobs worldwide.",
  };
}

export default async function HubDirectoryPage({ params }: Props) {
  const { domain: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug).trim().toLowerCase();

  const hub = GLOBAL_TECH_HUBS.find(
    (h) => h.id === slug || h.name.toLowerCase() === slug
  );

  const supabase = createSupabasePublicClient();

  // 1. If not a tech hub, check if this is a direct place or company slug
  if (!hub) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);
    let listingQuery = supabase.from("listings").select("slug, company_type");
    if (isUuid) {
      listingQuery = listingQuery.or(`slug.eq.${slug},slug.ilike.${slug},id.eq.${slug}`);
    } else {
      listingQuery = listingQuery.or(`slug.eq.${slug},slug.ilike.${slug}`);
    }

    const { data: maybeListing } = await listingQuery.limit(1).maybeSingle();
    if (maybeListing?.slug) {
      if (maybeListing.company_type) {
        redirect(`/company/${maybeListing.slug}`);
      } else {
        redirect(`/listing/${maybeListing.slug}`);
      }
    }

    redirect("/");
  }

  // 2. The hub's first answers from the hub engine: exact totals, the first page of companies and the map clusters.
  const initialData = await loadHubInitialData(hub);
  const hubCompanies = initialData?.list.page.items ?? [];
  const hubLocalities = KNOWN_HUB_LOCALITIES[hub.id] || [];

  return (
    <>
      {/* 1. Fast Interactive Client Atlas Application Pre-Focused on this Hub */}
      <GlobalTechExplorer initialData={initialData} currentHub={hub.id} />

      {/* 2. Semantic Crawlable SSR Architecture for Search Engines & Robots */}
      <section className="sr-only" aria-label={`${hub.name} Tech Directory Index`}>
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
          </ol>
        </nav>

        <h1>{hub.flag} {hub.name} Tech Companies, Startups &amp; GCCs Directory</h1>
        <p>
          Directory of verified technology companies, global research and engineering centers,
          artificial intelligence labs, and funded startups based in {hub.name}, {hub.country}.
          Discover office locations, engineering tech stacks, and active verified job openings.
        </p>

        {/* Localities / Neighborhoods in this Hub */}
        {hubLocalities.length > 0 && (
          <div>
            <h2>Popular Tech Clusters &amp; Neighborhoods in {hub.name}</h2>
            <ul>
              {hubLocalities.map((loc) => (
                <li key={loc.slug}>
                  <a href={`/${hub.id}/${loc.slug}`}>
                    Tech Companies in {loc.name}, {hub.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Index of Tech Companies in this Hub */}
        <h2>Verified Companies Hiring in {hub.name}</h2>
        <ul>
          {hubCompanies.slice(0, 50).map((c) => (
            <li key={c.id}>
              <article itemScope itemType="https://schema.org/Organization">
                <h3 itemProp="name">
                  <a href={`/company/${c.slug}`}>{c.title}</a>
                </h3>
                <p itemProp="description">{c.short_description}</p>
                <p>
                  Location: {c.locality ? `${c.locality}, ` : ""}{c.city || hub.name}
                </p>
                <p>
                  Category: {(c.company_type || "Tech").replace(/_/g, " ")} | Stage: {c.funding_stage || "Product"}
                </p>
                {(c.active_jobs_count ?? 0) > 0 && (
                  <p>Open Positions: {c.active_jobs_count} verified roles</p>
                )}
              </article>
            </li>
          ))}
        </ul>

        {/* JSON-LD Collection & ItemList Schema */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "CollectionPage",
                  "@id": `https://locatogo.com/${hub.id}#webpage`,
                  "url": `https://locatogo.com/${hub.id}`,
                  "name": `${hub.name} Tech Companies & Startup Directory`,
                  "description": `Comprehensive directory of verified tech companies and live openings in ${hub.name}.`,
                  "about": {
                    "@type": "Place",
                    "name": hub.name,
                    "address": {
                      "@type": "PostalAddress",
                      "addressLocality": hub.name,
                      "addressCountry": hub.country,
                    },
                    "geo": {
                      "@type": "GeoCoordinates",
                      "latitude": hub.lat,
                      "longitude": hub.lng,
                    },
                  },
                },
                {
                  "@type": "ItemList",
                  "name": `Top Tech Companies in ${hub.name}`,
                  "itemListElement": hubCompanies.slice(0, 30).map((c, index) => ({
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
