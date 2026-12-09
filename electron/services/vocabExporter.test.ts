import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { exportVocabForAnki } from './vocabExporter';

describe('exportVocabForAnki', () => {
  it('writes an Anki TSV with headers and sanitized fields', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'vocab-test-'));
    try {
      const res = await exportVocabForAnki({
        outputDir: dir,
        audio: null,
        entries: [
          {
            id: 'v1',
            surface: '憂鬱',
            reading: 'ゆううつ',
            meaning: 'gloomy\tsad',
            sentence: '彼は\n憂鬱だった。',
            sentenceSpeech: 'かれはゆううつだった。',
            translation: 'He was gloomy.',
            bookTitle: 'こころ',
            bookAuthor: '夏目漱石',
            addedAt: '2026-12-10T00:00:00.000Z',
          },
        ],
      });
      expect(res.mediaDir).toBeNull();
      expect(res.audioCount).toBe(0);
      const text = await fs.readFile(res.tsvFile, 'utf-8');
      const lines = text.trimEnd().split('\n');
      expect(lines[0]).toBe('#separator:tab');
      expect(lines[2].startsWith('#columns:')).toBe(true);
      expect(lines[3].split('\t')).toEqual([
        '憂鬱',
        'ゆううつ',
        'gloomy sad',
        '彼は 憂鬱だった。',
        'He was gloomy.',
        '',
        'こころ（夏目漱石）',
      ]);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
