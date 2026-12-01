import type { Coordinates } from '../types/disaster';

export const PILOT_BOUNDARY = {
  name: 'Ambattur–Avadi East Corridor (Chennai, Tamil Nadu, India)',
  crs: 'EPSG:4326',
  south: 13.098,
  west: 80.128,
  north: 13.124,
  east: 80.166,
} as const;

export interface OsmRoadFeature {
  type: 'Feature';
  id?: string;
  geometry: {
    type: 'LineString';
    coordinates: [number, number][];
  };
  properties: {
    osm_id: number;
    osm_type?: string;
    name?: string | null;
    highway?: string | null;
    surface?: string | null;
    lanes?: string | null;
    oneway?: string | null;
    tags?: Record<string, string>;
  };
}

export interface OsmBuildingFeature {
  type: 'Feature';
  id?: string;
  geometry: {
    type: 'Polygon';
    coordinates: [number, number][][];
  };
  properties: {
    osm_id: number;
    osm_type?: string;
    building?: string | null;
    name?: string | null;
    amenity?: string | null;
    levels?: string | null;
    tags?: Record<string, string>;
  };
}

export interface OsmFacilityFeature {
  type: 'Feature';
  id?: string;
  geometry: {
    type: 'Point';
    coordinates: [number, number];
  };
  properties: {
    osm_id: number;
    osm_type?: string;
    geometry_representation?: string;
    amenity?: string;
    name?: string | null;
    tags?: Record<string, string>;
  };
}

export interface OsmGeoJsonCollection<TFeature> {
  type: 'FeatureCollection';
  metadata?: {
    source?: string;
    license?: string;
    attribution?: string;
    downloadDate?: string;
    osmBaseTimestamp?: string | null;
    featureCount?: number;
  };
  features: TFeature[];
}

export interface DemGridDataset {
  metadata: {
    datasetName: string;
    sourceTile: string;
    downloadDate: string;
    observationDate: string;
    license: string;
    attribution: string;
    horizontalCrs: string;
    verticalCrs: string;
    nominalSpacingMeters: number;
    noDataValue: number | null;
    originLon: number;
    originLat: number;
    pixelSizeLon: number;
    pixelSizeLat: number;
    width: number;
    height: number;
    stats?: {
      minMeters: number | null;
      maxMeters: number | null;
      meanMeters: number | null;
    };
  };
  values: (number | null)[];
}

export interface LoadedPilotDatasets {
  roads: OsmGeoJsonCollection<OsmRoadFeature> | null;
  buildings: OsmGeoJsonCollection<OsmBuildingFeature> | null;
  facilities: OsmGeoJsonCollection<OsmFacilityFeature> | null;
  dem: DemGridDataset | null;
  datasetErrors: string[];
}

export interface VerifiedRoadMatch {
  osmId: number;
  name: string | null;
  highwayType: string | null;
  surface: string | null;
  distanceMeters: number;
}

export interface VerifiedFacilityMatch {
  osmId: number;
  amenity: string;
  name: string | null;
  distanceMeters: number;
  latitude: number;
  longitude: number;
  osmType: string;
}

export interface DemElevationContext {
  status: 'available' | 'nodata' | 'out_of_bounds' | 'dataset_missing';
  pointElevationMeters: number | null;
  localMinMeters: number | null;
  localMaxMeters: number | null;
  localMeanMeters: number | null;
  validSamples: number;
  noDataSamples: number;
  horizontalCrs: string;
  verticalCrs: string;
  note: string;
}

export interface VerifiedGeographicContext {
  coverageStatus:
    | 'inside_pilot_boundary'
    | 'outside_pilot_boundary'
    | 'unlocated';
  pilotBoundary: typeof PILOT_BOUNDARY;
  summaryNote: string;
  verifiedSourceData: {
    sourcesUsed: {
      datasetName: string;
      source: string;
      license: string;
      downloadDate: string;
      observationOrBaseTimestamp: string | null;
    }[];
    nearbyOsmRoads: VerifiedRoadMatch[];
    nearbyOsmFacilities: VerifiedFacilityMatch[];
    osmBuildingFootprintCounts: {
      within250m: number;
      within500m: number;
    } | null;
    elevationContext: DemElevationContext | null;
  };
  calculatedGeographicMeasurements: {
    distanceMethod: string;
    roadSearchRadiusMeters: number;
    facilitySearchRadiusMeters: number;
    nearestRoadDistanceMeters: number | null;
    nearestFacilityDistanceMeters: number | null;
    totalRoadsWithinSearchRadius: number;
    totalFacilitiesWithinSearchRadius: number;
  };
  unavailableInformation: string[];
}

