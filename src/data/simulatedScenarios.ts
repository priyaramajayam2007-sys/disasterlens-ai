import { AssessmentRecord } from '../types/disaster';

export const SIMULATED_SCENARIOS: AssessmentRecord[] = [
  {
    id: 'SIM-2026-001',
    title: 'Urban Residential Flood Corridor (Simulated)',
    createdAt: '2026-11-30T14:20:00.000Z',
    isSimulated: true,
    imageUrl: '/src/assets/images/demo_urban_flood_1796098112441.jpg',
    imageName: 'demo_urban_flood_1796098112441.jpg',
    imageMimeType: 'image/jpeg',
    contextNotes:
      'Simulated demonstration scenario: low-altitude drone sweep over dense residential street grid following sustained monsoon rainfall.',
    coordinates: {
      latitude: 13.0475,
      longitude: 80.2337,
      source: 'simulated_demo',
      precisionNote:
        'Simulated demonstration coordinate assigned for training and map preview; not derived from image EXIF.',
    },
    damageAssessment: {
      agentName: 'Damage Assessment Agent',
      disasterType: 'Urban Pluvial & Riverine Flooding',
      overallSeverity: 'Critical',
      summary:
        'Widespread standing floodwaters submerge ground-level roadways and lower-story perimeters across a dense multi-block residential corridor. An inflatable rescue boat is active in the central flooded avenue while residents remain sheltered on upper-level balconies.',
      detections: {
        buildings: {
          observedCountOrRange: '40+ multi-story concrete residential structures visible',
          visibilityConfidence: 'High',
          conditionSummary:
            'Ground floors inundated along main and side streets; upper stories and rooftops appear structurally intact from this oblique angle.',
        },
        vehicles: {
          observedCountOrRange: '6-8 passenger cars and 1 rescue watercraft visible',
          visibilityConfidence: 'High',
          conditionSummary:
            'Multiple sedans partially submerged along curbs and side alleys; one yellow motorized rescue boat navigating central channel.',
        },
        people: {
          observedCountOrRange: '12-18 individuals visible on balconies and in rescue boat',
          visibilityConfidence: 'Medium',
          conditionSummary:
            'Residents gathered on covered second-floor balconies; rescue personnel wearing high-visibility life vests aboard the inflatable craft.',
        },
        floodAffectedAreas: {
          detected: true,
          estimatedExtent: 'Continuous inundation across visible roadway network (~85-90% of ground surface)',
          waterCondition: 'Turbid brown standing/slow-moving floodwater carrying surface debris',
          visibilityConfidence: 'High',
        },
      },
      visibleDamageIndicators: [
        'Ground-floor doorways, boundary walls, and utility poles submerged in turbid water',
        'Submerged passenger vehicles blocking secondary cross-streets',
        'Accumulated floating debris along perimeter walls and alley corners',
      ],
      uncertaintyAndLimitations: [
        'Water depth cannot be precisely measured from oblique aerial imagery alone; estimated at 0.8m-1.4m relative to submerged car roofs.',
        'Interior structural damage, foundation scouring, and residents sheltered indoors cannot be observed.',
        'Downed or energized low-hanging power lines near flooded poles pose unconfirmed electrical hazards.',
      ],
      requiresUrgentVerification: true,
    },
    spatialIntelligence: {
      agentName: 'Spatial Intelligence Agent',
      geolocated: true,
      coordinateAssessment:
        'Using simulated demonstration anchor (13.0475, 80.2337). Spatial footprint reflects visible block corridor without fabricated parcel boundaries.',
      impactFootprintSummary:
        'Linear street-canyon flood basin trapping ground-floor access across adjacent residential blocks and severing conventional wheeled vehicle passage.',
      accessAndEgressStatus: 'Blocked',
      accessCorridorNotes:
        'Main north-south avenue is impassable to standard wheeled emergency vehicles; shallow-draft watercraft or high-clearance tactical trucks required.',
      hazardZones: [
        {
          zoneLabel: 'Primary Inundated Corridor',
          hazardType: 'Deep Standing Floodwater & Submerged Obstacles',
          estimatedRadiusMeters: 280,
          exposureLevel: 'Critical',
          rationale:
            'Agent 1 confirmed continuous street flooding, submerged vehicles, and active boat extraction.',
        },
        {
          zoneLabel: 'Secondary Residential Perimeter',
          hazardType: 'Utility Outage & Isolation Zone',
          estimatedRadiusMeters: 520,
          exposureLevel: 'High',
          rationale:
            'Surrounding blocks share flat grade elevation and utility pole lines exposed to floodwaters.',
        },
      ],
      infrastructureExposure: [
        'Low-voltage overhead distribution poles standing in floodwater',
        'Submerged residential street drainage and ground-floor electrical panels',
        'Blocked secondary side-street evacuation lanes',
      ],
      spatialUncertaintyNotes: [
        'Radius estimates are heuristic visual bounds around the simulated anchor point pending hydrological elevation survey.',
      ],
    },
    emergencyResponse: {
      agentName: 'Emergency Response Agent',
      triageCategory: 'Priority 1 — Active Watercraft Extraction & Utility Isolation',
      commandSummary:
        'Deploy shallow-draft rescue boats and utility isolation crews to evacuate balcony-stranded residents and secure energized pole lines before nightfall.',
      recommendedActions: [
        {
          id: 'sim1-act-1',
          phase: 'Immediate (0-2h)',
          priority: 'Critical',
          actionTitle: 'Expand shallow-draft boat evacuation along central residential corridor',
          assignedUnit: 'Swiftwater & Urban Flood Rescue Unit',
          rationale:
            'Agent 1 identified residents awaiting extraction on upper balconies with ground-floor egress cut off by floodwater.',
          evidenceBasis: [
            'Damage Agent: 12-18 people observed on balconies and rescue boat',
            'Spatial Agent: Main corridor blocked to wheeled vehicles',
          ],
        },
        {
          id: 'sim1-act-2',
          phase: 'Immediate (0-2h)',
          priority: 'Critical',
          actionTitle: 'De-energize flooded overhead distribution feeders in sector',
          assignedUnit: 'Municipal Grid Safety Team',
          rationale:
            'Utility poles are visibly standing inside turbid floodwaters near active boat operations.',
          evidenceBasis: [
            'Damage Agent: Submerged utility poles & uncertainty on energized lines',
            'Spatial Agent: Low-voltage pole infrastructure exposed within 280m zone',
          ],
        },
        {
          id: 'sim1-act-3',
          phase: 'Short-Term (2-12h)',
          priority: 'High',
          actionTitle: 'Stage high-clearance transport and medical triage at nearest dry perimeter',
          assignedUnit: 'EMS & Relief Staging Command',
          rationale:
            'Evacuated residents require dry transfer, hypothermia/waterborne exposure screening, and shelter intake.',
          evidenceBasis: [
            'Spatial Agent: 520m secondary isolation perimeter identified',
          ],
        },
      ],
      resourceAllocations: [
        {
          resourceType: 'Inflatable Motorized Rescue Boats',
          quantityGuidance: '3-4 additional shallow-draft vessels',
          deploymentRole: 'Parallel balcony-to-staging evacuation sweeps',
          justification: 'Single visible rescue boat cannot clear multi-block population rapidly.',
        },
        {
          resourceType: 'Electrical Utility Isolation Crew',
          quantityGuidance: '1 feeder-isolation unit',
          deploymentRole: 'Confirm zero-voltage status before expanding boat routes',
          justification: 'Prevents electrocution hazards near submerged poles.',
        },
        {
          resourceType: 'High-Clearance 4x4 Evacuation Trucks',
          quantityGuidance: '2 vehicles',
          deploymentRole: 'Perimeter shuttle from flood edge to relief shelter',
          justification: 'Standard ambulances and sedans cannot enter flooded lanes.',
        },
      ],
      safetyWarnings: [
        'Do not wade personnel into turbid water near utility poles until power isolation is confirmed.',
        'Submerged passenger cars create hidden underwater collision hazards for boat propellers.',
      ],
      confidenceAndCaveats:
        'Recommendations are grounded in visible balcony occupancy and flooded roadway extent; indoor occupancy requires door-to-door hail verification.',
    },
    agentTrace: [],
    actionStatuses: {
      'sim1-act-1': 'Dispatched',
      'sim1-act-2': 'Pending',
      'sim1-act-3': 'Pending',
    },
  },
  {
    id: 'SIM-2026-002',
    title: 'Multi-Story Commercial Structural Collapse (Simulated)',
    createdAt: '2026-11-30T11:05:00.000Z',
    isSimulated: true,
    imageUrl: '/src/assets/images/demo_structural_damage_1796098113189.jpg',
    imageName: 'demo_structural_damage_1796098113189.jpg',
    imageMimeType: 'image/jpeg',
    contextNotes:
      'Simulated demonstration scenario: post-seismic reconnaissance over central commercial block.',
    coordinates: {
      latitude: -43.5321,
      longitude: 172.6362,
      source: 'simulated_demo',
      precisionNote:
        'Simulated demonstration coordinate assigned for training and map preview; not derived from image EXIF.',
    },
    damageAssessment: {
      agentName: 'Damage Assessment Agent',
      disasterType: 'Seismic Structural Collapse',
      overallSeverity: 'Critical',
      summary:
        'Catastrophic upper-floor pancake and shear collapse of two adjacent multi-story reinforced concrete commercial buildings, spilling heavy masonry and concrete rubble across the sidewalk and roadway edge. First responders and emergency apparatus have established a cordoned perimeter.',
      detections: {
        buildings: {
          observedCountOrRange: '2 severely collapsed structures + 8+ adjacent commercial buildings',
          visibilityConfidence: 'High',
          conditionSummary:
            'Two central 4-5 story concrete buildings show roof-slab tilt, column failure, and upper-corner shear collapse; adjacent background building exhibits diagonal facade cracking.',
        },
        vehicles: {
          observedCountOrRange: '8-10 emergency vehicles (fire engines, ambulances, command utility)',
          visibilityConfidence: 'High',
          conditionSummary:
            'Fire apparatus and ambulances staged along cordoned avenue outside debris fall zone.',
        },
        people: {
          observedCountOrRange: '15-20 uniformed emergency personnel visible on perimeter',
          visibilityConfidence: 'Medium',
          conditionSummary:
            'Responders in high-visibility gear operating outside orange barrier line; potential trapped occupants inside void spaces cannot be visually confirmed.',
        },
        floodAffectedAreas: {
          detected: false,
          estimatedExtent: 'No floodwater detected',
          waterCondition: 'Dry paved roadway surface',
          visibilityConfidence: 'High',
        },
      },
      visibleDamageIndicators: [
        'Tilted reinforced concrete roof slab resting on crushed upper-story columns',
        'Large concrete rubble cone obstructing adjacent lane and ground-floor storefronts',
        'Diagonal shear cracks on neighboring multi-story facade to the right',
      ],
      uncertaintyAndLimitations: [
        'Void-space stability and presence of trapped civilians inside collapsed floors cannot be observed from exterior drone view.',
        'Aftershock collapse risk for the tilted slab and cracked neighboring building requires structural engineering instrumentation.',
      ],
      requiresUrgentVerification: true,
    },
    spatialIntelligence: {
      agentName: 'Spatial Intelligence Agent',
      geolocated: true,
      coordinateAssessment:
        'Using simulated demonstration anchor (-43.5321, 172.6362). Urban intersection footprint reflects observed street cordon.',
      impactFootprintSummary:
        'Concentrated structural collapse zone with secondary facade-hazard spill extending across adjacent intersection lanes.',
      accessAndEgressStatus: 'Severely Restricted',
      accessCorridorNotes:
        'Immediate frontage lane is obstructed by rubble and barrier wall; outer staging lanes remain clear for heavy rescue staging.',
      hazardZones: [
        {
          zoneLabel: 'Collapse & Debris Exclusion Core',
          hazardType: 'Unstable Concrete Slab & Secondary Collapse',
          estimatedRadiusMeters: 95,
          exposureLevel: 'Critical',
          rationale:
            'Tilted roof slab and fractured columns present acute overhead collapse danger.',
        },
        {
          zoneLabel: 'Adjacent Facade & Staging Perimeter',
          hazardType: 'Aftershock Glass/Masonry Fall Hazard',
          estimatedRadiusMeters: 210,
          exposureLevel: 'High',
          rationale:
            'Agent 1 noted diagonal shear cracks on neighboring multi-story facade.',
        },
      ],
      infrastructureExposure: [
        'Commercial street corridor obstructed by concrete debris',
        'Adjacent unreinforced/cracked building facades',
        'Underground utility lines beneath rubble load',
      ],
      spatialUncertaintyNotes: [
        'Subsurface gas/water main integrity beneath debris pile cannot be inferred from aerial imagery.',
      ],
    },
    emergencyResponse: {
      agentName: 'Emergency Response Agent',
      triageCategory: 'Priority 1 — Heavy USAR & Structural Shoring',
      commandSummary:
        'Maintain strict collapse exclusion perimeter while deploying Urban Search & Rescue acoustic/thermal void-search teams and structural shoring engineers.',
      recommendedActions: [
        {
          id: 'sim2-act-1',
          phase: 'Immediate (0-2h)',
          priority: 'Critical',
          actionTitle: 'Deploy USAR technical search (acoustic/canine/thermal) before heavy debris removal',
          assignedUnit: 'Urban Search & Rescue Task Force',
          rationale:
            'Tilted concrete slab creates potential survivable void spaces that heavy machinery could collapse if operated prematurely.',
          evidenceBasis: [
            'Damage Agent: Multi-story concrete collapse with uncertain interior occupancy',
            'Spatial Agent: 95m collapse core with unstable overhead slab',
          ],
        },
        {
          id: 'sim2-act-2',
          phase: 'Immediate (0-2h)',
          priority: 'High',
          actionTitle: 'Inspect and cordon cracked adjacent commercial facade',
          assignedUnit: 'Structural Engineering Rapid Assessment Team',
          rationale:
            'Neighboring building shows visible diagonal shear cracks susceptible to aftershocks.',
          evidenceBasis: [
            'Damage Agent: Diagonal facade cracking on adjacent right-hand building',
            'Spatial Agent: 210m secondary facade hazard perimeter',
          ],
        },
      ],
      resourceAllocations: [
        {
          resourceType: 'Heavy USAR Shoring & Concrete Breaching Kit',
          quantityGuidance: '1 full task-force cache',
          deploymentRole: 'Stabilize tilted slab prior to void entry',
          justification: 'Prevents secondary crush during rescue entry.',
        },
        {
          resourceType: 'Acoustic & Thermal Void-Search Sensors',
          quantityGuidance: '2 technical search teams',
          deploymentRole: 'Locate trapped occupants without disturbing debris',
          justification: 'Interior occupancy is unverified from exterior view.',
        },
      ],
      safetyWarnings: [
        'Keep all non-essential apparatus outside the 95m collapse fall-shadow.',
        'Monitor seismic aftershock advisories continuously during shoring operations.',
      ],
      confidenceAndCaveats:
        'Plan prioritizes life-safety stabilization based on visible concrete failure modes; interior casualty count remains unknown.',
    },
    agentTrace: [],
    actionStatuses: {
      'sim2-act-1': 'Dispatched',
      'sim2-act-2': 'Pending',
    },
  },
  {
    id: 'SIM-2026-003',
    title: 'Coastal Storm Surge Roadway Washout (Simulated)',
    createdAt: '2026-11-30T08:40:00.000Z',
    isSimulated: true,
    imageUrl: '/src/assets/images/demo_coastal_storm_1796098114307.jpg',
    imageName: 'demo_coastal_storm_1796098114307.jpg',
    imageMimeType: 'image/jpeg',
    contextNotes:
      'Simulated demonstration scenario: post-surge coastal highway inspection at low tide.',
    coordinates: {
      latitude: 42.1984,
      longitude: -70.7289,
      source: 'simulated_demo',
      precisionNote:
        'Simulated demonstration coordinate assigned for training and map preview; not derived from image EXIF.',
    },
    damageAssessment: {
      agentName: 'Damage Assessment Agent',
      disasterType: 'Coastal Storm Surge & Infrastructure Washout',
      overallSeverity: 'High',
      summary:
        'Severe storm surge wave action has eroded and collapsed the seaward lane of a coastal asphalt roadway, toppled wooden utility poles with sagging overhead wires, torn roof decking off waterfront houses, and stranded pickup trucks in sand and tidal debris.',
      detections: {
        buildings: {
          observedCountOrRange: '7-9 coastal residential structures visible',
          visibilityConfidence: 'High',
          conditionSummary:
            'Two waterfront homes sustained severe roof sheathing loss and structural debris scatter; inland houses appear externally intact.',
        },
        vehicles: {
          observedCountOrRange: '3-4 pickup trucks/SUVs visible',
          visibilityConfidence: 'High',
          conditionSummary:
            'Red pickup stranded in eroded shoulder beneath fallen utility pole; silver pickup and SUV on remaining inland pavement.',
        },
        people: {
          observedCountOrRange: '0 people clearly visible in frame',
          visibilityConfidence: 'Low',
          conditionSummary:
            'No pedestrians observed outdoors; occupancy inside damaged waterfront homes cannot be verified from aerial angle.',
        },
        floodAffectedAreas: {
          detected: true,
          estimatedExtent: 'Receding tidal surge & sand/mud overwash across roadway and yards',
          waterCondition: 'Active coastal surf undermining road embankment and pooled overwash',
          visibilityConfidence: 'High',
        },
      },
      visibleDamageIndicators: [
        'Undermined and fractured asphalt pavement collapsed into surf zone',
        'Leaned/downed wooden utility pole resting across washed-out shoulder with low-hanging cables',
        'Exposed roof rafters and torn siding on two oceanfront dwellings',
      ],
      uncertaintyAndLimitations: [
        'Cannot determine whether downed power lines across the red pickup truck remain energized.',
        'Sub-base erosion beneath the remaining intact asphalt lane may collapse under heavy vehicle weight.',
        'Occupant status inside the two roof-damaged waterfront houses is unknown.',
      ],
      requiresUrgentVerification: true,
    },
    spatialIntelligence: {
      agentName: 'Spatial Intelligence Agent',
      geolocated: true,
      coordinateAssessment:
        'Using simulated demonstration anchor (42.1984, -70.7289). Coastal road corridor linearly constrained by oceanfront and marshland.',
      impactFootprintSummary:
        'Critical single-corridor coastal artery severed by embankment erosion, isolating properties seaward and down-road.',
      accessAndEgressStatus: 'Blocked',
      accessCorridorNotes:
        'Through-traffic impossible; remaining single inland asphalt strip is compromised by undercutting and downed overhead wires.',
      hazardZones: [
        {
          zoneLabel: 'Roadway Washout & Downed Line Zone',
          hazardType: 'Embankment Collapse & Electrical Hazard',
          estimatedRadiusMeters: 160,
          exposureLevel: 'Critical',
          rationale:
            'Active surf undermining pavement alongside downed utility pole and draped cables.',
        },
        {
          zoneLabel: 'Waterfront Roof-Damage Cluster',
          hazardType: 'Structural Exposure & Tide Return',
          estimatedRadiusMeters: 340,
          exposureLevel: 'High',
          rationale:
            'Exposed homes face secondary water intrusion and next high-tide surge.',
        },
      ],
      infrastructureExposure: [
        'Coastal two-lane arterial highway',
        'Overhead electrical and telecom pole line',
        'Seawall/riprap revetment breached at roadway curve',
      ],
      spatialUncertaintyNotes: [
        'Next high-tide timing and surge height must be checked against local tide tables before staging heavy equipment.',
      ],
    },
    emergencyResponse: {
      agentName: 'Emergency Response Agent',
      triageCategory: 'Priority 2 — Corridor Closure, Wire Safety & Welfare Check',
      commandSummary:
        'Barricade both approaches to the washed-out coastal highway, verify downed lines are de-energized, and conduct welfare checks on the two roof-damaged waterfront homes.',
      recommendedActions: [
        {
          id: 'sim3-act-1',
          phase: 'Immediate (0-2h)',
          priority: 'Critical',
          actionTitle: 'Close coastal road approaches and isolate downed utility feeder',
          assignedUnit: 'Public Works & Electric Utility Crew',
          rationale:
            'Downed pole and undermined asphalt pose immediate electrocution and collapse risks to approaching vehicles.',
          evidenceBasis: [
            'Damage Agent: Downed utility pole over stranded truck + fractured pavement',
            'Spatial Agent: Single-corridor coastal artery blocked',
          ],
        },
        {
          id: 'sim3-act-2',
          phase: 'Immediate (0-2h)',
          priority: 'High',
          actionTitle: 'Conduct door-to-door welfare check on roof-damaged waterfront homes',
          assignedUnit: 'Coastal Fire & Rescue Patrol',
          rationale:
            'Aerial view shows zero visible people outdoors, leaving occupancy inside damaged homes unverified.',
          evidenceBasis: [
            'Damage Agent: Two waterfront homes with severe roof loss; 0 people visible',
          ],
        },
      ],
      resourceAllocations: [
        {
          resourceType: 'Utility Line & Pole Stabilization Crew',
          quantityGuidance: '1 bucket/line unit (staged on firm inland approach)',
          deploymentRole: 'Ground and clear downed conductors',
          justification: 'Required before vehicle recovery or road assessment.',
        },
        {
          resourceType: 'Roadway Barricades & Geotechnical Inspector',
          quantityGuidance: '1 civil inspection unit + hard barricades',
          deploymentRole: 'Assess sub-base stability of remaining lane',
          justification: 'Prevent heavy fire apparatus from triggering further collapse.',
        },
      ],
      safetyWarnings: [
        'Treat all downed cables near the red pickup truck as energized until utility lock-out is verified.',
        'Do not drive heavy vehicles onto the remaining ocean-side pavement edge.',
      ],
      confidenceAndCaveats:
        'Damage indicators are clearly visible; occupant presence and electrical line state require ground confirmation.',
    },
    agentTrace: [],
    actionStatuses: {
      'sim3-act-1': 'Pending',
      'sim3-act-2': 'Pending',
    },
  },
];

