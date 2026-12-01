import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import apiApp from '../api/index.ts';
import { createApiApp } from '../server/app.ts';

// 1x1 valid transparent PNG (no external assets needed)
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

async function withServer<T>(
  app: ReturnType<typeof createApiApp>,
  fn: (baseUrl: string) => Promise<T>
): Promise<T> {
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });

  try {
    const addr = server.address() as AddressInfo;
    return await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  }
}

describe('Vercel Serverless & Express API Entrypoint', () => {
  const originalKey = process.env.GEMINI_API_KEY;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  it('serves /api/health from the Vercel api/index.ts default export', async () => {
    await withServer(apiApp, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/health`);
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        status: string;
        service: string;
        geminiConfigured: boolean;
        timestamp: string;
      };
      expect(body.status).toBe('ok');
      expect(body.service).toBe('DisasterLens AI');
      expect(typeof body.geminiConfigured).toBe('boolean');
      expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
    });
  });

  it('rejects invalid /api/analyze and /api/analyze-stream requests with HTTP 400', async () => {
    const app = createApiApp();
    await withServer(app, async (baseUrl) => {
      const analyzeRes = await fetch(`${baseUrl}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      expect(analyzeRes.status).toBe(400);
      const analyzeJson = (await analyzeRes.json()) as { error: string };
      expect(analyzeJson.error).toContain('Image payload');

      const streamRes = await fetch(`${baseUrl}/api/analyze-stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: TINY_PNG_BASE64, mimeType: 'image/gif' }),
      });
      expect(streamRes.status).toBe(400);
      const streamJson = (await streamRes.json()) as { error: string };
      expect(streamJson.error).toContain('image/jpeg and image/png');
    });
  });

  it('streams SSE headers, initial keepalive flush, and structured pipeline_error when GEMINI_API_KEY is absent', async () => {
    delete process.env.GEMINI_API_KEY;
    const app = createApiApp();

    await withServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/analyze-stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: TINY_PNG_BASE64,
          mimeType: 'image/png',
          imageName: 'test.png',
          latitude: 13.111,
          longitude: 80.147,
        }),
      });

      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/event-stream');
      expect(res.headers.get('cache-control')).toContain('no-cache');
      expect(res.headers.get('x-accel-buffering')).toBe('no');

      const rawStream = await res.text();
      expect(rawStream).toContain(': connected');
      expect(rawStream).toContain('event: pipeline_error');
      expect(rawStream).toContain('GEMINI_API_KEY is not configured');
    });
  });
});
