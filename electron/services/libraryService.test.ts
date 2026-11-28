import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { SavedBookProject } from '../../src/shared/types';
import {
  deleteLibraryBook,
  listLibraryBooks,
  loadLibraryBook,
  saveLibraryBook,
} from './libraryService';

describe('libraryService', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('マイライブラリへの保存・一覧取得・読込・削除が一通り動作する', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'aozora-lib-test-'));
    tempDirs.push(dir);

    const project: SavedBookProject = {
      id: 'book-melos',
      savedAt: new Date().toISOString(),
      document: {
        id: 'book-melos',
        title: '走れメロス',
        author: '太宰 治',
        sourceType: 'sample',
        chapters: [{ index: 1, title: '一', startLineIndex: 0 }],
        lines: [
          {
            id: 'line-0',
            index: 0,
            type: 'dialogue',
            chapterIndex: 1,
            character: 'メロス',
            displayText: '「呆れた王だ。」',
            readingText: '「あきれた王だ。」',
            translations: { en: 'What an absurd king.' },
            isParagraphEnd: true,
          },
        ],
      },
      characters: [{ name: 'メロス', gender: 'male', lineCount: 1 }],
      characterVoiceMap: { メロス: '3' },
      dictionary: [{ id: 'd1', surface: '王', reading: 'おう' }],
      engine: 'voicevox',
      voiceId: '3',
      dialogueVoiceId: null,
    };

    const summary = await saveLibraryBook(dir, project);
    expect(summary.title).toBe('走れメロス');
    expect(summary.translatedLangs).toEqual(['en']);
    expect(summary.characterCount).toBe(1);

    const list = await listLibraryBooks(dir);
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe('book-melos');

    const loaded = await loadLibraryBook(dir, 'book-melos');
    expect(loaded.characterVoiceMap).toEqual({ メロス: '3' });
    expect(loaded.dictionary).toHaveLength(1);

    await deleteLibraryBook(dir, 'book-melos');
    expect(await listLibraryBooks(dir)).toHaveLength(0);
  });
});
