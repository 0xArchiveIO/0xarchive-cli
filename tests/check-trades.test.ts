import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { captureIo, runCli, stdoutJson } from './helpers.js';

let dir: string;
beforeEach(() => {
  captureIo();
  dir = mkdtempSync(join(tmpdir(), 'check-trades-'));
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true });
});

async function check(csv: string, code: number) {
  const file = join(dir, 'trades.csv');
  writeFileSync(file, csv);
  expect(await runCli('check-trades', file, '--format', 'json')).toBe(code);
  expect(readFileSync(file, 'utf8')).toBe(csv);
  return stdoutJson();
}

it('keeps colliding IDs and corrects volume using independent taker evidence', async () => {
  const result = await check(`TID,Time,px,sz,Side,Buyer Address,Seller Address,Taker
7,1,11,0.1,B,alice,bob,alice
7,1,11.0,.10,A,alice,bob,alice
7,1,11,0.1,B,alice,carol,carol
7,2,11,0.2,A,alice,bob,bob\n`, 2);
  expect(result).toMatchObject({
    status: 'FAIL', rows_read: 4, distinct_trades: 3, duplicates: 1, side_flips: 2,
    volume_before: '0.5', volume_after: '0.4', buy_after: '0.1', sell_after: '0.3',
  });
});

it('distinguishes a maker/taker pair from duplicate legs and reports unseen legs', async () => {
  const result = await check(`trade_id,timestamp,price,qty,side,crossed
9007199254740992,1,11,0.1,A,false
9007199254740992,1,11,0.1,B,true
9007199254740993,1,11,0.1,A,true\n`, 0);
  expect(result).toMatchObject({
    status: 'PASS', paired_fills: 1, unpaired_fills: 1, distinct_trades: 2,
    duplicates: 0, side_flips: 0, volume_after: '0.2', buy_after: '0.1', sell_after: '0.1',
  });
});

it('leaves direction unresolved rather than trusting the first conflicting row', async () => {
  const result = await check('id,ts,p,q,side\n1,1,1,1,A\n1,1,1,1,B\n', 2);
  expect(result).toMatchObject({ duplicates: 1, side_flips: 1, unknown_after: '1' });
});

it.each(['', '2,1,1,NaN,B', '2,1,1,1,?', '2,,1,1,B'])('rejects invalid data: %s', async bad => {
  const path = join(dir, 'bad.csv');
  writeFileSync(path, 'id,ts,p,q,side\n' + bad);
  expect(await runCli('check-trades', path)).toBe(2);
  expect(process.stdout.write).not.toHaveBeenCalled();
});

it('preserves microsecond timestamps and fixed-point quantities in ZSTD Parquet', async () => {
  // Same tid and price. Microseconds: 123451, 123452, 123452.
  // Sizes: 1.00000000000000001, 1.00000000000000001, 1.00000000000000002.
  expect(await runCli('check-trades', 'tests/fixtures/precision.parquet', '--format', 'json')).toBe(0);
  expect(stdoutJson()).toMatchObject({ distinct_trades: 3, volume_after: '3.00000000000000004' });
});
