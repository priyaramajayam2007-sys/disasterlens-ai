import { fromFile } from 'geotiff';
import fs from 'node:fs/promises';
import path from 'node:path';

export const PILOT_BBOX = {
  south: 13.098,
  west: 80.128,
  north: 13.124,
  east: 80.166,
} as const;

const OVERPASS_ENDPOINT = 'https://maps.mail.ru/osm/tools/overpass/api/interpreter';
const DEM_URL =
  'https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/Copernicus_DSM_COG_10_N13_00_E080_00_DEM/Copernicus_DSM_COG_10_N13_00_E080_00_DEM.tif';

interface OverpassGeomPoint {
  lat: number;
  lon: number;
}

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
  geometry?: OverpassGeomPoint[];
}

interface OverpassResponse {
  version: number;
  generator: string;
  osm3s?: {
    timestamp_osm_base?: string;
    copyright?: string;
  };
  elements: OverpassElement[];
}

async function fileExistsAndValidJson(filePath: string): Promise<boolean> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.features) && parsed.features.length > 0;
  } catch {
    return false;
  }
}

async function queryOverpass(query: string): Promise<OverpassResponse> {
  const body = new URLSearchParams({ data: query });
  const maxAttempts = 3;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const res = await fetch(OVERPASS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'DisasterLensAI/1.0 (Chennai Pilot Research)',
      },
      body: body.toString(),
    });
    if (res.ok) {
      return (await res.json()) as OverpassResponse;
    }
    const text = await res.text().catch(() => '');
    lastError = new Error(`Overpass request failed (${res.status}): ${text.slice(0, 200)}`);
    if ((res.status === 429 || res.status === 504 || res.status === 502) && attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, 2500 * attempt));
      continue;
    }
    throw lastError;
  }
  throw lastError ?? new Error('Overpass request failed.');
}

function buildGeoJsonEnvelope(
  features: unknown[],
  extraMeta: Record<string, unknown>
) {
  return {
    type: 'FeatureCollection',
    metadata: {
      source: 'OpenStreetMap via Overpass API',
      endpoint: OVERPASS_ENDPOINT,
      license: 'ODbL (https://opendatacommons.org/licenses/odbl/)',
      attribution: 'Map data © OpenStreetMap contributors',
      crs: 'EPSG:4326',
      bbox: PILOT_BBOX,
      featureCount: features.length,
      ...extraMeta,
    },
    features,
  };
}

