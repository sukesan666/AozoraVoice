import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

let cachedFonts: string[] | null = null;

function normalizeFontList(raw: string): string[] {
  const set = new Set<string>();
  for (const line of raw.split(/\r?\n/)) {
    for (const part of line.split(',')) {
      const name = part.trim().replace(/^["']|["']$/g, '');
      if (name && !name.startsWith('.') && !name.startsWith('@')) {
        set.add(name);
      }
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'ja'));
}

/**
 * OS にインストールされているシステムフォントのファミリー名一覧を取得（キャッシュ付き）
 */
export async function listSystemFonts(): Promise<string[]> {
  if (cachedFonts && cachedFonts.length > 0) {
    return cachedFonts;
  }

  try {
    let stdout = '';
    if (process.platform === 'win32') {
      const psScript = [
        '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
        'Add-Type -AssemblyName System.Drawing',
        '(New-Object System.Drawing.Text.InstalledFontCollection).Families | ForEach-Object { $_.Name } | Sort-Object -Unique',
      ].join('; ');
      const res = await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', psScript],
        { timeout: 10000, maxBuffer: 4 * 1024 * 1024, windowsHide: true },
      );
      stdout = res.stdout;
    } else if (process.platform === 'darwin') {
      const jxa =
        'ObjC.import("AppKit"); $.NSFontManager.sharedFontManager.availableFontFamilies.js.map(function(x){return x.js;}).join("\\n")';
      const res = await execFileAsync('osascript', ['-l', 'JavaScript', '-e', jxa], {
        timeout: 10000,
        maxBuffer: 4 * 1024 * 1024,
      });
      stdout = res.stdout;
    } else {
      const res = await execFileAsync('fc-list', [':', 'family'], {
        timeout: 10000,
        maxBuffer: 4 * 1024 * 1024,
      });
      stdout = res.stdout;
    }

    const list = normalizeFontList(stdout);
    if (list.length > 0) {
      cachedFonts = list;
      return list;
    }
  } catch {
    // 取得失敗時は空配列を返す（プリセットにフォールバック）
  }

  return [];
}
