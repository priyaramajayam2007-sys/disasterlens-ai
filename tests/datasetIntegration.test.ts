import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  buildSpatialAgentPrompt,
  runSpatialIntelligenceAgent,
} from '../server/agents/disasterPipeline';
import { loadPilotDatasets } from '../server/services/datasetLoader';
import { SIMULATED_SCENARIOS } from '../src/data/simulatedScenarios';
import {
  PILOT_BOUNDARY,
  computePolygonCentroid,
  haversineDistanceMeters,
  isInsidePilotBoundary,
  lookupDemElevationAtCoordinate,
  pointToLineStringMinDistanceMeters,
  retrieveVerifiedGeoContext,
  type DemGridDataset,
} from '../src/utils/geoContext';

describe('Pilot Boundary & Distance Calculations', () => {
  it('checks Ambattur–Avadi East Corridor boundary inclusion and exclusion', () => {
    expect(isInsidePilotBoundary(13.111, 80.147)).toBe(true);
    expect(isInsidePilotBoundary(PILOT_BOUNDARY.south, PILOT_BOUNDARY.west)).toBe(true);
    expect(isInsidePilotBoundary(PILOT_BOUNDARY.north, PILOT_BOUNDARY.east)).toBe(true);

    // Outside: T. Nagar (SIM-2026-001), outside north/east/south/west, and invalid numbers
    expect(isInsidePilotBoundary(13.0475, 80.2337)).toBe(false);
    expect(isInsidePilotBoundary(13.125, 80.147)).toBe(false);
    expect(isInsidePilotBoundary(13.111, 80.127)).toBe(false);
    expect(isInsidePilotBoundary(Number.NaN, 80.147)).toBe(false);
  });

  it('computes realistic Haversine distances and point-to-line distances in meters', () => {
    // 0.01 deg latitude is ~1,111.9 m
    const dLat = haversineDistanceMeters(13.1, 80.14, 13.11, 80.14);
    expect(dLat).toBeGreaterThan(1105);
    expect(dLat).toBeLessThan(1120);

    expect(haversineDistanceMeters(13.11, 80.14, 13.11, 80.14)).toBe(0);

    // Point-to-segment distance to an east-west line at lat=13.11
    const lineDist = pointToLineStringMinDistanceMeters(13.111, 80.145, [
      [80.14, 13.11],
      [80.15, 13.11],
    ]);
    expect(lineDist).toBeGreaterThan(105);
    expect(lineDist).toBeLessThan(118);

    const centroid = computePolygonCentroid([
      [80.14, 13.1],
      [80.15, 13.1],
      [80.15, 13.11],
      [80.14, 13.11],
      [80.14, 13.1],
    ]);
    expect(centroid).not.toBeNull();
    expect(centroid![0]).toBeCloseTo(80.145, 6);
    expect(centroid![1]).toBeCloseTo(13.105, 6);
  });
});