async function fetchOsmDatasets(downloadDate: string, force: boolean) {
  const bboxStr = `${PILOT_BBOX.south},${PILOT_BBOX.west},${PILOT_BBOX.north},${PILOT_BBOX.east}`;

  // 1. Roads
  const roadsPath = path.resolve('public/datasets/chennai/roads/roads.geojson');
  if (!force && (await fileExistsAndValidJson(roadsPath))) {
    console.log(`Using existing valid roads cache -> ${roadsPath}`);
  } else {
    console.log('Fetching OSM roads...');
    const roadsData = await queryOverpass(
      `[out:json][timeout:60];way["highway"](${bboxStr});out geom;`
    );
    const roadFeatures = roadsData.elements
      .filter((el) => el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 2)
      .map((el) => ({
        type: 'Feature',
        id: `way/${el.id}`,
        geometry: {
          type: 'LineString',
          coordinates: el.geometry!.map((pt) => [
            Number(pt.lon.toFixed(7)),
            Number(pt.lat.toFixed(7)),
          ]),
        },
        properties: {
          osm_id: el.id,
          osm_type: el.type,
          name: el.tags?.name ?? null,
          highway: el.tags?.highway ?? null,
          surface: el.tags?.surface ?? null,
          lanes: el.tags?.lanes ?? null,
          oneway: el.tags?.oneway ?? null,
          tags: el.tags ?? {},
        },
      }));

    await fs.mkdir(path.dirname(roadsPath), { recursive: true });
    await fs.writeFile(
      roadsPath,
      JSON.stringify(
        buildGeoJsonEnvelope(roadFeatures, {
          dataset: 'roads',
          downloadDate,
          osmBaseTimestamp: roadsData.osm3s?.timestamp_osm_base ?? null,
        })
      )
    );
    console.log(`Saved ${roadFeatures.length} road features -> ${roadsPath}`);
  }

  // 2. Buildings
  const buildingsPath = path.resolve('public/datasets/chennai/buildings/buildings.geojson');
  if (!force && (await fileExistsAndValidJson(buildingsPath))) {
    console.log(`Using existing valid buildings cache -> ${buildingsPath}`);
  } else {
    console.log('Fetching OSM buildings...');
    const buildingsData = await queryOverpass(
      `[out:json][timeout:60];way["building"](${bboxStr});out geom;`
    );
    const buildingFeatures = buildingsData.elements
      .filter((el) => el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 4)
      .map((el) => {
        const coords = el.geometry!.map((pt) => [
          Number(pt.lon.toFixed(7)),
          Number(pt.lat.toFixed(7)),
        ]);
        const first = coords[0];
        const last = coords[coords.length - 1];
        if (first[0] !== last[0] || first[1] !== last[1]) {
          coords.push([first[0], first[1]]);
        }
        return {
          type: 'Feature',
          id: `way/${el.id}`,
          geometry: {
            type: 'Polygon',
            coordinates: [coords],
          },
          properties: {
            osm_id: el.id,
            osm_type: el.type,
            building: el.tags?.building ?? 'yes',
            name: el.tags?.name ?? null,
            amenity: el.tags?.amenity ?? null,
            levels: el.tags?.['building:levels'] ?? null,
            tags: el.tags ?? {},
          },
        };
      });

    await fs.mkdir(path.dirname(buildingsPath), { recursive: true });
    await fs.writeFile(
      buildingsPath,
      JSON.stringify(
        buildGeoJsonEnvelope(buildingFeatures, {
          dataset: 'buildings',
          downloadDate,
          osmBaseTimestamp: buildingsData.osm3s?.timestamp_osm_base ?? null,
        })
      )
    );
    console.log(`Saved ${buildingFeatures.length} building features -> ${buildingsPath}`);
  }

  // 3. Facilities (hospitals, clinics, schools) — exact tag equality avoids slow regex scans
  const facilitiesPath = path.resolve('public/datasets/chennai/facilities/facilities.geojson');
  if (!force && (await fileExistsAndValidJson(facilitiesPath))) {
    console.log(`Using existing valid facilities cache -> ${facilitiesPath}`);
  } else {
    console.log('Fetching OSM facilities (hospitals, clinics, schools)...');
    const facilitiesData = await queryOverpass(
      `[out:json][timeout:60];(node["amenity"="hospital"](${bboxStr});way["amenity"="hospital"](${bboxStr});node["amenity"="clinic"](${bboxStr});way["amenity"="clinic"](${bboxStr});node["amenity"="school"](${bboxStr});way["amenity"="school"](${bboxStr}););out center tags;`
    );
    const facilityFeatures = facilitiesData.elements
      .map((el) => {
        const lat = el.type === 'node' ? el.lat : el.center?.lat;
        const lon = el.type === 'node' ? el.lon : el.center?.lon;
        if (typeof lat !== 'number' || typeof lon !== 'number') return null;
        return {
          type: 'Feature',
          id: `${el.type}/${el.id}`,
          geometry: {
            type: 'Point',
            coordinates: [Number(lon.toFixed(7)), Number(lat.toFixed(7))],
          },
          properties: {
            osm_id: el.id,
            osm_type: el.type,
            geometry_representation: el.type === 'way' ? 'way_centroid' : 'node_point',
            amenity: el.tags?.amenity ?? 'unknown',
            name: el.tags?.name ?? null,
            tags: el.tags ?? {},
          },
        };
      })
      .filter((f): f is NonNullable<typeof f> => f !== null);

    await fs.mkdir(path.dirname(facilitiesPath), { recursive: true });
    await fs.writeFile(
      facilitiesPath,
      JSON.stringify(
        buildGeoJsonEnvelope(facilityFeatures, {
          dataset: 'facilities',
          downloadDate,
          osmBaseTimestamp: facilitiesData.osm3s?.timestamp_osm_base ?? null,
        }),
        null,
        2
      )
    );
    console.log(`Saved ${facilityFeatures.length} facility features -> ${facilitiesPath}`);
  }
}

