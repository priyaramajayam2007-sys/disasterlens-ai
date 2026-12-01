import { describe, expect, it } from 'vitest';
import { SIMULATED_SCENARIOS } from '../src/data/simulatedScenarios';
import {
  assessmentsToCsv,
  assessmentsToGeoJson,
  sanitizeCsvCell,
} from '../src/utils/exporters';
import {
  decodeStrictBase64,
  isValidHazardRadiusMeters,
  validateCoordinates,
  validateImageFileMeta,
  validateImageMagicBytes,
} from '../src/utils/validation';

describe('Coordinate Validation', () => {
  it('accepts omitted coordinates as unlocated', () => {
    const result = validateCoordinates('', '');
    expect(result.valid).toBe(true);
    expect(result.isProvided).toBe(false);
    expect(result.latitude).toBeNull();
    expect(result.longitude).toBeNull();
  });

  it('rejects partial coordinates when only latitude is given', () => {
    const result = validateCoordinates('13.0475', '');
    expect(result.valid).toBe(false);
    expect(result.error).toContain('Both latitude and longitude');
  });

  it('rejects out-of-range coordinates', () => {
    expect(validateCoordinates('95.1', '10.0').valid).toBe(false);
    expect(validateCoordinates('10.0', '-185.0').valid).toBe(false);
    expect(validateCoordinates('abc', '10.0').valid).toBe(false);
  });

  it('accepts and rounds valid decimal coordinates', () => {
    const result = validateCoordinates('13.04751234', '-70.72891234');
    expect(result.valid).toBe(true);
    expect(result.isProvided).toBe(true);
    expect(result.latitude).toBe(13.047512);
    expect(result.longitude).toBe(-70.728912);
  });
});

describe('Image Upload & Magic-Byte Validation', () => {
  it('accepts valid JPG and PNG metadata within size limit', () => {
    expect(validateImageFileMeta('image/jpeg', 1024 * 500).valid).toBe(true);
    expect(validateImageFileMeta('image/png', 1024 * 500).valid).toBe(true);
  });

  it('rejects unsupported formats and oversized payloads', () => {
    expect(validateImageFileMeta('image/webp', 1024).valid).toBe(false);
    expect(validateImageFileMeta('application/pdf', 1024).valid).toBe(false);
    expect(validateImageFileMeta('image/jpeg', 0).valid).toBe(false);
    expect(validateImageFileMeta('image/png', 15 * 1024 * 1024).valid).toBe(false);
  });

  it('validates actual JPEG and PNG magic byte signatures', () => {
    const validJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
    const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const fakeHeader = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x00, 0x00]);

    expect(validateImageMagicBytes(validJpeg, 'image/jpeg').valid).toBe(true);
    expect(validateImageMagicBytes(validPng, 'image/png').valid).toBe(true);
    expect(validateImageMagicBytes(fakeHeader, 'image/jpeg').valid).toBe(false);
    expect(validateImageMagicBytes(validJpeg, 'image/png').valid).toBe(false);
  });

  it('rejects malformed Base64 strings instead of silently ignoring invalid characters', () => {
    expect(decodeStrictBase64('!!!not-base64!!!').valid).toBe(false);
    expect(decodeStrictBase64('ABC').valid).toBe(false);
    expect(decodeStrictBase64('AA==AA==').valid).toBe(false);
    expect(decodeStrictBase64('').valid).toBe(false);

    const valid = decodeStrictBase64('data:image/png;base64,iVBORw0KGgo=');
    expect(valid.valid).toBe(true);
    expect(valid.bytes?.[0]).toBe(0x89);
    expect(valid.bytes?.[1]).toBe(0x50);
  });

  it('validates hazard radius bounds and rejects non-finite, negative, or excessive radii', () => {
    expect(isValidHazardRadiusMeters(280)).toBe(true);
    expect(isValidHazardRadiusMeters(50_000)).toBe(true);
    expect(isValidHazardRadiusMeters(0)).toBe(false);
    expect(isValidHazardRadiusMeters(-50)).toBe(false);
    expect(isValidHazardRadiusMeters(Number.NaN)).toBe(false);
    expect(isValidHazardRadiusMeters(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isValidHazardRadiusMeters(50_001)).toBe(false);
    expect(isValidHazardRadiusMeters(null)).toBe(false);
  });
});

describe('CSV & GeoJSON Exporters', () => {
  it('protects against CSV formula injection while preserving numeric coordinates', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe("'=CMD(\"\"calc\"\")".replace(/^/, '"').replace(/$/, '"'));
    expect(sanitizeCsvCell('+1+1')).toBe("'+1+1");
    expect(sanitizeCsvCell('-70.7289')).toBe('-70.7289');
    expect(sanitizeCsvCell('Flood, Sector 4')).toBe('"Flood, Sector 4"');
  });

  it('generates valid CSV output for simulated scenarios', () => {
    const csv = assessmentsToCsv(SIMULATED_SCENARIOS);
    const lines = csv.split('\r\n');
    expect(lines.length).toBe(SIMULATED_SCENARIOS.length + 1);
    expect(lines[0]).toContain('Assessment ID');
    expect(lines[1]).toContain('Simulated Demonstration');
  });

  it('generates RFC 7946 GeoJSON FeatureCollection and skips unlocated records without fabricating coordinates', () => {
    const unlocatedClone = {
      ...SIMULATED_SCENARIOS[0],
      id: 'UNLOCATED-TEST',
      coordinates: {
        latitude: null,
        longitude: null,
        source: 'unlocated' as const,
        precisionNote: 'No coordinates provided',
      },
    };
    const geojson = assessmentsToGeoJson([...SIMULATED_SCENARIOS, unlocatedClone]);
    expect(geojson.type).toBe('FeatureCollection');
    expect(geojson.features.length).toBe(SIMULATED_SCENARIOS.length);
    expect(geojson.metadata.skippedUnlocatedCount).toBe(1);
    expect(geojson.features[0].geometry.type).toBe('Point');
    expect(geojson.features[0].geometry.coordinates).toEqual([
      SIMULATED_SCENARIOS[0].coordinates.longitude,
      SIMULATED_SCENARIOS[0].coordinates.latitude,
    ]);

    const liveSample = {
      ...SIMULATED_SCENARIOS[0],
      id: 'LIVE-TEST',
      isSimulated: false,
    };
    const liveGeojson = assessmentsToGeoJson([liveSample]);
    expect(liveGeojson.features[0].properties.dataOrigin).toBe(
      'User-uploaded image · Gemini analysis'
    );
  });
});
