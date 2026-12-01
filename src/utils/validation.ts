export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png'] as const;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface CoordinateValidationResult {
  valid: boolean;
  isProvided: boolean;
  latitude: number | null;
  longitude: number | null;
  error?: string;
}

export function validateCoordinates(
  latInput: string | number | null | undefined,
  lonInput: string | number | null | undefined
): CoordinateValidationResult {
  const latStr = latInput === null || latInput === undefined ? '' : String(latInput).trim();
  const lonStr = lonInput === null || lonInput === undefined ? '' : String(lonInput).trim();

  if (latStr === '' && lonStr === '') {
    return {
      valid: true,
      isProvided: false,
      latitude: null,
      longitude: null,
    };
  }

  if (latStr === '' || lonStr === '') {
    return {
      valid: false,
      isProvided: true,
      latitude: null,
      longitude: null,
      error: 'Both latitude and longitude must be provided together.',
    };
  }

  const lat = Number(latStr);
  const lon = Number(lonStr);

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return {
      valid: false,
      isProvided: true,
      latitude: null,
      longitude: null,
      error: 'Latitude and longitude must be valid decimal numbers.',
    };
  }

  if (lat < -90 || lat > 90) {
    return {
      valid: false,
      isProvided: true,
      latitude: null,
      longitude: null,
      error: 'Latitude must be between -90 and 90 degrees.',
    };
  }

  if (lon < -180 || lon > 180) {
    return {
      valid: false,
      isProvided: true,
      latitude: null,
      longitude: null,
      error: 'Longitude must be between -180 and 180 degrees.',
    };
  }

  return {
    valid: true,
    isProvided: true,
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lon.toFixed(6)),
  };
}

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
}

export function validateImageFileMeta(
  mimeType: string,
  sizeBytes: number
): ImageValidationResult {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(mimeType as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: 'Only JPG (.jpg, .jpeg) and PNG (.png) image files are supported.',
    };
  }

  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return {
      valid: false,
      error: 'The selected image file is empty.',
    };
  }

  if (sizeBytes > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      error: 'Image size exceeds the 10 MB upload limit.',
    };
  }

  return { valid: true };
}

export function validateImageMagicBytes(
  bytes: Uint8Array,
  expectedMime: 'image/jpeg' | 'image/png'
): ImageValidationResult {
  if (bytes.length < 8) {
    return {
      valid: false,
      error: 'Image payload is too small or corrupted.',
    };
  }

  if (expectedMime === 'image/jpeg') {
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    if (!isJpeg) {
      return {
        valid: false,
        error: 'File content does not match a valid JPEG image header.',
      };
    }
    return { valid: true };
  }

  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;

  if (!isPng) {
    return {
      valid: false,
      error: 'File content does not match a valid PNG image header.',
    };
  }

  return { valid: true };
}

export const MAX_HAZARD_RADIUS_METERS = 50_000;

export function isValidHazardRadiusMeters(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value > 0 &&
    value <= MAX_HAZARD_RADIUS_METERS
  );
}

const STRICT_BASE64_REGEX = /^[A-Za-z0-9+/]+={0,2}$/;

export interface StrictBase64Result {
  valid: boolean;
  cleanedBase64?: string;
  bytes?: Uint8Array;
  error?: string;
}

export function decodeStrictBase64(input: string): StrictBase64Result {
  const strippedPrefix = input
    .replace(/^data:image\/(jpeg|png);base64,/i, '')
    .replace(/\s+/g, '');

  if (
    strippedPrefix.length === 0 ||
    strippedPrefix.length % 4 !== 0 ||
    !STRICT_BASE64_REGEX.test(strippedPrefix)
  ) {
    return {
      valid: false,
      error: 'Malformed Base64 image payload.',
    };
  }

  const paddingCount = strippedPrefix.endsWith('==')
    ? 2
    : strippedPrefix.endsWith('=')
      ? 1
      : 0;
  const expectedByteLength = (strippedPrefix.length * 3) / 4 - paddingCount;

  const binaryString = atob(strippedPrefix);
  if (binaryString.length !== expectedByteLength) {
    return {
      valid: false,
      error: 'Malformed Base64 image payload.',
    };
  }

  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i += 1) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  return {
    valid: true,
    cleanedBase64: strippedPrefix,
    bytes,
  };
}

