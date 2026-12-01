import { Menu, Plus } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { AgentWorkflowView } from './components/AgentWorkflowView';
import { GeospatialMapView } from './components/GeospatialMapView';
import { ImageAnalysisView } from './components/ImageAnalysisView';
import { OverviewDashboard } from './components/OverviewDashboard';
import { ReportsExportView } from './components/ReportsExportView';
import { ResponsePlannerView } from './components/ResponsePlannerView';
import { SidebarNav } from './components/SidebarNav';
import { SIMULATED_SCENARIOS } from './data/simulatedScenarios';
import type { ActionStatus, AssessmentRecord, SectionId } from './types/disaster';

const SECTION_TITLES: Record<SectionId, string> = {
  overview: 'Overview Dashboard',
  analysis: 'Disaster Image Analysis',
  workflow: 'AI Agent Workflow',
  map: 'Geospatial Intelligence Map',
  planner: 'Emergency Response Planner',
  reports: 'Assessment Reports & Downloads',
};

export default function App() {
  const [activeSection, setActiveSection] = useState<SectionId>('overview');
  const [assessments, setAssessments] = useState<AssessmentRecord[]>(SIMULATED_SCENARIOS);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>(
    SIMULATED_SCENARIOS[0].id
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [mapPickMode, setMapPickMode] = useState(false);
  const [pendingMapCoordinates, setPendingMapCoordinates] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  const selectedAssessment = useMemo(() => {
    return (
      assessments.find((a) => a.id === selectedAssessmentId) ?? assessments[0]
    );
  }, [assessments, selectedAssessmentId]);

  const handleAssessmentCreated = useCallback((record: AssessmentRecord) => {
    setAssessments((prev) => [record, ...prev]);
    setSelectedAssessmentId(record.id);
  }, []);

  const handleUpdateActionStatus = useCallback(
    (assessmentId: string, actionId: string, status: ActionStatus) => {
      setAssessments((prev) =>
        prev.map((item) => {
          if (item.id !== assessmentId) return item;
          return {
            ...item,
            actionStatuses: {
              ...item.actionStatuses,
              [actionId]: status,
            },
          };
        })
      );
    },
    []
  );

  const handleStartPickOnMap = useCallback(() => {
    setMapPickMode(true);
    setActiveSection('map');
  }, []);

  const handleConfirmPickedCoordinates = useCallback((lat: number, lon: number) => {
    setPendingMapCoordinates({ latitude: lat, longitude: lon });
    setMapPickMode(false);
    setActiveSection('analysis');
  }, []);

  const handleConsumePendingMapCoordinates = useCallback(() => {
    setPendingMapCoordinates(null);
  }, []);

  return (
    <div className="min-h-screen bg-[#09111E] text-slate-100 flex">
      <SidebarNav
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        assessments={assessments}
        selectedAssessmentId={selectedAssessment.id}
        onSelectAssessment={setSelectedAssessmentId}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#09111E]/95 backdrop-blur border-b border-slate-800/90 px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-orange-400"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap">
                DisasterLens AI
              </span>
              <span className="hidden sm:inline text-slate-600" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-white truncate">
                {SECTION_TITLES[activeSection]}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveSection('analysis')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-orange-400"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Analysis</span>
          </button>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1440px] w-full mx-auto">
          {activeSection === 'overview' && (
            <OverviewDashboard
              assessments={assessments}
              selectedAssessment={selectedAssessment}
              onSelectAssessment={setSelectedAssessmentId}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'analysis' && (
            <ImageAnalysisView
              selectedAssessment={selectedAssessment}
              onAssessmentCreated={handleAssessmentCreated}
              onSelectAssessment={setSelectedAssessmentId}
              onNavigate={setActiveSection}
              pendingMapCoordinates={pendingMapCoordinates}
              onConsumePendingMapCoordinates={handleConsumePendingMapCoordinates}
              onStartPickOnMap={handleStartPickOnMap}
            />
          )}

          {activeSection === 'workflow' && (
            <AgentWorkflowView
              assessment={selectedAssessment}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'map' && (
            <GeospatialMapView
              assessments={assessments}
              selectedAssessment={selectedAssessment}
              onSelectAssessment={setSelectedAssessmentId}
              pickMode={mapPickMode}
              onTogglePickMode={setMapPickMode}
              onConfirmPickedCoordinates={handleConfirmPickedCoordinates}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'planner' && (
            <ResponsePlannerView
              assessment={selectedAssessment}
              onUpdateActionStatus={handleUpdateActionStatus}
            />
          )}

          {activeSection === 'reports' && (
            <ReportsExportView
              assessments={assessments}
              onSelectAssessment={setSelectedAssessmentId}
            />
          )}
        </main>
      </div>
    </div>
  );
}
