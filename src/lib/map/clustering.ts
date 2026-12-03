import Supercluster from "supercluster";

export type ClusterStats = { hiringCount: number };

export function createMapClusterIndex<T extends {
  latitude: number;
  longitude: number;
  is_featured?: boolean;
}>(points: readonly T[]): Supercluster<T, ClusterStats> {
  const index = new Supercluster<T, ClusterStats>({
    radius: 80,
    maxZoom: 22,
    minPoints: 2,
    map: (point) => ({ hiringCount: point.is_featured ? 1 : 0 }),
    reduce: (result, point) => { result.hiringCount += point.hiringCount; },
  });

  const features: Array<Supercluster.PointFeature<T>> = points
    .filter((point) =>
      Number.isFinite(point.latitude) &&
      Number.isFinite(point.longitude) &&
      point.latitude >= -90 &&
      point.latitude <= 90 &&
      point.longitude >= -180 &&
      point.longitude <= 180,
    )
    .map((point) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [point.longitude, point.latitude] },
      properties: point,
    }));

  return index.load(features);
}
