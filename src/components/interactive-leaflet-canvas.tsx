"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import Link from "next/link";
import { memo, useEffect, useMemo, useState, useCallback, useRef } from "react";
import { MapContainer, Marker, Popup, Tooltip, TileLayer, Circle, useMap, useMapEvents } from "react-leaflet";
import Supercluster from "supercluster";
import { createMapClusterIndex, type ClusterStats } from "@/lib/map/clustering";
import type { MapFeature } from "@/lib/atlas/hub-model";
import type { ClusterBox, ClusterSource } from "@/components/explorer/use-hub-data";
import { getMapTileConfiguration } from "@/lib/map/provider";
import type { PlaceListing } from "@/components/modern-directory-explorer";
import { generateUberRideLink } from "@/lib/services/transit-links";
import { WeatherAtmosphereOverlay } from "@/components/weather-atmosphere-overlay";
import { getPlaceRating } from "@/lib/services/place-rating";
import type { WeatherType } from "@/lib/services/weather";
import "@/app/map-theme.css";
import { Button, buttonVariants, IconButton } from "@/components/ui";
import {
  ArrowRightIcon,
  CheckIcon,
  CloudRainIcon,
  ExpandIcon,
  LayersIcon,
  LocateIcon,
  MinusIcon,
  PlusIcon,
  RefreshIcon,
} from "@/components/ui/icons";
import { useTheme } from "@/lib/utils/use-theme";

// Safeguard Leaflet 1.9.4 bug where unbindTooltip leaves active focus events on DOM elements,
// causing "Cannot set properties of null (setting '_source')" when marker is clicked or focused.
if (typeof window !== "undefined" && L && L.Layer) {
  const LayerProto = L.Layer.prototype as any;
  if (LayerProto && !LayerProto.__locatogo_source_safeguard) {
    LayerProto.__locatogo_source_safeguard = true;

    // 1. Guard _addFocusListenersOnLayer against null this._tooltip
    LayerProto._addFocusListenersOnLayer = function (layer: any) {
      const el = typeof layer.getElement === "function" && layer.getElement();
      if (el) {
        L.DomEvent.on(
          el,
          "focus",
          function (this: any) {
            if (!this._tooltip) return;
            this._tooltip._source = layer;
            this.openTooltip();
          },
          this
        );
        L.DomEvent.on(
          el,
          "blur",
          function (this: any) {
            if (!this._tooltip) return;
            this.closeTooltip();
          },
          this
        );
      }
    };

    // 2. Guard openTooltip against null this._tooltip
    const origOpenTooltip = LayerProto.openTooltip;
    LayerProto.openTooltip = function (this: any, latlng: any) {
      if (!this._tooltip) return this;
      return origOpenTooltip.call(this, latlng);
    };

    // 3. Guard _openTooltip against null this._tooltip
    const origOpenTooltipEvent = LayerProto._openTooltip;
    LayerProto._openTooltip = function (this: any, e: any) {
      if (!this._tooltip || !this._map) return;
      return origOpenTooltipEvent.call(this, e);
    };

    // 4. Guard openPopup against null this._popup
    const origOpenPopup = LayerProto.openPopup;
    LayerProto.openPopup = function (this: any, latlng: any) {
      if (!this._popup) return this;
      return origOpenPopup.call(this, latlng);
    };

    // 5. Guard _openPopup against null this._popup
    const origOpenPopupEvent = LayerProto._openPopup;
    LayerProto._openPopup = function (this: any, e: any) {
      if (!this._popup || !this._map) return;
      return origOpenPopupEvent.call(this, e);
    };
  }
}

export type MapStyleId = "street" | "dark" | "satellite";

const streetTiles = getMapTileConfiguration("street");
const darkTiles = getMapTileConfiguration("dark");
const satelliteTiles = getMapTileConfiguration("satellite");

export const MAP_LAYERS: Record<
  MapStyleId,
  {
    id: MapStyleId;
    label: string;
    icon: string;
    description: string;
    url: string;
    attribution: string;
    subdomains?: string;
    maxZoom: number;
    className?: string;
  }
> = {
  street: {
    id: "street",
    label: "Voyager Atlas",
    icon: "🗺️",
    description: "Warm editorial atlas basemap",
    url: streetTiles.urlTemplate,
    attribution: streetTiles.attribution,
    subdomains: streetTiles.subdomains,
    maxZoom: 19,
    className: streetTiles.className,
  },
  dark: {
    id: "dark",
    label: "Nocturne Blueprint",
    icon: "🌙",
    description: "Midnight indigo cartographic theme",
    url: darkTiles.urlTemplate,
    attribution: darkTiles.attribution,
    subdomains: darkTiles.subdomains,
    maxZoom: 19,
    className: darkTiles.className,
  },
  satellite: {
    id: "satellite",
    label: "Satellite",
    icon: "🛰️",
    description: "High-resolution satellite imagery",
    url: satelliteTiles.urlTemplate,
    attribution: satelliteTiles.attribution,
    subdomains: satelliteTiles.subdomains,
    maxZoom: 19,
  },
};

function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  if (!Number.isFinite(lat1) || !Number.isFinite(lon1) || !Number.isFinite(lat2) || !Number.isFinite(lon2)) {
    return 0;
  }
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);
  const clampedA = Math.max(0, Math.min(1, a));
  const c = 2 * Math.atan2(Math.sqrt(clampedA), Math.sqrt(Math.max(0, 1 - clampedA)));
  const dist = R * c;
  return Number.isFinite(dist) ? dist : 0;
}

import { getCompanyInitials, getCompanyLogoUrl, isKnownBrand } from "@/lib/utils/company-brand";

const pinIconCache = new Map<string, L.DivIcon>();
const clusterIconCache = new Map<string, L.DivIcon>();

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);

const BUILDING_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16M15 10h3a1 1 0 0 1 1 1v10M3 21h18"/><path d="M9 8h2M9 12h2M9 16h2"/></svg>';
const STAR_SVG =
  '<svg viewBox="0 0 24 24" width="9" height="9" fill="currentColor" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z"/></svg>';

function pinGlyph(logoUrl: string, title?: string) {
  const fallback = title
    ? `<span class="lg-pin__initials" aria-hidden="true">${escapeHtml(getCompanyInitials(title))}</span>`
    : BUILDING_SVG;
  if (!logoUrl) return fallback;
  return `${fallback}<img class="lg-pin__logo" src="${escapeHtml(logoUrl)}" alt="" loading="lazy" decoding="async" onerror="this.remove()" />`;
}

