import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { captureIo, lastError, runCli, stdoutJson, stdoutText } from './helpers.js';

beforeEach(() => {
  captureIo();
  vi.stubEnv('OXA_API_KEY', 'must-not-leak');
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each([['hyperliquid', 'candles'], ['lighter', 'trades']])('samples %s %s without auth', async (venue, dataset) => {
  const row = { timestamp: '2026-11-09T00:00:00Z', symbol: 'BTC', price: '1', close: 1 };
  const fetch = vi.fn().mockResolvedValue(Response.json({ rows: [{ row }] }));
  vi.stubGlobal('fetch', fetch);
  expect(await runCli('sample', venue, dataset, '--format', 'json')).toBe(0);
  expect(fetch).toHaveBeenCalledTimes(1);
  const [url, init] = fetch.mock.calls[0];
  expect(new URL(url).origin).toBe('https://datasets-server.huggingface.co');
  expect(new URL(url).searchParams.get('config')).toBe(`${venue}_${dataset === 'trades' ? 'trades' : 'candles_1m'}`);
  expect(JSON.stringify([url, init, stdoutText()])).not.toContain('must-not-leak');
  expect(new Headers(init.headers).has('authorization')).toBe(false);
  const report = stdoutJson();
  expect(report.row).toEqual(row);
  expect(report.cli).toContain(`${dataset} history --exchange ${venue} --symbol BTC`);
  expect(report.python).toContain(`${venue}.${dataset}.history(`);
  // integration= arrived in oxarchive 1.24.0; older installs reject it.
  expect(report.python).toMatch(/^# Needs oxarchive 1\.24\.0 or later: pip install -U oxarchive\n/);
  expect(report.rest).toContain(`/v1/${venue}/${dataset}/BTC?`);
  expect(report.signup).toContain('utm_source=sample&utm_medium=devtool&utm_campaign=devtools-2026-12');
});

it.each(['pretty', 'json'])('keeps full precision outside pretty volume display (%s)', async format => {
  const row = {
    timestamp: '2026-11-09T00:00:00Z', symbol: 'BTC', close: 0.12345678901234567,
    volume: 106.69771000000003, quote_volume: 7981450.339820002,
  };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ rows: [{ row }] })));
  expect(await runCli('sample', '--format', format)).toBe(0);
  if (format === 'json') {
    expect(stdoutJson().row).toEqual(row);
  } else {
    expect(stdoutText()).toContain(JSON.stringify({ ...row, volume: 106.69771, quote_volume: 7981450.33982 }, null, 2));
  }
});

it('rejects unsupported datasets before fetching', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  expect(await runCli('sample', 'lighter', 'unknown')).toBe(2);
  expect(fetch).not.toHaveBeenCalled();
});

it.each([[], [{ row: { symbol: 'BTC;echo unsafe', timestamp: '2026-11-09T00:00:00Z' } }]])(
  'never emits commands for missing or unsafe rows: %j', async (...rows) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ rows })));
    expect(await runCli('sample')).toBe(4);
    expect(lastError().error).toContain('Hugging Face');
    expect(stdoutText()).toBe('');
  },
);
