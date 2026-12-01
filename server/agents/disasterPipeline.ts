import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import crypto from 'node:crypto';
import type {
  ActionStatus,
  AgentStepTrace,
  AssessmentRecord,
  Coordinates,
  DamageAssessmentOutput,
  EmergencyResponseOutput,
  SpatialIntelligenceOutput,
} from '../../src/types/disaster.ts';
import {
  retrieveVerifiedGeoContext,
  type VerifiedGeographicContext,
} from '../../src/utils/geoContext.ts';
import { loadPilotDatasets } from '../services/datasetLoader.ts';

const MODEL_NAME = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets before running live image analysis.'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseJsonSafe<T>(rawText: string | undefined, agentName: string): T {
  if (!rawText || !rawText.trim()) {
    throw new Error(`${agentName} returned an empty response.`);
  }
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    throw new Error(`${agentName} returned malformed JSON output.`);
  }
}

const SAFE_AGENT_ERRORS = new Set([
  'Damage Assessment Agent returned an empty response.',
  'Damage Assessment Agent returned malformed JSON output.',
  'Spatial Intelligence Agent returned an empty response.',
  'Spatial Intelligence Agent returned malformed JSON output.',
  'Emergency Response Agent returned an empty response.',
  'Emergency Response Agent returned malformed JSON output.',
]);

