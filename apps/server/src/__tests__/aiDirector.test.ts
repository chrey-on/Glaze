import { describe, expect, it } from 'vitest';
import { DEFAULT_SCENE_CONFIG, type ProviderSettings } from '@glaze/shared';
import { AiDirector, stripMarkdownFences } from '../services/ai/aiDirector.js';

const SETTINGS: ProviderSettings = {
  baseUrl: 'http://127.0.0.1:31415/v1',
  apiKey: 'no-key-required',
  model: 'test-model',
  visionModel: '',
};

describe('AiDirector', () => {
  it('strips markdown fences cleanly', () => {
    const raw = '```json\n{"title":"Demo"}\n```';
    expect(stripMarkdownFences(raw)).toBe('{"title":"Demo"}');
  });

  it('parses valid LLM JSON and clamps out-of-range fields', async () => {
    const mockFetch = async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  title: 'Ceramic Mug',
                  camera: { azimuthDeg: 45, elevationDeg: 20, distanceFactor: 99, fov: 40 },
                  lighting: { preset: 'studio_softbox' },
                }),
              },
            },
          ],
        }),
        { status: 200 }
      );

    const director = new AiDirector(mockFetch as typeof fetch);
    const res = await director.stageScene(
      { prompt: 'clean softbox ceramic mug', brandPalette: [], slots: ['Body'], baseConfig: DEFAULT_SCENE_CONFIG },
      SETTINGS
    );

    expect(res.source).toBe('llm');
    expect(res.config.title).toBe('Ceramic Mug');
    expect(res.config.camera.distanceFactor).toBe(3.6);
    expect(res.config.lighting.preset).toBe('studio_softbox');
  });

  it('retries once on invalid JSON and succeeds on repair', async () => {
    let calls = 0;
    const mockFetch = async () => {
      calls += 1;
      const content =
        calls === 1
          ? '{bad json'
          : JSON.stringify({ title: 'Repaired Scene', lighting: { preset: 'daylight' } });
      return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
    };

    const director = new AiDirector(mockFetch as typeof fetch);
    const res = await director.stageScene(
      { prompt: 'bright daylight', brandPalette: [], slots: ['Body'], baseConfig: DEFAULT_SCENE_CONFIG },
      SETTINGS
    );

    expect(calls).toBe(2);
    expect(res.source).toBe('llm');
    expect(res.config.lighting.preset).toBe('daylight');
  });

  it('falls back deterministically when provider is offline or SSRF-blocked', async () => {
    const offlineFetch = async () => {
      throw new Error('ECONNREFUSED');
    };

    const director = new AiDirector(offlineFetch as typeof fetch);
    const res = await director.stageScene(
      {
        prompt: 'bright daylight cylinder pedestal',
        brandPalette: ['#224488', '#FFAA00'],
        slots: ['Body', 'Accent Rim'],
        baseConfig: DEFAULT_SCENE_CONFIG,
      },
      { ...SETTINGS, baseUrl: 'http://169.254.169.254/v1' }
    );

    expect(res.source).toBe('fallback');
    expect(res.config.lighting.preset).toBe('daylight');
    expect(res.config.pedestal.style).toBe('cylinder');
    expect(res.config.materialOverrides.some((m) => m.baseColorHex === '#224488')).toBe(true);
  });
});