// Populate structured agentTrace for simulated scenarios so the Agent Workflow inspector works seamlessly on them too
for (const scenario of SIMULATED_SCENARIOS) {
  scenario.agentTrace = [
    {
      stepNumber: 1,
      agentName: 'Damage Assessment Agent',
      roleDescription:
        'Identifies buildings, vehicles, people, flood zones, visible damage, and observational uncertainty from imagery.',
      status: 'completed',
      modelUsed: 'Simulated Demonstration Pre-Computed Output',
      durationMs: 0,
      inputSummary: `Image: ${scenario.imageName} (${scenario.imageMimeType}) · Context: ${scenario.contextNotes}`,
      outputJson: scenario.damageAssessment,
    },
    {
      stepNumber: 2,
      agentName: 'Spatial Intelligence Agent',
      roleDescription:
        'Consumes Agent 1 JSON + validated coordinates to assess hazard zones, access corridors, and infrastructure exposure.',
      status: 'completed',
      modelUsed: 'Simulated Demonstration Pre-Computed Output',
      durationMs: 0,
      inputSummary: `Agent 1 JSON + Coordinates (${scenario.coordinates.latitude}, ${scenario.coordinates.longitude}) [${scenario.coordinates.source}]`,
      outputJson: scenario.spatialIntelligence,
    },
    {
      stepNumber: 3,
      agentName: 'Emergency Response Agent',
      roleDescription:
        'Synthesizes Agent 1 & Agent 2 JSONs into explainable, evidence-backed response actions and resource allocations.',
      status: 'completed',
      modelUsed: 'Simulated Demonstration Pre-Computed Output',
      durationMs: 0,
      inputSummary: 'Agent 1 Damage JSON + Agent 2 Spatial Intelligence JSON',
      outputJson: scenario.emergencyResponse,
    },
  ];
}
