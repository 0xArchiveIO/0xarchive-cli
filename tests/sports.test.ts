import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OxArchiveError } from '@0xarchive/sdk';
import { transformKeys } from '../src/lib/http.js';
import { captureIo, lastError, runCli, stdoutJson, stdoutText } from './helpers.js';

// Sports odds: `oxa sports leagues|venues|coverage|events|event|odds|history`.
// Each test parses a real argument vector with the command tree against a
// stubbed `client.sports` surface (SDK 1.21.0), with bodies in the shapes the
// /v1/sports routes return, camelCased as the SDK returns them.

const sdk = vi.hoisted(() => {
  const fresh = () => ({
    sports: {
      leagues: { list: vi.fn() },
      venues: { list: vi.fn() },
      coverage: { get: vi.fn() },
      events: { list: vi.fn(), get: vi.fn() },
      odds: { current: vi.fn(), get: vi.fn(), history: vi.fn() },
    } as Record<string, any> | undefined,
  });
  const state = { client: fresh(), apiKeys: [] as string[] };
  return {
    state,
    reset() {
      state.client = fresh();
      state.apiKeys = [];
    },
  };
});

vi.mock('@0xarchive/sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@0xarchive/sdk')>();
  class OxArchive {
    constructor(options: { apiKey: string }) {
      sdk.state.apiKeys.push(options.apiKey);
    }
    get sports() {
      return sdk.state.client.sports;
    }
    get hyperliquid() {
      return {};
    }
  }
  return { ...actual, OxArchive };
});

const EVENT_ID = '01900000-0000-7000-8000-000000000001';
const START = '2026-12-06T00:00:00Z';
const END = '2026-12-14T00:00:00Z';
const START_MS = Date.parse(START);
const END_MS = Date.parse(END);

const camel = (raw: unknown): any => transformKeys(raw);

const LEAGUES = camel([
  { league: 'nfl', name: 'NFL', sport: 'american_football', way: 2, venues: ['hip4', 'kalshi'] },
  { league: 'epl', name: 'Premier League', sport: 'soccer', way: 3, venues: ['polymarket'] },
]);

const VENUES = camel([
  {
    venue: 'kalshi',
    name: 'Kalshi',
    kind: 'prediction_market',
    price_format: 'probability',
    clock: 'observed',
    has_bid: true,
    fee_schedule: { schedule: 'kalshi-2026-10-24', effective_from: '2026-10-24', source: 'Kalshi fee schedule' },
    available_from: '2026-12-04T17:12:00.000Z',
    available_from_ms: 1796404320000,
  },
  {
    venue: 'polymarket',
    name: 'Polymarket',
    kind: 'prediction_market',
    price_format: 'probability',
    clock: 'venue',
    has_bid: true,
    fee_schedule: null,
    available_from: null,
    available_from_ms: null,
  },
]);

const COVERAGE = camel([
  {
    venue: 'kalshi',
    name: 'Kalshi',
    available_from: '2026-12-04T17:12:00.000Z',
    available_from_ms: 1796404320000,
    gaps: [{ from: '2026-12-05T03:00:00.000Z', from_ms: 1796439600000, to: null, to_ms: null, reason: 'not_collected' }],
  },
]);

const team = (id: string, name: string, abbr: string) => ({ team_id: id, name, short: name.split(' ').pop(), abbr });

const EVENT = {
  event_id: EVENT_ID,
  slug: 'nfl-buf-kc-2026-12-07',
  league: 'nfl',
  league_name: 'NFL',
  sport: 'american_football',
  home: team('nfl:kc', 'Kansas City Chiefs', 'KC'),
  away: team('nfl:buf', 'Buffalo Bills', 'BUF'),
  home_known: true,
  neutral_site: null,
  scheduled_start: '2026-12-07T21:25:00.000Z',
  scheduled_start_ms: 1796678700000,
  status: 'scheduled',
  venues: [{ venue: 'kalshi', venue_event_id: 'KXNFLGAME-26DEC07BUFKC', method: 'external_id', confidence: 1 }],
};