describe('Cached Pilot Dataset Integrity & Manifest Verification', () => {
  it('loads real downloaded Chennai OSM & DEM files and validates GeoJSON structure', async () => {
    const datasets = await loadPilotDatasets();
    expect(datasets.datasetErrors).toEqual([]);
    expect(datasets.roads?.type).toBe('FeatureCollection');
    expect(datasets.roads?.features.length).toBeGreaterThan(0);
    expect(datasets.buildings?.type).toBe('FeatureCollection');
    expect(datasets.buildings?.features.length).toBeGreaterThan(0);
    expect(datasets.facilities?.type).toBe('FeatureCollection');
    expect(datasets.facilities?.features.length).toBeGreaterThan(0);
    expect(datasets.dem?.values.length).toBe(
      datasets.dem!.metadata.width * datasets.dem!.metadata.height
    );
    expect(datasets.dem?.metadata.horizontalCrs).toContain('4326');
    expect(datasets.dem?.metadata.verticalCrs).toContain('3855');

    // Verify facility coordinates are finite WGS84 values near the pilot area
    for (const fac of datasets.facilities!.features) {
      expect(fac.geometry.type).toBe('Point');
      const [lon, lat] = fac.geometry.coordinates;
      expect(Number.isFinite(lat)).toBe(true);
      expect(Number.isFinite(lon)).toBe(true);
      expect(isInsidePilotBoundary(lat, lon)).toBe(true);
    }
  });

  it('validates data/dataset_manifest.json includes all required metadata fields', async () => {
    const raw = await fs.readFile(path.resolve('data/dataset_manifest.json'), 'utf8');
    const manifest = JSON.parse(raw) as { datasets: Record<string, unknown>[] };
    expect(Array.isArray(manifest.datasets)).toBe(true);
    expect(manifest.datasets.length).toBeGreaterThanOrEqual(5);

    const requiredFields = [
      'dataset_id',
      'dataset_name',
      'provider',
      'official_source_url',
      'download_url_or_service_url',
      'licence',
      'attribution',
      'geographic_coverage',
      'observation_date',
      'download_date',
      'file_format',
      'coordinate_reference_system',
      'data_category',
      'data_status',
      'limitations',
    ];

    for (const entry of manifest.datasets) {
      for (const field of requiredFields) {
        expect(entry).toHaveProperty(field);
      }
    }
  });

  it('handles missing or malformed dataset files gracefully without crashing', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'disasterlens-missing-'));
    try {
      await fs.mkdir(path.join(tmpDir, 'roads'), { recursive: true });
      await fs.writeFile(path.join(tmpDir, 'roads', 'roads.geojson'), '{invalid json', 'utf8');

      const missingDatasets = await loadPilotDatasets(tmpDir);
      expect(missingDatasets.roads).toBeNull();
      expect(missingDatasets.buildings).toBeNull();
      expect(missingDatasets.facilities).toBeNull();
      expect(missingDatasets.dem).toBeNull();
      expect(missingDatasets.datasetErrors.length).toBe(4);

      const ctx = retrieveVerifiedGeoContext(missingDatasets, {
        latitude: 13.111,
        longitude: 80.147,
        source: 'user_supplied',
        precisionNote: 'Test point inside pilot',
      });
      expect(ctx.coverageStatus).toBe('inside_pilot_boundary');
      expect(ctx.verifiedSourceData.elevationContext?.status).toBe('dataset_missing');
      expect(ctx.unavailableInformation.length).toBeGreaterThan(3);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Verified Geographic Context Retrieval & DEM NoData Handling', () => {
  it('handles DEM nodata cells and out-of-bounds pixels accurately', () => {
    const syntheticDem: DemGridDataset = {
      metadata: {
        datasetName: 'Test DEM',
        sourceTile: 'test.tif',
        downloadDate: '2026-12-01',
        observationDate: '2011-2015',
        license: 'Test',
        attribution: 'Test',
        horizontalCrs: 'EPSG:4326',
        verticalCrs: 'EPSG:3855 (EGM2008 geoid meters)',
        nominalSpacingMeters: 30,
        noDataValue: -9999,
        originLon: 80.14,
        originLat: 13.12,
        pixelSizeLon: 0.001,
        pixelSizeLat: -0.001,
        width: 3,
        height: 3,
      },
      values: [
        14.2, -9999, 15.8,
        14.5, -9999, null,
        14.9, 15.1, 16.0,
      ],
    };

    // Center pixel (col=1, row=1) is nodata (-9999), neighbors have valid samples
    const centerCtx = lookupDemElevationAtCoordinate(syntheticDem, 13.1185, 80.1415, 1);
    expect(centerCtx.status).toBe('nodata');
    expect(centerCtx.pointElevationMeters).toBeNull();
    expect(centerCtx.validSamples).toBe(6);
    expect(centerCtx.noDataSamples).toBe(3);
    expect(centerCtx.localMinMeters).toBe(14.2);
    expect(centerCtx.localMaxMeters).toBe(16.0);

    // Valid pixel (col=0, row=0)
    const validCtx = lookupDemElevationAtCoordinate(syntheticDem, 13.1195, 80.1405, 0);
    expect(validCtx.status).toBe('available');
    expect(validCtx.pointElevationMeters).toBe(14.2);

    // Out of bounds
    const oobCtx = lookupDemElevationAtCoordinate(syntheticDem, 13.5, 80.5, 1);
    expect(oobCtx.status).toBe('out_of_bounds');
    expect(oobCtx.pointElevationMeters).toBeNull();
  });

  it('retrieves verified local features for coordinates inside the pilot boundary', async () => {
    const datasets = await loadPilotDatasets();
    const ctx = retrieveVerifiedGeoContext(datasets, {
      latitude: 13.111,
      longitude: 80.147,
      source: 'user_supplied',
      precisionNote: 'Operator input inside Ambattur–Avadi East Corridor',
    });

    expect(ctx.coverageStatus).toBe('inside_pilot_boundary');
    expect(ctx.verifiedSourceData.sourcesUsed.length).toBe(4);
    expect(ctx.verifiedSourceData.nearbyOsmRoads.length).toBeGreaterThan(0);
    expect(ctx.verifiedSourceData.nearbyOsmFacilities.length).toBeGreaterThan(0);
    expect(ctx.verifiedSourceData.osmBuildingFootprintCounts?.within500m).toBeGreaterThan(0);
    expect(ctx.verifiedSourceData.elevationContext?.status).toBe('available');
    expect(ctx.verifiedSourceData.elevationContext?.pointElevationMeters).toBeGreaterThan(5);
    expect(ctx.calculatedGeographicMeasurements.nearestRoadDistanceMeters).not.toBeNull();
    expect(ctx.calculatedGeographicMeasurements.nearestFacilityDistanceMeters).not.toBeNull();
    expect(ctx.unavailableInformation.some((msg) => msg.includes('Bhuvan'))).toBe(true);
    expect(ctx.unavailableInformation.some((msg) => msg.includes('Sentinel'))).toBe(true);
  });

  it('handles unlocated images and outside-boundary coordinates without fabricating local data', async () => {
    const datasets = await loadPilotDatasets();

    const unlocatedCtx = retrieveVerifiedGeoContext(datasets, {
      latitude: null,
      longitude: null,
      source: 'unlocated',
      precisionNote: 'No coordinates provided',
    });
    expect(unlocatedCtx.coverageStatus).toBe('unlocated');
    expect(unlocatedCtx.verifiedSourceData.sourcesUsed).toEqual([]);
    expect(unlocatedCtx.verifiedSourceData.nearbyOsmRoads).toEqual([]);
    expect(unlocatedCtx.verifiedSourceData.nearbyOsmFacilities).toEqual([]);
    expect(unlocatedCtx.verifiedSourceData.elevationContext).toBeNull();

    const outsideCtx = retrieveVerifiedGeoContext(datasets, {
      latitude: 13.0475,
      longitude: 80.2337,
      source: 'user_supplied',
      precisionNote: 'Outside pilot bbox',
    });
    expect(outsideCtx.coverageStatus).toBe('outside_pilot_boundary');
    expect(outsideCtx.verifiedSourceData.sourcesUsed).toEqual([]);
    expect(outsideCtx.verifiedSourceData.nearbyOsmRoads).toEqual([]);
    expect(outsideCtx.verifiedSourceData.elevationContext).toBeNull();
  });
});