const EARTH_RADIUS_METERS = 6_371_000;

export function isInsidePilotBoundary(latitude: number, longitude: number): boolean {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return false;
  }
  return (
    latitude >= PILOT_BOUNDARY.south &&
    latitude <= PILOT_BOUNDARY.north &&
    longitude >= PILOT_BOUNDARY.west &&
    longitude <= PILOT_BOUNDARY.east
  );
}

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

export function pointToLineStringMinDistanceMeters(
  lat: number,
  lon: number,
  lineCoords: [number, number][]
): number {
  if (lineCoords.length === 0) return Number.POSITIVE_INFINITY;
  if (lineCoords.length === 1) {
    return haversineDistanceMeters(lat, lon, lineCoords[0][1], lineCoords[0][0]);
  }

  const cosLat = Math.cos((lat * Math.PI) / 180);
  let minDist = Number.POSITIVE_INFINITY;

  for (let i = 0; i < lineCoords.length - 1; i += 1) {
    const [lonA, latA] = lineCoords[i];
    const [lonB, latB] = lineCoords[i + 1];

    // Local equirectangular projection for segment parameter t
    const ax = (lonA - lon) * cosLat;
    const ay = latA - lat;
    const bx = (lonB - lon) * cosLat;
    const by = latB - lat;

    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;

    let t = 0;
    if (lenSq > 0) {
      t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
    }

    const projLon = lonA + t * (lonB - lonA);
    const projLat = latA + t * (latB - latA);
    const dist = haversineDistanceMeters(lat, lon, projLat, projLon);
    if (dist < minDist) {
      minDist = dist;
    }
  }

  return minDist;
}

export function computePolygonCentroid(ring: [number, number][]): [number, number] | null {
  if (!Array.isArray(ring) || ring.length === 0) return null;
  let sumLon = 0;
  let sumLat = 0;
  let count = 0;
  // Ignore closing vertex if identical to first
  const limit =
    ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1]
      ? ring.length - 1
      : ring.length;

  for (let i = 0; i < limit; i += 1) {
    const [lon, lat] = ring[i];
    if (Number.isFinite(lon) && Number.isFinite(lat)) {
      sumLon += lon;
      sumLat += lat;
      count += 1;
    }
  }
  if (count === 0) return null;
  return [sumLon / count, sumLat / count];
}