const outcome = (side: string, prob: number, extra: Record<string, unknown> = {}) => ({
  side,
  line: null,
  negated: false,
  market_id: 'KXNFLGAME-26DEC07BUFKC',
  outcome_id: side,
  status: 'open',
  phase: 'pre',
  prob,
  decimal: 1 / prob,
  american: prob > 0.5 ? -Math.round((prob / (1 - prob)) * 100) : Math.round(((1 - prob) / prob) * 100),
  bid_prob: prob - 0.01,
  price_native: prob,
  price_format: 'probability',
  fee_adjusted: { prob: prob + 0.0173, decimal: 1 / (prob + 0.0173), basis: 'published', schedule: 'kalshi-2026-10-24' },
  time: null,
  time_ms: null,
  observed_at: '2026-12-07T15:00:01.250Z',
  observed_at_ms: 1796655601250,
  ...extra,
});

const ODDS_VENUES = [
  {
    venue: 'kalshi',
    venue_name: 'Kalshi',
    venue_event_ids: ['KXNFLGAME-26DEC07BUFKC'],
    collected: true,
    markets: [{ market_type: 'moneyline', line: null, main: true, outcomes: [outcome('home', 0.56), outcome('away', 0.45)] }],
  },
  { venue: 'polymarket', venue_name: 'Polymarket', venue_event_ids: ['nfl-buf-kc'], collected: false, markets: [] },
];

const NOTICE = 'Polymarket was not collecting at 2026-12-07T15:00:00.000Z; no prices are shown for it.';

function sdkPage(data: unknown, meta: Record<string, unknown> = {}) {
  const m = camel({ count: Array.isArray(data) ? data.length : 1, request_id: 'req-1', ...meta });
  return { data: camel(data), nextCursor: m.nextCursor, hasMore: m.hasMore ?? m.nextCursor !== undefined, meta: m };
}

function apiError(status: number, errorCode: string, message: string, extra: Record<string, unknown> = {}): OxArchiveError {
  const body = camel({ success: false, code: status, error_code: errorCode, error: message, request_id: 'req-err', ...extra });
  return new OxArchiveError(message, status, 'req-err', errorCode, {
    param: body.param,
    validValues: body.validValues,
    body,
  });
}

