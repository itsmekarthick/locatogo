import assert from "node:assert/strict";
import test from "node:test";
import { createMapClusterIndex } from "./clustering.ts";

test("every valid place is represented at overview and street zooms", () => {
  const points = Array.from({ length: 500 }, (_, id) => ({
    id: String(id),
    latitude: 12.8 + (id % 25) * 0.01,
    longitude: 77.3 + Math.floor(id / 25) * 0.01,
    is_featured: id === 499,
  }));
  points.push({ id: "invalid", latitude: Number.NaN, longitude: 0, is_featured: false });
  const index = createMapClusterIndex(points);

  for (const zoom of [0, 12, 16, 19, 22]) {
    const features = index.getClusters([-180, -90, 180, 90], zoom);
    const represented = features.reduce((sum, feature) =>
      sum + (feature.properties.cluster ? feature.properties.point_count : 1), 0);
    assert.equal(represented, 500, `zoom ${zoom}`);
  }
});

test("clusters retain hiring status and allow pagination of colocated places", () => {
  const points = Array.from({ length: 27 }, (_, id) => ({
    id: String(id),
    latitude: 12.97,
    longitude: 77.59,
    is_featured: id === 26,
  }));
  const index = createMapClusterIndex(points);
  const [cluster] = index.getClusters([-180, -90, 180, 90], 19);
  assert.equal(cluster.properties.cluster, true);
  assert.equal(cluster.properties.point_count, 27);
  assert.equal(cluster.properties.hiringCount, 1);
  assert.equal(index.getClusterExpansionZoom(cluster.properties.cluster_id), 23);
  assert.equal(index.getLeaves(cluster.properties.cluster_id, 10, 20).length, 7);
});

test("padded viewport bounds retain edge points and wrapped bounds include both sides", () => {
  const zoom = 12;
  const degreesPerPixel = 360 / (256 * 2 ** zoom);
  const edgeIndex = createMapClusterIndex([
    { id: "inside", latitude: 0, longitude: 49 * degreesPerPixel },
    { id: "outside", latitude: 0, longitude: 80 * degreesPerPixel },
  ]);
  const idsFor = (index, bounds) => index.getClusters(bounds, zoom).flatMap((feature) =>
    feature.properties.cluster
      ? index.getLeaves(feature.properties.cluster_id, 100).map((leaf) => leaf.properties.id)
      : [feature.properties.id],
  );
  const unpadded = [-50 * degreesPerPixel, -1, 50 * degreesPerPixel, 1];
  const padded = [-210 * degreesPerPixel, -1, 210 * degreesPerPixel, 1];
  assert.ok(!idsFor(edgeIndex, unpadded).includes("inside"));
  assert.ok(idsFor(edgeIndex, padded).includes("inside"));

  const wrapIndex = createMapClusterIndex([
    { id: "east", latitude: 0, longitude: 179.999 },
    { id: "west", latitude: 0, longitude: -179.999 },
  ]);
  assert.deepEqual(new Set(idsFor(wrapIndex, [179.9, -1, -179.9, 1])), new Set(["east", "west"]));
});
