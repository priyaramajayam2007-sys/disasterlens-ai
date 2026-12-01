import L from 'leaflet';
import {
  AlertCircle,
  Building2,
  Compass,
  Crosshair,
  FlaskConical,
  Hospital,
  Layers,
  MapPin,
  Mountain,
  Navigation,
  Route,
  ScanSearch,
  School,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AssessmentRecord, SectionId, SeverityLevel } from '../types/disaster';
import {
  PILOT_BOUNDARY,
  type OsmBuildingFeature,
  type OsmFacilityFeature,
  type OsmGeoJsonCollection,
  type OsmRoadFeature,
} from '../utils/geoContext';
import { isValidHazardRadiusMeters, validateCoordinates } from '../utils/validation';
import { SeverityIndicator } from './SeverityBadge';

interface GeospatialMapViewProps {
  assessments: AssessmentRecord[];
  selectedAssessment: AssessmentRecord;
  onSelectAssessment: (id: string) => void;
  pickMode: boolean;
  onTogglePickMode: (next: boolean) => void;
  onConfirmPickedCoordinates: (lat: number, lon: number) => void;
  onNavigate: (section: SectionId) => void;
}

type PilotLayerKey =
  | 'pilotBoundary'
  | 'roads'
  | 'buildings'
  | 'hospitalsAndClinics'
  | 'schools'
  | 'elevation';

interface DemOverlayFeature {
  type: 'Feature';
  geometry: {
    type: 'Polygon';
    coordinates: [number, number][][];
  };
  properties: {
    elevationMeters: number;
    gridRow: number;
    gridCol: number;
  };
}

interface DemOverlayCollection {
  type: 'FeatureCollection';
  metadata?: {
    dataset?: string;
    horizontalCrs?: string;
    verticalCrs?: string;
    downloadDate?: string;
    attribution?: string;
    featureCount?: number;
  };
  features: DemOverlayFeature[];
}

interface LayerLoadMeta {
  status: 'idle' | 'loading' | 'loaded' | 'error';
  count: number | null;
  downloadDate: string | null;
  observationDate: string | null;
  attribution: string | null;
  error: string | null;
}

const INITIAL_LAYER_META: LayerLoadMeta = {
  status: 'idle',
  count: null,
  downloadDate: null,
  observationDate: null,
  attribution: null,
  error: null,
};

const SEVERITY_COLORS: Record<SeverityLevel, string> = {
  Critical: '#ef4444',
  High: '#f97316',
  Moderate: '#eab308',
  Low: '#22c55e',
};

function getElevationColor(meters: number): string {
  if (meters < 15) return '#0ea5e9'; // lower elevation (10.7m - <15m)
  if (meters < 20) return '#22d3ee'; // low-mid (15m - <20m)
  if (meters < 26) return '#eab308'; // mid (20m - <26m)
  return '#f97316'; // higher surface (>=26m)
}

function createMarkerIcon(severity: SeverityLevel, isSelected: boolean): L.DivIcon {
  const color = SEVERITY_COLORS[severity] ?? '#f97316';
  const size = isSelected ? 34 : 26;
  const ring = isSelected ? '#ffffff' : '#09111E';

  return L.divIcon({
    className: 'disasterlens-map-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
    html: `<svg width="${size}" height="${size}" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
      <circle cx="16" cy="16" r="13" fill="${color}" fill-opacity="0.25" stroke="${color}" stroke-width="2"/>
      <circle cx="16" cy="16" r="6.5" fill="${color}" stroke="${ring}" stroke-width="2.5"/>
    </svg>`,
  });
}

function createFacilityIcon(amenity: string): L.DivIcon {
  const isMedical = amenity === 'hospital' || amenity === 'clinic';
  const fill = isMedical ? '#f43f5e' : '#38bdf8';
  const label = amenity === 'hospital' ? 'H' : amenity === 'clinic' ? 'C' : 'S';

  return L.divIcon({
    className: 'disasterlens-facility-marker',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -11],
    html: `<svg width="22" height="22" viewBox="0 0 22 22" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="18" height="18" rx="4" fill="${fill}" stroke="#09111E" stroke-width="2"/>
      <text x="11" y="15" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700" font-family="system-ui, sans-serif">${label}</text>
    </svg>`,
  });
}

