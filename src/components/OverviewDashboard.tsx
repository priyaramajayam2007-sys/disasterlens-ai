import {
  ArrowRight,
  ClipboardCheck,
  FlaskConical,
  GitBranch,
  MapPin,
  ScanSearch,
  ShieldAlert,
} from 'lucide-react';
import type { AssessmentRecord, SectionId } from '../types/disaster';
import { SeverityIndicator } from './SeverityBadge';

interface OverviewDashboardProps {
  assessments: AssessmentRecord[];
  selectedAssessment: AssessmentRecord;
  onSelectAssessment: (id: string) => void;
  onNavigate: (section: SectionId) => void;
}

export function OverviewDashboard({
  assessments,
  selectedAssessment,
  onSelectAssessment,
  onNavigate,
}: OverviewDashboardProps) {
  const liveCount = assessments.filter((a) => !a.isSimulated).length;
  const simulatedCount = assessments.filter((a) => a.isSimulated).length;
  const criticalOrHighCount = assessments.filter(
    (a) =>
      a.damageAssessment.overallSeverity === 'Critical' ||
      a.damageAssessment.overallSeverity === 'High'
  ).length;
  const geolocatedCount = assessments.filter(
    (a) => a.coordinates.latitude !== null && a.coordinates.longitude !== null
  ).length;

  const totalActions = assessments.reduce(
    (sum, item) => sum + item.emergencyResponse.recommendedActions.length,
    0
  );
  const activeDispatched = assessments.reduce((sum, item) => {
    const dispatched = Object.values(item.actionStatuses).filter(
      (s) => s === 'Dispatched' || s === 'Completed'
    ).length;
    return sum + dispatched;
  }, 0);

  return (
    <div className="space-y-8">
      {/* Command Hero / Primary Focus */}
      <section
        aria-label="Command Overview"
        className="rounded-xl bg-[#0F1B2E] border border-slate-800/90 p-6 lg:p-8"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>DisasterLens AI Command</span>
                <span aria-hidden="true">·</span>
                {selectedAssessment.isSimulated ? (
                  <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                    <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                    Simulated Demonstration Record
                  </span>
                ) : (
                  <span className="text-emerald-400 font-medium">
                    User-uploaded image · Gemini analysis
                  </span>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{selectedAssessment.id}</span>
              </div>

              <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-white text-balance">
                {selectedAssessment.title}
              </h2>

              <p className="text-sm lg:text-base text-slate-300 leading-relaxed max-w-2xl">
                {selectedAssessment.damageAssessment.summary}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-800/90">
              <div>
                <div className="text-xs text-slate-400">Severity</div>
                <div className="mt-1">
                  <SeverityIndicator
                    severity={selectedAssessment.damageAssessment.overallSeverity}
                  />
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Access Status</div>
                <div className="mt-1 text-sm font-semibold text-white">
                  {selectedAssessment.spatialIntelligence.accessAndEgressStatus}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Coordinates</div>
                <div className="mt-1 text-xs font-mono tabular-nums text-slate-200">
                  {selectedAssessment.coordinates.latitude !== null &&
                  selectedAssessment.coordinates.longitude !== null
                    ? `${selectedAssessment.coordinates.latitude.toFixed(4)}, ${selectedAssessment.coordinates.longitude.toFixed(4)}`
                    : 'Unlocated'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Flooding</div>
                <div className="mt-1 text-sm font-semibold text-white">
                  {selectedAssessment.damageAssessment.detections.floodAffectedAreas.detected
                    ? 'Detected'
                    : 'Not Observed'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('analysis')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-orange-400"
              >
                <ScanSearch className="h-4 w-4" aria-hidden="true" />
                <span>Analyze Disaster Image</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('workflow')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-medium border border-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-orange-400"
              >
                <GitBranch className="h-4 w-4" aria-hidden="true" />
                <span>Inspect 3-Agent Trace</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-medium border border-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-orange-400"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                <span>View on Map</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative rounded-lg overflow-hidden bg-slate-900 border border-slate-800 min-h-[240px]">
            <img
              src={selectedAssessment.imageUrl}
              alt={selectedAssessment.title}
              referrerPolicy="no-referrer"
              className="w-full h-full lg:h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/95 via-slate-950/70 to-transparent p-4">
              <div className="text-xs font-medium text-slate-200">
                {selectedAssessment.emergencyResponse.triageCategory}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">
                {selectedAssessment.coordinates.precisionNote}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Command KPI Strip */}
      <section aria-label="Operational Metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#0F1B2E] border border-slate-800/90 p-5">
          <div className="text-xs font-medium text-slate-400">Assessment Records</div>
          <div className="mt-2 text-2xl font-bold text-white tabular-nums">
            {assessments.length}
          </div>
          <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
            {liveCount} Live Gemini · {simulatedCount} Simulated Demo
          </div>
        </div>

        <div className="rounded-xl bg-[#0F1B2E] border border-slate-800/90 p-5">
          <div className="text-xs font-medium text-slate-400">Critical / High Severity</div>
          <div className="mt-2 flex items-center gap-2 text-2xl font-bold text-orange-400 tabular-nums">
            <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{criticalOrHighCount}</span>
          </div>
          <div className="mt-1.5 text-xs text-slate-400">
            Immediate field verification flagged
          </div>
        </div>

        <div className="rounded-xl bg-[#0F1B2E] border border-slate-800/90 p-5">
          <div className="text-xs font-medium text-slate-400">Geo-Located Incidents</div>
          <div className="mt-2 text-2xl font-bold text-white tabular-nums">
            {geolocatedCount} / {assessments.length}
          </div>
          <div className="mt-1.5 text-xs text-slate-400">
            Plotted on OpenStreetMap layer
          </div>
        </div>

        <div className="rounded-xl bg-[#0F1B2E] border border-slate-800/90 p-5">
          <div className="text-xs font-medium text-slate-400">Response Actions</div>
          <div className="mt-2 flex items-center gap-2 text-2xl font-bold text-white tabular-nums">
            <ClipboardCheck className="h-5 w-5 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>
              {activeDispatched} / {totalActions}
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-400">
            Dispatched or completed tasks
          </div>
        </div>
      </section>

      {/* Assessment Incident Ledger */}
      <section
        aria-label="Recent Assessments"
        className="rounded-xl bg-[#0F1B2E] border border-slate-800/90 overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-800/90">
          <div>
            <h3 className="text-base font-semibold text-white">
              Assessment Incident Ledger
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Select any assessment to inspect its multi-agent JSON handoff, map marker, and response plan. Demonstration records are explicitly labeled.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-400 hover:text-orange-300 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-orange-400"
          >
            <span>Open Exports & Reports</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/90 text-xs font-medium text-slate-400">
                <th className="py-3 px-6">Incident & Origin</th>
                <th className="py-3 px-4">Disaster Type</th>
                <th className="py-3 px-4">Severity</th>
                <th className="py-3 px-4">Coordinates</th>
                <th className="py-3 px-4">Access</th>
                <th className="py-3 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-sm">
              {assessments.map((record) => {
                const isSelected = record.id === selectedAssessment.id;
                return (
                  <tr
                    key={record.id}
                    className={`transition-colors ${
                      isSelected ? 'bg-slate-800/45' : 'hover:bg-slate-800/25'
                    }`}
                  >
                    <td className="py-3.5 px-6">
                      <div className="font-medium text-white">{record.title}</div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400 tabular-nums">
                        <span className="font-mono">{record.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {record.isSimulated
                            ? 'Simulated Demonstration'
                            : 'User-uploaded image · Gemini analysis'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-300">
                      {record.damageAssessment.disasterType}
                    </td>
                    <td className="py-3.5 px-4">
                      <SeverityIndicator
                        severity={record.damageAssessment.overallSeverity}
                        compact
                      />
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-slate-300">
                      {record.coordinates.latitude !== null &&
                      record.coordinates.longitude !== null
                        ? `${record.coordinates.latitude.toFixed(4)}, ${record.coordinates.longitude.toFixed(4)}`
                        : 'Unlocated'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-300">
                      {record.spatialIntelligence.accessAndEgressStatus}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectAssessment(record.id);
                          onNavigate('planner');
                        }}
                        className="px-3 py-1.5 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-orange-400"
                      >
                        {isSelected ? 'Selected' : 'Inspect Plan'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
