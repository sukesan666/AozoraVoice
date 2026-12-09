import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { LibraryBookSummary, SavedBookProject } from '../../src/shared/types';
import { lookupCatalogRomaji } from './aozoraCatalogService';

function sanitizeId(id: string): string {
  const safe = id.replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!safe) {
    throw new Error('無効なライブラリIDです。');
  }
  if (safe === id) {
    return safe;
  }
  // 置換で別々のIDが同じ名前に潰れる（例: a/b と a:b がどちらも a_b）と
  // 本同士が上書きし合うため、置換が起きた場合だけ元のIDの短いハッシュを付ける
  const suffix = crypto.createHash('sha256').update(id).digest('hex').slice(0, 8);
  return `${safe}_${suffix}`;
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
    titleRomaji: project.document.titleRomaji,
    author: project.document.author,
    authorRomaji: project.document.authorRomaji,
    lineCount: project.document.lines.length,
    chapterCount: project.document.chapters.length,
    characterCount: project.characters.length,
    translatedLangs: Array.from(translatedLangSet),
    savedAt: project.savedAt,
    lastLineIndex: project.lastLineIndex,
  };
}

export async function saveLibraryBook(
  libraryDir: string,
  project: SavedBookProject,
  catalogCacheDir?: string,
): Promise<LibraryBookSummary> {
  const safeId = sanitizeId(project.id);
  let doc = project.document;
  if (catalogCacheDir && (!doc.titleRomaji || !doc.authorRomaji)) {
    const looked = await lookupCatalogRomaji(catalogCacheDir, {
      title: doc.title,
      author: doc.author,
      sourceUrl: doc.sourceUrl,
    });
    if (looked.titleRomaji || looked.authorRomaji) {
      doc = {
        ...doc,
        titleRomaji: doc.titleRomaji ?? looked.titleRomaji,
        authorRomaji: doc.authorRomaji ?? looked.authorRomaji,
      };
    }
  }

  const normalized: SavedBookProject = {
    ...project,
    document: doc,
    id: safeId,
    savedAt: new Date().toISOString(),
  };

  await fs.mkdir(libraryDir, { recursive: true });
  const targetPath = path.join(libraryDir, `${safeId}.json`);
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;

  await fs.writeFile(tmpPath, JSON.stringify(normalized, null, 2), 'utf-8');
  await fs.rename(tmpPath, targetPath);

  return buildLibrarySummary(normalized);
}

export async function listLibraryBooks(
  libraryDir: string,
  catalogCacheDir?: string,
): Promise<LibraryBookSummary[]> {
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
          const summary = buildLibrarySummary(parsed);
          if (catalogCacheDir && (!summary.titleRomaji || !summary.authorRomaji)) {
            const looked = await lookupCatalogRomaji(catalogCacheDir, {
              title: parsed.document.title,
              author: parsed.document.author,
              sourceUrl: parsed.document.sourceUrl,
            });
            summary.titleRomaji = summary.titleRomaji ?? looked.titleRomaji;
            summary.authorRomaji = summary.authorRomaji ?? looked.authorRomaji;
          }
          summaries.push(summary);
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
  let parsed: SavedBookProject;
  try {
    parsed = JSON.parse(raw) as SavedBookProject;
  } catch {
    throw new Error('ライブラリの本データが壊れています。');
  }
  // 形が違うデータをそのまま返すと後段で実行時エラーになるため、ここで弾く
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !parsed.document ||
    !Array.isArray(parsed.document.lines) ||
    !Array.isArray(parsed.document.chapters) ||
    !Array.isArray(parsed.characters)
  ) {
    throw new Error('ライブラリの本データの形式が正しくありません。');
  }
  return parsed;
}

export async function deleteLibraryBook(libraryDir: string, id: string): Promise<void> {
  const safeId = sanitizeId(id);
  const targetPath = path.join(libraryDir, `${safeId}.json`);
  await fs.rm(targetPath, { force: true });
}
