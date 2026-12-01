import {
  AssessmentRecord,
  GeoJsonFeature,
  GeoJsonFeatureCollection,
} from '../types/disaster';

const PLAIN_NUMBER_REGEX = /^[+-]?\d+(\.\d+)?$/;
const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  let safe = raw;

  if (safe.length > 0 && FORMULA_PREFIX_REGEX.test(safe) && !PLAIN_NUMBER_REGEX.test(safe)) {
    safe = `'${safe}`;
  }

  if (
    safe.includes(',') ||
    safe.includes('"') ||
    safe.includes('\n') ||
    safe.includes('\r')
  ) {
    return `"${safe.replaceAll('"', '""')}"`;
  }

  return safe;
}

export function assessmentsToCsv(records: AssessmentRecord[]): string {
  const headers = [
    'Assessment ID',
    'Title',
    'Data Origin',
    'Created At (UTC)',
    'Disaster Type',
    'Severity',
    'Latitude',
    'Longitude',
    'Coordinate Source',
    'Buildings Observed',
    'Vehicles Observed',
    'People Observed',
    'Flood Detected',
    'Access Status',
    'Triage Category',
    'Primary Recommended Action',
    'Key Uncertainty',
  ];

  const rows = records.map((record) => {
    const primaryAction = record.emergencyResponse.recommendedActions[0]?.actionTitle ?? '';
    const uncertainty =
      record.damageAssessment.uncertaintyAndLimitations[0] ?? 'None recorded';

    return [
      record.id,
      record.title,
      record.isSimulated
        ? 'Simulated Demonstration'
        : 'User-uploaded image · Gemini analysis',
      record.createdAt,
      record.damageAssessment.disasterType,
      record.damageAssessment.overallSeverity,
      record.coordinates.latitude ?? 'Unlocated',
      record.coordinates.longitude ?? 'Unlocated',
      record.coordinates.source,
      record.damageAssessment.detections.buildings.observedCountOrRange,
      record.damageAssessment.detections.vehicles.observedCountOrRange,
      record.damageAssessment.detections.people.observedCountOrRange,
      record.damageAssessment.detections.floodAffectedAreas.detected ? 'Yes' : 'No',
      record.spatialIntelligence.accessAndEgressStatus,
      record.emergencyResponse.triageCategory,
      primaryAction,
      uncertainty,
    ]
      .map(sanitizeCsvCell)
      .join(',');
  });

  return [headers.map(sanitizeCsvCell).join(','), ...rows].join('\r\n');
}

export function assessmentsToGeoJson(records: AssessmentRecord[]): GeoJsonFeatureCollection {
  const features: GeoJsonFeature[] = [];
  let skippedUnlocatedCount = 0;

  for (const record of records) {
    const { latitude, longitude } = record.coordinates;
    if (
      latitude === null ||
      longitude === null ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      skippedUnlocatedCount += 1;
      continue;
    }

    const primaryRadius =
      record.spatialIntelligence.hazardZones.find(
        (z) => typeof z.estimatedRadiusMeters === 'number'
      )?.estimatedRadiusMeters ?? null;

    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [longitude, latitude],
      },
      properties: {
        id: record.id,
        title: record.title,
        createdAt: record.createdAt,
        dataOrigin: record.isSimulated
          ? 'Simulated Demonstration'
          : 'User-uploaded image · Gemini analysis',
        coordinateSource: record.coordinates.source,
        precisionNote: record.coordinates.precisionNote,
        disasterType: record.damageAssessment.disasterType,
        overallSeverity: record.damageAssessment.overallSeverity,
        buildingsObserved: record.damageAssessment.detections.buildings.observedCountOrRange,
        vehiclesObserved: record.damageAssessment.detections.vehicles.observedCountOrRange,
        peopleObserved: record.damageAssessment.detections.people.observedCountOrRange,
        floodDetected: record.damageAssessment.detections.floodAffectedAreas.detected,
        accessAndEgressStatus: record.spatialIntelligence.accessAndEgressStatus,
        triageCategory: record.emergencyResponse.triageCategory,
        topRecommendedAction:
          record.emergencyResponse.recommendedActions[0]?.actionTitle ?? 'None',
        estimatedPrimaryRadiusMeters: primaryRadius,
      },
    });
  }

  return {
    type: 'FeatureCollection',
    metadata: {
      generatedAt: new Date().toISOString(),
      generator: 'DisasterLens AI',
      totalFeatures: features.length,
      skippedUnlocatedCount,
    },
    features,
  };
}