export function classifyGeminiError(error: unknown): { status: number; message: string } {
  const errObj = error as {
    name?: string;
    status?: number;
    statusCode?: number;
    message?: string;
  };
  const rawMessage = errObj?.message || '';
  const status = errObj?.statusCode || errObj?.status || 502;

  if (errObj?.name === 'AbortError') {
    return {
      status: 499,
      message: 'Analysis aborted because the client disconnected.',
    };
  }
  if (status === 403 || rawMessage.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Gemini API permission denied. Please check your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (status === 400 && rawMessage.includes('API_KEY_INVALID')) {
    return {
      status: 400,
      message: 'Gemini API key is invalid. Please update GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Gemini API quota or rate limit reached. Please wait a moment and retry.',
    };
  }
  if (status === 404 || rawMessage.includes('NOT_FOUND')) {
    return {
      status: 502,
      message: 'Configured Gemini model was unavailable. Please retry shortly.',
    };
  }
  if (status === 503 && rawMessage.includes('GEMINI_API_KEY')) {
    return { status: 503, message: rawMessage };
  }
  if (SAFE_AGENT_ERRORS.has(rawMessage)) {
    return { status: 502, message: rawMessage };
  }

  console.error('[DisasterLens AI] Upstream Gemini pipeline error:', error);
  return {
    status: status >= 400 && status < 600 ? status : 502,
    message: 'Unable to complete Gemini AI analysis due to an upstream service error.',
  };
}

async function runDamageAssessmentAgent(
  ai: GoogleGenAI,
  imageBase64: string,
  mimeType: 'image/jpeg' | 'image/png',
  contextNotes: string
): Promise<{ output: DamageAssessmentOutput; durationMs: number }> {
  const start = Date.now();

  const promptText = [
    'Analyze the uploaded disaster photograph strictly based on visual evidence in the image.',
    contextNotes ? `Operator context notes: ${contextNotes}` : 'No additional operator context notes provided.',
    'Identify visible buildings, vehicles, people, and flood-affected areas.',
    'Assess visible structural or environmental damage and explicitly state uncertainty, occlusion, or image-angle limitations.',
    'CRITICAL RULES: Never fabricate detections, exact indoor counts, hidden casualties, or unobservable measurements. If visibility is limited or zero items are visible, state that honestly.',
  ].join('\n');

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data: imageBase64,
          },
        },
        { text: promptText },
      ],
    },
    config: {
      systemInstruction:
        'You are the Damage Assessment Agent inside DisasterLens AI. Return concise, objective, strictly grounded JSON matching the schema. Never invent detections not visible in the pixels.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          agentName: { type: Type.STRING, description: 'Always "Damage Assessment Agent"' },
          disasterType: { type: Type.STRING, description: 'Observed disaster type (e.g., Urban Flooding, Structural Collapse, Coastal Storm Surge, Wildfire, Landslide, Undetermined)' },
          overallSeverity: { type: Type.STRING, description: 'One of: Critical, High, Moderate, Low' },
          summary: { type: Type.STRING, description: '2-3 sentence factual visual summary of observed damage.' },
          detections: {
            type: Type.OBJECT,
            properties: {
              buildings: {
                type: Type.OBJECT,
                properties: {
                  observedCountOrRange: { type: Type.STRING },
                  visibilityConfidence: { type: Type.STRING, description: 'High, Medium, or Low' },
                  conditionSummary: { type: Type.STRING },
                },
                required: ['observedCountOrRange', 'visibilityConfidence', 'conditionSummary'],
              },
              vehicles: {
                type: Type.OBJECT,
                properties: {
                  observedCountOrRange: { type: Type.STRING },
                  visibilityConfidence: { type: Type.STRING, description: 'High, Medium, or Low' },
                  conditionSummary: { type: Type.STRING },
                },
                required: ['observedCountOrRange', 'visibilityConfidence', 'conditionSummary'],
              },
              people: {
                type: Type.OBJECT,
                properties: {
                  observedCountOrRange: { type: Type.STRING },
                  visibilityConfidence: { type: Type.STRING, description: 'High, Medium, or Low' },
                  conditionSummary: { type: Type.STRING },
                },
                required: ['observedCountOrRange', 'visibilityConfidence', 'conditionSummary'],
              },
              floodAffectedAreas: {
                type: Type.OBJECT,
                properties: {
                  detected: { type: Type.BOOLEAN },
                  estimatedExtent: { type: Type.STRING },
                  waterCondition: { type: Type.STRING },
                  visibilityConfidence: { type: Type.STRING, description: 'High, Medium, or Low' },
                },
                required: ['detected', 'estimatedExtent', 'waterCondition', 'visibilityConfidence'],
              },
            },
            required: ['buildings', 'vehicles', 'people', 'floodAffectedAreas'],
          },
          visibleDamageIndicators: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          uncertaintyAndLimitations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          requiresUrgentVerification: { type: Type.BOOLEAN },
        },
        required: [
          'agentName',
          'disasterType',
          'overallSeverity',
          'summary',
          'detections',
          'visibleDamageIndicators',
          'uncertaintyAndLimitations',
          'requiresUrgentVerification',
        ],
      },
    },
  });

  const parsed = parseJsonSafe<DamageAssessmentOutput>(
    response.text,
    'Damage Assessment Agent'
  );
  parsed.agentName = 'Damage Assessment Agent';

  return {
    output: parsed,
    durationMs: Date.now() - start,
  };
}

export function buildSpatialAgentPrompt(
  damageOutput: DamageAssessmentOutput,
  coordinates: Coordinates,
  verifiedGeoContext: VerifiedGeographicContext
): string {
  const coordContext =
    coordinates.latitude !== null && coordinates.longitude !== null
      ? `Validated coordinates provided (${coordinates.source}): latitude=${coordinates.latitude}, longitude=${coordinates.longitude}. Note: ${coordinates.precisionNote}`
      : 'No geographic coordinates provided (unlocated). Do NOT invent latitude, longitude, street names, or GPS accuracy.';

  return [
    'You are receiving structured JSON output from the Damage Assessment Agent (Agent 1), coordinate metadata, and a verified local geographic context retrieval payload.',
    coordContext,
    '=== VERIFIED GEOGRAPHIC CONTEXT (LOCAL DATASETS) ===',
    JSON.stringify(verifiedGeoContext, null, 2),
    '=== AGENT 1: DAMAGE ASSESSMENT JSON ===',
    JSON.stringify(damageOutput, null, 2),
    [
      'STRICT GROUNDING & HONESTY RULES FOR AGENT 2:',
      '1. Clearly distinguish verified source facts (OSM features, DEM elevation, and calculated Haversine distances in VERIFIED GEOGRAPHIC CONTEXT) from your AI-estimated spatial interpretations.',
      '2. If coverageStatus is "unlocated" or "outside_pilot_boundary", explicitly report that local Chennai datasets do not cover this assessment and NEVER invent local road names, facilities, building counts, or elevation.',
      '3. NEVER fabricate missing roads, road closures, flood water depths, or hospital/school operational status. Static OSM facility records prove only mapped location, NOT emergency readiness or shelter capacity.',
      '4. Copernicus DEM GLO-30 is a ~30m Digital Surface Model (includes buildings/vegetation) and provides coarse terrain context only; NEVER describe it as street-level terrain or flood-depth data.',
      '5. Produce structured spatial intelligence: evaluate access/egress corridors (conservatively, using "Undetermined" if unverified), define illustrative hazard zones with conservative estimated radius (or null if unscaleable), list infrastructure exposure citing verified OSM context where available, and state spatial uncertainty clearly.',
    ].join('\n'),
  ].join('\n\n');
}

