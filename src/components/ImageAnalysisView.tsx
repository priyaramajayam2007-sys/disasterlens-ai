import {
  AlertCircle,
  Building2,
  Car,
  CheckCircle2,
  Crosshair,
  FlaskConical,
  Loader2,
  MapPin,
  RotateCcw,
  Upload,
  Users,
  Waves,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SIMULATED_SCENARIOS } from '../data/simulatedScenarios';
import type {
  AgentStepTrace,
  AssessmentRecord,
  CoordinateSource,
  SectionId,
} from '../types/disaster';
import {
  validateCoordinates,
  validateImageFileMeta,
  validateImageMagicBytes,
} from '../utils/validation';
import { SeverityIndicator } from './SeverityBadge';

interface ImageAnalysisViewProps {
  selectedAssessment: AssessmentRecord;
  onAssessmentCreated: (record: AssessmentRecord) => void;
  onSelectAssessment: (id: string) => void;
  onNavigate: (section: SectionId) => void;
  pendingMapCoordinates: { latitude: number; longitude: number } | null;
  onConsumePendingMapCoordinates: () => void;
  onStartPickOnMap: () => void;
}

type PipelineStageState = 'idle' | 'running' | 'completed' | 'error';

export function ImageAnalysisView({
  selectedAssessment,
  onAssessmentCreated,
  onSelectAssessment,
  onNavigate,
  pendingMapCoordinates,
  onConsumePendingMapCoordinates,
  onStartPickOnMap,
}: ImageAnalysisViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [imageBase64, setImageBase64] = useState<string>('');
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string>('');
  const [imageName, setImageName] = useState<string>('');
  const [mimeType, setMimeType] = useState<'image/jpeg' | 'image/png'>('image/jpeg');
  const [title, setTitle] = useState<string>('');
  const [contextNotes, setContextNotes] = useState<string>('');
  const [latInput, setLatInput] = useState<string>('');
  const [lonInput, setLonInput] = useState<string>('');
  const [coordSource, setCoordSource] = useState<CoordinateSource>('user_supplied');

  const [dragActive, setDragActive] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [agentStatuses, setAgentStatuses] = useState<
    Record<1 | 2 | 3, PipelineStageState>
  >({
    1: 'idle',
    2: 'idle',
    3: 'idle',
  });
  const [liveTraces, setLiveTraces] = useState<AgentStepTrace[]>([]);

  useEffect(() => {
    if (pendingMapCoordinates) {
      setLatInput(String(pendingMapCoordinates.latitude));
      setLonInput(String(pendingMapCoordinates.longitude));
      setCoordSource('map_selected');
      onConsumePendingMapCoordinates();
    }
  }, [pendingMapCoordinates, onConsumePendingMapCoordinates]);

  const handleFileSelected = async (file: File) => {
    setFormError(null);
    const metaCheck = validateImageFileMeta(file.type, file.size);
    if (!metaCheck.valid) {
      setFormError(metaCheck.error || 'Unsupported file.');
      return;
    }

    try {
      const arrayBuffer = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      const validMime = file.type as 'image/jpeg' | 'image/png';
      const magicCheck = validateImageMagicBytes(bytes, validMime);
      if (!magicCheck.valid) {
        setFormError(magicCheck.error || 'Invalid image content.');
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const base64Part = result.split(',')[1] || '';
        setImageBase64(base64Part);
        setImagePreviewUrl(result);
        setImageName(file.name);
        setMimeType(validMime);
        if (!title) {
          setTitle(file.name.replace(/\.(jpg|jpeg|png)$/i, ''));
        }
      };
      reader.onerror = () => {
        setFormError('Could not read the selected image file.');
      };
      reader.readAsDataURL(file);
    } catch {
      setFormError('Failed to process the selected image.');
    }
  };

  const handleLoadSampleForLiveRun = async (sampleId: string) => {
    setFormError(null);
    const scenario = SIMULATED_SCENARIOS.find((s) => s.id === sampleId);
    if (!scenario) return;

    try {
      const resp = await fetch(scenario.imageUrl);
      if (!resp.ok) {
        throw new Error('Could not load sample image asset.');
      }
      const blob = await resp.blob();
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const base64Part = result.split(',')[1] || '';
        setImageBase64(base64Part);
        setImagePreviewUrl(result);
        setImageName(scenario.imageName);
        setMimeType(scenario.imageMimeType);
        setTitle(`Live Analysis — ${scenario.title.replace(' (Simulated)', '')}`);
        setContextNotes(scenario.contextNotes);
        if (scenario.coordinates.latitude !== null && scenario.coordinates.longitude !== null) {
          setLatInput(String(scenario.coordinates.latitude));
          setLonInput(String(scenario.coordinates.longitude));
          setCoordSource('simulated_demo');
        }
      };
      reader.readAsDataURL(blob);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to load sample image.');
    }
  };

  const resetForm = () => {
    setImageBase64('');
    setImagePreviewUrl('');
    setImageName('');
    setTitle('');
    setContextNotes('');
    setLatInput('');
    setLonInput('');
    setCoordSource('user_supplied');
    setFormError(null);
    setAgentStatuses({ 1: 'idle', 2: 'idle', 3: 'idle' });
    setLiveTraces([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRunAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!imageBase64) {
      setFormError('Please upload a JPG or PNG disaster image first.');
      return;
    }

    const coordCheck = validateCoordinates(latInput, lonInput);
    if (!coordCheck.valid) {
      setFormError(coordCheck.error || 'Invalid coordinates.');
      return;
    }

    setIsAnalyzing(true);
    setAgentStatuses({ 1: 'running', 2: 'idle', 3: 'idle' });
    setLiveTraces([]);

    try {
      const response = await fetch('/api/analyze-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType,
          imageName,
          title,
          contextNotes,
          latitude: coordCheck.isProvided ? coordCheck.latitude : null,
          longitude: coordCheck.isProvided ? coordCheck.longitude : null,
          coordinateSource: coordCheck.isProvided ? coordSource : 'unlocated',
        }),
      });

      if (!response.ok || !response.body) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(
          (errJson as { error?: string }).error ||
            `Server returned status ${response.status}`
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let completedRecord: AssessmentRecord | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() || '';

        for (const chunk of chunks) {
          const lines = chunk.split('\n');
          let eventType = 'message';
          let dataLine = '';
          for (const line of lines) {
            if (line.startsWith('event:')) {
              eventType = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataLine += line.slice(5).trim();
            }
          }
          if (!dataLine) continue;
          const payload = JSON.parse(dataLine);

          if (eventType === 'progress') {
            if (payload.stage === 'agent_1_started') {
              setAgentStatuses({ 1: 'running', 2: 'idle', 3: 'idle' });
            } else if (payload.stage === 'agent_1_completed') {
              setAgentStatuses({ 1: 'completed', 2: 'running', 3: 'idle' });
              if (payload.trace) setLiveTraces((prev) => [...prev, payload.trace]);
            } else if (payload.stage === 'agent_2_completed') {
              setAgentStatuses({ 1: 'completed', 2: 'completed', 3: 'running' });
              if (payload.trace) setLiveTraces((prev) => [...prev, payload.trace]);
            } else if (payload.stage === 'agent_3_completed') {
              setAgentStatuses({ 1: 'completed', 2: 'completed', 3: 'completed' });
              if (payload.trace) setLiveTraces((prev) => [...prev, payload.trace]);
            }
          } else if (eventType === 'pipeline_error') {
            throw new Error(payload.error || 'Agent execution failed.');
          } else if (eventType === 'complete') {
            completedRecord = payload.record as AssessmentRecord;
          }
        }
      }

      if (!completedRecord) {
        throw new Error('Analysis stream ended without returning an assessment record.');
      }

      onAssessmentCreated(completedRecord);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to complete multi-agent analysis.'
      );
      setAgentStatuses((prev) => ({
        1: prev[1] === 'running' ? 'error' : prev[1],
        2: prev[2] === 'running' ? 'error' : prev[2],
        3: prev[3] === 'running' ? 'error' : prev[3],
      }));
    } finally {
      setIsAnalyzing(false);
    }
  };

  const coordPreview = validateCoordinates(latInput, lonInput);
  const displayedAssessment = selectedAssessment;

  return (
    <div className="space-y-8">
      {/* Upload + Coordinate Form */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleRunAnalysis}
          className="xl:col-span-6 rounded-xl bg-[#0F1B2E] border border-slate-800/90 p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Upload Disaster Imagery
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Accepts JPG and PNG images up to 10 MB. Runs sequentially through Damage, Spatial, and Emergency Response Gemini agents.
              </p>
            </div>
            {imagePreviewUrl && (
              <button
                type="button"
                onClick={resetForm}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white px-2.5 py-1.5 rounded-md border border-slate-700 hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFileSelected(file);
            }}
            className={`rounded-xl border border-dashed p-5 transition-colors ${
              dragActive
                ? 'border-orange-500 bg-orange-500/10'
                : 'border-slate-700 bg-[#09111E]/70 hover:border-slate-600'
            }`}
          >
            <input
              ref={fileInputRef}
              id="disaster-image-upload"
              type="file"
              accept="image/jpeg,image/png,.jpg,.jpeg,.png"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileSelected(file);
              }}
              className="sr-only"
            />

            {imagePreviewUrl ? (
              <div className="space-y-3">
                <div className="relative rounded-lg overflow-hidden border border-slate-800 max-h-64 bg-slate-950">
                  <img
                    src={imagePreviewUrl}
                    alt={imageName || 'Uploaded disaster preview'}
                    referrerPolicy="no-referrer"
                    className="w-full h-56 object-cover"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                  <span className="font-mono truncate max-w-[260px]">{imageName}</span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isAnalyzing}
                    className="text-orange-400 hover:text-orange-300 font-medium whitespace-nowrap"
                  >
                    Replace image
                  </button>
                </div>
              </div>
            ) : (
              <label
                htmlFor="disaster-image-upload"
                className="flex flex-col items-center justify-center py-6 text-center cursor-pointer"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-800 text-orange-400 mb-3">
                  <Upload className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="text-sm font-semibold text-white">
                  Choose a JPG or PNG file, or drag and drop
                </span>
                <span className="text-xs text-slate-400 mt-1">
                  Aerial, drone, satellite, or street-level disaster photography (max 10 MB)
                </span>
              </label>
            )}
          </div>

          {/* Sample Demonstration Loader */}
          <div className="pt-1">
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-2">
              <FlaskConical className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span>Or load a Simulated Demonstration photo to test live Gemini analysis:</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SIMULATED_SCENARIOS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => void handleLoadSampleForLiveRun(sample.id)}
                  className="px-3 py-2 rounded-lg text-left text-xs bg-slate-800/70 hover:bg-slate-800 border border-slate-700/80 text-slate-200 transition-colors focus-visible:outline-2 focus-visible:outline-orange-400"
                >
                  <div className="font-medium truncate">
                    {sample.damageAssessment.disasterType}
                  </div>
                  <div className="text-[11px] text-amber-400 mt-0.5">
                    Simulated Sample
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Title & Notes */}
          <div className="space-y-4 pt-2 border-t border-slate-800/90">
            <div>
              <label htmlFor="assessment-title" className="block text-xs font-medium text-slate-300 mb-1.5">
                Assessment Title (optional)
              </label>
              <input
                id="assessment-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={isAnalyzing}
                placeholder="e.g., Sector 4 River Embankment Overflow"
                className="w-full rounded-lg bg-[#09111E] border border-slate-700 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="context-notes" className="block text-xs font-medium text-slate-300 mb-1.5">
                Field Context Notes (optional)
              </label>
              <textarea
                id="context-notes"
                rows={2}
                value={contextNotes}
                onChange={(e) => setContextNotes(e.target.value)}
                disabled={isAnalyzing}
                placeholder="e.g., Post-storm drone pass, daylight visibility, power outage reported nearby"
                className="w-full rounded-lg bg-[#09111E] border border-slate-700 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Coordinates */}
          <div className="space-y-3 pt-2 border-t border-slate-800/90">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-300">
                Incident Coordinates (optional — never fabricated if omitted)
              </span>
              <button
                type="button"
                onClick={onStartPickOnMap}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-orange-400 hover:text-orange-300 whitespace-nowrap"
              >
                <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pick on Leaflet Map</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="lat-input" className="block text-[11px] text-slate-400 mb-1">
                  Latitude (-90 to 90)
                </label>
                <input
                  id="lat-input"
                  type="text"
                  inputMode="decimal"
                  value={latInput}
                  onChange={(e) => {
                    setLatInput(e.target.value);
                    setCoordSource('user_supplied');
                  }}
                  disabled={isAnalyzing}
                  placeholder="e.g., 13.0475"
                  className="w-full rounded-lg bg-[#09111E] border border-slate-700 px-3 py-2 text-sm font-mono tabular-nums text-white placeholder:text-slate-600 focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="lon-input" className="block text-[11px] text-slate-400 mb-1">
                  Longitude (-180 to 180)
                </label>
                <input
                  id="lon-input"
                  type="text"
                  inputMode="decimal"
                  value={lonInput}
                  onChange={(e) => {
                    setLonInput(e.target.value);
                    setCoordSource('user_supplied');
                  }}
                  disabled={isAnalyzing}
                  placeholder="e.g., 80.2337"
                  className="w-full rounded-lg bg-[#09111E] border border-slate-700 px-3 py-2 text-sm font-mono tabular-nums text-white placeholder:text-slate-600 focus:border-orange-500 focus:outline-none"
                />
              </div>
            </div>

            {!coordPreview.valid && coordPreview.error && (
              <p className="text-xs text-red-400" role="alert">
                {coordPreview.error}
              </p>
            )}
          </div>

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg bg-red-950/60 border border-red-700/70 p-3.5 text-xs text-red-200"
            >
              <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {/* Live Agent Progress Banner */}
          {(isAnalyzing || liveTraces.length > 0) && (
            <div
              aria-live="polite"
              className="rounded-lg bg-[#09111E] border border-slate-800 p-4 space-y-2.5"
            >
              <div className="text-xs font-semibold text-slate-200">
                Multi-Agent Pipeline Execution
              </div>
              {[
                { step: 1 as const, label: 'Agent 1 · Damage Assessment Agent' },
                { step: 2 as const, label: 'Agent 2 · Spatial Intelligence Agent' },
                { step: 3 as const, label: 'Agent 3 · Emergency Response Agent' },
              ].map(({ step, label }) => {
                const st = agentStatuses[step];
                const trace = liveTraces.find((t) => t.stepNumber === step);
                return (
                  <div
                    key={step}
                    className="flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2 text-slate-300">
                      {st === 'running' && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-orange-400" aria-hidden="true" />
                      )}
                      {st === 'completed' && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      )}
                      {st === 'error' && (
                        <AlertCircle className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                      )}
                      {st === 'idle' && (
                        <span className="h-3.5 w-3.5 inline-block rounded-full border border-slate-600" />
                      )}
                      <span className={st === 'running' ? 'text-white font-medium' : ''}>
                        {label}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-slate-400">
                      {trace ? `${(trace.durationMs / 1000).toFixed(1)}s` : st === 'running' ? 'Processing…' : 'Queued'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <button
            type="submit"
            disabled={isAnalyzing || !imageBase64 || !coordPreview.valid}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-orange-400"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Executing 3-Agent Analysis…</span>
              </>
            ) : (
              <span>Run 3-Agent Gemini Analysis</span>
            )}
          </button>
        </form>

        {/* Active Assessment Visual Detection Breakdown */}
        <div className="xl:col-span-6 rounded-xl bg-[#0F1B2E] border border-slate-800/90 p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-800/90">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>Selected Assessment Visual Findings</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{displayedAssessment.id}</span>
                {displayedAssessment.isSimulated && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-400 font-medium">Simulated</span>
                  </>
                )}
              </div>
              <h3 className="text-lg font-semibold text-white mt-1">
                {displayedAssessment.title}
              </h3>
            </div>
            <SeverityIndicator
              severity={displayedAssessment.damageAssessment.overallSeverity}
            />
          </div>

          <div className="relative rounded-lg overflow-hidden border border-slate-800 bg-slate-950">
            <img
              src={displayedAssessment.imageUrl}
              alt={displayedAssessment.title}
              referrerPolicy="no-referrer"
              className="w-full h-56 object-cover"
            />
          </div>

          {/* 4 Detection Categories */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-lg bg-[#09111E] border border-slate-800 p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <Building2 className="h-4 w-4 text-orange-400" aria-hidden="true" />
                  Buildings
                </span>
                <span className="text-slate-400">
                  Confidence: {displayedAssessment.damageAssessment.detections.buildings.visibilityConfidence}
                </span>
              </div>
              <div className="text-xs font-medium text-slate-200">
                {displayedAssessment.damageAssessment.detections.buildings.observedCountOrRange}
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {displayedAssessment.damageAssessment.detections.buildings.conditionSummary}
              </p>
            </div>

            <div className="rounded-lg bg-[#09111E] border border-slate-800 p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <Car className="h-4 w-4 text-orange-400" aria-hidden="true" />
                  Vehicles
                </span>
                <span className="text-slate-400">
                  Confidence: {displayedAssessment.damageAssessment.detections.vehicles.visibilityConfidence}
                </span>
              </div>
              <div className="text-xs font-medium text-slate-200">
                {displayedAssessment.damageAssessment.detections.vehicles.observedCountOrRange}
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {displayedAssessment.damageAssessment.detections.vehicles.conditionSummary}
              </p>
            </div>

            <div className="rounded-lg bg-[#09111E] border border-slate-800 p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <Users className="h-4 w-4 text-orange-400" aria-hidden="true" />
                  People
                </span>
                <span className="text-slate-400">
                  Confidence: {displayedAssessment.damageAssessment.detections.people.visibilityConfidence}
                </span>
              </div>
              <div className="text-xs font-medium text-slate-200">
                {displayedAssessment.damageAssessment.detections.people.observedCountOrRange}
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {displayedAssessment.damageAssessment.detections.people.conditionSummary}
              </p>
            </div>

            <div className="rounded-lg bg-[#09111E] border border-slate-800 p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <Waves className="h-4 w-4 text-orange-400" aria-hidden="true" />
                  Flood-Affected Areas
                </span>
                <span className="text-slate-400">
                  Confidence: {displayedAssessment.damageAssessment.detections.floodAffectedAreas.visibilityConfidence}
                </span>
              </div>
              <div className="text-xs font-medium text-slate-200">
                {displayedAssessment.damageAssessment.detections.floodAffectedAreas.estimatedExtent}
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {displayedAssessment.damageAssessment.detections.floodAffectedAreas.waterCondition}
              </p>
            </div>
          </div>

          {/* Damage Indicators & Explicit Uncertainty */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800/90">
            <div>
              <h4 className="text-xs font-semibold text-white mb-2">
                Visible Damage Indicators
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                {displayedAssessment.damageAssessment.visibleDamageIndicators.map(
                  (item, idx) => (
                    <li key={idx}>{item}</li>
                  )
                )}
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-amber-300 mb-2">
                Observational Uncertainty & Limitations
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                {displayedAssessment.damageAssessment.uncertaintyAndLimitations.map(
                  (item, idx) => (
                    <li key={idx}>{item}</li>
                  )
                )}
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800/90">
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>
                {displayedAssessment.coordinates.latitude !== null &&
                displayedAssessment.coordinates.longitude !== null
                  ? `${displayedAssessment.coordinates.latitude}, ${displayedAssessment.coordinates.longitude}`
                  : 'No coordinates assigned'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onSelectAssessment(displayedAssessment.id);
                  onNavigate('workflow');
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white border border-slate-700 whitespace-nowrap"
              >
                Inspect Agent JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectAssessment(displayedAssessment.id);
                  onNavigate('planner');
                }}
                className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white whitespace-nowrap"
              >
                Open Response Plan
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
