import fs from 'node:fs/promises';
import path from 'node:path';
import type { AudioCacheClearResult, AudioCacheStats } from '../../src/shared/types';

/** 音声キャッシュは行ごとの WAV ファイル。保存途中で止まったときの一時ファイル（.tmp）も対象にする */
const CACHE_FILE_PATTERN = /\.(wav|tmp)$/i;

/**
 * 音声キャッシュの件数と合計サイズを返す。フォルダがなければ 0 を返す。
 */
export async function getAudioCacheStats(dir: string): Promise<AudioCacheStats> {
  let names: string[];
  try {
    names = await fs.readdir(dir);
  } catch {
    return { fileCount: 0, totalBytes: 0 };
  }

  let fileCount = 0;
  let totalBytes = 0;
  for (const name of names) {
    if (!CACHE_FILE_PATTERN.test(name)) continue;
    try {
      const stat = await fs.stat(path.join(dir, name));
      if (stat.isFile()) {
        fileCount += 1;
        totalBytes += stat.size;
      }
    } catch {
      // 読み取れないファイルは数えない
    }
  }
  return { fileCount, totalBytes };
}

/**
 * 音声キャッシュ（WAV）だけを削除する。他のファイルには触れない。
 * 書き出しの途中で削除されても、書き出し側は音声を作り直すので壊れない。
 */
export async function clearAudioCache(dir: string): Promise<AudioCacheClearResult> {
  let names: string[];
  try {
    names = await fs.readdir(dir);
  } catch {
    return { removedFiles: 0, freedBytes: 0 };
  }

  let removedFiles = 0;
  let freedBytes = 0;
  for (const name of names) {
    if (!CACHE_FILE_PATTERN.test(name)) continue;
    const filePath = path.join(dir, name);
    try {
      const stat = await fs.stat(filePath);
      if (!stat.isFile()) continue;
      await fs.unlink(filePath);
      removedFiles += 1;
      freedBytes += stat.size;
    } catch {
      // 削除できなかったファイルは次の機会に任せる
    }
  }
  return { removedFiles, freedBytes };
}
