import fs from 'node:fs/promises';
import path from 'node:path';
import type { WorkLevelInfo } from '../../src/shared/types';

/**
 * 作品ごとの語彙レベル判定結果（userData/work-levels.json）の永続化。
 *
 * - 形式は workId -> WorkLevelInfo の素朴な JSON オブジェクト。
 * - 読み込み結果はメモリにキャッシュし、保存は「既存分へマージしてから
 *   一時ファイルへ書いて rename」で行う（書き込み途中で落ちても本体が壊れない）。
 * - ファイルが無い・壊れている・想定外の形をしている場合は、壊れたエントリを
 *   読み飛ばして空から始める（判定結果は再計算で復旧できるため）。
 */

const FILE_NAME = 'work-levels.json';

let cachedFilePath: string | null = null;
let cachedLevels: Record<string, WorkLevelInfo> | null = null;

function getFilePath(userDataDir: string): string {
  return path.join(userDataDir, FILE_NAME);
}

function isValidEntry(v: unknown): v is WorkLevelInfo {
  if (!v || typeof v !== 'object') return false;
  const e = v as WorkLevelInfo;
  return (
    typeof e.headline === 'number' &&
    e.headline >= 1 &&
    e.headline <= 5 &&
    Array.isArray(e.shares) &&
    e.shares.length === 5 &&
    e.shares.every((n) => typeof n === 'number') &&
    typeof e.taggedShare === 'number' &&
    typeof e.tokenCount === 'number' &&
    typeof e.sampledLines === 'number' &&
    typeof e.computedAt === 'string' &&
    (e.source === 'sample' || e.source === 'full')
  );
}

function sanitize(raw: unknown): Record<string, WorkLevelInfo> {
  const out: Record<string, WorkLevelInfo> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (isValidEntry(value)) out[key] = value;
  }
  return out;
}

/** work-levels.json を読み込む（メモリキャッシュ付き。無い・壊れている場合は空） */
export async function loadWorkLevels(
  userDataDir: string,
): Promise<Record<string, WorkLevelInfo>> {
  const file = getFilePath(userDataDir);
  if (cachedLevels && cachedFilePath === file) return cachedLevels;
  cachedFilePath = file;
  try {
    const raw = await fs.readFile(file, 'utf-8');
    cachedLevels = sanitize(JSON.parse(raw));
  } catch {
    cachedLevels = {};
  }
  return cachedLevels;
}

/** 判定結果をマージ保存する（同キーは上書き、それ以外は保持） */
export async function saveWorkLevels(
  userDataDir: string,
  entries: Record<string, WorkLevelInfo>,
): Promise<void> {
  const result = saveChain.then(() => saveWorkLevelsSerialized(userDataDir, entries));
  // 後続の保存は、この保存が失敗しても続行できるようチェーン側では握りつぶす
  saveChain = result.catch(() => undefined);
  return result;
}

let saveChain: Promise<void> = Promise.resolve();
let tmpCounter = 0;

async function saveWorkLevelsSerialized(
  userDataDir: string,
  entries: Record<string, WorkLevelInfo>,
): Promise<void> {
  const current = await loadWorkLevels(userDataDir);
  // 既存分を壊さないよう、書き込みが成功するまではキャッシュを差し替えない
  const next: Record<string, WorkLevelInfo> = { ...current };
  for (const [key, value] of Object.entries(entries)) {
    if (!isValidEntry(value)) continue;
    // 全文解析の確定値（full）はサンプル推定（sample）より精度が高いので、
    // 後から来た sample で full を格下げしない
    if (next[key]?.source === 'full' && value.source === 'sample') continue;
    next[key] = value;
  }
  const file = getFilePath(userDataDir);
  tmpCounter += 1;
  const tmpPath = `${file}.tmp-${process.pid}-${tmpCounter}`;
  await fs.writeFile(tmpPath, JSON.stringify(next), 'utf-8');
  await fs.rename(tmpPath, file);
  cachedLevels = next;
  cachedFilePath = file;
}
