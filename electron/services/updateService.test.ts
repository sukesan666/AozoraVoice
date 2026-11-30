import { describe, expect, it } from 'vitest';
import { compareSemver } from './updateService';

describe('updateService', () => {
  it('SemVerを正しく比較できる', () => {
    expect(compareSemver('1.0.1', '1.0.0')).toBe(1);
    expect(compareSemver('v1.2.0', '1.1.9')).toBe(1);
    expect(compareSemver('2.0.0', '1.9.9')).toBe(1);
    expect(compareSemver('1.0.0', 'v1.0.0')).toBe(0);
    expect(compareSemver('1.0.0', '1.0.1')).toBe(-1);
    expect(compareSemver('0.9.5', '1.0.0')).toBe(-1);
  });
});
