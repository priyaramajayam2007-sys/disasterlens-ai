import {
  Activity,
  ClipboardList,
  FileDown,
  FlaskConical,
  GitBranch,
  LayoutDashboard,
  MapPin,
  Radar,
  ScanSearch,
  X,
} from 'lucide-react';
import type { AssessmentRecord, SectionId } from '../types/disaster';

interface SidebarNavProps {
  activeSection: SectionId;
  onSelectSection: (section: SectionId) => void;
  assessments: AssessmentRecord[];
  selectedAssessmentId: string;
  onSelectAssessment: (id: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: SectionId; label: string; Icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview Dashboard', Icon: LayoutDashboard },
  { id: 'analysis', label: 'Disaster Image Analysis', Icon: ScanSearch },
  { id: 'workflow', label: 'AI Agent Workflow', Icon: GitBranch },
  { id: 'map', label: 'Geospatial Intelligence Map', Icon: MapPin },
  { id: 'planner', label: 'Emergency Response Planner', Icon: ClipboardList },
  { id: 'reports', label: 'Assessment Reports', Icon: FileDown },
];

export function SidebarNav({
  activeSection,
  onSelectSection,
  assessments,
  selectedAssessmentId,
  onSelectAssessment,
  mobileOpen,
  onCloseMobile,
}: SidebarNavProps) {
  const navContent = (
    <div className="flex h-full flex-col bg-[#0B1526] border-r border-slate-800/90 text-slate-200">
      <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800/90">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-600 text-white shrink-0">
            <Radar className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <span className="text-base font-bold tracking-tight text-white whitespace-nowrap truncate">
            DisasterLens AI
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-orange-500"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Command Center Sections" className="px-3 py-4 space-y-1">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onSelectSection(id);
                onCloseMobile();
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left focus-visible:outline-2 focus-visible:outline-orange-500 ${
                isActive
                  ? 'bg-orange-600/15 text-orange-400 border border-orange-500/30'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white border border-transparent'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="mt-2 px-4 pt-4 pb-3 border-t border-slate-800/90 flex-1 overflow-y-auto">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold text-slate-400 tracking-wide">
            Active Assessments ({assessments.length})
          </h2>
        </div>
        <ul className="space-y-1.5" aria-label="Assessment records">
          {assessments.map((item) => {
            const isSelected = item.id === selectedAssessmentId;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelectAssessment(item.id);
                    onCloseMobile();
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-orange-500 ${
                    isSelected
                      ? 'bg-slate-800/90 border-slate-600 text-white'
                      : 'bg-transparent border-slate-800/70 text-slate-300 hover:bg-slate-800/40 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-semibold truncate text-slate-100">
                    {item.title}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                    {item.isSimulated ? (
                      <span className="inline-flex items-center gap-1 text-amber-400">
                        <FlaskConical className="h-3 w-3" aria-hidden="true" />
                        Simulated
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <Activity className="h-3 w-3" aria-hidden="true" />
                        Live AI
                      </span>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{item.damageAssessment.overallSeverity}</span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="px-4 py-3 border-t border-slate-800/90 text-xs text-slate-400">
        PromptWars × TechSpark
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[264px] shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation drawer"
        >
          <div
            className="fixed inset-0 bg-slate-950/75"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[280px] max-w-[85vw] h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
