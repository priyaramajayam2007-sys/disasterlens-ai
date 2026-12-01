import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  classifyGeminiError,
  runDisasterAgentPipeline,
} from './agents/disasterPipeline.ts';
import type { CoordinateSource, Coordinates } from '../src/types/disaster.ts';
import {
  decodeStrictBase64,
  validateCoordinates,
  validateImageFileMeta,
  validateImageMagicBytes,
} from '../src/utils/validation.ts';

interface AnalyzeRequestBody {
  imageBase64?: unknown;
  mimeType?: unknown;
  imageName?: unknown;
  title?: unknown;
  contextNotes?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  coordinateSource?: unknown;
}

export function parseAndValidateAnalyzeBody(body: AnalyzeRequestBody) {
  if (typeof body.imageBase64 !== 'string' || body.imageBase64.trim() === '') {
    return { error: 'Image payload (base64) is required.' };
  }

  const mimeType = body.mimeType;
  if (mimeType !== 'image/jpeg' && mimeType !== 'image/png') {
    return { error: 'Only image/jpeg and image/png uploads are accepted.' };
  }

  const decoded = decodeStrictBase64(body.imageBase64);
  if (!decoded.valid || !decoded.cleanedBase64 || !decoded.bytes) {
    return { error: decoded.error || 'Malformed Base64 image payload.' };
  }

  const metaCheck = validateImageFileMeta(mimeType, decoded.bytes.byteLength);
  if (!metaCheck.valid) {
    return { error: metaCheck.error || 'Invalid image metadata.' };
  }

  const magicCheck = validateImageMagicBytes(decoded.bytes, mimeType);
  if (!magicCheck.valid) {
    return { error: magicCheck.error || 'Invalid image file signature.' };
  }

  const rawBase64 = decoded.cleanedBase64;

  const coordCheck = validateCoordinates(
    body.latitude as string | number | null | undefined,
    body.longitude as string | number | null | undefined
  );
  if (!coordCheck.valid) {
    return { error: coordCheck.error || 'Invalid latitude/longitude coordinates.' };
  }

  const allowedSources: CoordinateSource[] = [
    'user_supplied',
    'map_selected',
    'simulated_demo',
    'unlocated',
  ];
  const requestedSource =
    typeof body.coordinateSource === 'string' &&
    allowedSources.includes(body.coordinateSource as CoordinateSource)
      ? (body.coordinateSource as CoordinateSource)
      : 'user_supplied';

  const coordinates: Coordinates = coordCheck.isProvided
    ? {
        latitude: coordCheck.latitude,
        longitude: coordCheck.longitude,
        source: requestedSource === 'unlocated' ? 'user_supplied' : requestedSource,
        precisionNote:
          requestedSource === 'map_selected'
            ? 'Coordinates selected manually by operator on the Leaflet map.'
            : 'Coordinates supplied manually by operator; precision reflects user entry, not EXIF GPS.',
      }
    : {
        latitude: null,
        longitude: null,
        source: 'unlocated',
        precisionNote:
          'No coordinates supplied; spatial intelligence operates without map pin placement.',
      };

  const imageName =
    typeof body.imageName === 'string' && body.imageName.trim()
      ? body.imageName.trim().slice(0, 140)
      : mimeType === 'image/png'
        ? 'upload.png'
        : 'upload.jpg';

  const title =
    typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';

  const contextNotes =
    typeof body.contextNotes === 'string' ? body.contextNotes.trim().slice(0, 600) : '';

  return {
    data: {
      imageBase64: rawBase64,
      mimeType: mimeType as 'image/jpeg' | 'image/png',
      imageName,
      title,
      contextNotes,
      coordinates,
    },
  };
}

export function createApiApp() {
  const app = express();
  app.disable('x-powered-by');

  // Guard against serverless wrappers that pre-consume the request stream
  app.use((req: Request, _res: Response, next: NextFunction) => {
    const reqWithBody = req as Request & { _body?: boolean };
    if (req.body !== undefined && req.readableEnded && !reqWithBody._body) {
      reqWithBody._body = true;
    }
    next();
  });

  app.use(express.json({ limit: '16mb' }));
  app.use(
    (
      err: { type?: string; status?: number },
      _req: Request,
      res: Response,
      next: NextFunction
    ) => {
      if (err?.type === 'entity.too.large' || err?.status === 413) {
        res.status(413).json({
          error:
            'Request payload exceeds the maximum allowed size for a 10 MB Base64 image upload.',
        });
        return;
      }
      if (err?.type === 'entity.parse.failed') {
        res.status(400).json({ error: 'Malformed JSON request body.' });
        return;
      }
      next(err);
    }
  );

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'DisasterLens AI',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    const validated = parseAndValidateAnalyzeBody(req.body ?? {});
    if ('error' in validated) {
      res.status(400).json({ error: validated.error });
      return;
    }

    try {
      const record = await runDisasterAgentPipeline(validated.data);
      res.json({ record });
    } catch (error) {
      const { status, message } = classifyGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/analyze-stream', async (req: Request, res: Response) => {
    const validated = parseAndValidateAnalyzeBody(req.body ?? {});
    if ('error' in validated) {
      res.status(400).json({ error: validated.error });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    res.write(': connected\n\n');

    const abortController = new AbortController();
    let clientDisconnected = false;

    const handleClose = () => {
      if (!res.writableFinished && !res.writableEnded) {
        clientDisconnected = true;
        abortController.abort();
      }
    };
    res.on('close', handleClose);

    const sendEvent = (event: string, payload: unknown) => {
      if (clientDisconnected || res.writableEnded || res.destroyed) {
        return;
      }
      res.write(`event: ${event}\n`);
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const record = await runDisasterAgentPipeline({
        ...validated.data,
        signal: abortController.signal,
        onProgress: (progress) => {
          sendEvent('progress', progress);
        },
      });
      if (!clientDisconnected) {
        sendEvent('complete', { record });
      }
    } catch (error) {
      if (!clientDisconnected) {
        const { status, message } = classifyGeminiError(error);
        sendEvent('pipeline_error', { status, error: message });
      }
    } finally {
      res.off('close', handleClose);
      if (!res.writableEnded && !res.destroyed) {
        res.end();
      }
    }
  });

  return app;
}