export async function runSpatialIntelligenceAgent(
  ai: Pick<GoogleGenAI, 'models'>,
  damageOutput: DamageAssessmentOutput,
  coordinates: Coordinates,
  verifiedGeoContext: VerifiedGeographicContext
): Promise<{ output: SpatialIntelligenceOutput; durationMs: number }> {
  const start = Date.now();
  const promptText = buildSpatialAgentPrompt(damageOutput, coordinates, verifiedGeoContext);

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: promptText,
    config: {
      systemInstruction:
        'You are the Spatial Intelligence Agent inside DisasterLens AI. Transform visual damage detections, coordinate status, and verified local OSM/DEM context into grounded geospatial intelligence JSON. Never fabricate street addresses, road closures, flood depths, facility operational status, or GPS accuracy.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          agentName: { type: Type.STRING, description: 'Always "Spatial Intelligence Agent"' },
          geolocated: { type: Type.BOOLEAN },
          coordinateAssessment: { type: Type.STRING },
          impactFootprintSummary: { type: Type.STRING },
          accessAndEgressStatus: {
            type: Type.STRING,
            description: 'One of: Blocked, Severely Restricted, Partially Passable, Passable, Undetermined',
          },
          accessCorridorNotes: { type: Type.STRING },
          hazardZones: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                zoneLabel: { type: Type.STRING },
                hazardType: { type: Type.STRING },
                estimatedRadiusMeters: { type: Type.NUMBER, nullable: true },
                exposureLevel: { type: Type.STRING, description: 'Critical, High, Moderate, or Low' },
                rationale: { type: Type.STRING },
              },
              required: ['zoneLabel', 'hazardType', 'exposureLevel', 'rationale'],
            },
          },
          infrastructureExposure: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          spatialUncertaintyNotes: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'agentName',
          'geolocated',
          'coordinateAssessment',
          'impactFootprintSummary',
          'accessAndEgressStatus',
          'accessCorridorNotes',
          'hazardZones',
          'infrastructureExposure',
          'spatialUncertaintyNotes',
        ],
      },
    },
  });

  const parsed = parseJsonSafe<SpatialIntelligenceOutput>(
    response.text,
    'Spatial Intelligence Agent'
  );
  parsed.agentName = 'Spatial Intelligence Agent';
  parsed.geolocated = coordinates.latitude !== null && coordinates.longitude !== null;
  parsed.verifiedGeographicContext = verifiedGeoContext;

  return {
    output: parsed,
    durationMs: Date.now() - start,
  };
}

