import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SudachiProcessManager } from './sudachiService';

// 「slow」を含む行だけ8秒遅れて返す、Sudachi の出力形式をまねた試験用プログラム
const FAKE_ANALYZER = `
const rl = require('readline').createInterface({ input: process.stdin });
rl.on('line', (line) => {
  const out = () => process.stdout.write(line + '\\t名詞,普通名詞\\t' + line + '\\t' + line + '\\tヨミ\\t0\\t[]\\nEOS\\n');
  if (line.includes('slow')) setTimeout(out, 8000); else out();
});
`;

describe('SudachiProcessManager', () => {
  let dir: string;
  let script: string;
  beforeAll(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'sudachi-proc-test-'));
    script = path.join(dir, 'fake-analyzer.cjs');
    await fs.writeFile(script, FAKE_ANALYZER, 'utf-8');
  });
  afterAll(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('1件が時間切れになっても、次の要求は新しいプロセスで正しく処理される', async () => {
    const manager = new SudachiProcessManager(2000);
    manager.configure({ command: process.execPath, args: [script] });
    try {
      await manager.analyze('warmup');
      const slow = manager.analyze('slow').then(
        () => 'ok',
        (e: Error) => e.message,
      );
      const fast = manager.analyze('fast');
      expect(await slow).toBe('Sudachi analysis timed out.');
      const tokens = await fast;
      expect(tokens[0]?.surface).toBe('fast');
    } finally {
      manager.shutdown();
    }
  }, 30000);
});