async function fetchAndCropDem(downloadDate: string) {
  const tmpTilePath = '/tmp/Copernicus_DSM_COG_10_N13_00_E080_00_DEM.tif';
  console.log('Downloading Copernicus DEM GLO-30 tile N13_00_E080_00...');
  const resp = await fetch(DEM_URL);
  if (!resp.ok) {
    throw new Error(`DEM download failed (${resp.status})`);
  }
  const arrayBuf = await resp.arrayBuffer();
  await fs.writeFile(tmpTilePath, Buffer.from(arrayBuf));
  console.log(`Downloaded DEM tile (${arrayBuf.byteLength} bytes) to ${tmpTilePath}`);

  const tiff = await fromFile(tmpTilePath);
  const image = await tiff.getImage();
  const [originX, originY] = image.getOrigin();
  const [resX, resY] = image.getResolution(); // resY is typically negative
  const fullWidth = image.getWidth();
  const fullHeight = image.getHeight();
  const noDataVal = image.getGDALNoData();
  const geoKeys = image.getGeoKeys();

  // Compute pixel window for PILOT_BBOX
  const colMin = Math.max(0, Math.floor((PILOT_BBOX.west - originX) / resX));
  const colMax = Math.min(fullWidth, Math.ceil((PILOT_BBOX.east - originX) / resX));
  const rowMin = Math.max(0, Math.floor((PILOT_BBOX.north - originY) / resY));
  const rowMax = Math.min(fullHeight, Math.ceil((PILOT_BBOX.south - originY) / resY));

  const cropWidth = colMax - colMin;
  const cropHeight = rowMax - rowMin;
  const rasters = await image.readRasters({
    window: [colMin, rowMin, colMax, rowMax],
  });
  const band0 = rasters[0] as Float32Array | number[];

  let validCount = 0;
  let noDataCount = 0;
  let minElevation = Number.POSITIVE_INFINITY;
  let maxElevation = Number.NEGATIVE_INFINITY;
  let sumElevation = 0;

  const elevations: (number | null)[] = new Array(band0.length);
  for (let i = 0; i < band0.length; i += 1) {
    const val = Number(band0[i]);
    const isNoData =
      !Number.isFinite(val) || (noDataVal !== null && Math.abs(val - noDataVal) < 1e-6);
    if (isNoData) {
      elevations[i] = null;
      noDataCount += 1;
    } else {
      const rounded = Number(val.toFixed(2));
      elevations[i] = rounded;
      validCount += 1;
      sumElevation += rounded;
      if (rounded < minElevation) minElevation = rounded;
      if (rounded > maxElevation) maxElevation = rounded;
    }
  }

  const cropOriginLon = Number((originX + colMin * resX).toFixed(8));
  const cropOriginLat = Number((originY + rowMin * resY).toFixed(8));

  const demGridJson = {
    metadata: {
      datasetName: 'Copernicus DEM GLO-30 (Cropped Pilot Extract)',
      sourceTile: 'Copernicus_DSM_COG_10_N13_00_E080_00_DEM.tif',
      sourceUrl: DEM_URL,
      sourceTileBytes: arrayBuf.byteLength,
      downloadDate,
      observationDate: '2011–2015 WorldDEM acquisition (GLO-30 COG released 2022-05-09)',
      license: 'Copernicus DEM License / ESA User License',
      attribution:
        '© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA',
      horizontalCrs: `EPSG:${geoKeys?.GeographicTypeGeoKey ?? 4326} (WGS 84)`,
      verticalCrs: `EPSG:${geoKeys?.VerticalCSTypeGeoKey ?? 3855} (EGM2008 geoid meters)`,
      nominalSpacingMeters: 30,
      noDataValue: noDataVal ?? null,
      limitationNote:
        '30m Digital Surface Model (includes buildings/vegetation). Provides coarse terrain elevation context only; does NOT measure street-level flood depth or hydraulic flow.',
      bboxRequested: PILOT_BBOX,
      originLon: cropOriginLon,
      originLat: cropOriginLat,
      pixelSizeLon: resX,
      pixelSizeLat: resY,
      width: cropWidth,
      height: cropHeight,
      stats: {
        totalPixels: elevations.length,
        validPixels: validCount,
        noDataPixels: noDataCount,
        minMeters: validCount > 0 ? Number(minElevation.toFixed(2)) : null,
        maxMeters: validCount > 0 ? Number(maxElevation.toFixed(2)) : null,
        meanMeters: validCount > 0 ? Number((sumElevation / validCount).toFixed(2)) : null,
      },
    },
    values: elevations,
  };

  const elevDir = path.resolve('public/datasets/chennai/elevation');
  await fs.mkdir(elevDir, { recursive: true });
  const gridPath = path.join(elevDir, 'dem_glo30_ambattur_avadi.json');
  await fs.writeFile(gridPath, JSON.stringify(demGridJson));
  console.log(
    `Saved cropped DEM (${cropWidth}x${cropHeight} pixels, valid=${validCount}, nodata=${noDataCount}, min=${demGridJson.metadata.stats.minMeters}m, max=${demGridJson.metadata.stats.maxMeters}m) -> ${gridPath}`
  );

  // Also create a downsampled GeoJSON cell grid (every 3rd pixel ~90m) for lightweight Leaflet visualization
  const geoFeatures: unknown[] = [];
  const step = 3;
  const halfLon = Math.abs(resX * step) / 2;
  const halfLat = Math.abs(resY * step) / 2;

  for (let r = 0; r < cropHeight; r += step) {
    for (let c = 0; c < cropWidth; c += step) {
      const val = elevations[r * cropWidth + c];
      if (val === null) continue;
      const centerLon = cropOriginLon + (c + 0.5) * resX;
      const centerLat = cropOriginLat + (r + 0.5) * resY;
      if (
        centerLat < PILOT_BBOX.south ||
        centerLat > PILOT_BBOX.north ||
        centerLon < PILOT_BBOX.west ||
        centerLon > PILOT_BBOX.east
      ) {
        continue;
      }
      const w = Number((centerLon - halfLon).toFixed(6));
      const e = Number((centerLon + halfLon).toFixed(6));
      const s = Number((centerLat - halfLat).toFixed(6));
      const n = Number((centerLat + halfLat).toFixed(6));
      geoFeatures.push({
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [w, s],
              [e, s],
              [e, n],
              [w, n],
              [w, s],
            ],
          ],
        },
        properties: {
          elevationMeters: val,
          gridRow: r,
          gridCol: c,
        },
      });
    }
  }

  const geoGridPath = path.join(elevDir, 'dem_glo30_overlay.geojson');
  await fs.writeFile(
    geoGridPath,
    JSON.stringify({
      type: 'FeatureCollection',
      metadata: {
        dataset: 'Copernicus DEM GLO-30 (~90m display subsample of 30m COG)',
        horizontalCrs: 'EPSG:4326',
        verticalCrs: 'EPSG:3855 (EGM2008 meters)',
        downloadDate,
        attribution:
          '© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the EU and ESA',
        featureCount: geoFeatures.length,
      },
      features: geoFeatures,
    })
  );
  console.log(`Saved DEM display GeoJSON (${geoFeatures.length} cells) -> ${geoGridPath}`);
}

async function main() {
  const downloadDate = new Date().toISOString().slice(0, 10);
  const force = process.argv.includes('--force');
  await fetchOsmDatasets(downloadDate, force);
  await fetchAndCropDem(downloadDate);
}

main().catch((err) => {
  console.error('Dataset fetch failed:', err);
  process.exit(1);
});