async function runEmergencyResponseAgent(
  ai: GoogleGenAI,
  damageOutput: DamageAssessmentOutput,
  spatialOutput: SpatialIntelligenceOutput
): Promise<{ output: EmergencyResponseOutput; durationMs: number }> {
  const start = Date.now();

  const promptText = [
    'Synthesize the structured JSON outputs from Agent 1 (Damage Assessment Agent) and Agent 2 (Spatial Intelligence Agent) into an explainable, prioritized emergency response plan.',
    'Every recommended action MUST include explicit evidenceBasis items citing findings from Agent 1 and/or Agent 2.',
    'CRITICAL RULES: Do not treat static OpenStreetMap hospitals/schools as confirmed open or operational emergency shelters; recommend field verification. Never fabricate live flood depths, verified road closures, or external dispatch confirmations.',
    'Agent 1 Output:',
    JSON.stringify(damageOutput, null, 2),
    'Agent 2 Output:',
    JSON.stringify(spatialOutput, null, 2),
  ].join('\n\n');

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: promptText,
    config: {
      systemInstruction:
        'You are the Emergency Response Agent inside DisasterLens AI. Generate operational, safety-first, explainable response plans strictly grounded in Agent 1 and Agent 2 JSON outputs.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          agentName: { type: Type.STRING, description: 'Always "Emergency Response Agent"' },
          triageCategory: { type: Type.STRING },
          commandSummary: { type: Type.STRING },
          recommendedActions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                phase: {
                  type: Type.STRING,
                  description: 'One of: Immediate (0-2h), Short-Term (2-12h), Stabilization (12-48h)',
                },
                priority: { type: Type.STRING, description: 'Critical, High, Moderate, or Low' },
                actionTitle: { type: Type.STRING },
                assignedUnit: { type: Type.STRING },
                rationale: { type: Type.STRING },
                evidenceBasis: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                'id',
                'phase',
                'priority',
                'actionTitle',
                'assignedUnit',
                'rationale',
                'evidenceBasis',
              ],
            },
          },
          resourceAllocations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                resourceType: { type: Type.STRING },
                quantityGuidance: { type: Type.STRING },
                deploymentRole: { type: Type.STRING },
                justification: { type: Type.STRING },
              },
              required: ['resourceType', 'quantityGuidance', 'deploymentRole', 'justification'],
            },
          },
          safetyWarnings: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          confidenceAndCaveats: { type: Type.STRING },
        },
        required: [
          'agentName',
          'triageCategory',
          'commandSummary',
          'recommendedActions',
          'resourceAllocations',
          'safetyWarnings',
          'confidenceAndCaveats',
        ],
      },
    },
  });

  const parsed = parseJsonSafe<EmergencyResponseOutput>(
    response.text,
    'Emergency Response Agent'
  );
  parsed.agentName = 'Emergency Response Agent';
  parsed.recommendedActions = (parsed.recommendedActions || []).map((action, idx) => ({
    ...action,
    id: action.id || `act-${idx + 1}`,
  }));

  return {
    output: parsed,
    durationMs: Date.now() - start,
  };
}

export interface PipelineProgressEvent {
  stage: 'agent_1_started' | 'agent_1_completed' | 'agent_2_started' | 'agent_2_completed' | 'agent_3_started' | 'agent_3_completed';
  trace?: AgentStepTrace;
}

export interface RunPipelineParams {
  imageBase64: string;
  imageName: string;
  mimeType: 'image/jpeg' | 'image/png';
  title: string;
  contextNotes: string;
  coordinates: Coordinates;
  signal?: AbortSignal;
  onProgress?: (event: PipelineProgressEvent) => void;
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    const err = new Error('Client disconnected during analysis.');
    err.name = 'AbortError';
    throw err;
  }
}