function createMarkerPopupElement(
  originText: string,
  severity: SeverityLevel,
  title: string,
  disasterType: string,
  lat: number,
  lon: number
): HTMLElement {
  const container = document.createElement('div');
  container.style.minWidth = '220px';
  container.style.lineHeight = '1.45';

  const metaEl = document.createElement('div');
  metaEl.style.fontSize = '11px';
  metaEl.style.color = '#fb923c';
  metaEl.style.fontWeight = '600';
  metaEl.textContent = `${originText} · ${severity}`;
  container.appendChild(metaEl);

  const titleEl = document.createElement('div');
  titleEl.style.fontSize = '13px';
  titleEl.style.fontWeight = '700';
  titleEl.style.marginTop = '3px';
  titleEl.style.color = '#ffffff';
  titleEl.textContent = title;
  container.appendChild(titleEl);

  const typeEl = document.createElement('div');
  typeEl.style.fontSize = '11px';
  typeEl.style.color = '#cbd5e1';
  typeEl.style.marginTop = '4px';
  typeEl.textContent = disasterType;
  container.appendChild(typeEl);

  const coordEl = document.createElement('div');
  coordEl.style.fontSize = '11px';
  coordEl.style.color = '#94a3b8';
  coordEl.style.marginTop = '4px';
  coordEl.style.fontFamily = 'monospace';
  coordEl.textContent = `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
  container.appendChild(coordEl);

  return container;
}

function createHazardCirclePopupElement(
  zoneLabel: string,
  hazardType: string,
  radiusMeters: number
): HTMLElement {
  const container = document.createElement('div');
  container.style.minWidth = '200px';
  container.style.lineHeight = '1.45';

  const tagEl = document.createElement('div');
  tagEl.style.fontSize = '11px';
  tagEl.style.color = '#fbbf24';
  tagEl.style.fontWeight = '600';
  tagEl.textContent = 'AI-estimated illustrative zone';
  container.appendChild(tagEl);

  const labelEl = document.createElement('div');
  labelEl.style.fontSize = '12px';
  labelEl.style.fontWeight = '700';
  labelEl.style.marginTop = '2px';
  labelEl.style.color = '#ffffff';
  labelEl.textContent = zoneLabel;
  container.appendChild(labelEl);

  const descEl = document.createElement('div');
  descEl.style.fontSize = '11px';
  descEl.style.color = '#cbd5e1';
  descEl.style.marginTop = '3px';
  descEl.textContent = `${hazardType} (~${Math.round(radiusMeters)}m illustrative radius)`;
  container.appendChild(descEl);

  return container;
}

function createDatasetFeaturePopupElement(
  datasetTag: string,
  title: string,
  details: string[],
  sourceNote: string
): HTMLElement {
  const container = document.createElement('div');
  container.style.minWidth = '210px';
  container.style.lineHeight = '1.45';

  const tagEl = document.createElement('div');
  tagEl.style.fontSize = '11px';
  tagEl.style.color = '#34d399';
  tagEl.style.fontWeight = '600';
  tagEl.textContent = datasetTag;
  container.appendChild(tagEl);

  const titleEl = document.createElement('div');
  titleEl.style.fontSize = '12px';
  titleEl.style.fontWeight = '700';
  titleEl.style.marginTop = '2px';
  titleEl.style.color = '#ffffff';
  titleEl.textContent = title;
  container.appendChild(titleEl);

  for (const line of details) {
    const lineEl = document.createElement('div');
    lineEl.style.fontSize = '11px';
    lineEl.style.color = '#cbd5e1';
    lineEl.style.marginTop = '2px';
    lineEl.textContent = line;
    container.appendChild(lineEl);
  }

  const srcEl = document.createElement('div');
  srcEl.style.fontSize = '10px';
  srcEl.style.color = '#94a3b8';
  srcEl.style.marginTop = '5px';
  srcEl.textContent = sourceNote;
  container.appendChild(srcEl);

  return container;
}

export function GeospatialMapView({
  assessments,
  selectedAssessment,
  onSelectAssessment,
  pickMode,
  onTogglePickMode,
  onConfirmPickedCoordinates,
  onNavigate,
}: GeospatialMapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const pickMarkerRef = useRef<L.Marker | null>(null);
  const canvasRendererRef = useRef<L.Canvas | null>(null);

  const pilotBoundaryLayerRef = useRef<L.LayerGroup | null>(null);
  const roadsLayerRef = useRef<L.LayerGroup | null>(null);
  const buildingsLayerRef = useRef<L.LayerGroup | null>(null);
  const hospitalsLayerRef = useRef<L.LayerGroup | null>(null);
  const schoolsLayerRef = useRef<L.LayerGroup | null>(null);
  const elevationLayerRef = useRef<L.LayerGroup | null>(null);

  // Cached parsed datasets so toggling layers off/on does not re-fetch
  const cachedRoadsRef = useRef<OsmGeoJsonCollection<OsmRoadFeature> | null>(null);
  const cachedBuildingsRef = useRef<OsmGeoJsonCollection<OsmBuildingFeature> | null>(null);
  const cachedFacilitiesRef = useRef<OsmGeoJsonCollection<OsmFacilityFeature> | null>(null);
  const cachedDemOverlayRef = useRef<DemOverlayCollection | null>(null);

  const [severityFilter, setSeverityFilter] = useState<'All' | SeverityLevel>('All');
  const [originFilter, setOriginFilter] = useState<'All' | 'Live' | 'Simulated'>('All');

  const [visibleLayers, setVisibleLayers] = useState<Record<PilotLayerKey, boolean>>({
    pilotBoundary: true,
    roads: false,
    buildings: false,
    hospitalsAndClinics: false,
    schools: false,
    elevation: false,
  });

  const [layerMeta, setLayerMeta] = useState<{
    roads: LayerLoadMeta;
    buildings: LayerLoadMeta;
    facilities: LayerLoadMeta;
    elevation: LayerLoadMeta;
  }>({
    roads: INITIAL_LAYER_META,
    buildings: INITIAL_LAYER_META,
    facilities: INITIAL_LAYER_META,
    elevation: INITIAL_LAYER_META,
  });

  const [manualLat, setManualLat] = useState<string>(
    selectedAssessment.coordinates.latitude !== null
      ? String(selectedAssessment.coordinates.latitude)
      : ''
  );
  const [manualLon, setManualLon] = useState<string>(
    selectedAssessment.coordinates.longitude !== null
      ? String(selectedAssessment.coordinates.longitude)
      : ''
  );
  const [jumpError, setJumpError] = useState<string | null>(null);
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lon: number } | null>(null);

  const geolocatedAssessments = useMemo(() => {
    return assessments.filter((item) => {
      if (item.coordinates.latitude === null || item.coordinates.longitude === null) {
        return false;
      }
      if (
        severityFilter !== 'All' &&
        item.damageAssessment.overallSeverity !== severityFilter
      ) {
        return false;
      }
      if (originFilter === 'Live' && item.isSimulated) return false;
      if (originFilter === 'Simulated' && !item.isSimulated) return false;
      return true;
    });
  }, [assessments, severityFilter, originFilter]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const initialLat = selectedAssessment.coordinates.latitude ?? 13.111;
    const initialLon = selectedAssessment.coordinates.longitude ?? 80.147;

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLon],
      zoom: selectedAssessment.coordinates.latitude !== null ? 13 : 2,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    canvasRendererRef.current = L.canvas({ padding: 0.5 });

    // Ordering: elevation under buildings/roads/facilities, and assessment markers on top
    elevationLayerRef.current = L.layerGroup().addTo(map);
    pilotBoundaryLayerRef.current = L.layerGroup().addTo(map);
    buildingsLayerRef.current = L.layerGroup().addTo(map);
    roadsLayerRef.current = L.layerGroup().addTo(map);
    hospitalsLayerRef.current = L.layerGroup().addTo(map);
    schoolsLayerRef.current = L.layerGroup().addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
      canvasRendererRef.current = null;
    };
  }, []);

  // Render fixed Ambattur–Avadi East Corridor Pilot Boundary box
  useEffect(() => {
    const group = pilotBoundaryLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!visibleLayers.pilotBoundary) return;

    const bounds: L.LatLngBoundsExpression = [
      [PILOT_BOUNDARY.south, PILOT_BOUNDARY.west],
      [PILOT_BOUNDARY.north, PILOT_BOUNDARY.east],
    ];
    const rect = L.rectangle(bounds, {
      color: '#38bdf8',
      weight: 2,
      dashArray: '6 4',
      fillColor: '#38bdf8',
      fillOpacity: 0.04,
      interactive: true,
    });
    rect.bindPopup(
      createDatasetFeaturePopupElement(
        'Verified Pilot Study Boundary',
        PILOT_BOUNDARY.name,
        [
          `Lat: ${PILOT_BOUNDARY.south} to ${PILOT_BOUNDARY.north} (${PILOT_BOUNDARY.crs})`,
          `Lon: ${PILOT_BOUNDARY.west} to ${PILOT_BOUNDARY.east} (${PILOT_BOUNDARY.crs})`,
        ],
        'Fixed Chennai flood study extent for cached OSM & Copernicus DEM layers.'
      )
    );
    rect.addTo(group);
  }, [visibleLayers.pilotBoundary]);

  // Lazy-load & render Roads layer
  useEffect(() => {
    const group = roadsLayerRef.current;
    const renderer = canvasRendererRef.current;
    if (!group || !renderer) return;
    group.clearLayers();
    if (!visibleLayers.roads) return;

    let cancelled = false;

    const renderRoads = (collection: OsmGeoJsonCollection<OsmRoadFeature>) => {
      if (cancelled) return;
      for (const feat of collection.features) {
        if (feat.geometry?.type !== 'LineString') continue;
        const latLngs = feat.geometry.coordinates.map(
          ([lon, lat]) => [lat, lon] as [number, number]
        );
        const line = L.polyline(latLngs, {
          renderer,
          color: '#38bdf8',
          weight: 2,
          opacity: 0.78,
        });
        line.bindPopup(
          createDatasetFeaturePopupElement(
            'Verified OSM Road Feature',
            feat.properties.name || `Unnamed ${feat.properties.highway || 'road'}`,
            [
              `OSM ID: ${feat.properties.osm_id} · Class: ${feat.properties.highway ?? 'unknown'}`,
              `Surface: ${feat.properties.surface ?? 'untagged'}`,
              'Note: Static OSM road geometry; does not show live flood closure.',
            ],
            `${collection.metadata?.attribution ?? '© OpenStreetMap contributors'} (ODbL) · Downloaded ${collection.metadata?.downloadDate ?? 'Unknown'}`
          )
        );
        line.addTo(group);
      }
    };

    if (cachedRoadsRef.current) {
      renderRoads(cachedRoadsRef.current);
      return;
    }

    setLayerMeta((prev) => ({
      ...prev,
      roads: { ...prev.roads, status: 'loading', error: null },
    }));

    fetch('/datasets/chennai/roads/roads.geojson')
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as OsmGeoJsonCollection<OsmRoadFeature>;
      })
      .then((data) => {
        if (cancelled) return;
        if (data?.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
          throw new Error('Malformed GeoJSON FeatureCollection');
        }
        cachedRoadsRef.current = data;
        setLayerMeta((prev) => ({
          ...prev,
          roads: {
            status: 'loaded',
            count: data.features.length,
            downloadDate: data.metadata?.downloadDate ?? null,
            observationDate: data.metadata?.osmBaseTimestamp ?? null,
            attribution: data.metadata?.attribution ?? '© OpenStreetMap contributors (ODbL)',
            error: null,
          },
        }));
        renderRoads(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setLayerMeta((prev) => ({
          ...prev,
          roads: {
            ...prev.roads,
            status: 'error',
            error: `Roads dataset unavailable (${err instanceof Error ? err.message : 'fetch error'}).`,
          },
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [visibleLayers.roads]);

  // Lazy-load & render Buildings layer via Canvas renderer for smooth performance on 5,028 polygons
  useEffect(() => {
    const group = buildingsLayerRef.current;
    const renderer = canvasRendererRef.current;
    if (!group || !renderer) return;
    group.clearLayers();
    if (!visibleLayers.buildings) return;

    let cancelled = false;

    const renderBuildings = (collection: OsmGeoJsonCollection<OsmBuildingFeature>) => {
      if (cancelled) return;
      for (const feat of collection.features) {
        if (feat.geometry?.type !== 'Polygon' || !feat.geometry.coordinates?.[0]) continue;
        const ring = feat.geometry.coordinates[0].map(
          ([lon, lat]) => [lat, lon] as [number, number]
        );
        const poly = L.polygon(ring, {
          renderer,
          color: '#94a3b8',
          weight: 1,
          opacity: 0.65,
          fillColor: '#64748b',
          fillOpacity: 0.25,
        });
        poly.bindPopup(
          createDatasetFeaturePopupElement(
            'Verified OSM Building Footprint',
            feat.properties.name || `Building (${feat.properties.building ?? 'yes'})`,
            [
              `OSM ID: ${feat.properties.osm_id} · Tag: ${feat.properties.building ?? 'yes'}`,
              `Levels: ${feat.properties.levels ?? 'untagged'}`,
              'Note: Static footprint only; structural height/damage not verified.',
            ],
            `${collection.metadata?.attribution ?? '© OpenStreetMap contributors'} (ODbL) · Downloaded ${collection.metadata?.downloadDate ?? 'Unknown'}`
          )
        );
        poly.addTo(group);
      }
    };

    if (cachedBuildingsRef.current) {
      renderBuildings(cachedBuildingsRef.current);
      return;
    }

    setLayerMeta((prev) => ({
      ...prev,
      buildings: { ...prev.buildings, status: 'loading', error: null },
    }));

    fetch('/datasets/chennai/buildings/buildings.geojson')
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as OsmGeoJsonCollection<OsmBuildingFeature>;
      })
      .then((data) => {
        if (cancelled) return;
        if (data?.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
          throw new Error('Malformed GeoJSON FeatureCollection');
        }
        cachedBuildingsRef.current = data;
        setLayerMeta((prev) => ({
          ...prev,
          buildings: {
            status: 'loaded',
            count: data.features.length,
            downloadDate: data.metadata?.downloadDate ?? null,
            observationDate: data.metadata?.osmBaseTimestamp ?? null,
            attribution: data.metadata?.attribution ?? '© OpenStreetMap contributors (ODbL)',
            error: null,
          },
        }));
        renderBuildings(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setLayerMeta((prev) => ({
          ...prev,
          buildings: {
            ...prev.buildings,
            status: 'error',
            error: `Buildings dataset unavailable (${err instanceof Error ? err.message : 'fetch error'}).`,
          },
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [visibleLayers.buildings]);

  // Lazy-load & render Hospitals/Clinics and Schools layers
  useEffect(() => {
    const hospitalsGroup = hospitalsLayerRef.current;
    const schoolsGroup = schoolsLayerRef.current;
    if (!hospitalsGroup || !schoolsGroup) return;

    hospitalsGroup.clearLayers();
    schoolsGroup.clearLayers();

    if (!visibleLayers.hospitalsAndClinics && !visibleLayers.schools) {
      return;
    }

    let cancelled = false;

    const renderFacilities = (collection: OsmGeoJsonCollection<OsmFacilityFeature>) => {
      if (cancelled) return;
      for (const feat of collection.features) {
        if (feat.geometry?.type !== 'Point') continue;
        const [lon, lat] = feat.geometry.coordinates;
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
        const amenity = feat.properties.amenity ?? 'unknown';

        const isMedical = amenity === 'hospital' || amenity === 'clinic';
        const isSchool = amenity === 'school';

        if (isMedical && !visibleLayers.hospitalsAndClinics) continue;
        if (isSchool && !visibleLayers.schools) continue;
        if (!isMedical && !isSchool) continue;

        const marker = L.marker([lat, lon], {
          icon: createFacilityIcon(amenity),
        });
        marker.bindPopup(
          createDatasetFeaturePopupElement(
            `Verified OSM ${amenity.charAt(0).toUpperCase() + amenity.slice(1)}`,
            feat.properties.name || `Unnamed ${amenity}`,
            [
              `OSM ID: ${feat.properties.osm_type ?? 'node'}/${feat.properties.osm_id} (${feat.properties.geometry_representation ?? 'point'})`,
              `Coords: ${lat.toFixed(5)}, ${lon.toFixed(5)}`,
              'Status: Mapped location only — emergency readiness not verified.',
            ],
            `${collection.metadata?.attribution ?? '© OpenStreetMap contributors'} (ODbL) · Downloaded ${collection.metadata?.downloadDate ?? 'Unknown'}`
          )
        );
        marker.addTo(isMedical ? hospitalsGroup : schoolsGroup);
      }
    };

    if (cachedFacilitiesRef.current) {
      renderFacilities(cachedFacilitiesRef.current);
      return;
    }

    setLayerMeta((prev) => ({
      ...prev,
      facilities: { ...prev.facilities, status: 'loading', error: null },
    }));

    fetch('/datasets/chennai/facilities/facilities.geojson')
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as OsmGeoJsonCollection<OsmFacilityFeature>;
      })
      .then((data) => {
        if (cancelled) return;
        if (data?.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
          throw new Error('Malformed GeoJSON FeatureCollection');
        }
        cachedFacilitiesRef.current = data;
        setLayerMeta((prev) => ({
          ...prev,
          facilities: {
            status: 'loaded',
            count: data.features.length,
            downloadDate: data.metadata?.downloadDate ?? null,
            observationDate: data.metadata?.osmBaseTimestamp ?? null,
            attribution: data.metadata?.attribution ?? '© OpenStreetMap contributors (ODbL)',
            error: null,
          },
        }));
        renderFacilities(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setLayerMeta((prev) => ({
          ...prev,
          facilities: {
            ...prev.facilities,
            status: 'error',
            error: `Facilities dataset unavailable (${err instanceof Error ? err.message : 'fetch error'}).`,
          },
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [visibleLayers.hospitalsAndClinics, visibleLayers.schools]);

  // Lazy-load & render Copernicus DEM GLO-30 (~90m display subsample) layer
  useEffect(() => {
    const group = elevationLayerRef.current;
    const renderer = canvasRendererRef.current;
    if (!group || !renderer) return;
    group.clearLayers();
    if (!visibleLayers.elevation) return;

    let cancelled = false;

    const renderDem = (collection: DemOverlayCollection) => {
      if (cancelled) return;
      for (const feat of collection.features) {
        if (feat.geometry?.type !== 'Polygon' || !feat.geometry.coordinates?.[0]) continue;
        const elev = feat.properties.elevationMeters;
        if (!Number.isFinite(elev)) continue;
        const ring = feat.geometry.coordinates[0].map(
          ([lon, lat]) => [lat, lon] as [number, number]
        );
        const color = getElevationColor(elev);
        const cell = L.polygon(ring, {
          renderer,
          stroke: false,
          fillColor: color,
          fillOpacity: 0.34,
        });
        cell.bindPopup(
          createDatasetFeaturePopupElement(
            'Copernicus DEM GLO-30 (~90m display cell)',
            `${elev.toFixed(2)} m (EPSG:3855 EGM2008)`,
            [
              'Source grid: ~30m Digital Surface Model (includes buildings/vegetation).',
              'Coarse terrain elevation context only; not street-level flood depth.',
            ],
            `${collection.metadata?.attribution ?? '© DLR / Airbus / ESA Copernicus'} · Downloaded ${collection.metadata?.downloadDate ?? 'Unknown'}`
          )
        );
        cell.addTo(group);
      }
    };

    if (cachedDemOverlayRef.current) {
      renderDem(cachedDemOverlayRef.current);
      return;
    }

    setLayerMeta((prev) => ({
      ...prev,
      elevation: { ...prev.elevation, status: 'loading', error: null },
    }));

    fetch('/datasets/chennai/elevation/dem_glo30_overlay.geojson')
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as DemOverlayCollection;
      })
      .then((data) => {
        if (cancelled) return;
        if (data?.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
          throw new Error('Malformed GeoJSON FeatureCollection');
        }
        cachedDemOverlayRef.current = data;
        setLayerMeta((prev) => ({
          ...prev,
          elevation: {
            status: 'loaded',
            count: data.features.length,
            downloadDate: data.metadata?.downloadDate ?? null,
            observationDate: '2011–2015 WorldDEM (GLO-30 COG)',
            attribution:
              data.metadata?.attribution ??
              '© DLR e.V. 2010-2014 & Airbus Defence and Space GmbH 2014-2018 (Copernicus / ESA)',
            error: null,
          },
        }));
        renderDem(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setLayerMeta((prev) => ({
          ...prev,
          elevation: {
            ...prev.elevation,
            status: 'error',
            error: `Copernicus DEM overlay unavailable (${err instanceof Error ? err.message : 'fetch error'}).`,
          },
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [visibleLayers.elevation]);

  // Handle pick mode clicks on Leaflet map
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (!pickMode) return;
      const lat = Number(e.latlng.lat.toFixed(6));
      const lon = Number(e.latlng.lng.toFixed(6));
      setPickedCoords({ lat, lon });
      setManualLat(String(lat));
      setManualLon(String(lon));

      if (pickMarkerRef.current) {
        pickMarkerRef.current.setLatLng([lat, lon]);
      } else {
        pickMarkerRef.current = L.marker([lat, lon], {
          icon: L.divIcon({
            className: 'disasterlens-pick-marker',
            iconSize: [28, 28],
            iconAnchor: [14, 14],
            html: `<svg width="28" height="28" viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
              <circle cx="14" cy="14" r="10" fill="#fb923c" fill-opacity="0.3" stroke="#fb923c" stroke-width="2"/>
              <circle cx="14" cy="14" r="4" fill="#ffffff"/>
            </svg>`,
          }),
        }).addTo(map);
      }
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [pickMode]);

  // Render assessment markers and AI-estimated illustrative hazard zones
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    for (const record of geolocatedAssessments) {
      const lat = record.coordinates.latitude;
      const lon = record.coordinates.longitude;
      if (
        lat === null ||
        lon === null ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        lat < -90 ||
        lat > 90 ||
        lon < -180 ||
        lon > 180
      ) {
        continue;
      }

      const isSelected = record.id === selectedAssessment.id;
      const severity = record.damageAssessment.overallSeverity;
      const color = SEVERITY_COLORS[severity] ?? '#f97316';

      for (const zone of record.spatialIntelligence.hazardZones) {
        if (isValidHazardRadiusMeters(zone.estimatedRadiusMeters)) {
          const circle = L.circle([lat, lon], {
            radius: zone.estimatedRadiusMeters,
            color: SEVERITY_COLORS[zone.exposureLevel] ?? color,
            weight: isSelected ? 2 : 1,
            opacity: isSelected ? 0.85 : 0.45,
            fillColor: SEVERITY_COLORS[zone.exposureLevel] ?? color,
            fillOpacity: isSelected ? 0.14 : 0.06,
          });
          circle.bindPopup(
            createHazardCirclePopupElement(
              zone.zoneLabel,
              zone.hazardType,
              zone.estimatedRadiusMeters
            )
          );
          circle.addTo(layerGroup);
        }
      }

      const marker = L.marker([lat, lon], {
        icon: createMarkerIcon(severity, isSelected),
      });

      const originText = record.isSimulated
        ? 'Simulated Demonstration'
        : 'User-uploaded image · Gemini analysis';

      marker.bindPopup(
        createMarkerPopupElement(
          originText,
          severity,
          record.title,
          record.damageAssessment.disasterType,
          lat,
          lon
        )
      );

      marker.on('click', () => {
        onSelectAssessment(record.id);
      });

      marker.addTo(layerGroup);
    }
  }, [geolocatedAssessments, selectedAssessment.id, onSelectAssessment]);

  // Pan map when selected assessment changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (
      selectedAssessment.coordinates.latitude !== null &&
      selectedAssessment.coordinates.longitude !== null
    ) {
      map.flyTo(
        [selectedAssessment.coordinates.latitude, selectedAssessment.coordinates.longitude],
        14,
        { duration: 0.6 }
      );
      setManualLat(String(selectedAssessment.coordinates.latitude));
      setManualLon(String(selectedAssessment.coordinates.longitude));
    }
  }, [selectedAssessment]);

  const handleJumpToCoordinates = (e: React.FormEvent) => {
    e.preventDefault();
    setJumpError(null);
    const check = validateCoordinates(manualLat, manualLon);
    if (!check.valid || !check.isProvided || check.latitude === null || check.longitude === null) {
      setJumpError(check.error || 'Enter both latitude and longitude to center the map.');
      return;
    }

    const map = mapInstanceRef.current;
    if (map) {
      map.flyTo([check.latitude, check.longitude], 14, { duration: 0.6 });
    }
    setPickedCoords({ lat: check.latitude, lon: check.longitude });
  };

  const handleFocusPilotCorridor = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.fitBounds(
      [
        [PILOT_BOUNDARY.south, PILOT_BOUNDARY.west],
        [PILOT_BOUNDARY.north, PILOT_BOUNDARY.east],
      ],
      { padding: [24, 24] }
    );
  };

  const toggleLayer = (key: PilotLayerKey) => {
    setVisibleLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const layerErrors = [
    layerMeta.roads.error,
    layerMeta.buildings.error,
    layerMeta.facilities.error,
    layerMeta.elevation.error,
  ].filter((e): e is string => Boolean(e));

  const verifiedGeo = selectedAssessment.spatialIntelligence.verifiedGeographicContext;

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <section className="rounded-xl bg-[#0F1B2E] border border-slate-800/90 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Filter by severity"
              className="inline-flex items-center p-1 rounded-lg bg-[#09111E] border border-slate-800"
            >
              {(['All', 'Critical', 'High', 'Moderate', 'Low'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSeverityFilter(lvl)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    severityFilter === lvl
                      ? 'bg-orange-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="Filter by data origin"
              className="inline-flex items-center p-1 rounded-lg bg-[#09111E] border border-slate-800"
            >
              {(['All', 'Live', 'Simulated'] as const).map((orig) => (
                <button
                  key={orig}
                  type="button"
                  onClick={() => setOriginFilter(orig)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    originFilter === orig
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {orig}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleFocusPilotCorridor}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#09111E] hover:bg-slate-800 border border-slate-700 text-sky-300 transition-colors whitespace-nowrap shrink-0"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Focus Chennai Pilot Corridor</span>
            </button>

            <button
              type="button"
              onClick={() => onTogglePickMode(!pickMode)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                pickMode
                  ? 'bg-orange-600 border-orange-500 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-100'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {pickMode ? 'Click Map to Pick Coordinate (Active)' : 'Pick Coordinates on Map'}
              </span>
            </button>
          </div>
        </div>

        {/* Chennai Pilot GIS Layer Controls */}
        <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Layers className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span>Verified Chennai Pilot Context Layers (Ambattur–Avadi East Corridor)</span>
            </div>
            <span className="text-[11px] text-slate-400">
              Cached OSM (ODbL) &amp; Copernicus DEM GLO-30 · Bhuvan &amp; Sentinel imagery not bundled
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={visibleLayers.pilotBoundary}
              onClick={() => toggleLayer('pilotBoundary')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                visibleLayers.pilotBoundary
                  ? 'bg-sky-950/70 border-sky-500/70 text-sky-200'
                  : 'bg-[#09111E] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pilot Boundary</span>
            </button>

            <button
              type="button"
              aria-pressed={visibleLayers.roads}
              onClick={() => toggleLayer('roads')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                visibleLayers.roads
                  ? 'bg-sky-950/70 border-sky-500/70 text-sky-200'
                  : 'bg-[#09111E] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Route className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Roads{layerMeta.roads.count !== null ? ` (${layerMeta.roads.count})` : ''}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={visibleLayers.buildings}
              onClick={() => toggleLayer('buildings')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                visibleLayers.buildings
                  ? 'bg-slate-800 border-slate-500 text-white'
                  : 'bg-[#09111E] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Buildings
                {layerMeta.buildings.count !== null ? ` (${layerMeta.buildings.count})` : ''}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={visibleLayers.hospitalsAndClinics}
              onClick={() => toggleLayer('hospitalsAndClinics')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                visibleLayers.hospitalsAndClinics
                  ? 'bg-rose-950/70 border-rose-500/70 text-rose-200'
                  : 'bg-[#09111E] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Hospital className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hospitals &amp; Clinics</span>
            </button>

            <button
              type="button"
              aria-pressed={visibleLayers.schools}
              onClick={() => toggleLayer('schools')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                visibleLayers.schools
                  ? 'bg-sky-950/70 border-sky-400/70 text-sky-200'
                  : 'bg-[#09111E] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <School className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Schools</span>
            </button>

            <button
              type="button"
              aria-pressed={visibleLayers.elevation}
              onClick={() => toggleLayer('elevation')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                visibleLayers.elevation
                  ? 'bg-teal-950/70 border-teal-500/70 text-teal-200'
                  : 'bg-[#09111E] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Mountain className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Elevation Context (30m DEM)</span>
            </button>
          </div>

          {layerErrors.length > 0 && (
            <div
              role="alert"
              className="rounded-lg bg-red-950/40 border border-red-900/60 px-3 py-2 text-xs text-red-300 space-y-1"
            >
              {layerErrors.map((err, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{err}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Manual Lat/Lon Jump & Apply */}
        <form
          onSubmit={handleJumpToCoordinates}
          className="flex flex-wrap items-end gap-3 pt-3 border-t border-slate-800/80"
        >
          <div className="w-44">
            <label htmlFor="map-lat" className="block text-[11px] text-slate-400 mb-1">
              Latitude
            </label>
            <input
              id="map-lat"
              type="text"
              inputMode="decimal"
              value={manualLat}
              onChange={(e) => setManualLat(e.target.value)}
              placeholder="e.g., 13.1110"
              className="w-full rounded-lg bg-[#09111E] border border-slate-700 px-3 py-1.5 text-xs font-mono tabular-nums text-white focus:border-orange-500 focus:outline-none"
            />
          </div>
          <div className="w-44">
            <label htmlFor="map-lon" className="block text-[11px] text-slate-400 mb-1">
              Longitude
            </label>
            <input
              id="map-lon"
              type="text"
              inputMode="decimal"
              value={manualLon}
              onChange={(e) => setManualLon(e.target.value)}
              placeholder="e.g., 80.1470"
              className="w-full rounded-lg bg-[#09111E] border border-slate-700 px-3 py-1.5 text-xs font-mono tabular-nums text-white focus:border-orange-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Center Map</span>
          </button>

          {pickedCoords && (
            <button
              type="button"
              onClick={() => onConfirmPickedCoordinates(pickedCoords.lat, pickedCoords.lon)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
            >
              <ScanSearch className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Use ({pickedCoords.lat.toFixed(4)}, {pickedCoords.lon.toFixed(4)}) for New Analysis
              </span>
            </button>
          )}
        </form>

        {jumpError && (
          <p className="text-xs text-red-400 flex items-center gap-1.5" role="alert">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{jumpError}</span>
          </p>
        )}
      </section>

      {/* Interactive Map + Selected Geospatial Detail Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-8 flex flex-col gap-4">
          <div className="rounded-xl overflow-hidden border border-slate-800/90 bg-[#0B1526] min-h-[460px] relative">
            <div
              ref={mapContainerRef}
              className="w-full h-[480px] xl:h-[540px]"
              aria-label="OpenStreetMap Disaster Intelligence Map"
            />
          </div>

          {/* Map Legend & Verified Dataset Attribution */}
          <section
            aria-label="Map Legend and Dataset Attribution"
            className="rounded-xl bg-[#0F1B2E] border border-slate-800/90 p-4 space-y-3 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-white">Map Layer Legend &amp; Data Provenance</h3>
              <span className="text-[11px] text-slate-400 font-mono">
                CRS: EPSG:4326 (Horizontal) · EPSG:3855 (DEM Vertical)
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-[11px] text-slate-300">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-orange-500 border border-white shrink-0" />
                <span>Assessment Marker</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full border-2 border-amber-400 bg-amber-400/20 shrink-0" />
                <span>AI-Estimated Zone</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-0.5 w-4 bg-sky-400 shrink-0" />
                <span>OSM Roads</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-xs bg-slate-500/60 border border-slate-400 shrink-0" />
                <span>OSM Buildings</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-xs bg-rose-500 text-[9px] font-bold text-white flex items-center justify-center shrink-0">
                  H
                </span>
                <span>Hospital / Clinic</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-xs bg-sky-400 text-[9px] font-bold text-white flex items-center justify-center shrink-0">
                  S
                </span>
                <span>OSM School</span>
              </div>
            </div>

            {visibleLayers.elevation && (
              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-800/80 text-[11px] text-slate-300">
                <span className="font-medium text-slate-200">
                  Copernicus DEM GLO-30 (~90m display subsample):
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#0ea5e9]" /> &lt;15m
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#22d3ee]" /> 15–20m
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#eab308]" /> 20–26m
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#f97316]" /> &ge;26m
                </span>
              </div>
            )}

            <div className="pt-2 border-t border-slate-800/80 text-[11px] text-slate-400 space-y-1">
              <div>
                <strong className="text-slate-300">Verified Sources:</strong> Map data &copy;
                OpenStreetMap contributors (ODbL, downloaded 2026-12-01) · Elevation: Copernicus DEM
                GLO-30 &copy; DLR / Airbus / ESA (downloaded 2026-12-01).
              </div>
              <div>
                <strong className="text-slate-300">Distinction Notice:</strong> Simulated
                demonstration scenarios are training anchors; AI-estimated zones are illustrative
                only. Bhuvan historical flood polygons and Sentinel-1/2 satellite rasters are not
                bundled as map layers.
              </div>
            </div>
          </section>
        </div>

        <aside className="xl:col-span-4 rounded-xl bg-[#0F1B2E] border border-slate-800/90 p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-800/90">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <MapPin className="h-3.5 w-3.5 text-orange-400" aria-hidden="true" />
                  <span>Geospatial Intelligence</span>
                  {selectedAssessment.isSimulated && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-amber-400">
                        <FlaskConical className="h-3 w-3" aria-hidden="true" />
                        Simulated
                      </span>
                    </>
                  )}
                </div>
                <h3 className="text-base font-semibold text-white mt-1">
                  {selectedAssessment.title}
                </h3>
              </div>
              <SeverityIndicator
                severity={selectedAssessment.damageAssessment.overallSeverity}
                compact
              />
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Coordinates</span>
                <span className="font-mono tabular-nums text-white">
                  {selectedAssessment.coordinates.latitude !== null &&
                  selectedAssessment.coordinates.longitude !== null
                    ? `${selectedAssessment.coordinates.latitude.toFixed(5)}, ${selectedAssessment.coordinates.longitude.toFixed(5)}`
                    : 'Unlocated'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Source</span>
                <span className="text-slate-200 font-medium">
                  {selectedAssessment.coordinates.source.replaceAll('_', ' ')}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Access / Egress (AI-Estimated)</span>
                <span className="text-orange-300 font-semibold">
                  {selectedAssessment.spatialIntelligence.accessAndEgressStatus}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed pt-2 border-t border-slate-800/80">
              {selectedAssessment.spatialIntelligence.coordinateAssessment}
            </p>

            {verifiedGeo && (
              <div className="rounded-lg bg-[#09111E] border border-emerald-900/50 p-3 space-y-1.5 text-xs">
                <div className="font-semibold text-emerald-400">
                  Verified Pilot Dataset Context ({verifiedGeo.coverageStatus})
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {verifiedGeo.summaryNote}
                </p>
                {verifiedGeo.coverageStatus === 'inside_pilot_boundary' && (
                  <div className="text-[11px] text-slate-400 font-mono tabular-nums space-y-0.5 pt-1">
                    <div>
                      OSM Roads &le;300m:{' '}
                      {verifiedGeo.calculatedGeographicMeasurements.totalRoadsWithinSearchRadius}
                      {verifiedGeo.calculatedGeographicMeasurements.nearestRoadDistanceMeters !== null
                        ? ` (nearest ${verifiedGeo.calculatedGeographicMeasurements.nearestRoadDistanceMeters}m)`
                        : ''}
                    </div>
                    <div>
                      OSM Facilities &le;1500m:{' '}
                      {
                        verifiedGeo.calculatedGeographicMeasurements
                          .totalFacilitiesWithinSearchRadius
                      }
                      {verifiedGeo.calculatedGeographicMeasurements
                        .nearestFacilityDistanceMeters !== null
                        ? ` (nearest ${verifiedGeo.calculatedGeographicMeasurements.nearestFacilityDistanceMeters}m)`
                        : ''}
                    </div>
                    {verifiedGeo.verifiedSourceData.elevationContext && (
                      <div>
                        DEM Elevation:{' '}
                        {verifiedGeo.verifiedSourceData.elevationContext.pointElevationMeters !==
                        null
                          ? `${verifiedGeo.verifiedSourceData.elevationContext.pointElevationMeters}m (EGM2008)`
                          : verifiedGeo.verifiedSourceData.elevationContext.status}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div>
              <h4 className="text-xs font-semibold text-white mb-1">
                AI-Estimated Illustrative Zones
              </h4>
              <p className="text-[11px] text-slate-400 mb-2">
                Approximate zones and exposure notes inferred by AI from imagery and coordinates;
                not verified against external GIS or field survey data.
              </p>
              <div className="space-y-2">
                {selectedAssessment.spatialIntelligence.hazardZones.map((zone, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg bg-[#09111E] border border-slate-800 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-100">{zone.zoneLabel}</span>
                      <span className="font-mono tabular-nums text-slate-400">
                        {isValidHazardRadiusMeters(zone.estimatedRadiusMeters)
                          ? `~${Math.round(zone.estimatedRadiusMeters)}m`
                          : 'Radius N/A'}
                      </span>
                    </div>
                    <div className="text-slate-400">{zone.hazardType}</div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-white mb-1.5">
                Access Corridor Notes (AI-Estimated)
              </h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                {selectedAssessment.spatialIntelligence.accessCorridorNotes}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800/90 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="w-full py-2 px-3 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white transition-colors"
            >
              View Emergency Response Plan
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
