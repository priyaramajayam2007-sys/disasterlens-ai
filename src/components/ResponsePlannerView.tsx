import { AlertTriangle, CheckCircle2, Clock, ShieldAlert, Truck } from 'lucide-react';
import type { ActionStatus, AssessmentRecord } from '../types/disaster';
import { SeverityIndicator } from './SeverityBadge';

interface ResponsePlannerViewProps {
  assessment: AssessmentRecord;
  onUpdateActionStatus: (
    assessmentId: string,
    actionId: string,
    status: ActionStatus
  ) => void;
}

const STATUS_OPTIONS: ActionStatus[] = ['Pending', 'Dispatched', 'Completed'];

export function ResponsePlannerView({
  assessment,
  onUpdateActionStatus,
}: ResponsePlannerViewProps) {
  const { emergencyResponse, actionStatuses } = assessment;

  const completedCount = emergencyResponse.recommendedActions.filter(
    (a) => actionStatuses[a.id] === 'Completed'
  ).length;
  const dispatchedCount = emergencyResponse.recommendedActions.filter(
    (a) => actionStatuses[a.id] === 'Dispatched'
  ).length;

  return (
    <div className="space-y-6">
      {/* Triage & Command Header */}
      <section className="rounded-xl bg-[#0F1B2E] border border-slate-800/90 p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>Emergency Response Agent Output</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{assessment.id}</span>
              {assessment.isSimulated && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-400 font-medium">
                    Simulated Demonstration Plan
                  </span>
                </>
              )}
            </div>
            <h2 className="text-xl font-bold text-white">
              {emergencyResponse.triageCategory}
            </h2>
            <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
              {emergencyResponse.commandSummary}
            </p>
          </div>

          <div className="flex items-center gap-6 text-right shrink-0">
            <div>
              <div className="text-xs text-slate-400">Overall Severity</div>
              <div className="mt-1">
                <SeverityIndicator severity={assessment.damageAssessment.overallSeverity} />
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Task Progress</div>
              <div className="mt-1 text-sm font-mono tabular-nums font-semibold text-white">
                {completedCount} done · {dispatchedCount} active
              </div>
            </div>
          </div>
        </div>

        <div
          role="note"
          className="rounded-lg bg-amber-950/40 border border-amber-700/60 p-4 text-xs text-amber-100"
        >
          AI-generated recommendations only. Status updates are manual tracking labels; no emergency services or response units are contacted or dispatched.
        </div>

        {/* Life-Safety Warnings */}
        {emergencyResponse.safetyWarnings.length > 0 && (
          <div className="rounded-lg bg-red-950/40 border border-red-700/60 p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-red-300">
              <ShieldAlert className="h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />
              <span>Responder Life-Safety Warnings</span>
            </div>
            <ul className="space-y-1 text-xs text-red-100 list-disc pl-5">
              {emergencyResponse.safetyWarnings.map((warning, idx) => (
                <li key={idx}>{warning}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Explainable Action Plan */}
      <section
        aria-label="Prioritized Response Actions"
        className="rounded-xl bg-[#0F1B2E] border border-slate-800/90 overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-800/90">
          <h3 className="text-base font-semibold text-white">
            Explainable Action Recommendations
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Evidence and reasoning notes generated from previous agent outputs. Update status labels below for manual tracking.
          </p>
        </div>

        <div className="divide-y divide-slate-800/80">
          {emergencyResponse.recommendedActions.map((action) => {
            const currentStatus: ActionStatus = actionStatuses[action.id] ?? 'Pending';
            return (
              <article key={action.id} className="p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1 text-orange-300 font-medium">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {action.phase}
                      </span>
                      <span aria-hidden="true">·</span>
                      <SeverityIndicator severity={action.priority} compact />
                      <span aria-hidden="true">·</span>
                      <span>Unit: {action.assignedUnit}</span>
                    </div>
                    <h4 className="text-base font-semibold text-white">
                      {action.actionTitle}
                    </h4>
                  </div>

                  {/* Interactive Dispatch State Buttons */}
                  <div
                    role="group"
                    aria-label={`Status for ${action.actionTitle}`}
                    className="inline-flex items-center p-1 rounded-lg bg-[#09111E] border border-slate-800 shrink-0"
                  >
                    {STATUS_OPTIONS.map((statusOption) => {
                      const active = currentStatus === statusOption;
                      return (
                        <button
                          key={statusOption}
                          type="button"
                          onClick={() =>
                            onUpdateActionStatus(assessment.id, action.id, statusOption)
                          }
                          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? statusOption === 'Completed'
                                ? 'bg-emerald-600 text-white'
                                : statusOption === 'Dispatched'
                                  ? 'bg-orange-600 text-white'
                                  : 'bg-slate-700 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {statusOption}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <p className="text-sm text-slate-300 leading-relaxed">
                  {action.rationale}
                </p>

                <div className="rounded-lg bg-[#09111E] border border-slate-800/90 p-3.5">
                  <div className="text-[11px] font-semibold text-slate-400 mb-1.5">
                    Evidence and reasoning notes generated from previous agent outputs.
                  </div>
                  <ul className="space-y-1 text-xs text-slate-300">
                    {action.evidenceBasis.map((ev, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2
                          className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{ev}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Resource Allocation Matrix */}
      <section className="rounded-xl bg-[#0F1B2E] border border-slate-800/90 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800/90 flex items-center gap-2">
          <Truck className="h-4 w-4 text-orange-400" aria-hidden="true" />
          <h3 className="text-base font-semibold text-white">
            Recommended Resource Requirements (AI-generated)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/90 text-xs font-medium text-slate-400">
                <th className="py-3 px-6">Resource Type</th>
                <th className="py-3 px-4">Quantity Guidance</th>
                <th className="py-3 px-4">Deployment Role</th>
                <th className="py-3 px-6">Operational Justification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-sm">
              {emergencyResponse.resourceAllocations.map((res, idx) => (
                <tr key={idx} className="hover:bg-slate-800/25">
                  <td className="py-3.5 px-6 font-medium text-white">
                    {res.resourceType}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-orange-300">
                    {res.quantityGuidance}
                  </td>
                  <td className="py-3.5 px-4 text-slate-300">{res.deploymentRole}</td>
                  <td className="py-3.5 px-6 text-xs text-slate-400">
                    {res.justification}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-6 py-3.5 border-t border-slate-800/90 bg-[#0B1526] flex items-start gap-2 text-xs text-slate-400">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{emergencyResponse.confidenceAndCaveats}</span>
        </div>
      </section>
    </div>
  );
}
