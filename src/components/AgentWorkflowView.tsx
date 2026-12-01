import { ArrowRight, Check, Copy, Cpu, Eye, Layers, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import type { AgentStepTrace, AssessmentRecord, SectionId } from '../types/disaster';

interface AgentWorkflowViewProps {
  assessment: AssessmentRecord;
  onNavigate: (section: SectionId) => void;
}

export function AgentWorkflowView({ assessment, onNavigate }: AgentWorkflowViewProps) {
  const [selectedStep, setSelectedStep] = useState<1 | 2 | 3>(1);
  const [copiedStep, setCopiedStep] = useState<number | null>(null);

  const activeTrace: AgentStepTrace | undefined =
    assessment.agentTrace.find((t) => t.stepNumber === selectedStep) ??
    assessment.agentTrace[0];

  const handleCopyJson = async (stepNumber: number, payload: unknown) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopiedStep(stepNumber);
      setTimeout(() => setCopiedStep(null), 1800);
    } catch {
      // Clipboard blocked in restricted context; ignore silently
    }
  };

  const agentIcons = {
    1: Eye,
    2: Layers,
    3: ShieldAlert,
  } as const;

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <section className="rounded-xl bg-[#0F1B2E] border border-slate-800/90 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>Sequential Multi-Agent Execution Pipeline</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{assessment.id}</span>
              <span aria-hidden="true">·</span>
              <span>
                {assessment.isSimulated
                  ? 'Simulated Demonstration Trace'
                  : 'Live Gemini API Execution'}
              </span>
            </div>
            <h2 className="text-xl font-bold text-white mt-1">{assessment.title}</h2>
            <p className="text-xs text-slate-400 mt-1 max-w-3xl">
              Structured JSON outputs flow from Agent 1 (Damage Assessment) to Agent 2 (Spatial Intelligence) and Agent 3 (Emergency Response). Inspect each agent&apos;s structured output below.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            <span>Open Response Planner</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* 3-Step Sequential Pipeline Visualizer */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
          {assessment.agentTrace.map((step) => {
            const Icon = agentIcons[step.stepNumber] ?? Cpu;
            const isActive = activeTrace?.stepNumber === step.stepNumber;
            return (
              <button
                key={step.stepNumber}
                type="button"
                onClick={() => setSelectedStep(step.stepNumber)}
                className={`text-left rounded-xl p-5 border transition-colors focus-visible:outline-2 focus-visible:outline-orange-400 ${
                  isActive
                    ? 'bg-[#16253D] border-orange-500/70'
                    : 'bg-[#09111E] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-orange-400">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Agent 0{step.stepNumber}</span>
                  </span>
                  <span className="text-xs font-mono tabular-nums text-emerald-400">
                    {step.durationMs > 0
                      ? `${(step.durationMs / 1000).toFixed(2)}s`
                      : 'Pre-computed'}
                  </span>
                </div>

                <h3 className="mt-2.5 text-sm font-semibold text-white">
                  {step.agentName}
                </h3>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                  {step.roleDescription}
                </p>

                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="truncate max-w-[200px] font-mono">
                    {step.modelUsed}
                  </span>
                  <span className="text-orange-400 font-medium whitespace-nowrap">
                    {isActive ? 'Inspecting JSON' : 'View JSON'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Structured JSON Handoff Inspector */}
      {activeTrace && (
        <section
          aria-label="Structured JSON Payload Inspector"
          className="rounded-xl bg-[#0F1B2E] border border-slate-800/90 overflow-hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-800/90">
            <div>
              <h3 className="text-base font-semibold text-white">
                Step 0{activeTrace.stepNumber}: {activeTrace.agentName} — Structured JSON Output
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Input Handoff: {activeTrace.inputSummary}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                void handleCopyJson(activeTrace.stepNumber, activeTrace.outputJson)
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 whitespace-nowrap shrink-0"
            >
              {copiedStep === activeTrace.stepNumber ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Copied JSON</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy JSON</span>
                </>
              )}
            </button>
          </div>

          {activeTrace.stepNumber === 2 &&
            'verifiedGeographicContext' in activeTrace.outputJson &&
            activeTrace.outputJson.verifiedGeographicContext && (
              <div className="p-6 border-b border-slate-800/90 bg-[#0B1526] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-white">
                    Spatial Intelligence Provenance Separation
                  </h4>
                  <span className="text-xs font-mono text-slate-400">
                    Coverage: {activeTrace.outputJson.verifiedGeographicContext.coverageStatus}
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  {activeTrace.outputJson.verifiedGeographicContext.summaryNote}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-lg bg-[#09111E] border border-emerald-900/50 p-4 space-y-2">
                    <div className="font-semibold text-emerald-400">
                      1. Verified Source Data (OSM / Copernicus DEM)
                    </div>
                    {activeTrace.outputJson.verifiedGeographicContext.verifiedSourceData
                      .sourcesUsed.length === 0 ? (
                      <p className="text-slate-400">
                        No local pilot datasets applied for this coordinate status.
                      </p>
                    ) : (
                      <ul className="space-y-1.5 text-slate-300">
                        {activeTrace.outputJson.verifiedGeographicContext.verifiedSourceData.sourcesUsed.map(
                          (src, i) => (
                            <li key={i}>
                              <span className="font-medium text-white">{src.datasetName}</span> —{' '}
                              {src.license} (downloaded {src.downloadDate})
                            </li>
                          )
                        )}
                        {activeTrace.outputJson.verifiedGeographicContext.verifiedSourceData
                          .elevationContext && (
                          <li className="text-slate-300">
                            Elevation:{' '}
                            {activeTrace.outputJson.verifiedGeographicContext.verifiedSourceData
                              .elevationContext.pointElevationMeters !== null
                              ? `${activeTrace.outputJson.verifiedGeographicContext.verifiedSourceData.elevationContext.pointElevationMeters}m (${activeTrace.outputJson.verifiedGeographicContext.verifiedSourceData.elevationContext.verticalCrs})`
                              : activeTrace.outputJson.verifiedGeographicContext.verifiedSourceData
                                  .elevationContext.status}
                          </li>
                        )}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-lg bg-[#09111E] border border-sky-900/50 p-4 space-y-2">
                    <div className="font-semibold text-sky-400">
                      2. Calculated Geographic Measurements
                    </div>
                    <ul className="space-y-1 text-slate-300 font-mono tabular-nums">
                      <li>
                        Method:{' '}
                        {
                          activeTrace.outputJson.verifiedGeographicContext
                            .calculatedGeographicMeasurements.distanceMethod
                        }
                      </li>
                      <li>
                        Roads within{' '}
                        {
                          activeTrace.outputJson.verifiedGeographicContext
                            .calculatedGeographicMeasurements.roadSearchRadiusMeters
                        }
                        m:{' '}
                        {
                          activeTrace.outputJson.verifiedGeographicContext
                            .calculatedGeographicMeasurements.totalRoadsWithinSearchRadius
                        }{' '}
                        (nearest:{' '}
                        {activeTrace.outputJson.verifiedGeographicContext
                          .calculatedGeographicMeasurements.nearestRoadDistanceMeters !== null
                          ? `${activeTrace.outputJson.verifiedGeographicContext.calculatedGeographicMeasurements.nearestRoadDistanceMeters}m`
                          : 'N/A'}
                        )
                      </li>
                      <li>
                        Facilities within{' '}
                        {
                          activeTrace.outputJson.verifiedGeographicContext
                            .calculatedGeographicMeasurements.facilitySearchRadiusMeters
                        }
                        m:{' '}
                        {
                          activeTrace.outputJson.verifiedGeographicContext
                            .calculatedGeographicMeasurements.totalFacilitiesWithinSearchRadius
                        }{' '}
                        (nearest:{' '}
                        {activeTrace.outputJson.verifiedGeographicContext
                          .calculatedGeographicMeasurements.nearestFacilityDistanceMeters !== null
                          ? `${activeTrace.outputJson.verifiedGeographicContext.calculatedGeographicMeasurements.nearestFacilityDistanceMeters}m`
                          : 'N/A'}
                        )
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-lg bg-[#09111E] border border-orange-900/50 p-4 space-y-2">
                    <div className="font-semibold text-orange-400">
                      3. Gemini-Generated Interpretations (AI-Estimated)
                    </div>
                    <p className="text-slate-300">
                      Access/Egress: <span className="font-semibold text-white">{activeTrace.outputJson.accessAndEgressStatus}</span> —{' '}
                      {activeTrace.outputJson.accessCorridorNotes}
                    </p>
                    <p className="text-slate-400">
                      {activeTrace.outputJson.impactFootprintSummary}
                    </p>
                  </div>

                  <div className="rounded-lg bg-[#09111E] border border-slate-800 p-4 space-y-2">
                    <div className="font-semibold text-amber-300">
                      4. Unavailable Information (Not Fabricated)
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-400">
                      {activeTrace.outputJson.verifiedGeographicContext.unavailableInformation.map(
                        (item, i) => (
                          <li key={i}>{item}</li>
                        )
                      )}
                    </ul>
                  </div>
                </div>
              </div>
            )}

          <div className="p-6 bg-[#080F1B] overflow-x-auto">
            <pre className="text-xs font-mono leading-relaxed text-slate-200 whitespace-pre-wrap break-words">
              {JSON.stringify(activeTrace.outputJson, null, 2)}
            </pre>
          </div>
        </section>
      )}
    </div>
  );
}