export async function runDisasterAgentPipeline(
  params: RunPipelineParams
): Promise<AssessmentRecord> {
  const ai = createGeminiClient();
  const {
    imageBase64,
    imageName,
    mimeType,
    title,
    contextNotes,
    coordinates,
    signal,
    onProgress,
  } = params;

  throwIfAborted(signal);
  onProgress?.({ stage: 'agent_1_started' });
  const agent1 = await runDamageAssessmentAgent(ai, imageBase64, mimeType, contextNotes);
  const trace1: AgentStepTrace = {
    stepNumber: 1,
    agentName: 'Damage Assessment Agent',
    roleDescription:
      'Analyzes uploaded disaster imagery to identify buildings, vehicles, people, flood zones, damage indicators, and visibility uncertainty.',
    status: 'completed',
    modelUsed: MODEL_NAME,
    durationMs: agent1.durationMs,
    inputSummary: `Image: ${imageName} (${mimeType}) · Context: ${contextNotes || 'None provided'}`,
    outputJson: agent1.output,
  };
  onProgress?.({ stage: 'agent_1_completed', trace: trace1 });

  throwIfAborted(signal);
  onProgress?.({ stage: 'agent_2_started' });
  const pilotDatasets = await loadPilotDatasets();
  const verifiedGeoContext = retrieveVerifiedGeoContext(pilotDatasets, coordinates);
  const agent2 = await runSpatialIntelligenceAgent(
    ai,
    agent1.output,
    coordinates,
    verifiedGeoContext
  );
  const geoCoverageSummary =
    verifiedGeoContext.coverageStatus === 'inside_pilot_boundary'
      ? `Verified Chennai Pilot Context (${verifiedGeoContext.calculatedGeographicMeasurements.totalRoadsWithinSearchRadius} roads <=300m, ${verifiedGeoContext.calculatedGeographicMeasurements.totalFacilitiesWithinSearchRadius} facilities <=1500m, DEM ${verifiedGeoContext.verifiedSourceData.elevationContext?.status ?? 'unavailable'})`
      : verifiedGeoContext.coverageStatus === 'outside_pilot_boundary'
        ? 'Outside Ambattur–Avadi East pilot boundary (local datasets not applicable)'
        : 'Unlocated (no coordinates supplied)';
  const trace2: AgentStepTrace = {
    stepNumber: 2,
    agentName: 'Spatial Intelligence Agent',
    roleDescription:
      'Ingests Agent 1 JSON, coordinate inputs, and verified Chennai pilot OSM/DEM context to estimate illustrative hazard zones, access notes, and spatial uncertainty.',
    status: 'completed',
    modelUsed: MODEL_NAME,
    durationMs: agent2.durationMs,
    inputSummary:
      coordinates.latitude !== null && coordinates.longitude !== null
        ? `Agent 1 JSON + Coordinates (${coordinates.latitude}, ${coordinates.longitude}) [${coordinates.source}] + ${geoCoverageSummary}`
        : `Agent 1 JSON + ${geoCoverageSummary}`,
    outputJson: agent2.output,
  };
  onProgress?.({ stage: 'agent_2_completed', trace: trace2 });

  throwIfAborted(signal);
  onProgress?.({ stage: 'agent_3_started' });
  const agent3 = await runEmergencyResponseAgent(ai, agent1.output, agent2.output);
  const trace3: AgentStepTrace = {
    stepNumber: 3,
    agentName: 'Emergency Response Agent',
    roleDescription:
      'Synthesizes Agent 1 & Agent 2 structured outputs into explainable, evidence-referenced response recommendations.',
    status: 'completed',
    modelUsed: MODEL_NAME,
    durationMs: agent3.durationMs,
    inputSummary: 'Agent 1 Damage Assessment JSON + Agent 2 Spatial Intelligence JSON',
    outputJson: agent3.output,
  };
  onProgress?.({ stage: 'agent_3_completed', trace: trace3 });

  const actionStatuses: Record<string, ActionStatus> = {};
  for (const act of agent3.output.recommendedActions) {
    actionStatuses[act.id] = 'Pending';
  }

  const recordId = `LIVE-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const cleanTitle =
    title.trim() || `${agent1.output.disasterType} Assessment (${recordId})`;

  return {
    id: recordId,
    title: cleanTitle,
    createdAt: new Date().toISOString(),
    isSimulated: false,
    imageUrl: `data:${mimeType};base64,${imageBase64}`,
    imageName,
    imageMimeType: mimeType,
    contextNotes,
    coordinates,
    damageAssessment: agent1.output,
    spatialIntelligence: agent2.output,
    emergencyResponse: agent3.output,
    agentTrace: [trace1, trace2, trace3],
    actionStatuses,
  };
}
