import { Download, Eye, FileJson, FileSpreadsheet, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AssessmentRecord } from '../types/disaster';
import { assessmentsToCsv, assessmentsToGeoJson } from '../utils/exporters';
import { SeverityIndicator } from './SeverityBadge';

interface ReportsExportViewProps {
  assessments: AssessmentRecord[];
  onSelectAssessment: (id: string) => void;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export function ReportsExportView({
  assessments,
  onSelectAssessment,
}: ReportsExportViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [originFilter, setOriginFilter] = useState<'All' | 'Live' | 'Simulated'>('All');
  const [previewRecord, setPreviewRecord] = useState<AssessmentRecord | null>(null);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assessments.filter((record) => {
      if (originFilter === 'Live' && record.isSimulated) return false;
      if (originFilter === 'Simulated' && !record.isSimulated) return false;
      if (!q) return true;
      return (
        record.title.toLowerCase().includes(q) ||
        record.id.toLowerCase().includes(q) ||
        record.damageAssessment.disasterType.toLowerCase().includes(q)
      );
    });
  }, [assessments, searchQuery, originFilter]);

  const handleExportAllCsv = () => {
    const csv = assessmentsToCsv(filteredRecords);
    triggerDownload(
      `disasterlens-assessments-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
  };

  const handleExportAllGeoJson = () => {
    const geojson = assessmentsToGeoJson(filteredRecords);
    triggerDownload(
      `disasterlens-assessments-${new Date().toISOString().slice(0, 10)}.geojson`,
      JSON.stringify(geojson, null, 2),
      'application/geo+json;charset=utf-8'
    );
  };

  const geoJsonSummary = useMemo(
    () => assessmentsToGeoJson(filteredRecords),
    [filteredRecords]
  );

  return (
    <div className="space-y-6">
      {/* Export Controls Header */}
      <section className="rounded-xl bg-[#0F1B2E] border border-slate-800/90 p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-white">
              Assessment Reports & GIS Downloads
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              Export structured disaster assessment records as RFC 4180 CSV spreadsheets or RFC 7946 GeoJSON FeatureCollections for GIS tools. Unlocated records are omitted from GeoJSON geometry without fabricating coordinates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={filteredRecords.length === 0}
              onClick={handleExportAllCsv}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 text-xs font-semibold text-white whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>Export CSV ({filteredRecords.length})</span>
            </button>

            <button
              type="button"
              disabled={geoJsonSummary.features.length === 0}
              onClick={handleExportAllGeoJson}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap shrink-0"
            >
              <FileJson className="h-4 w-4" aria-hidden="true" />
              <span>Export GeoJSON ({geoJsonSummary.features.length})</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800/90">
          <div className="relative w-full sm:w-80">
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ID, title, or disaster type…"
              aria-label="Search assessment reports"
              className="w-full rounded-lg bg-[#09111E] border border-slate-700 pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div
            role="group"
            aria-label="Filter reports by origin"
            className="inline-flex items-center p-1 rounded-lg bg-[#09111E] border border-slate-800"
          >
            {(['All', 'Live', 'Simulated'] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setOriginFilter(filter)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  originFilter === filter
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Assessment Records Table */}
      <section className="rounded-xl bg-[#0F1B2E] border border-slate-800/90 overflow-hidden">
        {filteredRecords.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            No assessment records match your current search or origin filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/90 text-xs font-medium text-slate-400">
                  <th className="py-3 px-6">Record</th>
                  <th className="py-3 px-4">Origin</th>
                  <th className="py-3 px-4">Severity</th>
                  <th className="py-3 px-4">Coordinates</th>
                  <th className="py-3 px-4">Timestamp (UTC)</th>
                  <th className="py-3 px-6 text-right">Downloads & Brief</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-sm">
                {filteredRecords.map((record) => {
                  const hasCoords =
                    record.coordinates.latitude !== null &&
                    record.coordinates.longitude !== null;
                  return (
                    <tr key={record.id} className="hover:bg-slate-800/25">
                      <td className="py-3.5 px-6">
                        <div className="font-medium text-white">{record.title}</div>
                        <div className="text-xs font-mono text-slate-400 mt-0.5">
                          {record.id} · {record.damageAssessment.disasterType}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-300">
                        {record.isSimulated
                          ? 'Simulated Demo'
                          : 'User-uploaded image · Gemini analysis'}
                      </td>
                      <td className="py-3.5 px-4">
                        <SeverityIndicator
                          severity={record.damageAssessment.overallSeverity}
                          compact
                        />
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-slate-300">
                        {hasCoords
                          ? `${record.coordinates.latitude!.toFixed(4)}, ${record.coordinates.longitude!.toFixed(4)}`
                          : 'Unlocated'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-slate-400">
                        {record.createdAt.slice(0, 19).replace('T', ' ')}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectAssessment(record.id);
                              setPreviewRecord(record);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 whitespace-nowrap"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Brief</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              triggerDownload(
                                `${record.id}.csv`,
                                assessmentsToCsv([record]),
                                'text/csv;charset=utf-8'
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 whitespace-nowrap"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>CSV</span>
                          </button>
                          <button
                            type="button"
                            disabled={!hasCoords}
                            onClick={() =>
                              triggerDownload(
                                `${record.id}.geojson`,
                                JSON.stringify(assessmentsToGeoJson([record]), null, 2),
                                'application/geo+json;charset=utf-8'
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-xs text-slate-200 whitespace-nowrap"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>GeoJSON</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Brief Preview Modal */}
      {previewRecord && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Assessment brief for ${previewRecord.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80"
        >
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-xl bg-[#0F1B2E] border border-slate-700 p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-800">
              <div>
                <div className="text-xs font-mono text-orange-400">
                  {previewRecord.id} ·{' '}
                  {previewRecord.isSimulated
                    ? 'Simulated Demonstration'
                    : 'User-uploaded image · Gemini analysis'}
                </div>
                <h3 className="text-lg font-bold text-white mt-1">
                  {previewRecord.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewRecord(null)}
                aria-label="Close brief"
                className="p-1.5 rounded-md text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              {previewRecord.damageAssessment.summary}
            </p>

            <div className="grid grid-cols-2 gap-3 text-xs bg-[#09111E] border border-slate-800 rounded-lg p-4">
              <div>
                <span className="text-slate-400">Buildings:</span>{' '}
                <span className="text-white">
                  {previewRecord.damageAssessment.detections.buildings.observedCountOrRange}
                </span>
              </div>
              <div>
                <span className="text-slate-400">Vehicles:</span>{' '}
                <span className="text-white">
                  {previewRecord.damageAssessment.detections.vehicles.observedCountOrRange}
                </span>
              </div>
              <div>
                <span className="text-slate-400">People:</span>{' '}
                <span className="text-white">
                  {previewRecord.damageAssessment.detections.people.observedCountOrRange}
                </span>
              </div>
              <div>
                <span className="text-slate-400">Flooding:</span>{' '}
                <span className="text-white">
                  {previewRecord.damageAssessment.detections.floodAffectedAreas.detected
                    ? 'Detected'
                    : 'Not observed'}
                </span>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-white mb-2">
                Top Recommended Actions
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-5">
                {previewRecord.emergencyResponse.recommendedActions.map((act) => (
                  <li key={act.id}>
                    <span className="font-semibold text-white">{act.actionTitle}</span> (
                    {act.assignedUnit})
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    `${previewRecord.id}-full.json`,
                    JSON.stringify(previewRecord, null, 2),
                    'application/json;charset=utf-8'
                  )
                }
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white border border-slate-700"
              >
                Download Full JSON
              </button>
              <button
                type="button"
                onClick={() => setPreviewRecord(null)}
                className="px-3.5 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
