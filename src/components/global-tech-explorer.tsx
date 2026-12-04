"use client";

import { useState, useMemo, useEffect, useLayoutEffect, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import "@/components/explorer/explorer.css";
import { CompanyDetailDrawer, type CompanyDetail } from "@/components/company-detail-drawer";
import type { PlaceListing } from "@/components/modern-directory-explorer";
import { MapErrorBoundary } from "@/components/map-error-boundary";
import { TechAtlasSearch } from "@/components/tech-atlas-search";
import { MapCanvasSkeleton } from "@/components/tech-atlas-skeleton";
import { Badge, Button, Chip, EmptyState } from "@/components/ui";
import { BuildingIcon, PanelLeftIcon, SlidersIcon, XIcon } from "@/components/ui/icons";
import { IconButton } from "@/components/ui/icon-button";
import { CompanyRowSkeleton } from "@/components/explorer/company-card";
import { ExplorerHeader, MobileDock } from "@/components/explorer/explorer-header";
import { ExplorerShell, type Pane, type Snap } from "@/components/explorer/explorer-shell";
import {
  AppliedFilters,
  appliedFilters,
  clearAllFilters,
  FiltersSheet,
  type FilterActions,
  type Filters,
} from "@/components/explorer/filters";
import { ListPane } from "@/components/explorer/list-pane";
import { VirtualCompanyList } from "@/components/explorer/virtual-company-list";
import { PeekCard } from "@/components/explorer/peek-card";
import { RollingNumber } from "@/components/explorer/rolling-number";
import { useFavorites } from "@/components/explorer/use-favorites";
import { useLayoutMode } from "@/components/explorer/use-layout-mode";
import { GridView, JobsView } from "@/components/explorer/views";
import { useJobFacets } from "@/components/explorer/use-job-facets";
import { createHubClusterSource, fetchHub, forgetHubAnswers, hubSeed, useHubList, useHubResource, useSeedCheck } from "@/components/explorer/use-hub-data";
import type { HubJob } from "@/lib/atlas/hub-engine";
import type { HubCompany } from "@/lib/atlas/hub-model";
import {
  HUB_LIST_PAGE_SIZE,
  hubUrl,
  normalizeHubFilters,
  SUMMARY_URL,
  type AtlasSummary,
  type HubInitialData,
  type HubPageResponse,
  type HubStatsResponse,
} from "@/lib/atlas/hub-params";
import { LEVEL_IDS, NO_JOB_FILTERS, parseIdList, ROLE_CATEGORY_IDS, WORK_MODE_IDS, type JobFilters } from "@/lib/jobs/taxonomy";

// Dynamically load interactive Leaflet map canvas without SSR
const InteractiveLeafletCanvas = dynamic(
  () => import("@/components/interactive-leaflet-canvas"),
  {
    ssr: false,
    loading: () => <MapCanvasSkeleton />,
  }
);

export {
  type TechHub,
  type UnifiedJob,
  type CountryInfo,
  GLOBAL_COUNTRIES,
  GLOBAL_TECH_HUBS,
  TECH_SECTORS,
  TECH_STAGES,
  matchesHub,
} from "@/lib/constants/tech-hubs";

import {
  type TechHub,
  GLOBAL_COUNTRIES,
  GLOBAL_TECH_HUBS,
  TECH_SECTORS,
} from "@/lib/constants/tech-hubs";
import { HUB_CORRIDORS, type TechCorridor } from "@/lib/constants/tech-corridors";

const GRID_PAGE_SIZE = 24;
const JOB_PAGE_SIZE = 12;
const QUERY_DEBOUNCE_MS = 250;

type MapPoint = PlaceListing & { latitude: number; longitude: number };

type CompanySearchRow = Omit<CompanyDetail, "address_line_1" | "jobs"> & { address_line_1?: string | null };

function toCompanyDetail(row: CompanySearchRow): CompanyDetail {
  return {
    ...row,
    address_line_1: row.address_line_1 ?? "",
    company_type: row.company_type || "product_saas",
    funding_stage: row.funding_stage || "Product",
    tech_stack: row.tech_stack ?? [],
    active_jobs_count: row.active_jobs_count ?? 0,
    jobs: [],
  };
}

/** The company a role belongs to, from the company fields the role carries. */
function companyFromJob(job: HubJob): CompanyDetail {
  return {
    id: job.listing_id,
    title: job.company_title,
    slug: job.company_slug,
    address_line_1: "",
    locality: job.locality,
    city: job.city,
    latitude: job.latitude,
    longitude: job.longitude,
    website: job.company_website,
    careers_url: job.company_careers_url,
    company_type: job.company_type,
    funding_stage: job.funding_stage,
    country_code: job.country_code,
  };
}

function toMapPoint(company: CompanyDetail): MapPoint {
  return {
    id: company.id,
    title: company.title,
    slug: company.slug,
    short_description: company.short_description,
    locality: company.locality,
    city: company.city,
    latitude: company.latitude,
    longitude: company.longitude,
    is_featured: (company.active_jobs_count ?? 0) > 0,
    verification_status: "verified",
    category_name: company.company_type ? company.company_type.replace(/_/g, " ").toUpperCase() : "TECH COMPANY",
    website: company.website,
  };
}

const jobCountOf = (company: CompanyDetail) => company.active_jobs_count ?? 0;
const choice = (value: string) => (value === "all" ? undefined : value);

export function GlobalTechExplorer({
  initialData = null,
  currentHub = "bengaluru",
  initialType = "all",
  initialSearchQuery = "",
}: {
  /** The hub's first answers, rendered on the server so the first paint needs no request. */
  initialData?: HubInitialData | null;
  currentHub?: string;
  initialType?: string;
  initialSearchQuery?: string;
}) {
  const [selectedHub, setSelectedHub] = useState<TechHub>(
    GLOBAL_TECH_HUBS.find((h) => h.id === currentHub) || GLOBAL_TECH_HUBS[0]
  );
  const [selectedCountry, setSelectedCountry] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialSearchQuery);
  const [hiringOnly, setHiringOnly] = useState<boolean>(false);
  const [selectedType, setSelectedType] = useState<string>(initialType);
  const [selectedStage, setSelectedStage] = useState<string>("all");
  const [jobFilters, setJobFilters] = useState<JobFilters>(NO_JOB_FILTERS);
  const [selectedTechStack, setSelectedTechStack] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"map" | "grid" | "jobs">("map");
  const [gridPage, setGridPage] = useState<number>(1);

  // Split-Screen Map Workbench States
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [sidebarSort, setSidebarSort] = useState<"jobs" | "name" | "stage">("jobs");
  const explorerRef = useRef<HTMLDivElement>(null);
  const listScrollerRef = useRef<HTMLDivElement | null>(null);
  const highlightedRowRef = useRef<HTMLElement | null>(null);
  const highlightedPinRef = useRef<{ pin: HTMLElement; marker: HTMLElement | null; zIndex: string } | null>(null);

  // User GPS & Geolocation States
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [flyToUserTrigger, setFlyToUserTrigger] = useState<number>(0);
  const [hubNavTrigger, setHubNavTrigger] = useState<number>(0);
  const [gpsStatus, setGpsStatus] = useState<"idle" | "requesting" | "located" | "denied">("idle");
  const [locationBanner, setLocationBanner] = useState<{
    text: string;
    type: "info" | "success" | "warning";
  } | null>(null);

  // Spatial delights: Interactive Tech Corridors & Commute Radius Ring
  const [hoveredCorridorId, setHoveredCorridorId] = useState<string | null>(null);
  const [activeCorridorId, setActiveCorridorId] = useState<string | null>(null);
  const [commuteRadiusKm, setCommuteRadiusKm] = useState<5 | 10 | null>(null);
  const [homePin, setHomePin] = useState<{ lat: number; lng: number } | null>(null);
  const [isDroppingHomePin, setIsDroppingHomePin] = useState<boolean>(false);

  // Guard flags to ensure GPS only auto-navigates at initial load and respects user country/city switches
  const hasUserManuallyNavigatedRef = useRef<boolean>(false);
  const nearestHubRef = useRef<TechHub | null>(null);
  const initialGpsPromptAttemptedRef = useRef<boolean>(false);

  // Check if current view is actually on the user's nearest hub
  const isUserAtNearestHub = Boolean(
    userLocation && nearestHubRef.current && selectedHub.id === nearestHubRef.current.id
  );

  // Job Board Search & Filters
  const [jobSearch, setJobSearch] = useState("");
  const [jobLocation, setJobLocation] = useState<"hub" | "all">("hub");
  const [jobWorkplace, setJobWorkplace] = useState<string>("all");
  const [jobExperience, setJobExperience] = useState<string>("all");
  const [jobDepartment, setJobDepartment] = useState<string>("all");
  const [jobPage, setJobPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), QUERY_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Every count, page and cluster below answers these filters, computed by the server from one dataset.
  const hubFilters = useMemo(
    () =>
      normalizeHubFilters({
        hub: selectedHub.id,
        type: selectedType,
        stage: selectedStage,
        stack: selectedTechStack,
        query: debouncedQuery,
        levels: jobFilters.levels,
        workModes: jobFilters.workModes,
        categories: jobFilters.categories,
        freshers: jobFilters.freshers,
        hiring: hiringOnly,
      }),
    [selectedHub.id, selectedType, selectedStage, selectedTechStack, debouncedQuery, jobFilters, hiringOnly],
  );
  const filterKey = hubUrl("stats", hubFilters);

  // Reset the list position when company filters change.
  useEffect(() => {
    setGridPage(1);
    listScrollerRef.current?.scrollTo({ top: 0 });
  }, [filterKey, sidebarSort]);

  const [seed] = useState(() => hubSeed(initialData));
  // Bumped when the hub's data turns out to have changed (a job sync ran); the map then drops its cluster answers.
  const [dataEpoch, setDataEpoch] = useState(0);
  const handleHubDataChanged = useCallback(() => {
    forgetHubAnswers(hubFilters.hub, seed);
    setDataEpoch((value) => value + 1);
  }, [hubFilters.hub, seed]);
  useSeedCheck(initialData, handleHubDataChanged);
  const summaryResource = useHubResource<AtlasSummary>(SUMMARY_URL, { seed });
  const statsResource = useHubResource<HubStatsResponse>(filterKey, { seed });
  const list = useHubList(hubFilters, sidebarSort, HUB_LIST_PAGE_SIZE, seed);
  const gridResource = useHubResource<HubPageResponse>(
    viewMode === "grid"
      ? hubUrl("list", hubFilters, { sort: sidebarSort, offset: (gridPage - 1) * GRID_PAGE_SIZE, limit: GRID_PAGE_SIZE })
      : null,
  );
  const jobsResource = useHubResource<{ total: number; jobs: HubJob[] }>(
    viewMode === "jobs"
      ? hubUrl("jobs", { ...hubFilters, hiring: false }, {
          location: jobLocation,
          workplace: choice(jobWorkplace),
          level: choice(jobExperience),
          department: choice(jobDepartment),
          search: jobSearch.trim() || undefined,
          offset: (jobPage - 1) * JOB_PAGE_SIZE,
          limit: JOB_PAGE_SIZE,
        })
      : null,
    { delayMs: jobSearch ? QUERY_DEBOUNCE_MS : 0 },
  );

  const atlasSummary = summaryResource.data;
  // Unfiltered hub totals are already in the summary, so a hub switch shows its exact numbers before its stats load.
  const hubTotals =
    filterKey === hubUrl("stats", normalizeHubFilters({ hub: selectedHub.id })) ? atlasSummary?.hubs[selectedHub.id] : undefined;
  const stats = statsResource.data;
  const countsPending = !stats && !hubTotals;
  const companyTotal = stats?.companies ?? hubTotals?.companies ?? 0;
  const totalOpenings = stats?.roles ?? hubTotals?.roles ?? 0;
  const countOf = (value: number) => (countsPending ? "…" : <RollingNumber value={value} />);

  const clusterSource = useMemo(
    () =>
      createHubClusterSource(
        hubFilters,
        dataEpoch === 0 && initialData && hubUrl("stats", initialData.filters) === filterKey ? initialData.clusters : undefined,
        handleHubDataChanged,
      ),
    [hubFilters, filterKey, initialData, dataEpoch, handleHubDataChanged],
  );

  // Request GPS permission and center map on user's nearest tech hub & coordinates
  const requestUserLocation = useCallback((isUserInitiated = false) => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      if (isUserInitiated) {
        setLocationBanner({
          text: "GPS geolocation is not supported by your current browser.",
          type: "warning",
        });
        setTimeout(() => setLocationBanner(null), 5000);
      }
      return;
    }

    setGpsStatus("requesting");
    if (isUserInitiated) {
      // User explicitly requested GPS centering -> reset manual navigation lock
      hasUserManuallyNavigatedRef.current = false;
      setLocationBanner({
        text: "Detecting your GPS location...",
        type: "info",
      });
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat1 = pos.coords.latitude;
        const lon1 = pos.coords.longitude;
        const userLoc = { lat: lat1, lng: lon1 };
        setUserLocation(userLoc);
        setGpsStatus("located");

        // Calculate closest tech hub using spherical law of haversines
        let closest = GLOBAL_TECH_HUBS[0];
        let minDist = Infinity;
        for (const hub of GLOBAL_TECH_HUBS) {
          const lat2 = hub.lat;
          const lon2 = hub.lng;
          const R = 6371; // Earth's radius in km
          const dLat = ((lat2 - lat1) * Math.PI) / 180;
          const dLon = ((lon2 - lon1) * Math.PI) / 180;
          const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos((lat1 * Math.PI) / 180) *
              Math.cos((lat2 * Math.PI) / 180) *
              Math.sin(dLon / 2) *
              Math.sin(dLon / 2);
          const dist = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          if (dist < minDist) {
            minDist = dist;
            closest = hub;
          }
        }

        nearestHubRef.current = closest;

        // If the user has already manually changed country or city before GPS finished,
        // do NOT override their manual choice unless they clicked "Near Me" explicitly!
        if (hasUserManuallyNavigatedRef.current && !isUserInitiated) {
          return;
        }

        if (closest) {
          setSelectedHub(closest);
          if (closest.countryCode) {
            setSelectedCountry(closest.countryCode);
          }
          const distLabel = minDist < 50 ? `${Math.round(minDist)} km away` : `${Math.round(minDist)} km from ${closest.name}`;
          setLocationBanner({
            text: `Centered on your location, showing the nearest tech hub: ${closest.name}, ${closest.country} (${distLabel})`,
            type: "success",
          });
        }

        // Trigger map animation to fly to user coordinates
        setFlyToUserTrigger((prev) => prev + 1);

        // Auto dismiss banner after 7 seconds
        setTimeout(() => {
          setLocationBanner((curr) => (curr?.type === "success" ? null : curr));
        }, 7000);
      },
      (err) => {
        console.warn("GPS location permission denied or error:", err);
        setGpsStatus("denied");
        if (isUserInitiated) {
          setLocationBanner({
            text: "Location permission was denied or unavailable. You can browse hubs manually.",
            type: "warning",
          });
          setTimeout(() => setLocationBanner(null), 5000);
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  // Request GPS permission ONLY at the time of initial load
  useEffect(() => {
    if (initialGpsPromptAttemptedRef.current) return;
    initialGpsPromptAttemptedRef.current = true;

    if (typeof window !== "undefined" && "geolocation" in navigator) {
      requestUserLocation(false);
    }
  }, [requestUserLocation]);

  // Reset job page when job filters change
  useEffect(() => {
    setJobPage(1);
  }, [jobSearch, jobLocation, jobWorkplace, jobExperience, jobDepartment, filterKey]);

  const [selectedCompany, setSelectedCompany] = useState<CompanyDetail | null>(null);
  const [mobilePeekCompany, setMobilePeekCompany] = useState<CompanyDetail | null>(null);
  const [searchResults, setSearchResults] = useState<CompanyDetail[]>([]);
  const [isSearchingServer, setIsSearchingServer] = useState(false);
  const [serverSearchFailed, setServerSearchFailed] = useState(false);

  // Suggestions for the search box across every hub. The hub's own list is filtered by the query on the server.
  useEffect(() => {
    const query = searchQuery.trim();
    if (query.length < 2) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearchingServer(true);
      setServerSearchFailed(false);
      try {
        const res = await fetch(`/api/tech-atlas/companies?q=${encodeURIComponent(query)}&limit=200`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`Company search failed (${res.status})`);
        const data = (await res.json()) as { companies?: CompanySearchRow[] };
        if (!Array.isArray(data.companies)) throw new Error("Company search returned an invalid response.");
        if (!controller.signal.aborted) setSearchResults(data.companies.map(toCompanyDetail));
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Could not search companies:", error);
          setServerSearchFailed(true);
        }
      } finally {
        if (!controller.signal.aborted) setIsSearchingServer(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
      setIsSearchingServer(false);
    };
  }, [searchQuery]);

  // Companies whose full record is already on the client: the loaded list pages, search suggestions and the open one.
  const knownCompanies = useMemo(() => {
    const known = new Map<string, CompanyDetail>();
    for (const company of searchResults) known.set(company.id, company);
    for (const company of list.items) known.set(company.id, company);
    for (const company of gridResource.data?.items ?? []) known.set(company.id, company);
    if (mobilePeekCompany) known.set(mobilePeekCompany.id, mobilePeekCompany);
    if (selectedCompany) known.set(selectedCompany.id, selectedCompany);
    return known;
  }, [searchResults, list.items, gridResource.data, mobilePeekCompany, selectedCompany]);

  const searchPool = useMemo(() => [...knownCompanies.values()], [knownCompanies]);

  const hubCompanyCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const [hubId, totals] of Object.entries(atlasSummary?.hubs ?? {})) counts[hubId] = totals.companies;
    return counts;
  }, [atlasSummary]);

  const countryCompanyCounts = useMemo(() => atlasSummary?.countries ?? {}, [atlasSummary]);

  // Available countries (only showing those with >0 companies or ALL)
  const availableCountries = useMemo(() => {
    if (!atlasSummary) return GLOBAL_COUNTRIES;
    return GLOBAL_COUNTRIES.filter((c) => c.code === "ALL" || (countryCompanyCounts[c.code] || 0) > 0);
  }, [atlasSummary, countryCompanyCounts]);

  const currentCountryInfo = useMemo(() => {
    return GLOBAL_COUNTRIES.find((c) => c.code === selectedCountry) || GLOBAL_COUNTRIES[0];
  }, [selectedCountry]);

  // Filter hubs based on selected country
  const displayedHubs = useMemo(() => {
    if (selectedCountry === "ALL") {
      return GLOBAL_TECH_HUBS;
    }
    return GLOBAL_TECH_HUBS.filter((h) => h.countryCode === selectedCountry);
  }, [selectedCountry]);

  const handleSelectCountry = (countryCode: string) => {
    hasUserManuallyNavigatedRef.current = true;
    setSelectedCountry(countryCode);
    setLocationBanner(null);

    if (countryCode === "ALL") {
      setHubNavTrigger((prev) => prev + 1);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("country", "ALL");
        window.history.replaceState({}, "", url.toString());
      }
      return;
    }

    const countryInfo = GLOBAL_COUNTRIES.find((c) => c.code === countryCode);
    const targetHub =
      GLOBAL_TECH_HUBS.find((h) => h.id === countryInfo?.defaultHubId) ||
      GLOBAL_TECH_HUBS.find((h) => h.countryCode === countryCode);
    if (targetHub) {
      handleSelectHub(targetHub);
    }
  };

  const jobsTotal = jobsResource.data?.total ?? 0;
  const totalJobPages = Math.max(1, Math.ceil(jobsTotal / JOB_PAGE_SIZE));

  // Role counts for the level, work mode, role type and freshers filters, answered by the server for this hub.
  const { facets, failed: facetsFailed, retry: retryFacets, loading: facetsLoading, ready: facetsReady } = useJobFacets(hubFilters);

  // Every company matching the filters is on the map: the server clusters them, the client only keeps the records it shows.
  const locatedListings: MapPoint[] = useMemo(() => {
    const points: MapPoint[] = [];
    for (const company of knownCompanies.values()) {
      if (Number.isFinite(company.latitude) && Number.isFinite(company.longitude)) points.push(toMapPoint(company));
    }
    return points;
  }, [knownCompanies]);

  // While a search is pending the map waits for the bounds of every match instead of fitting a partial list.
  const searchBounds = hubFilters.query ? (statsResource.ready && stats?.bounds ? stats.bounds : null) : undefined;

  // Spatial delights: Tech corridors for active hub + live stats
  const hubCorridors = useMemo(() => HUB_CORRIDORS[selectedHub.id] ?? [], [selectedHub.id]);
  const corridorStats = stats?.corridors ?? {};

  const highlightedCorridor: TechCorridor | null = useMemo(
    () => (hoveredCorridorId ? hubCorridors.find((c) => c.id === hoveredCorridorId) ?? null : null),
    [hoveredCorridorId, hubCorridors]
  );

  const focusedCorridor: TechCorridor | null = useMemo(
    () => (activeCorridorId ? hubCorridors.find((c) => c.id === activeCorridorId) ?? null : null),
    [activeCorridorId, hubCorridors]
  );

  const effectiveCommuteOrigin = useMemo(() => {
    if (!commuteRadiusKm) return null;
    if (homePin) return homePin;
    if (userLocation) return userLocation;
    return { lat: selectedHub.lat, lng: selectedHub.lng };
  }, [commuteRadiusKm, homePin, userLocation, selectedHub.lat, selectedHub.lng]);

  const ringResource = useHubResource<{ version: string; count: number }>(
    effectiveCommuteOrigin && commuteRadiusKm
      ? hubUrl("ring", hubFilters, {
          lat: Math.round(effectiveCommuteOrigin.lat * 1e4) / 1e4,
          lng: Math.round(effectiveCommuteOrigin.lng * 1e4) / 1e4,
          km: commuteRadiusKm,
        })
      : null,
  );

  const handleSelectCompanyWithHub = (comp: CompanyDetail, targetHub?: TechHub) => {
    if (targetHub && targetHub.id !== selectedHub.id) {
      handleSelectHub(targetHub);
    }
    setSelectedCompany(comp);
    setSearchQuery("");
  };

  const handleSelectHub = (hubOption: TechHub) => {
    hasUserManuallyNavigatedRef.current = true;
    const hub = GLOBAL_TECH_HUBS.find((h) => h.id === hubOption.id) || hubOption;
    setSelectedHub(hub);
    setHoveredCorridorId(null);
    setActiveCorridorId(null);
    setIsDroppingHomePin(false);
    if (hub.countryCode && selectedCountry !== "ALL" && selectedCountry !== hub.countryCode) {
      setSelectedCountry(hub.countryCode);
    }
    setHubNavTrigger((prev) => prev + 1);
    setSelectedCompany(null);
    setSearchQuery("");
    setDebouncedQuery("");
    setGridPage(1);
    setJobLocation("hub");
    setJobPage(1);
    setLocationBanner(null);

    // Update URL query parameters without full reload
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("hub", hub.id);
      if (hub.countryCode) {
        url.searchParams.set("country", hub.countryCode);
      }
      window.history.replaceState({}, "", url.toString());
    }
  };

  const layout = useLayoutMode();
  const favorites = useFavorites();
  const setListScroller = useCallback((node: HTMLDivElement | null) => {
    listScrollerRef.current = node;
  }, []);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [snap, setSnap] = useState<Snap>("peek");
  const [pane, setPane] = useState<Pane>("map");

  const filters: Filters = {
    type: selectedType,
    stage: selectedStage,
    stack: selectedTechStack,
    hiring: hiringOnly,
    query: searchQuery,
    job: jobFilters,
  };
  const filterActions: FilterActions = {
    setType: setSelectedType,
    setStage: setSelectedStage,
    setStack: setSelectedTechStack,
    setHiring: setHiringOnly,
    setQuery: setSearchQuery,
    setJob: setJobFilters,
  };
  const applied = appliedFilters(filters, filterActions, TECH_SECTORS);
  const queryPending = searchQuery.trim() !== debouncedQuery.trim();
  const isLoading = queryPending || !statsResource.ready || !list.ready || isSearchingServer;
  const loadFailed = (statsResource.failed || list.failed) && list.items.length === 0;
  const retryLoad = useCallback(() => {
    statsResource.retry();
    list.retry();
  }, [statsResource, list]);

  // Per-sector counts for the hub under the other filters, shown on the sector chips.
  const sectorCounts = stats?.sectors ?? {};

  const bottomInset = layout === "mobile" ? (snap === "half" ? Math.round(window.innerHeight * 0.4) : snap === "peek" ? 112 : 0) : 0;

  const handleSelectCompany = useCallback((comp: CompanyDetail) => {
    setSelectedCompany(comp);
    setMobilePeekCompany(null);
  }, []);

  // A pin can belong to a company not loaded on the client yet; its record is fetched by id.
  const pendingSelectionRef = useRef<string | null>(null);
  const handleMapSelection = useCallback((id: string | null) => {
    pendingSelectionRef.current = id;
    if (!id) return;
    const show = (comp: CompanyDetail) => {
      if (pendingSelectionRef.current !== id) return;
      if (layout === "desktop") {
        setSelectedCompany(comp);
      } else {
        setMobilePeekCompany(comp);
        setSnap("peek");
      }
    };
    const known = knownCompanies.get(id);
    if (known) {
      show(known);
      return;
    }
    fetchHub<{ items: HubCompany[] }>(hubUrl("lookup", normalizeHubFilters({ hub: selectedHub.id }), { ids: id }))
      .then(({ items }) => {
        if (items[0]) show(items[0]);
      })
      .catch((error) => console.error("Could not load the selected company:", error));
  }, [knownCompanies, layout, selectedHub.id, setSnap]);

  const handlePinHover = useCallback((id: string | null) => {
    highlightedRowRef.current?.classList.remove("is-map-highlighted");
    const row = id
      ? listScrollerRef.current?.querySelector<HTMLElement>(`[data-listing-id="${CSS.escape(id)}"]`) ?? null
      : null;
    row?.classList.add("is-map-highlighted");
    highlightedRowRef.current = row;
  }, []);

  const handleCardHover = useCallback((id: string | null) => {
    const previous = highlightedPinRef.current;
    if (previous) {
      previous.pin.classList.remove("is-highlighted");
      if (previous.marker) previous.marker.style.zIndex = previous.zIndex;
    }
    const pin = id
      ? explorerRef.current?.querySelector<HTMLElement>(`[data-pin-id="${CSS.escape(id)}"]`) ?? null
      : null;
    const marker = pin?.closest<HTMLElement>(".leaflet-marker-icon") ?? null;
    highlightedPinRef.current = pin ? { pin, marker, zIndex: marker?.style.zIndex ?? "" } : null;
    pin?.classList.add("is-highlighted");
    if (marker) marker.style.zIndex = "2000";
  }, []);

  // Filters and view live in the URL so a link reproduces what you are looking at.
  useLayoutEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const read = (key: string) => params.get(key);
    if (read("type")) setSelectedType(read("type") as string);
    if (read("stage")) setSelectedStage(read("stage") as string);
    const legacyWork = read("workplace");
    setJobFilters({
      levels: parseIdList(read("level"), LEVEL_IDS),
      workModes: parseIdList(read("work") ?? legacyWork, WORK_MODE_IDS),
      categories: parseIdList(read("role"), ROLE_CATEGORY_IDS),
      freshers: read("freshers") === "1",
    });
    if (read("stack")) setSelectedTechStack(read("stack") as string);
    if (read("hiring") === "1") setHiringOnly(true);
    if (read("q") && !initialSearchQuery) {
      setSearchQuery(read("q") as string);
      setDebouncedQuery(read("q") as string);
    }
    const sort = read("sort");
    if (sort === "name" || sort === "stage") setSidebarSort(sort);
    const view = read("view");
    if (view === "grid" || view === "jobs") setViewMode(view);
    // Runs once on mount to adopt the URL; later changes flow the other way.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const url = new URL(window.location.href);
      const sync = (key: string, value: string, fallback: string) => {
        if (value === fallback) url.searchParams.delete(key);
        else url.searchParams.set(key, value);
      };
      sync("type", selectedType, "all");
      sync("stage", selectedStage, "all");
      sync("level", jobFilters.levels.join(","), "");
      sync("work", jobFilters.workModes.join(","), "");
      sync("role", jobFilters.categories.join(","), "");
      sync("freshers", jobFilters.freshers ? "1" : "", "");
      url.searchParams.delete("workplace");
      sync("stack", selectedTechStack, "all");
      sync("hiring", hiringOnly ? "1" : "", "");
      sync("q", searchQuery.trim(), "");
      sync("sort", sidebarSort, "jobs");
      sync("view", viewMode, "map");
      window.history.replaceState(window.history.state, "", url.toString());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [selectedType, selectedStage, jobFilters, selectedTechStack, hiringOnly, searchQuery, sidebarSort, viewMode]);

  // Leaving for a company page remembers the list position; coming back restores it once.
  const restoredRef = useRef(false);
  const rememberScroll = useCallback(() => {
    sessionStorage.setItem(
      "locatogo_explorer_restore",
      JSON.stringify({ hub: selectedHub.id, top: listScrollerRef.current?.scrollTop ?? 0, at: Date.now() }),
    );
  }, [selectedHub.id]);
  useEffect(() => {
    if (restoredRef.current || viewMode !== "map") return;
    restoredRef.current = true;
    const raw = sessionStorage.getItem("locatogo_explorer_restore");
    if (!raw) return;
    sessionStorage.removeItem("locatogo_explorer_restore");
    try {
      const saved = JSON.parse(raw) as { hub: string; top: number; at: number };
      if (saved.hub !== selectedHub.id || Date.now() - saved.at > 30 * 60 * 1000) return;
      requestAnimationFrame(() => requestAnimationFrame(() => listScrollerRef.current?.scrollTo({ top: saved.top })));
    } catch {}
  }, [viewMode, selectedHub.id]);

  const summary = (
    <>
      {countOf(companyTotal)} companies in {selectedHub.name}
      {applied.length > 0 && ` · ${applied.length} ${applied.length === 1 ? "filter" : "filters"}`}
    </>
  );

  const listHeader = (
    <div className="space-y-3 px-4 pb-3 pt-2 md:pt-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-display text-lg font-semibold tracking-tight text-fg">{selectedHub.name} tech directory</h2>
          <p className="mt-0.5 text-sm text-fg-muted">
            {countOf(companyTotal)} companies · {countOf(totalOpenings)} open roles
          </p>
        </div>
        <IconButton label="Collapse list" tooltipSide="bottom" size="sm" className="hidden lg:inline-flex" onClick={() => setIsSidebarOpen(false)}>
          <PanelLeftIcon />
        </IconButton>
      </div>

      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4">
        {TECH_SECTORS.map((sector) => (
          <Chip
            key={sector.id}
            selected={selectedType === sector.id}
            count={sectorCounts[sector.id === "all" ? "all" : sector.id] || undefined}
            onClick={() => setSelectedType(sector.id)}
            className="shrink-0"
          >
            {sector.name}
          </Chip>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          variant="secondary"
          size="sm"
          className="shrink-0"
          leadingIcon={<SlidersIcon className="size-4" />}
          onClick={() => setFiltersOpen(true)}
        >
          Filters
          {applied.length > 0 && (
            <Badge size="sm" variant="accent">
              {applied.length}
            </Badge>
          )}
        </Button>

        <Chip
          selected={hiringOnly}
          onClick={() => setHiringOnly(!hiringOnly)}
          className="h-8 shrink-0 text-xs"
          leadingIcon={
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-success" />
            </span>
          }
        >
          Hiring
        </Chip>

        <Chip
          selected={jobFilters.freshers}
          onClick={() => setJobFilters({ ...jobFilters, freshers: !jobFilters.freshers })}
          count={facetsReady ? facets.freshers || undefined : undefined}
          disabled={!facetsReady && !jobFilters.freshers}
          className="h-8 shrink-0 text-xs"
        >
          Freshers
        </Chip>

        <div className="min-w-0 flex-1">
          <AppliedFilters items={applied} onClear={() => clearAllFilters(filterActions)} />
        </div>
      </div>
    </div>
  );

  const hubIsEmpty = statsResource.ready && companyTotal === 0 && applied.length === 0;
  const listBody =
    list.items.length === 0 ? (
      loadFailed ? (
        <EmptyState
          icon={<BuildingIcon />}
          title="Companies could not be loaded"
          description="Check your connection and try again."
          action={<Button onClick={retryLoad}>Try again</Button>}
        />
      ) : !list.ready || !statsResource.ready || queryPending ? (
        <div aria-hidden="true">
          {Array.from({ length: 6 }, (_, index) => (
            <CompanyRowSkeleton key={index} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<BuildingIcon />}
          title={hubIsEmpty ? `Indexing the ${selectedHub.name} ecosystem` : "No matching companies"}
          description={
            hubIsEmpty
              ? "This hub is scheduled for ingestion. Explore hubs that already have live data:"
              : "Try clearing your filters or search query."
          }
          action={
            hubIsEmpty ? (
              <div className="flex flex-wrap justify-center gap-2">
                {GLOBAL_TECH_HUBS.filter((hub) => (hubCompanyCounts[hub.id] || 0) > 0).map((hub) => (
                  <Chip key={hub.id} count={hubCompanyCounts[hub.id]} onClick={() => handleSelectHub(hub)}>
                    {hub.name}
                  </Chip>
                ))}
              </div>
            ) : (
              <Button onClick={() => clearAllFilters(filterActions)}>Reset filters</Button>
            )
          }
        />
      )
    ) : (
      <VirtualCompanyList
        companies={list.items}
        total={list.total}
        onEndReached={list.moreFailed ? undefined : list.loadMore}
        footer={
          list.moreFailed ? (
            <div className="flex justify-center px-4 py-4">
              <Button variant="secondary" size="sm" onClick={list.loadMore}>
                Load more companies
              </Button>
            </div>
          ) : list.loadingMore ? (
            <div aria-hidden="true">
              <CompanyRowSkeleton />
            </div>
          ) : null
        }
        scrollerRef={listScrollerRef}
        hubName={selectedHub.name}
        selectedId={selectedCompany?.id ?? null}
        saved={favorites.saved}
        jobCount={jobCountOf}
        onToggleSave={favorites.toggle}
        onSelect={handleSelectCompany}
        onHover={handleCardHover}
        onOpenProfile={rememberScroll}
      />
    );

  return (
    <div ref={explorerRef} className="flex h-dvh max-h-dvh w-full flex-col overflow-hidden bg-surface-0 font-sans text-fg antialiased">
      <ExplorerHeader
        renderSearch={() => (
          <TechAtlasSearch
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            companies={searchPool}
            isSearchingServer={isSearchingServer}
            serverSearchFailed={serverSearchFailed}
            selectedHub={selectedHub}
            onSelectCompany={handleSelectCompanyWithHub}
            onSelectHub={handleSelectHub}
            totalDatabaseCompanies={atlasSummary?.companies ?? null}
          />
        )}
        viewMode={viewMode}
        onViewMode={setViewMode}
        hiringOnly={hiringOnly}
        totalOpenings={totalOpenings}
        freshers={jobFilters.freshers}
        freshersCount={facets.freshers}
        onFreshers={(next) => setJobFilters({ ...jobFilters, freshers: next })}
        onToggleHiring={() => {
          if (viewMode === "jobs") setViewMode("map");
          else setHiringOnly(!hiringOnly);
        }}
        countries={availableCountries}
        countryCounts={countryCompanyCounts}
        selectedCountry={currentCountryInfo}
        onSelectCountry={handleSelectCountry}
        hubs={displayedHubs}
        hubCounts={hubCompanyCounts}
        selectedHubId={selectedHub.id}
        onSelectHub={handleSelectHub}
        gpsRequesting={gpsStatus === "requesting"}
        atNearestHub={isUserAtNearestHub}
        onLocate={() => requestUserLocation(true)}
      />

      <main className="relative min-h-0 flex-1 overflow-hidden">
        {viewMode === "map" && (
          <ExplorerShell
            snap={snap}
            onSnapChange={setSnap}
            pane={pane}
            onPaneChange={setPane}
            listOpen={isSidebarOpen}
            list={
              <ListPane
                header={listHeader}
                pill={summary}
                loading={isLoading}
                scrollLocked={layout === "mobile" && snap === "peek"}
                onScroller={setListScroller}
              >
                {listBody}
              </ListPane>
            }
            map={
              <MapErrorBoundary fallbackText="The tech atlas map canvas encountered an issue. Click below to reload.">
                <InteractiveLeafletCanvas
                  locatedListings={locatedListings}
                  clusterSource={clusterSource}
                  searchBounds={searchBounds}
                  activePlaceId={selectedCompany?.id || mobilePeekCompany?.id || null}
                  onHoverPlace={handlePinHover}
                  setActivePlaceId={handleMapSelection}
                  onMapClick={(loc) => {
                    if (isDroppingHomePin) {
                      setHomePin(loc);
                      setIsDroppingHomePin(false);
                      if (!commuteRadiusKm) setCommuteRadiusKm(5);
                      return;
                    }
                    setMobilePeekCompany(null);
                  }}
                  hubCenter={{ lat: selectedHub.lat, lng: selectedHub.lng, zoom: selectedHub.zoom }}
                  hubName={selectedHub.name}
                  hubNavTrigger={hubNavTrigger}
                  isTechAtlas={true}
                  userLocation={userLocation}
                  setUserLocation={setUserLocation}
                  onLocateMe={() => requestUserLocation(true)}
                  flyToUserTrigger={flyToUserTrigger}
                  searchQuery={hubFilters.query ?? ""}
                  initialPerspective="street"
                  bottomInset={bottomInset}
                  highlightedCorridor={highlightedCorridor}
                  focusedCorridor={focusedCorridor}
                  commuteOrigin={effectiveCommuteOrigin}
                  commuteRadiusKm={commuteRadiusKm}
                  isDroppingHomePin={isDroppingHomePin}
                />
              </MapErrorBoundary>
            }
            mapOverlay={
              <>
                {locationBanner && (
                  <div
                    role="status"
                    className="glass elev-lg motion-blur-in absolute left-1/2 top-3 z-30 flex w-[92%] max-w-md -translate-x-1/2 items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5 text-sm text-fg sm:top-4 sm:w-auto"
                  >
                    <span className="min-w-0 flex-1 truncate">{locationBanner.text}</span>
                    <IconButton label="Dismiss" size="sm" tooltip={false} onClick={() => setLocationBanner(null)}>
                      <XIcon />
                    </IconButton>
                  </div>
                )}
                {!isSidebarOpen && (
                  <div className="absolute left-3 top-3 z-30 hidden lg:block">
                    <Button
                      variant="secondary"
                      className="glass elev-lg rounded-full border-line-strong px-4 font-medium"
                      leadingIcon={<PanelLeftIcon className="size-4 text-accent-text" />}
                      onClick={() => setIsSidebarOpen(true)}
                    >
                      <span className="font-mono tabular">{countsPending ? "…" : companyTotal.toLocaleString("en-US")}</span> companies
                    </Button>
                  </div>
                )}

                {/* Spatial Delights Rail: Tech Corridors + Commute Radius Ring */}
                <div
                  className={`pointer-events-none absolute top-3 right-16 z-20 hidden flex-col items-start gap-2 transition-all duration-200 lg:flex ${
                    isSidebarOpen ? "left-[432px]" : "left-48"
                  }`}
                >
                  <div className="pointer-events-auto flex max-w-full flex-wrap items-center gap-1.5">
                    {hubCorridors.length > 0 && (
                      <div
                        role="group"
                        aria-label="Tech corridors"
                        className="glass elev-md flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1 no-scrollbar"
                      >
                        {hubCorridors.map((corridor) => {
                          const isFocused = activeCorridorId === corridor.id;
                          return (
                            <button
                              key={corridor.id}
                              type="button"
                              onMouseEnter={() => setHoveredCorridorId(corridor.id)}
                              onMouseLeave={() => setHoveredCorridorId((prev) => (prev === corridor.id ? null : prev))}
                              onClick={() =>
                                setActiveCorridorId((prev) => (prev === corridor.id ? null : corridor.id))
                              }
                              className={`focus-ring shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-ui ${
                                isFocused
                                  ? "bg-accent text-accent-fg shadow-xs"
                                  : "text-fg-muted hover:bg-surface-3/80 hover:text-fg"
                              }`}
                            >
                              {corridor.name}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Commute Radius Ring Control */}
                    <div
                      role="group"
                      aria-label="Commute radius ring"
                      className="glass elev-md flex items-center gap-0.5 rounded-full p-1"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setIsDroppingHomePin((prev) => !prev);
                        }}
                        title="Click on map to drop your Home pin"
                        className={`focus-ring rounded-full px-2.5 py-1 text-xs font-medium transition-ui ${
                          isDroppingHomePin
                            ? "bg-accent text-accent-fg"
                            : "text-fg-muted hover:bg-surface-3/80 hover:text-fg"
                        }`}
                      >
                        {isDroppingHomePin ? "Click map…" : homePin ? "Move Home" : "Commute"}
                      </button>
                      {([5, 10] as const).map((km) => {
                        const active = commuteRadiusKm === km;
                        return (
                          <button
                            key={km}
                            type="button"
                            onClick={() => {
                              setIsDroppingHomePin(false);
                              setCommuteRadiusKm((prev) => (prev === km ? null : km));
                            }}
                            className={`focus-ring rounded-full px-2 py-1 font-mono text-[11px] font-semibold transition-ui tabular ${
                              active
                                ? "bg-accent text-accent-fg shadow-xs"
                                : "text-fg-muted hover:bg-surface-3/80 hover:text-fg"
                            }`}
                          >
                            {km}km
                          </button>
                        );
                      })}
                      {commuteRadiusKm && (
                        <span className="px-2 font-mono text-[11px] text-accent-text tabular">
                          {ringResource.ready ? (ringResource.data?.count ?? 0).toLocaleString("en-US") : "…"} in ring
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Corridor quick-stats popover on hover or focus */}
                  {(highlightedCorridor || focusedCorridor) && (() => {
                    const target = highlightedCorridor ?? focusedCorridor!;
                    const corridor = corridorStats[target.id];
                    if (!corridor) return null;
                    return (
                      <div className="glass elev-md motion-blur-in pointer-events-auto inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs text-fg">
                        <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
                        <span className="font-semibold">{target.name}</span>
                        <span className="text-fg-subtle">·</span>
                        <span className="font-mono text-[11px] text-fg-muted tabular">
                          {corridor.companies.toLocaleString("en-US")} companies
                        </span>
                        <span className="text-fg-subtle">·</span>
                        <span className="font-mono text-[11px] font-semibold text-success tabular">
                          {corridor.roles.toLocaleString("en-US")} roles
                        </span>
                      </div>
                    );
                  })()}
                </div>
              </>
            }
            peek={
              mobilePeekCompany ? (
                <PeekCard
                  company={mobilePeekCompany}
                  hubName={selectedHub.name}
                  onOpen={() => handleSelectCompany(mobilePeekCompany)}
                  onClose={() => setMobilePeekCompany(null)}
                />
              ) : null
            }
          />
        )}

        {viewMode === "grid" && (
          <GridView
            hubName={selectedHub.name}
            total={gridResource.data?.total ?? companyTotal}
            page={gridPage}
            pageSize={GRID_PAGE_SIZE}
            companies={gridResource.data?.items ?? []}
            loading={!gridResource.ready}
            loadError={gridResource.failed}
            onRetry={gridResource.retry}
            stage={selectedStage}
            onStage={setSelectedStage}
            onPage={(page) => {
              setGridPage(page);
              document.getElementById("ex-view-scroll")?.scrollTo({ top: 0, behavior: "smooth" });
            }}
            jobCount={jobCountOf}
            saved={favorites.saved}
            onToggleSave={favorites.toggle}
            onSelect={handleSelectCompany}
          />
        )}

        {viewMode === "jobs" && (
          <JobsView
            hubName={selectedHub.name}
            totalOpenings={jobsResource.data ? jobsTotal : totalOpenings}
            jobs={jobsResource.data?.jobs ?? []}
            page={jobPage}
            pageSize={JOB_PAGE_SIZE}
            totalPages={totalJobPages}
            location={jobLocation}
            workplace={jobWorkplace}
            experience={jobExperience}
            department={jobDepartment}
            search={jobSearch}
            onLocation={setJobLocation}
            onWorkplace={setJobWorkplace}
            onExperience={setJobExperience}
            onDepartment={setJobDepartment}
            onSearch={setJobSearch}
            onPage={(page) => {
              setJobPage(page);
              document.getElementById("ex-view-scroll")?.scrollTo({ top: 0, behavior: "smooth" });
            }}
            companyFor={(job) => knownCompanies.get(job.listing_id ?? "") ?? companyFromJob(job as HubJob)}
            onSelectCompany={handleSelectCompany}
          />
        )}
      </main>

      <MobileDock viewMode={viewMode} onViewMode={setViewMode} totalOpenings={totalOpenings} />

      <FiltersSheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        filters={filters}
        actions={filterActions}
        sort={sidebarSort}
        onSortChange={setSidebarSort}
        resultCount={companyTotal}
        appliedCount={applied.length}
        facets={facets}
        facetsLoading={facetsLoading}
        facetsFailed={facetsFailed}
        onRetryFacets={retryFacets}
      />

      <CompanyDetailDrawer
        company={selectedCompany}
        onClose={() => setSelectedCompany(null)}
        saved={selectedCompany ? favorites.saved.has(selectedCompany.id) : false}
        onToggleSave={selectedCompany ? () => favorites.toggle(selectedCompany.id) : undefined}
      />
    </div>
  );
}
