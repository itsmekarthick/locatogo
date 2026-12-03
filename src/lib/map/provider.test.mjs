import assert from "node:assert/strict";
import test from "node:test";
import { getMapTileConfiguration } from "./provider.ts";

test("uses configured tiles and inverts street tiles only when no dark provider exists", () => {
  const keys = [
    "NEXT_PUBLIC_MAP_TILE_URL",
    "NEXT_PUBLIC_MAP_TILE_ATTRIBUTION",
    "NEXT_PUBLIC_MAP_DARK_TILE_URL",
    "NEXT_PUBLIC_MAP_DARK_TILE_ATTRIBUTION",
    "NEXT_PUBLIC_MAP_SATELLITE_TILE_URL",
    "NEXT_PUBLIC_MAP_SATELLITE_TILE_ATTRIBUTION",
  ];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  try {
    process.env.NEXT_PUBLIC_MAP_TILE_URL = "https://street.example/{z}/{x}/{y}";
    process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION = "Street attribution";
    delete process.env.NEXT_PUBLIC_MAP_DARK_TILE_URL;
    delete process.env.NEXT_PUBLIC_MAP_DARK_TILE_ATTRIBUTION;
    process.env.NEXT_PUBLIC_MAP_SATELLITE_TILE_URL = "https://sat.example/{z}/{x}/{y}";
    process.env.NEXT_PUBLIC_MAP_SATELLITE_TILE_ATTRIBUTION = "Satellite attribution";

    assert.equal(getMapTileConfiguration().urlTemplate, "https://street.example/{z}/{x}/{y}");
    assert.equal(getMapTileConfiguration("dark").className, "leaflet-dark-tiles");
    assert.equal(getMapTileConfiguration("dark").attribution, "Street attribution");
    assert.equal(getMapTileConfiguration("satellite").attribution, "Satellite attribution");

    process.env.NEXT_PUBLIC_MAP_DARK_TILE_URL = "https://dark.example/{z}/{x}/{y}";
    process.env.NEXT_PUBLIC_MAP_DARK_TILE_ATTRIBUTION = "Dark attribution";
    assert.equal(getMapTileConfiguration("dark").urlTemplate, "https://dark.example/{z}/{x}/{y}");
    assert.equal(getMapTileConfiguration("dark").className, undefined);
    assert.equal(getMapTileConfiguration("dark").attribution, "Dark attribution");
  } finally {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
});
