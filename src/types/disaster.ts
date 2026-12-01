import type { VerifiedGeographicContext } from '../utils/geoContext';

export type { VerifiedGeographicContext };

export type SectionId =
  | 'overview'
  | 'analysis'
  | 'workflow'
  | 'map'
  | 'planner'
  | 'reports';

export type SeverityLevel = 'Critical' | 'High' | 'Moderate' | 'Low';

export type CoordinateSource =
  | 'user_supplied'
  | 'map_selected'
  | 'simulated_demo'
  | 'unlocated';

export interface Coordinates {
  latitude: number | null;
  longitude: number | null;
  source: CoordinateSource;
  precisionNote: string;
}

export interface EntityObservation {
  observedCountOrRange: string;
  visibilityConfidence: 'High' | 'Medium' | 'Low';
  conditionSummary: string;
}

export interface FloodAreaObservation {
  detected: boolean;
  estimatedExtent: string;
  waterCondition: string;
  visibilityConfidence: 'High' | 'Medium' | 'Low';
}

export interface DamageAssessmentOutput {
  agentName: 'Damage Assessment Agent';
  disasterType: string;
  overallSeverity: SeverityLevel;
  summary: string;
  detections: {
    buildings: EntityObservation;
    vehicles: EntityObservation;
    people: EntityObservation;
    floodAffectedAreas: FloodAreaObservation;
  };
  visibleDamageIndicators: string[];
  uncertaintyAndLimitations: string[];
  requiresUrgentVerification: boolean;
}

export interface SpatialHazardZone {
  zoneLabel: string;
  hazardType: string;
  estimatedRadiusMeters: number | null;
  exposureLevel: SeverityLevel;
  rationale: string;
}

export interface SpatialIntelligenceOutput {
  agentName: 'Spatial Intelligence Agent';
  geolocated: boolean;
  coordinateAssessment: string;
  impactFootprintSummary: string;
  accessAndEgressStatus: 'Blocked' | 'Severely Restricted' | 'Partially Passable' | 'Passable' | 'Undetermined';
  accessCorridorNotes: string;
  hazardZones: SpatialHazardZone[];
  infrastructureExposure: string[];
  spatialUncertaintyNotes: string[];
  verifiedGeographicContext?: VerifiedGeographicContext;
}

export interface ResponseActionItem {
  id: string;
  phase: 'Immediate (0-2h)' | 'Short-Term (2-12h)' | 'Stabilization (12-48h)';
  priority: SeverityLevel;
  actionTitle: string;
  assignedUnit: string;
  rationale: string;
  evidenceBasis: string[];
}

export interface ResourceDispatchItem {
  resourceType: string;
  quantityGuidance: string;
  deploymentRole: string;
  justification: string;
}

export interface EmergencyResponseOutput {
  agentName: 'Emergency Response Agent';
  triageCategory: string;
  commandSummary: string;
  recommendedActions: ResponseActionItem[];
  resourceAllocations: ResourceDispatchItem[];
  safetyWarnings: string[];
  confidenceAndCaveats: string;
}

export interface AgentStepTrace {
  stepNumber: 1 | 2 | 3;
  agentName: 'Damage Assessment Agent' | 'Spatial Intelligence Agent' | 'Emergency Response Agent';
  roleDescription: string;
  status: 'completed' | 'error';
  modelUsed: string;
  durationMs: number;
  inputSummary: string;
  outputJson: DamageAssessmentOutput | SpatialIntelligenceOutput | EmergencyResponseOutput;
}

export type ActionStatus = 'Pending' | 'Dispatched' | 'Completed';

export interface AssessmentRecord {
  id: string;
  title: string;
  createdAt: string;
  isSimulated: boolean;
  imageUrl: string;
  imageName: string;
  imageMimeType: 'image/jpeg' | 'image/png';
  contextNotes: string;
  coordinates: Coordinates;
  damageAssessment: DamageAssessmentOutput;
  spatialIntelligence: SpatialIntelligenceOutput;
  emergencyResponse: EmergencyResponseOutput;
  agentTrace: AgentStepTrace[];
  actionStatuses: Record<string, ActionStatus>;
}

export interface GeoJsonFeature {
  type: 'Feature';
  geometry: {
    type: 'Point';
    coordinates: [number, number];
  };
  properties: {
    id: string;
    title: string;
    createdAt: string;
    dataOrigin: 'Simulated Demonstration' | 'User-uploaded image · Gemini analysis';
    coordinateSource: CoordinateSource;
    precisionNote: string;
    disasterType: string;
    overallSeverity: SeverityLevel;
    buildingsObserved: string;
    vehiclesObserved: string;
    peopleObserved: string;
    floodDetected: boolean;
    accessAndEgressStatus: string;
    triageCategory: string;
    topRecommendedAction: string;
    estimatedPrimaryRadiusMeters: number | null;
  };
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  metadata: {
    generatedAt: string;
    generator: string;
    totalFeatures: number;
    skippedUnlocatedCount: number;
  };
  features: GeoJsonFeature[];
}