describe('Spatial Intelligence Agent (Agent 2) Dataset Grounding', () => {
  it('passes verified geographic context into Agent 2 prompt and attaches it separately from AI interpretations', async () => {
    const datasets = await loadPilotDatasets();
    const coords = {
      latitude: 13.111,
      longitude: 80.147,
      source: 'user_supplied' as const,
      precisionNote: 'Operator input inside Ambattur–Avadi East Corridor',
    };
    const verifiedGeoContext = retrieveVerifiedGeoContext(datasets, coords);
    const damageOutput = SIMULATED_SCENARIOS[0].damageAssessment;

    const prompt = buildSpatialAgentPrompt(damageOutput, coords, verifiedGeoContext);
    expect(prompt).toContain('VERIFIED GEOGRAPHIC CONTEXT');
    expect(prompt).toContain('inside_pilot_boundary');
    expect(prompt).toContain('NEVER fabricate missing roads, road closures, flood water depths');

    const mockAiOutput = {
      agentName: 'Spatial Intelligence Agent',
      geolocated: true,
      coordinateAssessment: 'AI assessment referencing supplied pilot coordinates.',
      impactFootprintSummary: 'AI-estimated flood footprint.',
      accessAndEgressStatus: 'Undetermined',
      accessCorridorNotes: 'Live passability unverified from static OSM roads.',
      hazardZones: [
        {
          zoneLabel: 'Primary Illustrative Zone',
          hazardType: 'Urban Floodwater',
          estimatedRadiusMeters: 250,
          exposureLevel: 'High',
          rationale: 'Based on Agent 1 flood extent.',
        },
      ],
      infrastructureExposure: ['Nearby mapped OSM roads (status unverified)'],
      spatialUncertaintyNotes: ['30m DEM does not measure street-level flood depth.'],
    };

    const generateContent = vi.fn().mockResolvedValue({
      text: JSON.stringify(mockAiOutput),
    });

    const result = await runSpatialIntelligenceAgent(
      { models: { generateContent } as never },
      damageOutput,
      coords,
      verifiedGeoContext
    );

    expect(generateContent).toHaveBeenCalledTimes(1);
    const callArg = generateContent.mock.calls[0][0] as { contents: string };
    expect(callArg.contents).toContain('verifiedSourceData');
    expect(callArg.contents).toContain('calculatedGeographicMeasurements');
    expect(callArg.contents).toContain('unavailableInformation');

    // Verify source data + measurements remain distinct from AI interpretations
    expect(result.output.verifiedGeographicContext).toEqual(verifiedGeoContext);
    expect(result.output.accessAndEgressStatus).toBe('Undetermined');
    expect(result.output.verifiedGeographicContext?.verifiedSourceData.nearbyOsmRoads.length).toBeGreaterThan(0);
    expect(result.output.verifiedGeographicContext?.unavailableInformation.length).toBeGreaterThan(0);
  });
});