export function lookupDemElevationAtCoordinate(
  dem: DemGridDataset | null,
  lat: number,
  lon: number,
  neighborhoodRadiusPixels = 2
): DemElevationContext {
  if (!dem || !dem.metadata || !Array.isArray(dem.values)) {
    return {
      status: 'dataset_missing',
      pointElevationMeters: null,
      localMinMeters: null,
      localMaxMeters: null,
      localMeanMeters: null,
      validSamples: 0,
      noDataSamples: 0,
      horizontalCrs: 'EPSG:4326',
      verticalCrs: 'EPSG:3855 (EGM2008 geoid meters)',
      note: 'Copernicus DEM GLO-30 extract is not available locally.',
    };
  }

  const {
    originLon,
    originLat,
    pixelSizeLon,
    pixelSizeLat,
    width,
    height,
    noDataValue,
    horizontalCrs,
    verticalCrs,
  } = dem.metadata;

  const col = Math.floor((lon - originLon) / pixelSizeLon);
  const row = Math.floor((lat - originLat) / pixelSizeLat);

  if (col < 0 || col >= width || row < 0 || row >= height) {
    return {
      status: 'out_of_bounds',
      pointElevationMeters: null,
      localMinMeters: null,
      localMaxMeters: null,
      localMeanMeters: null,
      validSamples: 0,
      noDataSamples: 0,
      horizontalCrs,
      verticalCrs,
      note: 'Coordinates lie outside the cropped Copernicus DEM GLO-30 grid.',
    };
  }

  const isValidSample = (raw: number | null | undefined): raw is number =>
    typeof raw === 'number' &&
    Number.isFinite(raw) &&
    (noDataValue === null || Math.abs(raw - noDataValue) >= 1e-6);

  const centerRaw = dem.values[row * width + col];
  const pointElevationMeters = isValidSample(centerRaw)
    ? Number(centerRaw.toFixed(2))
    : null;

  let validSamples = 0;
  let noDataSamples = 0;
  let localMin = Number.POSITIVE_INFINITY;
  let localMax = Number.NEGATIVE_INFINITY;
  let sum = 0;

  for (
    let r = Math.max(0, row - neighborhoodRadiusPixels);
    r <= Math.min(height - 1, row + neighborhoodRadiusPixels);
    r += 1
  ) {
    for (
      let c = Math.max(0, col - neighborhoodRadiusPixels);
      c <= Math.min(width - 1, col + neighborhoodRadiusPixels);
      c += 1
    ) {
      const val = dem.values[r * width + c];
      if (isValidSample(val)) {
        validSamples += 1;
        sum += val;
        if (val < localMin) localMin = val;
        if (val > localMax) localMax = val;
      } else {
        noDataSamples += 1;
      }
    }
  }

  if (pointElevationMeters === null && validSamples === 0) {
    return {
      status: 'nodata',
      pointElevationMeters: null,
      localMinMeters: null,
      localMaxMeters: null,
      localMeanMeters: null,
      validSamples: 0,
      noDataSamples,
      horizontalCrs,
      verticalCrs,
      note: 'All DEM cells in the local window contain nodata values.',
    };
  }

  return {
    status: pointElevationMeters !== null ? 'available' : 'nodata',
    pointElevationMeters,
    localMinMeters: validSamples > 0 ? Number(localMin.toFixed(2)) : null,
    localMaxMeters: validSamples > 0 ? Number(localMax.toFixed(2)) : null,
    localMeanMeters: validSamples > 0 ? Number((sum / validSamples).toFixed(2)) : null,
    validSamples,
    noDataSamples,
    horizontalCrs,
    verticalCrs,
    note:
      'Coarse ~30m Digital Surface Model context (includes buildings/vegetation); does not predict street-level flood depth or hydraulic flow.',
  };
}

const DEFAULT_UNAVAILABLE_INFORMATION = [
  'Historical flood inundation polygons (ISRO/NRSC Bhuvan): unavailable for open local download.',
  'Live or post-event satellite raster layers (Sentinel-1 / Sentinel-2): not downloaded (requires CDSE OAuth2 credentials and large product processing).',
  'Real-time road closures, flood water depths, evacuation route passability, and hospital/facility operating status: unavailable from static OSM/DEM extracts.',
];

