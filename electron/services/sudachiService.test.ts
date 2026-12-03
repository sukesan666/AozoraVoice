import { describe, expect, it } from 'vitest';
import { parseSudachiOutput, SudachiProcessManager } from './sudachiService';

describe('sudachiService', () => {
  it('sudachi -m C -a のTSV出力を正しくパースできる', () => {
    const sample = [
      'メロス\t名詞,固有名詞,人名,一般,*,*\tメロス\tメロス\tメロス\t0\t[]',
      'は\t助詞,係助詞,*,*,*,*\tは\tは\tハ\t0\t[]',
      '激怒\t名詞,普通名詞,サ変可能,*,*,*\t激怒\t激怒\tゲキド\t0\t[]',
      'した\t動詞,非自立可能,*,*,サ行変格,連用形-一般\tする\tする\tシタ\t0\t[]',
      '。\t補助記号,句点,*,*,*,*\t。\t。\t。\t0\t[]',
      'EOS',
      '',
    ].join('\n');

    const tokens = parseSudachiOutput(sample);
    expect(tokens).toHaveLength(5);
    expect(tokens[0]).toMatchObject({
      surface: 'メロス',
      pos: '名詞',
      reading: 'メロス',
    });
    expect(tokens[1]).toMatchObject({
      surface: 'は',
      pos: '助詞',
      reading: 'ハ',
    });
    expect(tokens[2]).toMatchObject({
      surface: '激怒',
      pos: '名詞',
      reading: 'ゲキド',
    });
  });

  it('常駐プロセスの並列リクエストを直列キューで混線せず処理し、終了時にクリーンアップできる', async () => {
    // sudachi-cli の標準入出力プロトコル (1行入力 -> TSV + EOS) を模擬する Node スクリプト
    const mockScript = `
      const rl = require('readline').createInterface({ input: process.stdin });
      rl.on('line', (line) => {
        if (line === '__CRASH__') process.exit(1);
        process.stdout.write(line + '\\t名詞,普通名詞,一般,*,*,*\\t' + line + '\\t' + line + '\\tテスト\\t0\\t[]\\nEOS\\n');
      });
    `;

    const mgr = new SudachiProcessManager(5000);
    mgr.configure({
      command: process.execPath,
      args: ['-e', mockScript],
    });

    try {
      // 同時に3件投げても順番通りに混線せず返ること
      const [r1, r2, r3] = await Promise.all([
        mgr.analyze('吾輩'),
        mgr.analyze('猫'),
        mgr.analyze('夏目漱石'),
      ]);

      expect(r1[0].surface).toBe('吾輩');
      expect(r2[0].surface).toBe('猫');
      expect(r3[0].surface).toBe('夏目漱石');
      expect(mgr.isRunning()).toBe(true);

      // 複数行を1回の送受信で一括解析でき、空行も正しく保持されること
      const batch = await mgr.analyzeBatch(['メロス', '', '走れ', '   ', '銀河鉄道']);
      expect(batch).toHaveLength(5);
      expect(batch[0][0].surface).toBe('メロス');
      expect(batch[1]).toEqual([]);
      expect(batch[2][0].surface).toBe('走れ');
      expect(batch[3]).toEqual([]);
      expect(batch[4][0].surface).toBe('銀河鉄道');

      // 異常終了しても次のリクエストで自動再起動して復旧すること
      await expect(mgr.analyze('__CRASH__')).rejects.toThrow();
      const recovered = await mgr.analyze('太宰治');
      expect(recovered[0].surface).toBe('太宰治');
    } finally {
      mgr.shutdown();
      expect(mgr.isRunning()).toBe(false);
    }
  });
});