function getCategoryPinIcon(place: PlaceListing, isSelected: boolean, isTechAtlas = false, zoom = 14): L.DivIcon {
  const cacheKey = JSON.stringify([
    place.id, place.title, place.website, place.category_name, place.is_featured, isSelected, isTechAtlas, zoom < 14,
  ]);
  const cached = pinIconCache.get(cacheKey);
  if (cached) return cached;

  const remember = (icon: L.DivIcon) => {
    if (pinIconCache.size >= 5000) {
      const oldest = pinIconCache.keys().next().value;
      if (oldest) pinIconCache.delete(oldest);
    }
    pinIconCache.set(cacheKey, icon);
    return icon;
  };

  const cat = (place.category_name || "").toLowerCase();
  const isTechPlace = Boolean(
    isTechAtlas ||
    (place.category_name &&
      (cat.includes("tech") ||
        cat.includes("product") ||
        cat.includes("saas") ||
        cat.includes("ai") ||
        cat.includes("software") ||
        cat.includes("it") ||
        cat.includes("services") ||
        cat.includes("consulting") ||
        cat.includes("fintech") ||
        cat.includes("giant") ||
        cat.includes("startup")))
  );
  const isHiring = Boolean(place.is_featured);
  const logoUrl = isTechAtlas || isKnownBrand(place.title) ? getCompanyLogoUrl(place.website, place.title) : "";
  const glyph = pinGlyph(logoUrl, isTechAtlas ? place.title : undefined);
  const id = escapeHtml(place.id);
  // Atlas companies have no rating, so only hiring status is shown for them.
  const ratingTag = () =>
    isTechAtlas ? "" : `<span class="lg-pin__tag">${STAR_SVG} ${getPlaceRating(place).rating.toFixed(1)}</span>`;

  if (isSelected) {
    const shortTitle = escapeHtml(place.title.length > 20 ? `${place.title.slice(0, 18)}…` : place.title);
    const tag = isTechPlace && isHiring ? '<span class="lg-pin__tag">Hiring</span>' : ratingTag();
    return remember(
      L.divIcon({
        className: "lg-marker",
        html: `<div class="lg-pin is-active" data-pin-id="${id}"><span class="lg-pin__icon">${glyph}</span><span class="lg-pin__title">${shortTitle}</span>${tag}<span class="lg-pin__arrow"></span></div>`,
        iconSize: [190, 36],
        iconAnchor: [95, 36],
        popupAnchor: [0, -38],
      })
    );
  }

  // Compact dot for the zoomed-out overview to avoid label collisions
  if (isTechPlace && zoom < 14 && !place.is_featured) {
    return remember(
      L.divIcon({
        className: "lg-marker",
        html: `<div class="lg-dot${isHiring ? " is-hiring" : ""}" data-pin-id="${id}">${glyph}</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        popupAnchor: [0, -17],
      })
    );
  }

  if (isTechPlace) {
    const cleanTitle = escapeHtml(place.title.length > 15 ? `${place.title.slice(0, 14)}…` : place.title);
    return remember(
      L.divIcon({
        className: "lg-marker",
        html: `<div class="lg-pin" data-pin-id="${id}"><span class="lg-pin__icon">${glyph}</span><span class="lg-pin__title">${cleanTitle}</span>${isHiring ? '<span class="lg-pin__dot" title="Actively hiring"></span>' : ""}<span class="lg-pin__arrow"></span></div>`,
        iconSize: [130, 32],
        iconAnchor: [65, 32],
        popupAnchor: [0, -34],
      })
    );
  }

  return remember(
    L.divIcon({
      className: "lg-marker",
      html: `<div class="lg-pin" data-pin-id="${id}"><span class="lg-pin__icon">${glyph}</span>${ratingTag()}<span class="lg-pin__arrow"></span></div>`,
      iconSize: [68, 30],
      iconAnchor: [34, 30],
      popupAnchor: [0, -32],
    })
  );
}

type MapPoint = PlaceListing & { latitude: number; longitude: number };
type MapClusterIndex = Supercluster<MapPoint, ClusterStats>;

function getClusterIcon(count: number, hasHiring: boolean) {
  const key = `${count}:${hasHiring}`;
  const cached = clusterIconCache.get(key);
  if (cached) return cached;

  const tier = count < 10 ? "sm" : count < 50 ? "md" : "lg";
  const size: [number, number] = count < 10 ? [66, 28] : count < 50 ? [80, 30] : [94, 32];
  const icon = L.divIcon({
    className: "lg-marker",
    html: `<div class="lg-cluster${tier === "sm" ? "" : ` lg-cluster--${tier}`}"><span>${count}</span>${hasHiring ? '<span class="lg-cluster__hiring" title="Active hiring in cluster"></span>' : ""}</div>`,
    iconSize: size,
    iconAnchor: [size[0] / 2, size[1] / 2],
  });
  if (clusterIconCache.size >= 1000) {
    const oldest = clusterIconCache.keys().next().value;
    if (oldest) clusterIconCache.delete(oldest);
  }
  clusterIconCache.set(key, icon);
  return icon;
}

type ClusterLeaf = { id: string; title: string };
type LeafLoader = (clusterId: number, offset: number, limit: number) => Promise<{ total: number; items: ClusterLeaf[] }>;

function ClusterPopupContent({
  clusterId,
  count,
  loadLeaves,
  onSelect,
  isTechAtlas,
}: {
  clusterId: number;
  count: number;
  loadLeaves: LeafLoader;
  onSelect: (id: string) => void;
  isTechAtlas: boolean;
}) {
  const map = useMap();
  const [page, setPage] = useState(0);
  const [loaded, setLoaded] = useState<{ page: number; leaves: ClusterLeaf[] } | null>(null);
  const [failedPage, setFailedPage] = useState<number | null>(null);
  const pageSize = 10;

  useEffect(() => {
    let live = true;
    loadLeaves(clusterId, page * pageSize, pageSize)
      .then((result) => live && setLoaded({ page, leaves: result.items }))
      .catch(() => live && setFailedPage(page));
    return () => {
      live = false;
    };
  }, [clusterId, loadLeaves, page]);

  const leaves = loaded?.page === page ? loaded.leaves : null;

  return (
    <div className="min-w-[220px] max-w-[280px] p-2 font-sans">
      <p className="mb-2 text-sm font-semibold text-fg">
        {count.toLocaleString()} {isTechAtlas ? "companies" : "places"} at this location
      </p>
      <div className="max-h-64 overflow-y-auto" aria-busy={!leaves}>
        {leaves
          ? leaves.map((leaf) => (
              <button
                key={leaf.id}
                type="button"
                className="focus-ring block min-h-11 w-full rounded-lg px-2 text-left text-sm text-fg hover:bg-surface-3"
                onClick={() => {
                  onSelect(leaf.id);
                  map.closePopup();
                }}
              >
                {leaf.title}
              </button>
            ))
          : failedPage === page
            ? <p className="px-2 py-3 text-sm text-fg-muted">These companies could not be loaded.</p>
            : Array.from({ length: Math.min(pageSize, count) }, (_, index) => (
                <div key={index} className="mx-2 my-3 h-4 animate-pulse rounded bg-surface-3" />
              ))}
      </div>
      {count > pageSize && (
        <div className="mt-2 flex items-center justify-between gap-2">
          <Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>
            Previous
          </Button>
          <span className="text-xs text-fg-muted">{page + 1} / {Math.ceil(count / pageSize)}</span>
          <Button size="sm" variant="ghost" disabled={(page + 1) * pageSize >= count} onClick={() => setPage((value) => value + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}

const ClusterMarker = memo(function ClusterMarker({
  clusterId,
  latitude,
  longitude,
  count,
  hasHiring,
  expansionZoom,
  loadLeaves,
  onSelect,
  isTechAtlas,
}: {
  clusterId: number;
  latitude: number;
  longitude: number;
  count: number;
  hasHiring: boolean;
  expansionZoom: number;
  loadLeaves: LeafLoader;
  onSelect: (id: string) => void;
  isTechAtlas: boolean;
}) {
  const map = useMap();
  const [preview, setPreview] = useState<ClusterLeaf[] | null>(null);
  const previewRequested = useRef(false);
  const [popupOpen, setPopupOpen] = useState(false);
  const icon = getClusterIcon(count, hasHiring);

  const loadPreview = () => {
    if (previewRequested.current) return;
    previewRequested.current = true;
    loadLeaves(clusterId, 0, 3).then((result) => setPreview(result.items), () => {
      previewRequested.current = false;
    });
  };

  return (
    <Marker
      position={[latitude, longitude]}
      icon={icon}
      title={`${count} ${isTechAtlas ? "companies" : "places"}`}
      eventHandlers={{
        mouseover: loadPreview,
        click: (event) => {
          if (expansionZoom > map.getMaxZoom()) {
            setPopupOpen(true);
            event.target.openPopup();
          } else {
            map.flyTo([latitude, longitude], Math.min(map.getZoom() + 2, expansionZoom), { duration: 0.6 });
          }
        },
        popupclose: () => setPopupOpen(false),
      }}
    >
      <Tooltip direction="top" offset={[0, -16]} opacity={1} className="lg-tooltip">
        <div className="max-w-[220px] font-sans">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-1.5 text-xs font-medium text-fg">
            <span>{count.toLocaleString()} {isTechAtlas ? "companies" : "places"}</span>
            {hasHiring && (
              <span className="rounded bg-success-soft px-1.5 py-0.5 text-[10px] font-medium text-success">Hiring</span>
            )}
          </div>
          {preview && preview.length > 0 && (
            <div className="space-y-0.5 py-1.5 text-[11px] text-fg-muted">
              {preview.map((leaf) => <div key={leaf.id} className="truncate">{leaf.title}</div>)}
              {count > preview.length && <div className="pt-0.5 text-[10px] text-fg-subtle">+{(count - preview.length).toLocaleString()} more</div>}
            </div>
          )}
          <div className="text-[10px] font-medium text-accent-text">Click to explore</div>
        </div>
      </Tooltip>
      <Popup className="lg-popup">
        {popupOpen && (
          <ClusterPopupContent
            clusterId={clusterId}
            count={count}
            loadLeaves={loadLeaves}
            onSelect={onSelect}
            isTechAtlas={isTechAtlas}
          />
        )}
      </Popup>
    </Marker>
  );
});

const PlaceMarker = memo(function PlaceMarker({
  place,
  isSelected,
  isTechAtlas,
  zoom,
  userLocation,
  onSelect,
  onHover,
  dimmed = false,
}: {
  place: MapPoint;
  isSelected: boolean;
  isTechAtlas: boolean;
  zoom: number;
  userLocation?: { lat: number; lng: number } | null;
  onSelect: (id: string | null) => void;
  onHover?: (id: string | null) => void;
  dimmed?: boolean;
}) {
  const icon = getCategoryPinIcon(place, isSelected, isTechAtlas, zoom);
  const ratingInfo = getPlaceRating(place);

  return (
    <Marker
      position={[place.latitude, place.longitude]}
      icon={icon}
      title={place.title}
      opacity={dimmed && !isSelected ? 0.28 : 1}
      zIndexOffset={isSelected ? 1000 : dimmed ? -200 : 0}
      eventHandlers={{
        click: () => onSelect(place.id),
        mouseover: () => onHover?.(place.id),
        mouseout: () => onHover?.(null),
      }}
    >
      {!isSelected && (
        <Tooltip direction="top" offset={[0, -28]} opacity={1} className="lg-tooltip">
          <div className="flex items-center gap-2 font-sans">
            <span className="text-xs font-medium text-fg">{place.title}</span>
            {place.is_featured ? (
              <span className="rounded bg-success-soft px-1.5 py-0.5 text-[10px] font-medium text-success">Hiring</span>
            ) : isTechAtlas ? (
              place.category_name && (
                <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[10px] text-accent-text">
                  {place.category_name}
                </span>
              )
            ) : (
              <span className="rounded bg-warning-soft px-1.5 py-0.5 text-[10px] font-medium text-warning">
                {ratingInfo.rating.toFixed(1)} rating
              </span>
            )}
          </div>
        </Tooltip>
      )}

      {isSelected && !isTechAtlas && (
        <Popup className="lg-popup" autoPan={false}>
          <div className="max-w-[260px] p-3 font-sans">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {place.category_name && (
                  <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-accent-text">
                    {place.category_name}
                  </span>
                )}
                <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[10px] font-medium text-warning">
                  {ratingInfo.rating.toFixed(1)} · {ratingInfo.reviewCount} reviews
                </span>
              </div>
              {(() => {
                const dist =
                  typeof place.distanceKm === "number"
                    ? place.distanceKm
                    : userLocation
                      ? calculateDistanceKm(userLocation.lat, userLocation.lng, place.latitude, place.longitude)
                      : null;
                if (dist === null) return null;
                return (
                  <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-medium text-success">
                    {dist < 1 ? `${Math.round(dist * 1000)} m` : `${dist.toFixed(1)} km`}
                  </span>
                );
              })()}
            </div>

            <h4 className="mt-2 font-display text-sm font-semibold leading-tight text-fg">
              <Link href={`/listing/${place.slug}`} className="transition-colors hover:text-accent-text">
                {place.title}
              </Link>
            </h4>
            <p className="mt-1 text-[11px] text-fg-subtle">
              {[place.locality, place.city].filter(Boolean).join(", ")}
            </p>
            {place.short_description && (
              <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-fg-muted">{place.short_description}</p>
            )}
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
              <a
                href={generateUberRideLink(place.latitude, place.longitude, place.title, place.locality)}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                Ride
              </a>
              <Link href={`/listing/${place.slug}`} className={buttonVariants({ size: "sm" })}>
                Details
                <ArrowRightIcon className="size-3.5" />
              </Link>
            </div>
          </div>
        </Popup>
      )}
    </Marker>
  );
});

const userLocationIcon = L.divIcon({
  className: "lg-marker",
  html: '<div class="lg-user"><div class="lg-user__pulse"></div><div class="lg-user__dot"></div></div>',
  iconSize: [40, 40],
  iconAnchor: [20, 20],
  popupAnchor: [0, -22],
});

const homePinIcon = L.divIcon({
  className: "lg-marker",
  html: '<div class="lg-home-pin"><span class="lg-home-pin__dot"></span><span>Home</span></div>',
  iconSize: [68, 28],
  iconAnchor: [34, 14],
  popupAnchor: [0, -16],
});

function CorridorFlyController({
  corridor,
}: {
  corridor?: { id: string; lat: number; lng: number; radiusKm: number } | null;
}) {
  const map = useMap();
  const prevIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!corridor) {
      prevIdRef.current = null;
      return;
    }
    if (prevIdRef.current === corridor.id) return;
    prevIdRef.current = corridor.id;
    map.flyTo([corridor.lat, corridor.lng], 13.5, { duration: 0.9 });
  }, [corridor, map]);
  return null;
}


/**
 * Responsive 1-Notch Wheel Zoom with Instant Feedback
 */
function StrictSingleStepWheelZoom({
  onZoomChange,
}: {
  onZoomChange?: (zoomIn: () => void, zoomOut: () => void) => void;
}) {
  const map = useMap();

  useEffect(() => {
    if (onZoomChange) {
      onZoomChange(
        () => map.zoomIn(1, { animate: true }),
        () => map.zoomOut(1, { animate: true })
      );
    }
  }, [map, onZoomChange]);

  useEffect(() => {
    if (map.scrollWheelZoom) {
      map.scrollWheelZoom.disable();
    }

    let accumulatedDelta = 0;
    let resetTimer: any = null;
    let isAnimating = false;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (resetTimer) {
        clearTimeout(resetTimer);
      }

      accumulatedDelta += e.deltaY;

      resetTimer = setTimeout(() => {
        if (!isAnimating && Math.abs(accumulatedDelta) >= 30) {
          isAnimating = true;
          if (accumulatedDelta > 0) {
            map.zoomOut(1, { animate: true });
          } else {
            map.zoomIn(1, { animate: true });
          }
          setTimeout(() => {
            isAnimating = false;
            accumulatedDelta = 0;
          }, 250);
        } else {
          accumulatedDelta = 0;
        }
      }, 30);
    };

    const container = map.getContainer();
    container.addEventListener("wheel", handleWheel, { passive: false });

    return () => {
      container.removeEventListener("wheel", handleWheel);
      if (resetTimer) clearTimeout(resetTimer);
    };
  }, [map]);

  return null;
}

function AutoInvalidateSize() {
  const map = useMap();

  useEffect(() => {
    // 1. Staggered invalidations to handle initial flex layout paint
    const t1 = setTimeout(() => {
      try { map.invalidateSize(); } catch { }
    }, 60);
    const t2 = setTimeout(() => {
      try { map.invalidateSize(); } catch { }
    }, 250);
    const t3 = setTimeout(() => {
      try { map.invalidateSize(); } catch { }
    }, 600);

    // 2. ResizeObserver to dynamically invalidate when sidebar collapses or flex changes
    let ro: ResizeObserver | null = null;
    try {
      const container = map.getContainer();
      if (typeof ResizeObserver !== "undefined" && container) {
        ro = new ResizeObserver(() => {
          try { map.invalidateSize(); } catch { }
        });
        ro.observe(container);
      }
    } catch { }

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      if (ro) ro.disconnect();
    };
  }, [map]);

  return null;
}

function MapClickHandler({
  onMapClick,
}: {
  onMapClick?: (loc: { lat: number; lng: number }) => void;
}) {
  useMapEvents({
    click: (e) => {
      if (onMapClick) {
        onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    },
  });
  return null;
}

export type MapViewportBounds = {
  north: number;
  south: number;
  east: number;
  west: number;
};

function MapBoundsController({
  onUserMoved,
}: {
  onUserMoved: (bounds: MapViewportBounds) => void;
}) {
  const map = useMap();
  useMapEvents({
    dragend: () => {
      const b = map.getBounds();
      onUserMoved({
        north: b.getNorth(),
        south: b.getSouth(),
        east: b.getEast(),
        west: b.getWest(),
      });
    },
    zoomend: () => {
      const b = map.getBounds();
      onUserMoved({
        north: b.getNorth(),
        south: b.getSouth(),
        east: b.getEast(),
        west: b.getWest(),
      });
    },
  });
  return null;
}

/**
 * Robust Location Controller
 * Directly handles instant smooth flyTo when user clicks "My Location"
 */
function LocationController({
  onLocationFound,
}: {
  onLocationFound: (loc: { lat: number; lng: number }) => void;
}) {
  const map = useMap();

  const handleLocateMe = useCallback(() => {
    const fallbackToIp = async () => {
      try {
        const res = await fetch("https://ipapi.co/json/");
        if (res.ok) {
          const data = await res.json();
          if (data.latitude && data.longitude) {
            const loc = { lat: data.latitude, lng: data.longitude };
            onLocationFound(loc);
            map.flyTo([loc.lat, loc.lng], 14, { duration: 1.5 });
          }
        }
      } catch (e) {
        console.warn("Canvas IP fallback error:", e);
      }
    };

    if (typeof window !== "undefined" && "geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          onLocationFound(loc);
          map.flyTo([loc.lat, loc.lng], 15, { duration: 1.5 });
        },
        (err) => {
          console.warn("Browser GPS permission not granted or unavailable (" + err.message + "), falling back to network IP location...");
          fallbackToIp();
        },
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 }
      );
    } else {
      fallbackToIp();
    }
  }, [map, onLocationFound]);

  useEffect(() => {
    (window as any).__locatogo_locate_me = handleLocateMe;
    return () => {
      delete (window as any).__locatogo_locate_me;
    };
  }, [handleLocateMe]);

  return null;
}

function MapUpdater({
  located,
  activePlace,
  focusPlace = null,
  userLocation,
  hubCenter,
  hubNavTrigger = 0,
  flyToUserTrigger,
  searchQuery,
  searchBounds,
  isTechAtlas,
  bottomInset = 0,
}: {
  located: (PlaceListing & { latitude: number; longitude: number })[];
  activePlace: (PlaceListing & { latitude: number; longitude: number }) | null;
  focusPlace?: (PlaceListing & { latitude: number; longitude: number }) | null;
  userLocation: { lat: number; lng: number } | null;
  hubCenter?: { lat: number; lng: number; zoom?: number } | null;
  hubNavTrigger?: number;
  flyToUserTrigger: number;
  searchQuery?: string;
  searchBounds?: ClusterBox | null;
  isTechAtlas?: boolean;
  bottomInset?: number;
}) {
  const map = useMap();
  const prevActiveIdRef = useRef<string | null>(null);
  const prevFocusIdRef = useRef<string | null>(null);
  const prevUserLocRef = useRef<{ lat: number; lng: number } | null>(null);
  const prevSearchRef = useRef<string>("");
  const prevHubRef = useRef<string | null>(null);
  const prevHubNavTriggerRef = useRef<number>(0);
  const prevFlyTriggerRef = useRef<number>(0);

  // 0. Tech Hub change or explicit city/country navigation -> smooth flyTo new hub center
  useEffect(() => {
    if (hubCenter) {
      const hubKey = `${hubCenter.lat.toFixed(4)},${hubCenter.lng.toFixed(4)}`;
      const hasNavTriggered = hubNavTrigger > 0 && hubNavTrigger !== prevHubNavTriggerRef.current;
      if (hasNavTriggered) {
        prevHubNavTriggerRef.current = hubNavTrigger;
      }
      if (prevHubRef.current !== hubKey || hasNavTriggered) {
        prevHubRef.current = hubKey;
        map.flyTo([hubCenter.lat, hubCenter.lng], hubCenter.zoom ?? 12, { duration: 1.2 });
      }
    }
  }, [hubCenter, hubNavTrigger, map]);

  // 1. User location / locate me trigger -> ONLY fires when flyToUserTrigger explicitly increments
  useEffect(() => {
    if (flyToUserTrigger > prevFlyTriggerRef.current && userLocation) {
      prevFlyTriggerRef.current = flyToUserTrigger;
      prevHubRef.current = null;
      map.flyTo([userLocation.lat, userLocation.lng], 14, { duration: 1.2 });
    }
  }, [flyToUserTrigger, userLocation, map]);

  // 2. Initial Mount user location fly-to -> only when not browsing a specific tech hub
  useEffect(() => {
    if (userLocation && !prevUserLocRef.current && !searchQuery && !hubCenter && !isTechAtlas) {
      prevUserLocRef.current = userLocation;
      map.flyTo([userLocation.lat, userLocation.lng], 14, { duration: 1.0 });
    } else if (userLocation) {
      prevUserLocRef.current = userLocation;
    }
  }, [userLocation, searchQuery, hubCenter, isTechAtlas, map]);

  // 3. Active Place Selection (clicking a card or marker). The inset keeps the pin clear of a bottom sheet.
  useEffect(() => {
    if (activePlace && activePlace.id !== prevActiveIdRef.current) {
      prevActiveIdRef.current = activePlace.id;
      const target = L.latLng(activePlace.latitude, activePlace.longitude);
      const zoom = 16;
      const center = bottomInset > 0 ? map.unproject(map.project(target, zoom).add([0, bottomInset / 2]), zoom) : target;
      map.flyTo(center, zoom, { duration: 0.6, easeLinearity: 0.2 });
    }
  }, [activePlace, bottomInset, map]);

  // 3b. Hovering a list card glides the map to that company without changing the selection.
  useEffect(() => {
    if (!focusPlace) {
      prevFocusIdRef.current = null;
      return;
    }
    if (focusPlace.id === prevFocusIdRef.current) return;
    prevFocusIdRef.current = focusPlace.id;
    const target = L.latLng(focusPlace.latitude, focusPlace.longitude);
    const zoom = Math.max(map.getZoom(), 15);
    const center = bottomInset > 0 ? map.unproject(map.project(target, zoom).add([0, bottomInset / 2]), zoom) : target;
    map.flyTo(center, zoom, { duration: 0.6, easeLinearity: 0.2 });
  }, [focusPlace, bottomInset, map]);

  // 4. Searching: Only trigger fitBounds when user explicitly enters a search query
  // (Prevents background listing streaming from overriding user zoom or 5km initial view)
  useEffect(() => {
    // With server data, fit the exact bounds of every match; null means they are still loading for this query.
    if (searchBounds === null) return;
    const points: { latitude: number; longitude: number }[] = searchBounds
      ? [
          { latitude: searchBounds[1], longitude: searchBounds[0] },
          { latitude: searchBounds[3], longitude: searchBounds[2] },
        ]
      : located;
    if (!points.length) return;

    const currentSearch = (searchQuery || "").trim().toLowerCase();
    const isSearchChanged = currentSearch !== prevSearchRef.current;

    if (isSearchChanged && currentSearch.length > 0) {
      prevSearchRef.current = currentSearch;

      if (points.length === 1 || (searchBounds && searchBounds[0] === searchBounds[2] && searchBounds[1] === searchBounds[3])) {
        const item = points[0];
        map.flyTo([item.latitude, item.longitude], 16, { duration: 0.8 });
      } else if (points.length > 1) {
        try {
          const lats = points.map((l) => l.latitude);
          const lngs = points.map((l) => l.longitude);
          const minLat = Math.min(...lats);
          const maxLat = Math.max(...lats);
          const minLng = Math.min(...lngs);
          const maxLng = Math.max(...lngs);

          const latDiff = maxLat - minLat;
          const lngDiff = maxLng - minLng;

          if (latDiff > 0.0001 || lngDiff > 0.0001) {
            map.fitBounds(
              [
                [minLat, minLng],
                [maxLat, maxLng],
              ],
              {
                padding: [50, 50],
                maxZoom: 15,
                duration: 0.8,
              }
            );
          }
        } catch (err) {
          console.warn("Could not auto-fit bounds on search:", err);
        }
      }
    } else if (isSearchChanged) {
      prevSearchRef.current = currentSearch;
    }
  }, [located, searchBounds, searchQuery, map]);

  return null;
}

type LayerFeature =
  | Extract<MapFeature, { kind: "cluster" }>
  | { kind: "point"; pin: MapPoint };

function localClusterSource(index: MapClusterIndex): (bbox: ClusterBox, zoom: number) => LayerFeature[] {
  return (bbox, zoom) =>
    index.getClusters(bbox, zoom).map((feature): LayerFeature => {
      const [longitude, latitude] = feature.geometry.coordinates;
      const properties = feature.properties;
      if ("cluster" in properties && properties.cluster) {
        return {
          kind: "cluster",
          id: properties.cluster_id,
          latitude,
          longitude,
          count: properties.point_count,
          hiring: properties.hiringCount,
          expansionZoom: index.getClusterExpansionZoom(properties.cluster_id),
        };
      }
      return { kind: "point", pin: properties as MapPoint };
    });
}

function ClusteredMarkersLayer({
  locatedListings,
  clusterSource,
  activePlaceId,
  highlightedPlaceId = null,
  setActivePlaceId,
  onHoverPlace,
  userLocation,
  isTechAtlas = false,
  commuteOrigin = null,
  commuteRadiusKm = null,
}: {
  locatedListings: MapPoint[];
  clusterSource?: ClusterSource;
  activePlaceId: string | null;
  highlightedPlaceId?: string | null;
  setActivePlaceId: (id: string | null) => void;
  onHoverPlace?: (id: string | null) => void;
  userLocation?: { lat: number; lng: number } | null;
  isTechAtlas?: boolean;
  commuteOrigin?: { lat: number; lng: number } | null;
  commuteRadiusKm?: number | null;
}) {
  const map = useMap();
  const [view, setView] = useState<{ bounds: ClusterBox; zoom: number } | null>(null);
  const rafRef = useRef<number | null>(null);

  const updateBounds = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const padding = 160;
      const size = map.getSize();
      const northWest = map.containerPointToLatLng([-padding, -padding]);
      const southEast = map.containerPointToLatLng([size.x + padding, size.y + padding]);
      const zoom = map.getZoom();
      setView({
        bounds: [northWest.lng, southEast.lat, southEast.lng, northWest.lat],
        zoom: Number.isFinite(zoom) ? Math.max(0, Math.min(22, Math.floor(zoom))) : 0,
      });
    });
  }, [map]);

  useMapEvents({
    moveend: updateBounds,
    zoomend: updateBounds,
  });

  useEffect(() => {
    updateBounds();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [updateBounds]);

  const localIndex = useMemo(
    () => (clusterSource ? null : createMapClusterIndex(locatedListings)),
    [clusterSource, locatedListings],
  );
  const localFeatures = useMemo(
    () => (localIndex && view ? localClusterSource(localIndex)(view.bounds, view.zoom) : null),
    [localIndex, view],
  );

  // Server clusters: answer synchronously from cache when possible, otherwise keep the previous features on screen
  // until the debounced request for the new viewport returns.
  const [remote, setRemote] = useState<{ key: string; features: LayerFeature[] } | null>(null);
  const peeked = useMemo(
    () => (clusterSource && view ? clusterSource.peek(view.bounds, view.zoom) : undefined),
    [clusterSource, view],
  );
  useEffect(() => {
    if (!clusterSource || !view || peeked) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      clusterSource
        .load(view.bounds, view.zoom, controller.signal)
        .then((features) => setRemote({ key: clusterSource.key, features }))
        .catch((error) => {
          if (!controller.signal.aborted) console.error("Could not load map clusters:", error);
        });
    }, 80);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [clusterSource, view, peeked]);

  const visibleFeatures: LayerFeature[] = useMemo(() => {
    if (!clusterSource) return localFeatures ?? [];
    if (peeked) return peeked;
    return remote?.key === clusterSource.key ? remote.features : [];
  }, [clusterSource, localFeatures, peeked, remote]);

  const loadLeaves = useMemo<LeafLoader>(() => {
    if (clusterSource) return (id, offset, limit) => clusterSource.leaves(id, offset, limit);
    return async (id, offset, limit) => {
      if (!localIndex) return { total: 0, items: [] };
      const leaves = localIndex.getLeaves(id, Infinity).map((leaf) => leaf.properties as MapPoint);
      leaves.sort((a, b) => a.title.localeCompare(b.title));
      return { total: leaves.length, items: leaves.slice(offset, offset + limit) };
    };
  }, [clusterSource, localIndex]);

  const selectedOverlay = useMemo(() => {
    if (!activePlaceId || !view) return null;
    const alreadyVisible = visibleFeatures.some((feature) => feature.kind === "point" && feature.pin.id === activePlaceId);
    if (alreadyVisible) return null;
    const place = locatedListings.find((listing) => listing.id === activePlaceId);
    return place && map.getBounds().contains([place.latitude, place.longitude]) ? place : null;
  }, [activePlaceId, view, locatedListings, map, visibleFeatures]);

  // Mirror a hovered list card onto its pin with a class toggle, so the marker is not rebuilt.
  useEffect(() => {
    if (!highlightedPlaceId) return;
    const pin = map.getContainer().querySelector<HTMLElement>(`[data-pin-id="${CSS.escape(highlightedPlaceId)}"]`);
    if (!pin) return;
    const marker = pin.closest<HTMLElement>(".leaflet-marker-icon");
    const previousZ = marker?.style.zIndex ?? "";
    pin.classList.add("is-highlighted");
    if (marker) marker.style.zIndex = "2000";
    return () => {
      pin.classList.remove("is-highlighted");
      if (marker) marker.style.zIndex = previousZ;
    };
  }, [highlightedPlaceId, visibleFeatures, map]);

  const zoom = view?.zoom ?? map.getZoom();
  const hasCommute = Boolean(commuteOrigin && typeof commuteRadiusKm === "number" && commuteRadiusKm > 0);

  return (
    <>
      {visibleFeatures.map((feature) => {
        if (feature.kind === "cluster") {
          return (
            <ClusterMarker
              key={`cluster-${feature.id}`}
              clusterId={feature.id}
              latitude={feature.latitude}
              longitude={feature.longitude}
              count={feature.count}
              hasHiring={feature.hiring > 0}
              expansionZoom={feature.expansionZoom}
              loadLeaves={loadLeaves}
              onSelect={setActivePlaceId}
              isTechAtlas={isTechAtlas}
            />
          );
        }

        const place = feature.pin;
        const isOutsideCommute =
          hasCommute &&
          calculateDistanceKm(commuteOrigin!.lat, commuteOrigin!.lng, place.latitude, place.longitude) > commuteRadiusKm!;
        return (
          <PlaceMarker
            key={`place-${place.id}`}
            place={place}
            isSelected={activePlaceId === place.id}
            isTechAtlas={isTechAtlas}
            zoom={zoom}
            userLocation={userLocation}
            onSelect={setActivePlaceId}
            onHover={onHoverPlace}
            dimmed={isOutsideCommute}
          />
        );
      })}
      {selectedOverlay && (
        <PlaceMarker
          key={`place-${selectedOverlay.id}`}
          place={selectedOverlay}
          isSelected
          isTechAtlas={isTechAtlas}
          zoom={zoom}
          userLocation={userLocation}
          onSelect={setActivePlaceId}
          onHover={onHoverPlace}
        />
      )}
    </>
  );
}

type MapControlsProps = {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocate: () => void;
  mapStyle: MapStyleId;
  onSelectStyle: (id: MapStyleId) => void;
  weatherFx: WeatherType | null;
  onCycleWeather: () => void;
  onToggleFullscreen?: () => void;
  isFullscreen: boolean;
};

function MapControls({
  onZoomIn,
  onZoomOut,
  onLocate,
  mapStyle,
  onSelectStyle,
  weatherFx,
  onCycleWeather,
  onToggleFullscreen,
  isFullscreen,
}: MapControlsProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const groupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (event: MouseEvent) => {
      if (!groupRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const raining = weatherFx === "rain" || weatherFx === "thunderstorm";

  return (
    <div className="absolute right-3 top-3 z-[400] flex flex-col items-end gap-2 sm:right-4 sm:top-4">
      <div className="glass elev-md flex flex-col rounded-2xl p-1">
        <IconButton label="Zoom in" tooltipSide="left" size="sm" onClick={onZoomIn}>
          <PlusIcon />
        </IconButton>
        <IconButton label="Zoom out" tooltipSide="left" size="sm" onClick={onZoomOut}>
          <MinusIcon />
        </IconButton>
        <span aria-hidden="true" className="mx-1.5 my-0.5 h-px bg-line" />
        <IconButton label="Find my location" tooltipSide="left" size="sm" onClick={onLocate}>
          <LocateIcon />
        </IconButton>
      </div>

      <div ref={groupRef} className="glass elev-md relative flex flex-col rounded-2xl p-1">
        <IconButton
          label="Map style"
          tooltipSide="left"
          size="sm"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <LayersIcon />
        </IconButton>
        <IconButton
          label={`Weather effects: ${weatherFx ?? "off"}`}
          tooltipSide="left"
          size="sm"
          variant={raining ? "primary" : "ghost"}
          onClick={onCycleWeather}
        >
          <CloudRainIcon />
        </IconButton>
        {onToggleFullscreen && (
          <IconButton
            label={isFullscreen ? "Exit full screen" : "Full screen"}
            tooltipSide="left"
            size="sm"
            onClick={onToggleFullscreen}
          >
            <ExpandIcon />
          </IconButton>
        )}

        {menuOpen && (
          <div
            role="menu"
            aria-label="Map style"
            className="absolute right-full top-0 mr-2 w-56 rounded-2xl border border-line bg-surface-2 p-1.5 elev-lg"
          >
            <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">Map style</p>
            {[MAP_LAYERS.street, MAP_LAYERS.satellite].map((layer) => {
              const selected = mapStyle === layer.id;
              return (
                <button
                  key={layer.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => {
                    onSelectStyle(layer.id);
                    setMenuOpen(false);
                  }}
                  className={`focus-ring flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors duration-150 ${
                    selected ? "bg-accent-soft text-accent-text" : "text-fg hover:bg-surface-3"
                  }`}
                >
                  <span>
                    <span className="block text-sm font-medium">{layer.id === "street" ? "Street" : layer.label}</span>
                    <span className="block text-xs text-fg-subtle">
                      {layer.id === "street" ? "Follows light and dark theme" : layer.description}
                    </span>
                  </span>
                  {selected && <CheckIcon className="size-4 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}


export default function InteractiveLeafletCanvas({
  locatedListings,
  clusterSource,
  searchBounds,
  activePlaceId,
  setActivePlaceId,
  hubCenter = null,
  hubName,
  hubNavTrigger = 0,
  isTechAtlas = false,
  userLocation,
  setUserLocation,
  onLocateMe,
  flyToUserTrigger = 0,
  onToggleFullscreen,
  isFullscreen = false,
  initialPerspective = "street",
  weatherType = null,
  showWeatherOverlay = true,
  onMapClick,
  searchQuery,
  radiusKm = null,
  onSearchArea,
  searchAsMapMoves = false,
  highlightedPlaceId = null,
  flyToPlaceId = null,
  onHoverPlace,
  bottomInset = 0,
  highlightedCorridor = null,
  focusedCorridor = null,
  commuteOrigin = null,
  commuteRadiusKm = null,
  isDroppingHomePin = false,
}: {
  locatedListings: (PlaceListing & { latitude: number; longitude: number })[];
  /** Server-side clusters covering every company; without it the map clusters `locatedListings` locally. */
  clusterSource?: ClusterSource;
  /** Exact bounds of every search match (null while loading); without it a search fits `locatedListings`. */
  searchBounds?: ClusterBox | null;
  activePlaceId: string | null;
  setActivePlaceId: (id: string | null) => void;
  hubCenter?: { lat: number; lng: number; zoom?: number } | null;
  hubName?: string;
  hubNavTrigger?: number;
  isTechAtlas?: boolean;
  userLocation?: { lat: number; lng: number } | null;
  setUserLocation?: (loc: { lat: number; lng: number }) => void;
  onLocateMe?: () => void;
  flyToUserTrigger?: number;
  onToggleFullscreen?: () => void;
  isFullscreen?: boolean;
  initialPerspective?: MapStyleId | "street" | "satellite";
  weatherType?: WeatherType | null;
  showWeatherOverlay?: boolean;
  onMapClick?: (loc: { lat: number; lng: number }) => void;
  searchQuery?: string;
  radiusKm?: number | null;
  onSearchArea?: (bounds: MapViewportBounds) => void;
  searchAsMapMoves?: boolean;
  /** Pin that mirrors a hovered list card; highlights without moving the map. */
  highlightedPlaceId?: string | null;
  /** Company the map should glide to, e.g. the list card being hovered. */
  flyToPlaceId?: string | null;
  /** Fires when a pin is hovered so the list can highlight the matching card. */
  onHoverPlace?: (id: string | null) => void;
  /** Pixels at the bottom of the map covered by a sheet; flyTo keeps the pin above it. */
  bottomInset?: number;
  highlightedCorridor?: { id: string; name: string; lat: number; lng: number; radiusKm: number } | null;
  focusedCorridor?: { id: string; name: string; lat: number; lng: number; radiusKm: number } | null;
  commuteOrigin?: { lat: number; lng: number } | null;
  commuteRadiusKm?: number | null;
  isDroppingHomePin?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const zoomInRef = useRef<(() => void) | null>(null);
  const zoomOutRef = useRef<(() => void) | null>(null);
  const [activeWeatherFx, setActiveWeatherFx] = useState<WeatherType | null>(weatherType ?? null);
  const [isFxEnabled, setIsFxEnabled] = useState(showWeatherOverlay);
  const [userPannedBounds, setUserPannedBounds] = useState<MapViewportBounds | null>(null);

  const handleUserMoved = useCallback(
    (bounds: MapViewportBounds) => {
      if (searchAsMapMoves && onSearchArea) {
        onSearchArea(bounds);
      } else {
        setUserPannedBounds(bounds);
      }
    },
    [searchAsMapMoves, onSearchArea]
  );

  useEffect(() => {
    if (weatherType !== undefined) {
      setActiveWeatherFx(weatherType);
    }
  }, [weatherType]);
  const [internalUserLocation, setInternalUserLocation] = useState<{ lat: number; lng: number } | null>(
    userLocation ?? null
  );

  const [mapStyle, setMapStyle] = useState<MapStyleId>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("locatogo_map_style") as MapStyleId | null;
      if (saved && (saved === "satellite" || saved === "street")) return saved;
    }
    if (initialPerspective === "satellite") return "satellite";
    return "street";
  });

  const handleSelectStyle = (styleId: MapStyleId) => {
    setMapStyle(styleId);
    if (typeof window !== "undefined") {
      localStorage.setItem("locatogo_map_style", styleId);
    }
  };

  const activePlace = useMemo(
    () => (activePlaceId ? locatedListings.find((p) => p.id === activePlaceId) ?? null : null),
    [activePlaceId, locatedListings]
  );

  const focusPlace = useMemo(
    () => (flyToPlaceId ? locatedListings.find((p) => p.id === flyToPlaceId) ?? null : null),
    [flyToPlaceId, locatedListings]
  );

  const effectiveLocation = userLocation ?? internalUserLocation;

  const initialCenter: [number, number] = hubCenter
    ? [hubCenter.lat, hubCenter.lng]
    : effectiveLocation
      ? [effectiveLocation.lat, effectiveLocation.lng]
      : locatedListings.length
        ? [locatedListings[0].latitude, locatedListings[0].longitude]
        : [20.0, 0.0];

  const initialZoom = hubCenter?.zoom ?? (locatedListings.length ? 13 : 2);

  const theme = useTheme();
  const effectiveStyle = mapStyle === "street" && theme === "dark" ? "dark" : mapStyle;
  const currentTiles = MAP_LAYERS[effectiveStyle] || MAP_LAYERS.street;

  const handleRegisterZoomFunctions = useCallback((zoomIn: () => void, zoomOut: () => void) => {
    zoomInRef.current = zoomIn;
    zoomOutRef.current = zoomOut;
  }, []);

  const handleLocationFound = useCallback(
    (loc: { lat: number; lng: number }) => {
      setInternalUserLocation(loc);
      if (setUserLocation) setUserLocation(loc);
    },
    [setUserLocation]
  );

  const handleTriggerLocate = () => {
    if (onLocateMe) {
      onLocateMe();
    } else if (typeof window !== "undefined" && (window as any).__locatogo_locate_me) {
      (window as any).__locatogo_locate_me();
    }
  };

  const tileClass = currentTiles.className;

  const cycleWeather = () => {
    if (!activeWeatherFx || activeWeatherFx === "clear") {
      setActiveWeatherFx("rain");
      setIsFxEnabled(true);
    } else if (activeWeatherFx === "rain") {
      setActiveWeatherFx("thunderstorm");
    } else {
      setActiveWeatherFx("clear");
    }
  };

  const activeCorridorRing = highlightedCorridor ?? focusedCorridor;
  const activeCommuteOrigin = commuteOrigin ?? (typeof commuteRadiusKm === "number" && commuteRadiusKm > 0 ? effectiveLocation : null);

  return (
    <div
      ref={containerRef}
      className={`relative isolate h-full w-full select-none overflow-hidden bg-surface-3 ${isDroppingHomePin ? "cursor-crosshair" : ""}`}
    >
      <MapContainer
        center={initialCenter}
        zoom={initialZoom}
        zoomControl={false}
        scrollWheelZoom={false}
        doubleClickZoom={true}
        className="z-0 h-full w-full"
      >
        <TileLayer
          key={`tiles-${effectiveStyle}-${tileClass ?? "plain"}-${currentTiles.subdomains ?? ""}`}
          attribution={currentTiles.attribution}
          url={currentTiles.url}
          className={tileClass}
          {...(currentTiles.subdomains ? { subdomains: currentTiles.subdomains } : {})}
          maxZoom={currentTiles.maxZoom || 19}
        />
        <AutoInvalidateSize />
        <StrictSingleStepWheelZoom onZoomChange={handleRegisterZoomFunctions} />
        <LocationController onLocationFound={handleLocationFound} />
        <MapClickHandler onMapClick={onMapClick} />
        <CorridorFlyController corridor={focusedCorridor} />
        <MapUpdater
          located={locatedListings}
          activePlace={activePlace}
          focusPlace={focusPlace}
          userLocation={effectiveLocation}
          hubCenter={hubCenter}
          hubNavTrigger={hubNavTrigger}
          flyToUserTrigger={flyToUserTrigger}
          searchQuery={searchQuery}
          searchBounds={searchBounds}
          isTechAtlas={isTechAtlas}
          bottomInset={bottomInset}
        />

        {activeCorridorRing && (
          <Circle
            center={[activeCorridorRing.lat, activeCorridorRing.lng]}
            radius={activeCorridorRing.radiusKm * 1000}
            pathOptions={{
              color: "var(--accent)",
              fillColor: "var(--accent)",
              fillOpacity: 0.14,
              weight: 2,
              dashArray: highlightedCorridor && highlightedCorridor.id !== focusedCorridor?.id ? "5, 6" : undefined,
            }}
          />
        )}

        {effectiveLocation && (
          <Marker position={[effectiveLocation.lat, effectiveLocation.lng]} icon={userLocationIcon}>
            <Popup className="lg-popup">
              <div className="p-3 text-center font-sans">
                <span className="text-xs font-medium text-fg">You are here</span>
                <p className="mt-0.5 text-[11px] text-fg-subtle">Showing distances and nearby places</p>
              </div>
            </Popup>
          </Marker>
        )}

        {activeCommuteOrigin && typeof commuteRadiusKm === "number" && commuteRadiusKm > 0 && (
          <>
            <Marker position={[activeCommuteOrigin.lat, activeCommuteOrigin.lng]} icon={homePinIcon} zIndexOffset={900} />
            <Circle
              center={[activeCommuteOrigin.lat, activeCommuteOrigin.lng]}
              radius={commuteRadiusKm * 1000}
              pathOptions={{
                color: "var(--accent-strong)",
                fillColor: "var(--accent)",
                fillOpacity: 0.1,
                weight: 2,
                dashArray: "7, 6",
              }}
            />
          </>
        )}

        {effectiveLocation && typeof radiusKm === "number" && radiusKm > 0 && !(activeCommuteOrigin && commuteRadiusKm) && (
          <Circle
            center={[effectiveLocation.lat, effectiveLocation.lng]}
            radius={radiusKm * 1000}
            pathOptions={{
              color: "var(--accent-strong)",
              fillColor: "var(--accent-vivid)",
              fillOpacity: 0.08,
              weight: 1.5,
              dashArray: "6, 6",
            }}
          />
        )}

        <ClusteredMarkersLayer
          locatedListings={locatedListings}
          clusterSource={clusterSource}
          activePlaceId={activePlaceId}
          highlightedPlaceId={highlightedPlaceId}
          setActivePlaceId={setActivePlaceId}
          onHoverPlace={onHoverPlace}
          userLocation={effectiveLocation}
          isTechAtlas={isTechAtlas}
          commuteOrigin={activeCommuteOrigin}
          commuteRadiusKm={commuteRadiusKm}
        />
        <MapBoundsController onUserMoved={handleUserMoved} />
      </MapContainer>

      <div aria-hidden="true" className="lg-vignette" />

      {userPannedBounds && onSearchArea && (
        <div className="absolute left-1/2 top-3 z-[400] -translate-x-1/2 sm:top-4">
          <Button
            variant="secondary"
            size="sm"
            className="elev-md"
            leadingIcon={<RefreshIcon className="size-4" />}
            onClick={() => {
              onSearchArea(userPannedBounds);
              setUserPannedBounds(null);
            }}
          >
            Search this area
          </Button>
        </div>
      )}

      {isFxEnabled && activeWeatherFx && <WeatherAtmosphereOverlay weatherType={activeWeatherFx} />}

      {/* LocaToGo signature Atmosphere HUD delight pill (positioned clear of the AI chat launcher) */}
      {hubName && (
        <button
          type="button"
          onClick={cycleWeather}
          title="Toggle live atmosphere weather overlay"
          className="glass elev-md focus-ring absolute bottom-7 right-24 z-[400] hidden items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs font-medium text-fg transition-ui hover:border-accent/50 motion-safe:active:scale-[0.98] sm:inline-flex"
        >
          <CloudRainIcon className={`size-3.5 ${activeWeatherFx && activeWeatherFx !== "clear" ? "text-accent-text" : "text-fg-subtle"}`} />
          <span>{hubName}</span>
          <span aria-hidden="true" className="text-fg-subtle">·</span>
          <span className="font-mono text-[11px] text-fg-muted">
            {activeWeatherFx === "rain"
              ? "Light Rain"
              : activeWeatherFx === "thunderstorm"
                ? "Storm"
                : "Clear Sky"}
          </span>
        </button>
      )}

      <MapControls
        onZoomIn={() => zoomInRef.current?.()}
        onZoomOut={() => zoomOutRef.current?.()}
        onLocate={handleTriggerLocate}
        mapStyle={mapStyle}
        onSelectStyle={handleSelectStyle}
        weatherFx={activeWeatherFx}
        onCycleWeather={cycleWeather}
        onToggleFullscreen={onToggleFullscreen}
        isFullscreen={isFullscreen}
      />
    </div>
  );
}
