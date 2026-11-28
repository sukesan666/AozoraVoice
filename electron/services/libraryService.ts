import fs from 'node:fs/promises';
import path from 'node:path';
import type { LibraryBookSummary, SavedBookProject } from '../../src/shared/types';

function sanitizeId(id: string): string {
  const safe = id.replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!safe) {
    throw new Error('無効なライブラリIDです。');
  }
  return safe;
}

export function buildLibrarySummary(project: SavedBookProject): LibraryBookSummary {
  const translatedLangSet = new Set<string>();
  for (const line of project.document.lines) {
    if (!line.translations) continue;
    for (const [lang, text] of Object.entries(line.translations)) {
      if (text && text.trim()) {
        translatedLangSet.add(lang);
      }
    }
  }

  return {
    id: project.id,
    title: project.document.title,
    author: project.document.author,
    lineCount: project.document.lines.length,
    chapterCount: project.document.chapters.length,
    characterCount: project.characters.length,
    translatedLangs: Array.from(translatedLangSet),
    savedAt: project.savedAt,
  };
}

export async function saveLibraryBook(
  libraryDir: string,
  project: SavedBookProject,
): Promise<LibraryBookSummary> {
  const safeId = sanitizeId(project.id);
  const normalized: SavedBookProject = {
    ...project,
    id: safeId,
    savedAt: new Date().toISOString(),
  };

  await fs.mkdir(libraryDir, { recursive: true });
  const targetPath = path.join(libraryDir, `${safeId}.json`);
  const tmpPath = `${targetPath}.tmp`;

  await fs.writeFile(tmpPath, JSON.stringify(normalized, null, 2), 'utf-8');
  await fs.rename(tmpPath, targetPath);

  return buildLibrarySummary(normalized);
}

export async function listLibraryBooks(libraryDir: string): Promise<LibraryBookSummary[]> {
  try {
    await fs.mkdir(libraryDir, { recursive: true });
    const entries = await fs.readdir(libraryDir);
    const summaries: LibraryBookSummary[] = [];

    for (const name of entries) {
      if (!name.endsWith('.json')) continue;
      try {
        const raw = await fs.readFile(path.join(libraryDir, name), 'utf-8');
        const parsed = JSON.parse(raw) as SavedBookProject;
        if (parsed && parsed.id && parsed.document) {
          summaries.push(buildLibrarySummary(parsed));
        }
      } catch {
        // 壊れたファイルは無視
      }
    }

    summaries.sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
    return summaries;
  } catch {
    return [];
  }
}

export async function loadLibraryBook(
  libraryDir: string,
  id: string,
): Promise<SavedBookProject> {
  const safeId = sanitizeId(id);
  const targetPath = path.join(libraryDir, `${safeId}.json`);
  const raw = await fs.readFile(targetPath, 'utf-8');
  return JSON.parse(raw) as SavedBookProject;
}

export async function deleteLibraryBook(libraryDir: string, id: string): Promise<void> {
  const safeId = sanitizeId(id);
  const targetPath = path.join(libraryDir, `${safeId}.json`);
  await fs.rm(targetPath, { force: true });
}