describe('oxa sports', () => {
  let dir: string;

  beforeEach(() => {
    sdk.reset();
    captureIo();
    vi.stubEnv('OXA_API_KEY', 'test-key');
    dir = mkdtempSync(join(tmpdir(), 'oxa-sports-'));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  describe('leagues, venues, coverage', () => {
    it('prints the leagues as JSON', async () => {
      sdk.state.client.sports!.leagues.list.mockResolvedValue(LEAGUES);
      expect(await runCli('sports', 'leagues')).toBe(0);
      expect(sdk.state.apiKeys).toEqual(['test-key']);
      expect(stdoutJson()).toEqual(LEAGUES);
    });

    it('prints the venues with their floor and fee schedule in pretty output', async () => {
      sdk.state.client.sports!.venues.list.mockResolvedValue(VENUES);
      expect(await runCli('sports', 'venues', '--format', 'pretty')).toBe(0);
      const text = stdoutText();
      expect(text).toContain('Sports Venues, 2 venues');
      expect(text).toContain('kalshi-2026-10-24');
      expect(text).toContain('2026-12-04T17:12:00.000Z');
      expect(text).toContain('none');
    });

    it('sends the venues and window to coverage and prints the gaps', async () => {
      sdk.state.client.sports!.coverage.get.mockResolvedValue(COVERAGE);
      expect(
        await runCli('sports', 'coverage', '--venues', 'kalshi, polymarket,kalshi', '--start', START, '--end', END, '--format', 'pretty'),
      ).toBe(0);
      expect(sdk.state.client.sports!.coverage.get).toHaveBeenCalledWith({
        venues: ['kalshi', 'polymarket'],
        start: START_MS,
        end: END_MS,
      });
      const text = stdoutText();
      expect(text).toContain('Sports Coverage, 1 venues');
      expect(text).toContain('not_collected');
      expect(text).toContain('open');
    });

    it('sends no filters for the defaults', async () => {
      sdk.state.client.sports!.coverage.get.mockResolvedValue(COVERAGE);
      expect(await runCli('sports', 'coverage')).toBe(0);
      expect(sdk.state.client.sports!.coverage.get).toHaveBeenCalledWith({});
      expect(stdoutJson()).toEqual(COVERAGE);
    });
  });

  describe('events', () => {
    it('sends every filter and keeps the cursor', async () => {
      sdk.state.client.sports!.events.list.mockResolvedValue(sdkPage([EVENT], { next_cursor: 'se1.next', has_more: true }));
      const code = await runCli(
        'sports', 'events', '--league', 'nfl', '--status', 'scheduled', '--venue', 'kalshi',
        '--start', START, '--end', END, '--limit', '1',
      );
      expect(code).toBe(0);
      expect(sdk.state.client.sports!.events.list).toHaveBeenCalledWith({
        league: 'nfl', status: 'scheduled', venue: 'kalshi', start: START_MS, end: END_MS, limit: 1,
      });
      const out = stdoutJson();
      expect(out.data[0]).toMatchObject({ eventId: EVENT_ID, leagueName: 'NFL', scheduledStartMs: 1796678700000 });
      expect(out.nextCursor).toBe('se1.next');
      expect(out.has_more).toBe(true);
      expect(out.meta).toBeUndefined();
    });

    it('sends a cursor alone unchanged, with no window added', async () => {
      sdk.state.client.sports!.events.list.mockResolvedValue(sdkPage([], { has_more: false }));
      expect(await runCli('sports', 'events', '--cursor', 'se1.next')).toBe(0);
      expect(sdk.state.client.sports!.events.list).toHaveBeenCalledWith({ cursor: 'se1.next' });
      expect(stdoutJson()).toMatchObject({ data: [], nextCursor: null, has_more: false });
    });

    it('sends a cursor with the filters and window as given', async () => {
      sdk.state.client.sports!.events.list.mockResolvedValue(sdkPage([], { has_more: false }));
      expect(await runCli('sports', 'events', '--league', 'nfl', '--start', START, '--cursor', 'se1.next')).toBe(0);
      expect(sdk.state.client.sports!.events.list).toHaveBeenCalledWith({ league: 'nfl', start: START_MS, cursor: 'se1.next' });
    });

    it('prints the games and the next-page hint in pretty output', async () => {
      sdk.state.client.sports!.events.list.mockResolvedValue(sdkPage([EVENT], { next_cursor: 'se1.next', has_more: true }));
      expect(await runCli('sports', 'events', '--start', START, '--format', 'pretty')).toBe(0);
      const text = stdoutText();
      expect(text).toContain('Sports Events, 1 events');
      expect(text).toContain('Buffalo Bills');
      expect(text).toContain('Kansas City Chiefs');
      expect(text).toContain(EVENT_ID);
      expect(text).toContain('rerun with --cursor se1.next');
    });

    it('writes the page to --out and prints a summary', async () => {
      const out = join(dir, 'events.json');
      sdk.state.client.sports!.events.list.mockResolvedValue(sdkPage([EVENT], { next_cursor: 'se1.next', has_more: true }));
      expect(await runCli('sports', 'events', '--league', 'nfl', '--out', out)).toBe(0);
      expect(JSON.parse(readFileSync(out, 'utf8')).data).toHaveLength(1);
      expect(stdoutJson()).toEqual({ written_to: out, records: 1, league: 'nfl', has_more: true, nextCursor: 'se1.next' });
    });

    it.each([
      [['--status', 'over'], 'Invalid --status "over". Must be scheduled, live, final, postponed, or cancelled.'],
      [['--limit', '1001'], '--limit must be a whole number from 1 to 1000 (got 1001)'],
      [['--start', END, '--end', START], '--start must not be after --end'],
      [['--venue', 'kalshi,polymarket'], '--venue takes one venue slug (see "oxa sports venues").'],
    ])('refuses %j before any request', async (args, message) => {
      expect(await runCli('sports', 'events', ...args)).toBe(2);
      expect(lastError()).toEqual({ error: message, code: 2, type: 'validation' });
      expect(sdk.state.client.sports!.events.list).not.toHaveBeenCalled();
    });
  });

  describe('event <event_id>', () => {
    const detail = {
      ...EVENT,
      venues: [
        {
          ...EVENT.venues[0],
          venue_name: 'Kalshi',
          title: 'Buffalo at Kansas City',
          participant_a: 'Buffalo',
          participant_b: 'Kansas City',
          participant_a_is_home: false,
          scheduled_start: '2026-12-07T21:25:00.000Z',
          scheduled_start_ms: 1796678700000,
          start_precision: 'exact',
          status: 'scheduled',
        },
      ],
      odds: { venues: ODDS_VENUES },
    };

    it('gets the event and keeps its meta', async () => {
      sdk.state.client.sports!.events.get.mockResolvedValue(
        sdkPage(detail, { event_id: EVENT_ID, as_of: '2026-12-07T15:00:02.000Z', notice: NOTICE }),
      );
      expect(await runCli('sports', 'event', EVENT_ID)).toBe(0);
      expect(sdk.state.client.sports!.events.get).toHaveBeenCalledWith(EVENT_ID);
      const out = stdoutJson();
      expect(out.data.venues[0]).toMatchObject({ venueName: 'Kalshi', participantAIsHome: false, startPrecision: 'exact' });
      expect(out.meta).toEqual({ eventId: EVENT_ID, asOf: '2026-12-07T15:00:02.000Z', notice: NOTICE });
      expect(out).toMatchObject({ nextCursor: null, has_more: false });
    });

    it('prints the game, its listings and its main lines in pretty output', async () => {
      sdk.state.client.sports!.events.get.mockResolvedValue(
        sdkPage(detail, { event_id: EVENT_ID, as_of: '2026-12-07T15:00:02.000Z', notice: NOTICE }),
      );
      expect(await runCli('sports', 'event', EVENT_ID, '--format', 'pretty')).toBe(0);
      const text = stdoutText();
      expect(text).toContain('Buffalo Bills at Kansas City Chiefs (NFL)');
      expect(text).toContain('Buffalo at Kansas City');
      expect(text).toContain('KXNFLGAME-26DEC07BUFKC');
      expect(text).toContain('Not collecting');
      expect(text).toContain('polymarket');
      expect(text).toContain('0.56');
      expect(text).toContain(NOTICE);
    });

    it('exits 2 with the event to use when the event was merged', async () => {
      const to = '01900000-0000-7000-8000-000000000009';
      sdk.state.client.sports!.events.get.mockRejectedValue(
        apiError(404, 'not_found', `Sports event ${EVENT_ID} was merged into ${to}; use that id.`, { merged_into: to }),
      );
      expect(await runCli('sports', 'event', EVENT_ID)).toBe(2);
      expect(lastError()).toMatchObject({
        error: `Sports event ${EVENT_ID} was merged into ${to}; use that id.`,
        error_code: 'not_found',
        request_id: 'req-err',
        status: 404,
      });
    });

    it('refuses a blank id before any request', async () => {
      expect(await runCli('sports', 'event', ' ')).toBe(2);
      expect(lastError().error).toBe('An event id is required: take one from "oxa sports events".');
      expect(sdk.state.client.sports!.events.get).not.toHaveBeenCalled();
    });
  });

  describe('odds <event_id>', () => {
    it('reads the prices now through odds.current with the filters', async () => {
      sdk.state.client.sports!.odds.current.mockResolvedValue(
        sdkPage({ event_id: EVENT_ID, venues: ODDS_VENUES }, { event_id: EVENT_ID, as_of: '2026-12-07T15:00:00.000Z', notice: NOTICE }),
      );
      const code = await runCli(
        'sports', 'odds', EVENT_ID, '--market', 'moneyline', '--venues', 'kalshi,polymarket', '--lines', 'all', '--outcomes', 'all',
      );
      expect(code).toBe(0);
      expect(sdk.state.client.sports!.odds.current).toHaveBeenCalledWith(EVENT_ID, {
        market: 'moneyline', venues: ['kalshi', 'polymarket'], lines: 'all', outcomes: 'all',
      });
      expect(sdk.state.client.sports!.odds.get).not.toHaveBeenCalled();
      const out = stdoutJson();
      expect(out.data.venues[0].markets[0].outcomes[0]).toMatchObject({ side: 'home', prob: 0.56, bidProb: 0.55 });
      expect(out.data.venues[1]).toMatchObject({ venue: 'polymarket', collected: false });
      expect(out.meta).toEqual({ eventId: EVENT_ID, asOf: '2026-12-07T15:00:00.000Z', notice: NOTICE });
    });

    it('reads the prices at --timestamp through odds.get', async () => {
      const at = '2026-12-07T12:00:00Z';
      sdk.state.client.sports!.odds.get.mockResolvedValue(sdkPage({ event_id: EVENT_ID, venues: ODDS_VENUES.slice(0, 1) }, { as_of: at }));
      expect(await runCli('sports', 'odds', EVENT_ID, '--timestamp', at, '--format', 'pretty')).toBe(0);
      expect(sdk.state.client.sports!.odds.get).toHaveBeenCalledWith(EVENT_ID, { timestamp: Date.parse(at) });
      expect(sdk.state.client.sports!.odds.current).not.toHaveBeenCalled();
      const text = stdoutText();
      expect(text).toContain(`Sports Odds, event ${EVENT_ID}`);
      expect(text).toContain(at);
      expect(text).toContain('moneyline');
      expect(text).toContain('0.5773');
    });

    it('prints the venues served when a venue is refused', async () => {
      sdk.state.client.sports!.odds.current.mockRejectedValue(
        apiError(400, 'invalid_parameter', "'nowhere' is not a sports venue here. Use one of: hip4, kalshi, polymarket, polymarket_us.", {
          param: 'venues',
          valid_values: ['hip4', 'kalshi', 'polymarket', 'polymarket_us'],
        }),
      );
      expect(await runCli('sports', 'odds', EVENT_ID, '--venues', 'nowhere')).toBe(2);
      expect(lastError()).toMatchObject({
        error_code: 'invalid_parameter',
        param: 'venues',
        valid_values: ['hip4', 'kalshi', 'polymarket', 'polymarket_us'],
      });
    });

    it.each([
      [['--market', 'props'], 'Invalid --market "props". Must be moneyline, spread, or total.'],
      [['--lines', 'alt'], 'Invalid --lines "alt". Must be main or all.'],
      [['--outcomes', 'yes'], 'Invalid --outcomes "yes". Must be canonical or all.'],
      [['--venues', ' , '], '--venues needs at least one venue slug, comma-separated (see "oxa sports venues").'],
    ])('refuses %j before any request', async (args, message) => {
      expect(await runCli('sports', 'odds', EVENT_ID, ...args)).toBe(2);
      expect(lastError()).toEqual({ error: message, code: 2, type: 'validation' });
      expect(sdk.state.client.sports!.odds.current).not.toHaveBeenCalled();
    });
  });

  describe('history <event_id>', () => {
    const rows = [0, 1].map((i) =>
      ({ venue: 'kalshi', market_type: 'moneyline', kind: i === 0 ? 'new' : 'change', ...outcome('home', 0.5 + i / 100) }),
    );

    it('sends the filters and window and keeps the cursor and notice', async () => {
      const notice = 'Kalshi prices were not collected from 2026-12-05 03:00 UTC to now; no prices are shown for that time.';
      sdk.state.client.sports!.odds.history.mockResolvedValue(
        sdkPage(rows, { event_id: EVENT_ID, next_cursor: 'sh1.next', has_more: true, notice }),
      );
      const code = await runCli(
        'sports', 'history', EVENT_ID, '--market', 'moneyline', '--venues', 'kalshi', '--outcomes', 'canonical',
        '--start', START, '--end', END, '--limit', '2',
      );
      expect(code).toBe(0);
      expect(sdk.state.client.sports!.odds.history).toHaveBeenCalledWith(EVENT_ID, {
        market: 'moneyline', venues: ['kalshi'], outcomes: 'canonical', start: START_MS, end: END_MS, limit: 2,
      });
      const out = stdoutJson();
      expect(out.data.map((r: any) => r.kind)).toEqual(['new', 'change']);
      expect(out.nextCursor).toBe('sh1.next');
      expect(out.has_more).toBe(true);
      expect(out.meta).toEqual({ eventId: EVENT_ID, notice });
    });

    it('prints the changes in pretty output', async () => {
      sdk.state.client.sports!.odds.history.mockResolvedValue(sdkPage(rows, { has_more: false }));
      expect(await runCli('sports', 'history', EVENT_ID, '--format', 'pretty')).toBe(0);
      const text = stdoutText();
      expect(text).toContain(`Sports Odds History, event ${EVENT_ID}, 2 changes`);
      expect(text).toContain('2026-12-07T15:00:01.250Z');
      expect(text).toContain('0.51');
      expect(text).toContain('change');
    });

    it('keeps coverageFrom for a window before coverage', async () => {
      sdk.state.client.sports!.odds.history.mockResolvedValue(
        sdkPage([], { has_more: false, coverage_from: '2026-12-04T17:12:00.000Z', notice: 'No data in the requested range.' }),
      );
      expect(await runCli('sports', 'history', EVENT_ID, '--start', '2026-11-01T00:00:00Z', '--end', '2026-11-02T00:00:00Z')).toBe(0);
      expect(stdoutJson().meta).toEqual({ coverageFrom: '2026-12-04T17:12:00.000Z', notice: 'No data in the requested range.' });
    });

    it.each([
      [['--limit', '5001'], '--limit must be a whole number from 1 to 5000 (got 5001)'],
      [['--market', 'winner'], 'Invalid --market "winner". Must be moneyline, spread, or total.'],
    ])('refuses %j before any request', async (args, message) => {
      expect(await runCli('sports', 'history', EVENT_ID, ...args)).toBe(2);
      expect(lastError()).toEqual({ error: message, code: 2, type: 'validation' });
      expect(sdk.state.client.sports!.odds.history).not.toHaveBeenCalled();
    });

    it('sends a cursor alone unchanged, with no window added', async () => {
      sdk.state.client.sports!.odds.history.mockResolvedValue(sdkPage([], { has_more: false }));
      expect(await runCli('sports', 'history', EVENT_ID, '--cursor', 'sh1.next')).toBe(0);
      expect(sdk.state.client.sports!.odds.history).toHaveBeenCalledWith(EVENT_ID, { cursor: 'sh1.next' });
    });

    it('sends a cursor with the filters and window as given', async () => {
      sdk.state.client.sports!.odds.history.mockResolvedValue(sdkPage([], { has_more: false }));
      expect(await runCli('sports', 'history', EVENT_ID, '--venues', 'kalshi', '--end', END, '--cursor', 'sh1.next')).toBe(0);
      expect(sdk.state.client.sports!.odds.history).toHaveBeenCalledWith(EVENT_ID, {
        venues: ['kalshi'], end: END_MS, cursor: 'sh1.next',
      });
    });
  });

  describe('an SDK install without client.sports', () => {
    it.each([
      [['sports', 'leagues']],
      [['sports', 'events']],
      [['sports', 'odds', EVENT_ID]],
    ])('names the SDK floor for %j', async (args) => {
      sdk.state.client.sports = undefined;
      expect(await runCli(...args)).toBe(5);
      expect(lastError().error).toBe(
        'Support for sports odds requires @0xarchive/sdk 1.21.0 or newer. Reinstall @0xarchive/cli to pick it up.',
      );
    });

    it('names the SDK floor when a sports method is missing', async () => {
      delete sdk.state.client.sports!.odds.history;
      expect(await runCli('sports', 'venues')).toBe(5);
      expect(lastError().error).toContain('requires @0xarchive/sdk 1.21.0 or newer');
    });
  });
});