export function retrieveVerifiedGeoContext(
  datasets: LoadedPilotDatasets,
  coordinates: Coordinates
): VerifiedGeographicContext {
  if (coordinates.latitude === null || coordinates.longitude === null) {
    return {
      coverageStatus: 'unlocated',
      pilotBoundary: PILOT_BOUNDARY,
      summaryNote:
        'Assessment image has no verified geographic coordinates; no Chennai pilot location was assigned automatically.',
      verifiedSourceData: {
        sourcesUsed: [],
        nearbyOsmRoads: [],
        nearbyOsmFacilities: [],
        osmBuildingFootprintCounts: null,
        elevationContext: null,
      },
      calculatedGeographicMeasurements: {
        distanceMethod: 'Haversine (not applicable — unlocated)',
        roadSearchRadiusMeters: 300,
        facilitySearchRadiusMeters: 1500,
        nearestRoadDistanceMeters: null,
        nearestFacilityDistanceMeters: null,
        totalRoadsWithinSearchRadius: 0,
        totalFacilitiesWithinSearchRadius: 0,
      },
      unavailableInformation: [
        'Geographic coordinates were not supplied with the assessment image.',
        ...DEFAULT_UNAVAILABLE_INFORMATION,
      ],
    };
  }

  const lat = coordinates.latitude;
  const lon = coordinates.longitude;

  if (!isInsidePilotBoundary(lat, lon)) {
    return {
      coverageStatus: 'outside_pilot_boundary',
      pilotBoundary: PILOT_BOUNDARY,
      summaryNote: `Coordinates (${lat.toFixed(5)}, ${lon.toFixed(5)}) fall outside the Ambattur–Avadi East Corridor pilot boundary (${PILOT_BOUNDARY.south}–${PILOT_BOUNDARY.north}°N, ${PILOT_BOUNDARY.west}–${PILOT_BOUNDARY.east}°E). Local Chennai datasets do not cover this location.`,
      verifiedSourceData: {
        sourcesUsed: [],
        nearbyOsmRoads: [],
        nearbyOsmFacilities: [],
        osmBuildingFootprintCounts: null,
        elevationContext: null,
      },
      calculatedGeographicMeasurements: {
        distanceMethod: 'WGS 84 bounding-box check',
        roadSearchRadiusMeters: 300,
        facilitySearchRadiusMeters: 1500,
        nearestRoadDistanceMeters: null,
        nearestFacilityDistanceMeters: null,
        totalRoadsWithinSearchRadius: 0,
        totalFacilitiesWithinSearchRadius: 0,
      },
      unavailableInformation: [
        'Local OSM and Copernicus DEM extracts cover only the Ambattur–Avadi East Corridor pilot boundary.',
        ...DEFAULT_UNAVAILABLE_INFORMATION,
      ],
    };
  }

  const ROAD_RADIUS_M = 300;
  const FACILITY_RADIUS_M = 1500;
  const sourcesUsed: VerifiedGeographicContext['verifiedSourceData']['sourcesUsed'] = [];
  const unavailableInformation = [...DEFAULT_UNAVAILABLE_INFORMATION];

  if (datasets.datasetErrors.length > 0) {
    unavailableInformation.push(...datasets.datasetErrors);
  }

  // Roads
  const roadMatches: VerifiedRoadMatch[] = [];
  if (datasets.roads) {
    sourcesUsed.push({
      datasetName: 'OSM Roads Extract (Ambattur–Avadi East)',
      source: datasets.roads.metadata?.source || 'OpenStreetMap via Overpass API',
      license: datasets.roads.metadata?.license || 'ODbL',
      downloadDate: datasets.roads.metadata?.downloadDate || 'Unknown',
      observationOrBaseTimestamp: datasets.roads.metadata?.osmBaseTimestamp ?? null,
    });

    for (const feat of datasets.roads.features) {
      if (feat.geometry?.type !== 'LineString') continue;
      const dist = pointToLineStringMinDistanceMeters(lat, lon, feat.geometry.coordinates);
      if (Number.isFinite(dist) && dist <= ROAD_RADIUS_M) {
        roadMatches.push({
          osmId: feat.properties.osm_id,
          name: feat.properties.name ?? null,
          highwayType: feat.properties.highway ?? null,
          surface: feat.properties.surface ?? null,
          distanceMeters: Math.round(dist),
        });
      }
    }
    roadMatches.sort((a, b) => a.distanceMeters - b.distanceMeters);
  } else {
    unavailableInformation.push('OSM roads dataset file is unavailable locally.');
  }

  // Deduplicate road names when summarizing top 8 nearest while keeping total count accurate
  const topRoads: VerifiedRoadMatch[] = [];
  const seenRoadKeys = new Set<string>();
  for (const r of roadMatches) {
    const key = r.name ? `name:${r.name}` : `id:${r.osmId}`;
    if (!seenRoadKeys.has(key)) {
      seenRoadKeys.add(key);
      topRoads.push(r);
      if (topRoads.length >= 8) break;
    }
  }

  // Facilities
  const facilityMatches: VerifiedFacilityMatch[] = [];
  if (datasets.facilities) {
    sourcesUsed.push({
      datasetName: 'OSM Public Facilities Extract (Hospitals, Clinics, Schools)',
      source: datasets.facilities.metadata?.source || 'OpenStreetMap via Overpass API',
      license: datasets.facilities.metadata?.license || 'ODbL',
      downloadDate: datasets.facilities.metadata?.downloadDate || 'Unknown',
      observationOrBaseTimestamp:
        datasets.facilities.metadata?.osmBaseTimestamp ?? null,
    });

    for (const feat of datasets.facilities.features) {
      if (feat.geometry?.type !== 'Point') continue;
      const [fLon, fLat] = feat.geometry.coordinates;
      const dist = haversineDistanceMeters(lat, lon, fLat, fLon);
      if (Number.isFinite(dist) && dist <= FACILITY_RADIUS_M) {
        facilityMatches.push({
          osmId: feat.properties.osm_id,
          amenity: feat.properties.amenity ?? 'unknown',
          name: feat.properties.name ?? null,
          distanceMeters: Math.round(dist),
          latitude: fLat,
          longitude: fLon,
          osmType: feat.properties.osm_type ?? 'node',
        });
      }
    }
    facilityMatches.sort((a, b) => a.distanceMeters - b.distanceMeters);
  } else {
    unavailableInformation.push('OSM facilities dataset file is unavailable locally.');
  }

  // Buildings
  let osmBuildingFootprintCounts: { within250m: number; within500m: number } | null = null;
  if (datasets.buildings) {
    sourcesUsed.push({
      datasetName: 'OSM Buildings Extract (Ambattur–Avadi East)',
      source: datasets.buildings.metadata?.source || 'OpenStreetMap via Overpass API',
      license: datasets.buildings.metadata?.license || 'ODbL',
      downloadDate: datasets.buildings.metadata?.downloadDate || 'Unknown',
      observationOrBaseTimestamp:
        datasets.buildings.metadata?.osmBaseTimestamp ?? null,
    });

    let within250m = 0;
    let within500m = 0;
    for (const feat of datasets.buildings.features) {
      const outerRing = feat.geometry?.coordinates?.[0];
      if (!outerRing) continue;
      const centroid = computePolygonCentroid(outerRing);
      if (!centroid) continue;
      const dist = haversineDistanceMeters(lat, lon, centroid[1], centroid[0]);
      if (dist <= 250) within250m += 1;
      if (dist <= 500) within500m += 1;
    }
    osmBuildingFootprintCounts = { within250m, within500m };
  } else {
    unavailableInformation.push('OSM buildings dataset file is unavailable locally.');
  }

  // DEM Elevation
  const elevationContext = lookupDemElevationAtCoordinate(datasets.dem, lat, lon, 2);
  if (datasets.dem) {
    sourcesUsed.push({
      datasetName: datasets.dem.metadata.datasetName,
      source: 'Copernicus DEM GLO-30 (AWS Open Data COG)',
      license: datasets.dem.metadata.license,
      downloadDate: datasets.dem.metadata.downloadDate,
      observationOrBaseTimestamp: datasets.dem.metadata.observationDate,
    });
  } else {
    unavailableInformation.push('Copernicus DEM GLO-30 elevation file is unavailable locally.');
  }

  return {
    coverageStatus: 'inside_pilot_boundary',
    pilotBoundary: PILOT_BOUNDARY,
    summaryNote: `Coordinates (${lat.toFixed(5)}, ${lon.toFixed(5)}) fall inside the ${PILOT_BOUNDARY.name}. Retrieved verified local OSM infrastructure and Copernicus DEM GLO-30 terrain context.`,
    verifiedSourceData: {
      sourcesUsed,
      nearbyOsmRoads: topRoads,
      nearbyOsmFacilities: facilityMatches.slice(0, 10),
      osmBuildingFootprintCounts,
      elevationContext,
    },
    calculatedGeographicMeasurements: {
      distanceMethod: 'Haversine spherical distance (R = 6,371,000 m) & local equirectangular segment projection',
      roadSearchRadiusMeters: ROAD_RADIUS_M,
      facilitySearchRadiusMeters: FACILITY_RADIUS_M,
      nearestRoadDistanceMeters:
        roadMatches.length > 0 ? roadMatches[0].distanceMeters : null,
      nearestFacilityDistanceMeters:
        facilityMatches.length > 0 ? facilityMatches[0].distanceMeters : null,
      totalRoadsWithinSearchRadius: roadMatches.length,
      totalFacilitiesWithinSearchRadius: facilityMatches.length,
    },
    unavailableInformation,
  };
}
