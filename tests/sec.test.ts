import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OxArchiveError, PlanRequiredError } from '@0xarchive/sdk';
import { transformKeys } from '../src/lib/http.js';
import { captureIo, lastError, runCli, stdoutJson, stdoutText } from './helpers.js';

// SEC EDGAR: `oxa sec filings list|get`, `oxa sec documents list|get`,
// `oxa sec facts history`, `oxa sec companies list` and `oxa hip3 filings list`.
// Each test parses a real argument vector with the command tree against a
// stubbed `client.sec` and `client.hyperliquid.hip3.filings` (SDK 1.23.0),
// with bodies in the shapes the /v1/sec routes and /v1/hyperliquid/hip3/filings
// return, camelCased as the SDK returns them. The filings, facts and company
// are NVIDIA's as SEC EDGAR records them; the reaction mids are xyz:NVDA's
// book around its 2026-11-17 results 8-K.

const sdk = vi.hoisted(() => {
  const fresh = () => ({
    sec: {
      filings: { list: vi.fn(), get: vi.fn(), documents: vi.fn(), document: vi.fn() },
      facts: { history: vi.fn() },
      companies: { list: vi.fn() },
    } as Record<string, any> | undefined,
    hip3Filings: { list: vi.fn() } as Record<string, any> | undefined,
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
    get sec() {
      return sdk.state.client.sec;
    }
    get hyperliquid() {
      return { hip3: { filings: sdk.state.client.hip3Filings } };
    }
  }
  return { ...actual, OxArchive };
});

const camel = (raw: unknown): any => transformKeys(raw);

const ACCESSION = '0001045810-26-000088';
const ACCEPTED = '2026-11-17T21:20:51.000Z';
const ACCEPTED_MS = 1_794_950_451_000;
const FOLDER = 'https://www.sec.gov/Archives/edgar/data/1045810/000104581026000088';
const CURSOR = `${ACCEPTED_MS}_${ACCESSION}`;

const EARNINGS_8K = {
  accession: ACCESSION,
  form: '8-K',
  items: [
    { code: '2.02', title: 'Results of Operations and Financial Condition' },
    { code: '9.01', title: 'Financial Statements and Exhibits' },
  ],
  accepted_at: ACCEPTED,
  accepted_at_ms: ACCEPTED_MS,
  filed_date: '2026-11-17',
  period_of_report: '2026-11-17',
  // Loaded from SEC's archive: the time 0xArchive first held it was not recorded.
  observed_at: null,
  observed_at_ms: null,
  companies: [{ cik: 1045810, name: 'NVIDIA CORP' }],
  primary_document: 'nvda-20261117.htm',
  size_bytes: 1062246,
  is_xbrl: true,
  is_inline_xbrl: true,
  url: `${FOLDER}/nvda-20261117.htm`,
  index_url: `${FOLDER}/${ACCESSION}-index.htm`,
};

const point = (time: string, timeMs: number, mid: number | null, move?: number | null) => ({
  time,
  time_ms: timeMs,
  mid,
  book_time: mid === null ? null : time,
  book_time_ms: mid === null ? null : timeMs,
  ...(move === undefined ? {} : { move_pct: move }),
});

const REACTION = {
  status: 'final',
  at: point(ACCEPTED, ACCEPTED_MS, 160.36),
  '5m': point('2026-11-17T21:25:51.000Z', 1_794_950_751_000, 158.785, -0.98),
  '1h': point('2026-11-17T22:20:51.000Z', 1_794_954_051_000, 157.97, -1.49),
  '24h': point('2026-11-18T21:20:51.000Z', 1_795_036_851_000, 151.45499999999998, -5.55),
  next_open: point('2026-11-18T14:30:00.000Z', 1_795_012_200_000, 159.215, -0.71),
  measured_at: '2026-11-18T21:21:52.000Z',
};

const FIRST_REPORT = {
  taxonomy: 'us-gaap',
  concept: 'NetIncomeLoss',
  unit: 'USD',
  period_start: '2016-02-01',
  period_end: '2016-05-01',
  value: 196000000,
  accession: '0001045810-16-000275',
  form: '10-Q',
  fy: 2017,
  fp: 'Q1',
  filed_date: '2016-05-25',
  frame: null,
  accepted_at: '2016-05-25T20:55:13.000Z',
  accepted_at_ms: 1_464_209_713_000,
  reports: 1,
  first_value: 196000000,
  first_accession: '0001045810-16-000275',
};

const NVIDIA = {
  cik: 1045810,
  name: 'NVIDIA CORP',
  tickers: ['NVDA'],
  exchanges: ['Nasdaq'],
  entity_type: 'operating',
  sic: '3674',
  sic_description: 'Semiconductors & Related Devices',
  former_names: ['NVIDIA CORP/CA'],
  markets: ['cash:NVDA', 'xyz:NVDA'].map((symbol) => ({ venue: 'hip3', symbol })),
};

function sdkPage(data: unknown, meta: Record<string, unknown> = {}) {
  const m = camel({ count: Array.isArray(data) ? data.length : 1, request_id: 'req-1', ...meta });
  return { data: camel(data), nextCursor: m.nextCursor, hasMore: m.hasMore ?? m.nextCursor !== undefined, meta: m };
}

function apiError(status: number, errorCode: string, message: string, extra: Record<string, unknown> = {}): OxArchiveError {
  const body = camel({ success: false, code: status, error_code: errorCode, error: message, request_id: 'req-err', ...extra });
  return new OxArchiveError(message, status, 'req-err', errorCode, { param: body.param, validValues: body.validValues, body });
}

const sec = () => sdk.state.client.sec!;

describe('oxa sec', () => {
  let dir: string;

  beforeEach(() => {
    sdk.reset();
    captureIo();
    vi.stubEnv('OXA_API_KEY', 'test-key');
    dir = mkdtempSync(join(tmpdir(), 'oxa-sec-'));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  describe('filings list', () => {
    it('sends every filter and keeps the cursor', async () => {
      sec().filings.list.mockResolvedValue(sdkPage([EARNINGS_8K], { has_more: true, next_cursor: CURSOR }));
      const code = await runCli(
        'sec', 'filings', 'list', '--ticker', 'NVDA', '--form', '8-K, 10-Q,8-K', '--items', '2.02',
        '--start', '2026-11-01T00:00:00Z', '--end', ACCEPTED, '--limit', '1',
      );
      expect(code).toBe(0);
      expect(sdk.state.apiKeys).toEqual(['test-key']);
      expect(sec().filings.list).toHaveBeenCalledWith({
        ticker: 'NVDA',
        form: ['8-K', '10-Q'],
        items: ['2.02'],
        start: Date.parse('2026-11-01T00:00:00Z'),
        end: ACCEPTED_MS,
        limit: 1,
      });
      const out = stdoutJson();
      expect(out.data[0]).toMatchObject({ accession: ACCESSION, acceptedAtMs: ACCEPTED_MS, indexUrl: `${FOLDER}/${ACCESSION}-index.htm` });
      expect(out.nextCursor).toBe(CURSOR);
      expect(out.has_more).toBe(true);
      expect(out.meta).toBeUndefined();
    });

    it('sends nothing for the defaults, and a CIK or market as given', async () => {
      sec().filings.list.mockResolvedValue(sdkPage([], { has_more: false }));
      expect(await runCli('sec', 'filings', 'list')).toBe(0);
      expect(sec().filings.list).toHaveBeenLastCalledWith({});
      expect(stdoutJson()).toMatchObject({ data: [], nextCursor: null, has_more: false });
      expect(await runCli('sec', 'filings', 'list', '--cik', '0001045810', '--cursor', CURSOR)).toBe(0);
      expect(sec().filings.list).toHaveBeenLastCalledWith({ cik: '0001045810', cursor: CURSOR });
      expect(await runCli('sec', 'filings', 'list', '--market', 'xyz:NVDA')).toBe(0);
      expect(sec().filings.list).toHaveBeenLastCalledWith({ market: 'xyz:NVDA' });
    });

    it('a company without --start sends no start and keeps paging through an empty page while has_more is true', async () => {
      // One bounded window of the company's history held no filing; the cursor continues further back.
      const edge = '1668988800000_0000000000-00-000000';
      sec().filings.list.mockResolvedValue(sdkPage([], { has_more: true, next_cursor: edge }));
      expect(await runCli('sec', 'filings', 'list', '--ticker', 'NVDA', '--cursor', CURSOR)).toBe(0);
      expect(sec().filings.list).toHaveBeenLastCalledWith({ ticker: 'NVDA', cursor: CURSOR });
      expect(stdoutJson()).toEqual({ data: [], nextCursor: edge, has_more: true });
      expect(await runCli('sec', 'filings', 'list', '--ticker', 'NVDA', '--cursor', CURSOR, '--format', 'pretty')).toBe(0);
      const text = stdoutText();
      expect(text).toContain('No filings on this page; more of the window follows.');
      expect(text).toContain(`rerun with --cursor ${edge}`);
    });

    it('an explicit --start beyond the per-request range comes back as historical_range_exceeded (exit code 3)', async () => {
      sec().filings.list.mockRejectedValue(
        apiError(400, 'historical_range_exceeded', 'Maximum range is 1460 days per request. Requested range is 17152 days.'),
      );
      expect(await runCli('sec', 'filings', 'list', '--ticker', 'NVDA', '--start', '1980-01-02T05:00:00Z')).toBe(3);
      expect((lastError() as unknown as Record<string, unknown>).error_code).toBe('historical_range_exceeded');
    });

    it('prints the filings and the next-page hint in pretty output', async () => {
      sec().filings.list.mockResolvedValue(sdkPage([EARNINGS_8K], { has_more: true, next_cursor: CURSOR }));
      expect(await runCli('sec', 'filings', 'list', '--ticker', 'NVDA', '--format', 'pretty')).toBe(0);
      const text = stdoutText();
      expect(text).toContain('SEC Filings, 1 filings');
      expect(text).toContain(ACCEPTED);
      expect(text).toContain('2.02, 9.01');
      expect(text).toContain('NVIDIA CORP');
      expect(text).toContain(`rerun with --cursor ${CURSOR}`);
      expect(text).toContain('Source: SEC EDGAR.');
    });

    it('writes the page to --out and prints a summary', async () => {
      const out = join(dir, 'filings.json');
      sec().filings.list.mockResolvedValue(sdkPage([EARNINGS_8K], { has_more: false }));
      expect(await runCli('sec', 'filings', 'list', '--ticker', 'NVDA', '--out', out)).toBe(0);
      expect(JSON.parse(readFileSync(out, 'utf8')).data).toHaveLength(1);
      expect(stdoutJson()).toEqual({ written_to: out, records: 1, ticker: 'NVDA', has_more: false, nextCursor: null });
    });

    it.each([
      [['--cik', '1045810', '--ticker', 'NVDA'], 'Pass one of --cik, --ticker, --market, not --cik and --ticker.'],
      [['--ticker', 'NVDA', '--market', 'xyz:NVDA'], 'Pass one of --cik, --ticker, --market, not --ticker and --market.'],
      [['--cik', '12345678901'], '--cik must be a CIK: up to 10 digits, leading zeros allowed (got 12345678901).'],
      [['--items', '2.2'], '--items "2.2" is not a Form 8-K item code (such as 2.02).'],
      [['--form', ','], '--form needs at least one value, comma-separated.'],
      [['--form', Array.from({ length: 21 }, (_, i) => `F${i}`).join(',')], '--form takes at most 20 values (got 21).'],
      [['--limit', '201'], '--limit must be a whole number from 1 to 200 (got 201)'],
      [['--start', ACCEPTED, '--end', '2026-11-01T00:00:00Z'], '--start must not be after --end'],
    ])('refuses %j before any request', async (args, message) => {
      expect(await runCli('sec', 'filings', 'list', ...args)).toBe(2);
      expect(lastError()).toEqual({ error: message, code: 2, type: 'validation' });
      expect(sec().filings.list).not.toHaveBeenCalled();
    });

    it('a market that is not a company comes back as the API error', async () => {
      sec().filings.list.mockRejectedValue(
        apiError(404, 'not_found', 'xyz:CL is not a company that files with the SEC.', { param: 'market' }),
      );
      expect(await runCli('sec', 'filings', 'list', '--market', 'xyz:CL')).not.toBe(0);
      expect(lastError().error).toContain('xyz:CL is not a company that files with the SEC.');
    });

    it('a Free key is told which plans include SEC filings', async () => {
      sec().filings.list.mockRejectedValue(
        new PlanRequiredError('SEC filings are included with the Build, Pro, Scale and Enterprise plans.', 403, 'req-err', 'forbidden', {
          datatype: 'sec_filings',
          requiredPlans: ['build', 'pro', 'scale', 'enterprise'],
          upgradeUrl: 'https://www.0xarchive.io/pricing',
        }),
      );
      expect(await runCli('sec', 'filings', 'list')).not.toBe(0);
      const error = lastError() as unknown as Record<string, unknown>;
      expect(error.error).toContain('Build, Pro, Scale and Enterprise');
      expect(error.required_plans).toEqual(['build', 'pro', 'scale', 'enterprise']);
    });
  });

  describe('filings get <accession>', () => {
    it('gets one filing as JSON', async () => {
      sec().filings.get.mockResolvedValue(camel(EARNINGS_8K));
      expect(await runCli('sec', 'filings', 'get', ACCESSION)).toBe(0);
      expect(sec().filings.get).toHaveBeenCalledWith(ACCESSION);
      expect(stdoutJson()).toMatchObject({ form: '8-K', primaryDocument: 'nvda-20261117.htm', isInlineXbrl: true, observedAt: null, observedAtMs: null });
    });

    it('prints its filers, items and links in pretty output', async () => {
      sec().filings.get.mockResolvedValue(camel(EARNINGS_8K));
      expect(await runCli('sec', 'filings', 'get', ACCESSION, '--format', 'pretty')).toBe(0);
      const text = stdoutText();
      expect(text).toContain(`8-K ${ACCESSION}`);
      expect(text).toContain('NVIDIA CORP (CIK 1045810)');
      expect(text).toContain('Results of Operations and Financial Condition');
      expect(text).toContain(`${FOLDER}/nvda-20261117.htm`);
      // observed_at is null for a filing loaded from SEC's archive: never "null" or a 1970 time.
      expect(text).toContain("Observed: not recorded (loaded from SEC's archive)");
      expect(text).not.toContain('1970');
    });

    it('prints the time 0xArchive first held a filing the live poll caught', async () => {
      const observed = '2026-12-19T21:31:02.000Z';
      sec().filings.get.mockResolvedValue(camel({ ...EARNINGS_8K, observed_at: observed, observed_at_ms: Date.parse(observed) }));
      expect(await runCli('sec', 'filings', 'get', ACCESSION, '--format', 'pretty')).toBe(0);
      expect(stdoutText()).toContain(`Observed: ${observed}`);
    });

    it('refuses what is not an accession number before any request', async () => {
      expect(await runCli('sec', 'filings', 'get', '1045810')).toBe(2);
      expect(lastError().error).toBe('An accession number is required, such as 0001045810-26-000088 (got "1045810").');
      expect(sec().filings.get).not.toHaveBeenCalled();
    });
  });

  describe('facts history', () => {
    it('sends the concept, window and --as-of as Unix ms, and keeps meta.asOf', async () => {
      sec().facts.history.mockResolvedValue(sdkPage([FIRST_REPORT], { as_of: '2016-11-22T21:00:00.000Z' }));
      const code = await runCli(
        'sec', 'facts', 'history', '--ticker', 'NVDA', '--concept', 'us-gaap:NetIncomeLoss', '--unit', 'USD',
        '--start', '2016-04-01', '--end', '2016-05-31', '--as-of', '2016-11-22T21:00:00Z',
      );
      expect(code).toBe(0);
      expect(sec().facts.history).toHaveBeenCalledWith({
        ticker: 'NVDA',
        concept: 'us-gaap:NetIncomeLoss',
        unit: 'USD',
        start: Date.parse('2016-04-01'),
        end: Date.parse('2016-05-31'),
        asOf: Date.parse('2016-11-22T21:00:00Z'),
      });
      const out = stdoutJson();
      expect(out.data[0]).toMatchObject({ periodEnd: '2016-05-01', value: 196000000, firstValue: 196000000, reports: 1 });
      expect(out.meta).toEqual({ asOf: '2016-11-22T21:00:00.000Z' });
    });

    it('prints the periods with the first-reported value in pretty output', async () => {
      // The same quarter as NVIDIA's Q3 10-Q reported it (a retrospective accounting change).
      const revised = { ...FIRST_REPORT, value: 208000000, accession: '0001045810-16-000353', fp: 'Q3', reports: 2 };
      sec().facts.history.mockResolvedValue(sdkPage([revised]));
      expect(await runCli('sec', 'facts', 'history', '--cik', '1045810', '--concept', 'NetIncomeLoss', '--format', 'pretty')).toBe(0);
      const text = stdoutText();
      expect(text).toContain('NetIncomeLoss (1045810), 1 periods');
      expect(text).toContain('As of: now');
      expect(text).toContain('208000000');
      expect(text).toContain('196000000');
    });

    it.each([
      [['--concept', 'NetIncomeLoss'], '--cik or --ticker is required.'],
      [['--ticker', 'NVDA'], '--concept is required: an XBRL concept such as NetIncomeLoss or us-gaap:Revenues.'],
      [['--cik', '1045810', '--ticker', 'NVDA', '--concept', 'NetIncomeLoss'], 'Pass one of --cik, --ticker, not --cik and --ticker.'],
    ])('refuses %j before any request', async (args, message) => {
      expect(await runCli('sec', 'facts', 'history', ...args)).toBe(2);
      expect(lastError()).toEqual({ error: message, code: 2, type: 'validation' });
      expect(sec().facts.history).not.toHaveBeenCalled();
    });

    it('has no --market', async () => {
      expect(await runCli('sec', 'facts', 'history', '--market', 'xyz:NVDA', '--concept', 'NetIncomeLoss')).not.toBe(0);
      expect(sec().facts.history).not.toHaveBeenCalled();
    });
  });

  describe('companies list [query]', () => {
    it('sends the query and limit', async () => {
      sec().companies.list.mockResolvedValue(camel([NVIDIA]));
      expect(await runCli('sec', 'companies', 'list', 'nvidia', '--limit', '5')).toBe(0);
      expect(sec().companies.list).toHaveBeenCalledWith({ q: 'nvidia', limit: 5 });
      expect(stdoutJson()[0]).toMatchObject({ cik: 1045810, sicDescription: 'Semiconductors & Related Devices' });
    });

    it('takes the query as --q, and nothing for the companies with a market', async () => {
      sec().companies.list.mockResolvedValue(camel([NVIDIA]));
      expect(await runCli('sec', 'companies', 'list', '--q', 'NVDA')).toBe(0);
      expect(sec().companies.list).toHaveBeenLastCalledWith({ q: 'NVDA' });
      expect(await runCli('sec', 'companies', 'list', '--format', 'pretty')).toBe(0);
      expect(sec().companies.list).toHaveBeenLastCalledWith({});
      const text = stdoutText();
      expect(text).toContain('SEC Companies with a Hyperliquid market, 1');
      expect(text).toContain('cash:NVDA, xyz:NVDA');
    });

    it.each([
      [['NVDA', '--q', 'AAPL'], 'Pass the search once: as the argument or as --q, not both.'],
      [['--limit', '101'], '--limit must be a whole number from 1 to 100 (got 101)'],
    ])('refuses %j before any request', async (args, message) => {
      expect(await runCli('sec', 'companies', 'list', ...args)).toBe(2);
      expect(lastError().error).toBe(message);
      expect(sec().companies.list).not.toHaveBeenCalled();
    });
  });

  describe('an SDK install without client.sec', () => {
    it.each([[['sec', 'filings', 'list']], [['sec', 'filings', 'get', ACCESSION]], [['sec', 'facts', 'history', '--ticker', 'NVDA', '--concept', 'Revenues']], [['sec', 'companies', 'list']]])(
      'names the SDK floor for %j',
      async (args) => {
        sdk.state.client.sec = undefined;
        expect(await runCli(...args)).toBe(5);
        expect(lastError().error).toBe('Support for SEC filings requires @0xarchive/sdk 1.23.0 or newer. Reinstall @0xarchive/cli to pick it up.');
      },
    );

    it('names the SDK floor when an SEC method is missing', async () => {
      delete sdk.state.client.sec!.facts.history;
      expect(await runCli('sec', 'companies', 'list')).toBe(5);
      expect(lastError().error).toContain('requires @0xarchive/sdk 1.23.0 or newer');
    });
  });
});

// The 8-K's documents as the text loader read them (descriptions from SEC's
// index page). original_length is illustrative.
const doc = (seq: number, type: string, filename: string, description: string | null, size: number, textLength: number, omitted: string | null) => ({
  accession: ACCESSION,
  seq,
  type,
  filename,
  description,
  markup: omitted === null ? 'html' : null,
  size,
  text_available: omitted === null,
  text_length: textLength,
  original_length: omitted === null ? size : 0,
  text_truncated: false,
  text_omitted: omitted,
  url: `${FOLDER}/${filename}`,
});

const DOCUMENTS = [
  doc(1, '8-K', 'nvda-20261117.htm', '8-K', 26826, 4347, null),
  doc(2, 'EX-99.1', 'q3fy27pr.htm', 'EX-99.1', 347955, 25330, null),
  doc(5, 'EX-101.SCH', 'nvda-20261117.xsd', 'XBRL TAXONOMY EXTENSION SCHEMA DOCUMENT', 2140, 0, 'xbrl'),
  doc(8, 'GRAPHIC', 'nvdalogoa19.jpg', 'NVDA LOGO', 18540, 0, 'attachment'),
];

/** The press release's first characters as held; pages below are shortened to pieces of them. */
const PRESS_RELEASE_START =
  'NVIDIA Announces Financial Results for Third Quarter Fiscal 2027\n•Revenue of $115.8 billion, up 103% from a year ago\n•Data Center revenue of $107.6 billion, up ';

const textPage = (text: string, offset: number, length: number) => ({
  accession: ACCESSION,
  seq: 2,
  type: 'EX-99.1',
  filename: 'q3fy27pr.htm',
  description: 'EX-99.1',
  markup: 'html',
  format: 'text',
  text,
  offset,
  length,
  text_length: 25330,
  text_truncated: false,
  url: `${FOLDER}/q3fy27pr.htm`,
});

describe('oxa sec documents list and get', () => {
  let dir: string;

  beforeEach(() => {
    sdk.reset();
    captureIo();
    vi.stubEnv('OXA_API_KEY', 'test-key');
    dir = mkdtempSync(join(tmpdir(), 'oxa-sec-docs-'));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  const filings = () => sdk.state.client.sec!.filings;

  it('documents lists the filing\'s documents as JSON', async () => {
    filings().documents.mockResolvedValue(sdkPage(DOCUMENTS));
    expect(await runCli('sec', 'documents', 'list', ACCESSION)).toBe(0);
    expect(filings().documents).toHaveBeenCalledWith(ACCESSION);
    const out = stdoutJson();
    expect(out.data.map((d: any) => [d.seq, d.textAvailable, d.textOmitted])).toEqual([
      [1, true, null],
      [2, true, null],
      [5, false, 'xbrl'],
      [8, false, 'attachment'],
    ]);
    expect(out.meta).toBeUndefined();
  });

  it('documents prints which documents have text in pretty output', async () => {
    filings().documents.mockResolvedValue(sdkPage(DOCUMENTS));
    expect(await runCli('sec', 'documents', 'list', ACCESSION, '--format', 'pretty')).toBe(0);
    const text = stdoutText();
    expect(text).toContain(`Documents of ${ACCESSION}, 4 documents`);
    expect(text).toContain('q3fy27pr.htm');
    expect(text).toContain('25330');
    expect(text).toContain('no (attachment)');
    expect(text).toContain('NVDA LOGO');
  });

  it('documents keeps the notice of a filing whose text is not held', async () => {
    const notice = 'The text of this filing is not held. Filing text is being loaded from SEC\'s daily feed archive (1995-09-15 onward); coverage grows daily until complete.';
    filings().documents.mockResolvedValue(sdkPage([], { notice, coverage_from: '2026-12-04T05:00:00.000Z' }));
    expect(await runCli('sec', 'documents', 'list', '0000002488-90-000001')).toBe(0);
    expect(stdoutJson().meta).toEqual({ notice, coverageFrom: '2026-12-04T05:00:00.000Z' });
  });

  it('document sends --as, --limit and --cursor and prints the page envelope', async () => {
    filings().document.mockResolvedValue(sdkPage(textPage(PRESS_RELEASE_START, 0, 1000), { has_more: true, next_cursor: 'c1000' }));
    expect(await runCli('sec', 'documents', 'get', ACCESSION, '2', '--as', 'original', '--limit', '1000', '--cursor', 'c0')).toBe(0);
    expect(filings().document).toHaveBeenCalledWith(ACCESSION, 2, { format: 'original', limit: 1000, cursor: 'c0' });
    const out = stdoutJson();
    expect(out.data).toMatchObject({ seq: 2, textLength: 25330, offset: 0, length: 1000 });
    expect(out.data.text).toBe(PRESS_RELEASE_START);
    expect(out).toMatchObject({ nextCursor: 'c1000', has_more: true });
  });

  it('document prints the text and the next-page hint in pretty output', async () => {
    filings().document.mockResolvedValue(sdkPage(textPage(PRESS_RELEASE_START, 0, 1000), { has_more: true, next_cursor: 'c1000' }));
    expect(await runCli('sec', 'documents', 'get', ACCESSION, '2', '--format', 'pretty')).toBe(0);
    expect(filings().document).toHaveBeenCalledWith(ACCESSION, 2, {});
    const text = stdoutText();
    expect(text).toContain('EX-99.1 q3fy27pr.htm (document 2 of');
    expect(text).toContain('1 to 1000 of 25330');
    expect(text).toContain('NVIDIA Announces Financial Results for Third Quarter Fiscal 2027');
    expect(text).toContain('rerun with --cursor c1000');
  });

  it('document --all follows every page and writes the text itself to stdout', async () => {
    const a = PRESS_RELEASE_START.slice(0, 65);
    const b = PRESS_RELEASE_START.slice(65);
    filings()
      .document.mockResolvedValueOnce(sdkPage(textPage(a, 0, a.length), { has_more: true, next_cursor: `c${a.length}` }))
      .mockResolvedValueOnce(sdkPage(textPage(b, a.length, b.length), { has_more: false }));
    expect(await runCli('sec', 'documents', 'get', ACCESSION, '2', '--all', '--limit', '1000')).toBe(0);
    expect(filings().document).toHaveBeenNthCalledWith(1, ACCESSION, 2, { limit: 1000 });
    expect(filings().document).toHaveBeenNthCalledWith(2, ACCESSION, 2, { limit: 1000, cursor: `c${a.length}` });
    expect(stdoutText()).toBe(`${PRESS_RELEASE_START}\n`);
  });

  it('document --all --out writes the text to the file and a JSON summary', async () => {
    const out = join(dir, 'press-release.txt');
    filings().document.mockResolvedValue(sdkPage(textPage(PRESS_RELEASE_START, 0, 160), { has_more: false }));
    expect(await runCli('sec', 'documents', 'get', ACCESSION, '2', '--all', '--out', out)).toBe(0);
    expect(readFileSync(out, 'utf8')).toBe(PRESS_RELEASE_START);
    expect(stdoutJson()).toEqual({
      written_to: out,
      accession: ACCESSION,
      seq: 2,
      format: 'text',
      characters: [...PRESS_RELEASE_START].length,
      pages: 1,
      url: `${FOLDER}/q3fy27pr.htm`,
    });
  });

  it('document --all stops when a page repeats its cursor', async () => {
    filings().document.mockResolvedValue(sdkPage(textPage('x', 0, 1), { has_more: true, next_cursor: 'c1' }));
    expect(await runCli('sec', 'documents', 'get', ACCESSION, '2', '--all')).not.toBe(0);
    expect(lastError().error).toContain('cursor it was sent');
  });

  it('a document without text comes back as the API error naming SEC\'s copy', async () => {
    const message = `Document 8 of filing ${ACCESSION} has no text held (attachment: an image, PDF, spreadsheet or archive). SEC's copy: ${FOLDER}/nvdalogoa19.jpg`;
    filings().document.mockRejectedValue(apiError(404, 'not_found', message));
    expect(await runCli('sec', 'documents', 'get', ACCESSION, '8')).not.toBe(0);
    expect(lastError().error).toContain(`${FOLDER}/nvdalogoa19.jpg`);
  });

  it.each([
    [['sec', 'documents', 'get', ACCESSION, '0'], 'A document sequence number is required (1, 2, ...), from "oxa sec documents list <accession>" (got "0").'],
    [['sec', 'documents', 'get', ACCESSION, 'x'], 'A document sequence number is required (1, 2, ...), from "oxa sec documents list <accession>" (got "x").'],
    [['sec', 'documents', 'get', 'nvda', '2'], 'An accession number is required, such as 0001045810-26-000088 (got "nvda").'],
    [['sec', 'documents', 'get', ACCESSION, '2', '--as', 'html'], 'Invalid --as "html". Must be text or original.'],
    [['sec', 'documents', 'get', ACCESSION, '2', '--limit', '999'], '--limit must be a whole number from 1000 to 1000000 (got 999)'],
    [['sec', 'documents', 'get', ACCESSION, '2', '--all', '--cursor', 'c1000'], '--all reads every page from the start; leave out --cursor.'],
    [['sec', 'documents', 'list', '1045810'], 'An accession number is required, such as 0001045810-26-000088 (got "1045810").'],
  ])('refuses %j before any request', async (args, message) => {
    expect(await runCli(...args)).toBe(2);
    expect(lastError()).toEqual({ error: message, code: 2, type: 'validation' });
    expect(filings().document).not.toHaveBeenCalled();
    expect(filings().documents).not.toHaveBeenCalled();
  });

  it('names the SDK floor on an SDK without the filing text', async () => {
    delete filings().documents;
    expect(await runCli('sec', 'documents', 'list', ACCESSION)).toBe(5);
    expect(lastError().error).toBe('Support for SEC filing text requires @0xarchive/sdk 1.23.0 or newer. Reinstall @0xarchive/cli to pick it up.');
  });
});

describe('oxa hip3 filings list', () => {
  let dir: string;

  beforeEach(() => {
    sdk.reset();
    captureIo();
    vi.stubEnv('OXA_API_KEY', 'test-key');
    dir = mkdtempSync(join(tmpdir(), 'oxa-hip3-filings-'));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  const list = () => sdk.state.client.hip3Filings!.list;

  it('sends the filters and keeps the reaction and the page meta', async () => {
    list().mockResolvedValue(
      sdkPage([{ ...EARNINGS_8K, markets: [{ symbol: 'xyz:NVDA', cik: 1045810, reaction: REACTION }] }], {
        symbol: 'xyz:NVDA',
        venue: 'hip3',
        has_more: false,
      }),
    );
    const code = await runCli('hip3', 'filings', 'list', '--symbol', 'xyz:NVDA', '--form', '8-K', '--items', '2.02,9.01', '--start', '2026-02-16T16:57:00Z', '--limit', '10');
    expect(code).toBe(0);
    expect(list()).toHaveBeenCalledWith({
      symbol: 'xyz:NVDA',
      form: ['8-K'],
      items: ['2.02', '9.01'],
      start: Date.parse('2026-02-16T16:57:00Z'),
      limit: 10,
    });
    const out = stdoutJson();
    const reaction = out.data[0].markets[0].reaction;
    expect(reaction['5m']).toMatchObject({ mid: 158.785, movePct: -0.98 });
    expect(reaction.nextOpen).toMatchObject({ time: '2026-11-18T14:30:00.000Z', mid: 159.215, movePct: -0.71 });
    expect(out.meta).toEqual({ symbol: 'xyz:NVDA', venue: 'hip3' });
  });

  it('prints one row per market, with a reaction not measured yet and null mids', async () => {
    const measuring = { ...REACTION, status: 'measuring', '1h': point('2026-11-17T22:20:51.000Z', 1_794_954_051_000, null, null) };
    list().mockResolvedValue(
      sdkPage(
        [
          {
            ...EARNINGS_8K,
            markets: [
              { symbol: 'cash:NVDA', cik: 1045810, reaction: null },
              { symbol: 'xyz:NVDA', cik: 1045810, reaction: measuring },
            ],
          },
        ],
        { has_more: true, next_cursor: CURSOR },
      ),
    );
    expect(await runCli('hip3', 'filings', 'list', '--format', 'pretty')).toBe(0);
    const text = stdoutText();
    expect(text).toContain('HIP-3 Filings, 1 filings');
    expect(text).toContain('cash:NVDA');
    expect(text).toContain('not measured');
    expect(text).toContain('measuring');
    expect(text).toContain('-0.98%');
    expect(text).toContain('null');
    expect(text).toContain('For information only; not investment advice.');
    expect(text).toContain(`rerun with --cursor ${CURSOR}`);
  });

  it('keeps the cursor of an empty page while has_more is true', async () => {
    list().mockResolvedValue(sdkPage([], { has_more: true, next_cursor: '1771261020000_0000000000-00-000000' }));
    expect(await runCli('hip3', 'filings', 'list', '--symbol', 'xyz:NVDA', '--cursor', CURSOR)).toBe(0);
    expect(list()).toHaveBeenCalledWith({ symbol: 'xyz:NVDA', cursor: CURSOR });
    expect(stdoutJson()).toMatchObject({ data: [], nextCursor: '1771261020000_0000000000-00-000000', has_more: true });
  });

  it('shows the coverage notice for a start before the first HIP-3 order book', async () => {
    const notice = 'HIP-3 filings start with the HIP-3 order books; earlier filings of these companies are at /v1/sec/filings.';
    list().mockResolvedValue(sdkPage([], { has_more: false, coverage_from: '2026-02-16T16:57:00.000Z', notice }));
    expect(await runCli('hip3', 'filings', 'list', '--start', '2026-01-01', '--end', '2026-02-01')).toBe(0);
    expect(stdoutJson().meta).toEqual({ notice, coverageFrom: '2026-02-16T16:57:00.000Z' });
  });

  it('refuses a bad item code and limit before any request', async () => {
    expect(await runCli('hip3', 'filings', 'list', '--items', '202')).toBe(2);
    expect(await runCli('hip3', 'filings', 'list', '--limit', '0')).toBe(2);
    expect(list()).not.toHaveBeenCalled();
  });

  it('names the SDK floor on an SDK without HIP-3 filings', async () => {
    sdk.state.client.hip3Filings = undefined;
    expect(await runCli('hip3', 'filings', 'list')).toBe(5);
    expect(lastError().error).toBe('Support for HIP-3 filings requires @0xarchive/sdk 1.23.0 or newer. Reinstall @0xarchive/cli to pick it up.');
  });
});
