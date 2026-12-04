import { describe, expect, it } from 'vitest';
import { DEFAULT_SCENE_CONFIG } from '@glaze/shared';
import { buildEmbedSnippet, buildEmbedUrl, parseEmbedParams } from '../utils/embedCodec.js';

describe('Embed Codec', () => {
  it('round-trips blank, lighting preset, pedestal, and label into embed URL & iframe snippet', () => {
    const cfg = {
      ...DEFAULT_SCENE_CONFIG,
      title: 'Koto "Matcha" <Test>',
      label: { text: 'KOTO', finish: 'gloss' as const, scale: 0.9, offsetY: 0, accentHex: '#7D9B76' },
    };

    const url = buildEmbedUrl('http://127.0.0.1:4173', 'can', cfg);
    expect(url).toContain('embed=1');
    expect(url).toContain('blank=can');
    expect(url).toContain('text=KOTO');

    const snippet = buildEmbedSnippet('http://127.0.0.1:4173', 'can', cfg);
    expect(snippet.startsWith('<iframe ')).toBe(true);
    expect(snippet).toContain('&quot;Matcha&quot; &lt;Test&gt;');

    const parsed = parseEmbedParams(new URL(url).search);
    expect(parsed.isEmbed).toBe(true);
    expect(parsed.blankId).toBe('can');
    expect(parsed.config.label?.text).toBe('KOTO');
    expect(parsed.config.label?.finish).toBe('gloss');
    expect(parsed.config.label?.accentHex).toBe('#7D9B76');
  });

  it('safely clamps invalid embed query parameters', () => {
    const parsed = parseEmbedParams('?embed=1&blank=nonexistent&preset=bad&bg=nothex');
    expect(parsed.isEmbed).toBe(true);
    expect(parsed.blankId).toBe('tumbler');
    expect(parsed.config.lighting.preset).toBe(DEFAULT_SCENE_CONFIG.lighting.preset);
  });
});
