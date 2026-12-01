import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  DemGridDataset,
  LoadedPilotDatasets,
  OsmBuildingFeature,
  OsmFacilityFeature,
  OsmGeoJsonCollection,
  OsmRoadFeature,
} from '../../src/utils/geoContext.ts';

function resolveDefaultDatasetsDir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'public/datasets/chennai'),
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public/datasets/chennai'),
  ];
  for (const candidate of candidates) {
    if (fsSync.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
}

const DEFAULT_DATASETS_DIR = resolveDefaultDatasetsDir();

let cachedDefaultDatasets: LoadedPilotDatasets | null = null;

async function readJsonSafe<T>(
  filePath: string,
  label: string,
  validator: (parsed: unknown) => parsed is T,
  errors: string[]
): Promise<T | null> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed: unknown = JSON.parse(raw);
    if (!validator(parsed)) {
      errors.push(`${label} file failed structural validation (${path.basename(filePath)}).`);
      return null;
    }
    return parsed;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      errors.push(`${label} file not found (${path.basename(filePath)}).`);
    } else {
      errors.push(`${label} file could not be read or parsed (${path.basename(filePath)}).`);
    }
    return null;
  }
}

function isFeatureCollection<T>(val: unknown): val is OsmGeoJsonCollection<T> {
  if (!val || typeof val !== 'object') return false;
  const obj = val as { type?: unknown; features?: unknown };
  return obj.type === 'FeatureCollection' && Array.isArray(obj.features);
}

function isDemGridDataset(val: unknown): val is DemGridDataset {
  if (!val || typeof val !== 'object') return false;
  const obj = val as { metadata?: unknown; values?: unknown };
  if (!obj.metadata || typeof obj.metadata !== 'object') return false;
  const meta = obj.metadata as { width?: unknown; height?: unknown };
  return (
    typeof meta.width === 'number' &&
    typeof meta.height === 'number' &&
    Array.isArray(obj.values)
  );
}

export function clearPilotDatasetCache() {
  cachedDefaultDatasets = null;
}

export async function loadPilotDatasets(
  baseDir?: string
): Promise<LoadedPilotDatasets> {
  const isDefaultDir = !baseDir;
  if (isDefaultDir && cachedDefaultDatasets) {
    return cachedDefaultDatasets;
  }

  const rootDir = baseDir ?? DEFAULT_DATASETS_DIR;
  const datasetErrors: string[] = [];

  const [roads, buildings, facilities, dem] = await Promise.all([
    readJsonSafe<OsmGeoJsonCollection<OsmRoadFeature>>(
      path.join(rootDir, 'roads', 'roads.geojson'),
      'OSM roads dataset',
      isFeatureCollection<OsmRoadFeature>,
      datasetErrors
    ),
    readJsonSafe<OsmGeoJsonCollection<OsmBuildingFeature>>(
      path.join(rootDir, 'buildings', 'buildings.geojson'),
      'OSM buildings dataset',
      isFeatureCollection<OsmBuildingFeature>,
      datasetErrors
    ),
    readJsonSafe<OsmGeoJsonCollection<OsmFacilityFeature>>(
      path.join(rootDir, 'facilities', 'facilities.geojson'),
      'OSM public facilities dataset',
      isFeatureCollection<OsmFacilityFeature>,
      datasetErrors
    ),
    readJsonSafe<DemGridDataset>(
      path.join(rootDir, 'elevation', 'dem_glo30_ambattur_avadi.json'),
      'Copernicus DEM GLO-30 extract',
      isDemGridDataset,
      datasetErrors
    ),
  ]);

  const result: LoadedPilotDatasets = {
    roads,
    buildings,
    facilities,
    dem,
    datasetErrors,
  };

  if (isDefaultDir) {
    cachedDefaultDatasets = result;
  }

  return result;
}
