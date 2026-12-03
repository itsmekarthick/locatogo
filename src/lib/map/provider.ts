export type MapTileConfiguration = {
  urlTemplate: string;
  attribution: string;
  subdomains?: string;
  className?: string;
};

export type MapTileStyle = "street" | "dark" | "satellite";

export interface MapProvider {
  getTileConfiguration(style?: MapTileStyle): MapTileConfiguration;
}

function inferSubdomains(urlTemplate: string): string {
  if (!urlTemplate.includes("{s}")) return "";
  if (urlTemplate.includes("openstreetmap.org")) return "abc";
  return "abcd";
}

export function getMapTileConfiguration(style: MapTileStyle = "street"): MapTileConfiguration {
  const streetUrl = process.env.NEXT_PUBLIC_MAP_TILE_URL;
  const streetAttribution = process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION;
  if (streetUrl && !streetAttribution) {
    console.warn("[map] Configure NEXT_PUBLIC_MAP_TILE_ATTRIBUTION for the custom street tiles.");
  }
  const resolvedStreetUrl =
    streetUrl ||
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";
  const street: MapTileConfiguration = {
    urlTemplate: resolvedStreetUrl,
    attribution:
      streetAttribution ||
      (streetUrl
        ? "&copy; OpenStreetMap contributors"
        : "&copy; Esri, HERE, Garmin, OpenStreetMap contributors"),
    subdomains: inferSubdomains(resolvedStreetUrl),
    className: "leaflet-atlas-light",
  };

  if (style === "dark") {
    const darkUrl = process.env.NEXT_PUBLIC_MAP_DARK_TILE_URL;
    const darkAttribution = process.env.NEXT_PUBLIC_MAP_DARK_TILE_ATTRIBUTION;
    if (darkUrl && !darkAttribution) {
      console.warn("[map] Configure NEXT_PUBLIC_MAP_DARK_TILE_ATTRIBUTION for the custom dark tiles.");
    }
    const resolvedDarkUrl = darkUrl || resolvedStreetUrl;
    return {
      urlTemplate: resolvedDarkUrl,
      attribution:
        darkAttribution ||
        (darkUrl
          ? ""
          : street.attribution),
      subdomains: inferSubdomains(resolvedDarkUrl),
      className: darkUrl ? undefined : "leaflet-atlas-dark",
    };
  }

  if (style === "satellite") {
    const satelliteUrl = process.env.NEXT_PUBLIC_MAP_SATELLITE_TILE_URL;
    const satelliteAttribution = process.env.NEXT_PUBLIC_MAP_SATELLITE_TILE_ATTRIBUTION;
    if (satelliteUrl && !satelliteAttribution) {
      console.warn("[map] Configure NEXT_PUBLIC_MAP_SATELLITE_TILE_ATTRIBUTION for the custom satellite tiles.");
    }
    const resolvedSatelliteUrl =
      satelliteUrl ||
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
    return {
      urlTemplate: resolvedSatelliteUrl,
      attribution:
        satelliteAttribution ||
        (satelliteUrl ? "" : "&copy; Esri, Maxar, Earthstar Geographics"),
      subdomains: inferSubdomains(resolvedSatelliteUrl),
    };
  }

  return street;
}
