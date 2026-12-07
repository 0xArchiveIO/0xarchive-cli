// `oxa sports ...`: sports odds through the SDK's sports resource. Main game
// lines (moneyline, spread and total) matched across venues, one canonical
// event per game: the leagues and venues served, each venue's coverage, the
// events, one event, each venue's prices now or at an instant, and every price
// change over a window. Every plan, Free included.

import { resolveApiKey, createClient } from '../lib/client.js';
import { validateFormat, prettyHeader, prettyField, prettyTable, prettyDim, EXIT, exitError } from '../lib/output.js';
import { handleError } from '../lib/errors.js';
import { parseTimestamp } from '../lib/time.js';
import { parseChoice, parseIntInRange } from '../lib/params.js';
import { getSportsResource, type SportsResource } from '../lib/sdk.js';
import { cell, emitDocument, emitPage, field, pickMeta, printMore, toPage } from '../lib/emit.js';
import { compact } from '../lib/positions.js';

/** The market filters the odds routes accept. */
export const SPORTS_MARKETS = ['moneyline', 'spread', 'total'] as const;

/** The event statuses the events route filters on. */
export const SPORTS_EVENT_STATUSES = ['scheduled', 'live', 'final', 'postponed', 'cancelled'] as const;

const LINES = ['main', 'all'] as const;
const OUTCOMES = ['canonical', 'all'] as const;

/** Largest pages the events and history routes accept. */
export const SPORTS_EVENTS_MAX_LIMIT = 1000;
export const SPORTS_HISTORY_MAX_LIMIT = 5000;

/** The response meta that changes how a sports response reads. */
const EVENT_META = ['eventId', 'asOf', 'notice', 'coverageFrom'] as const;
const PAGE_META = ['eventId', 'notice', 'coverageFrom'] as const;

interface BaseOptions {
  apiKey?: string;
  format: string;
}

interface CoverageOptions extends BaseOptions {
  venues?: string;
  start?: string;
  end?: string;
}

interface EventsOptions extends BaseOptions {
  league?: string;
  status?: string;
  venue?: string;
  start?: string;
  end?: string;
  limit?: string;
  cursor?: string;
  out?: string;
}

interface EventOptions extends BaseOptions {
  out?: string;
}

interface OddsOptions extends BaseOptions {
  market?: string;
  venues?: string;
  lines?: string;
  outcomes?: string;
  timestamp?: string;
  out?: string;
}

interface HistoryOptions extends BaseOptions {
  market?: string;
  venues?: string;
  outcomes?: string;
  start?: string;
  end?: string;
  limit?: string;
  cursor?: string;
  out?: string;
}

/** `--venues hip4,kalshi` as a list of slugs, or undefined for every venue. */
function parseVenues(raw: string | undefined): string[] | undefined {
  if (raw === undefined) return undefined;
  const list = [...new Set(raw.split(',').map((v) => v.trim()).filter((v) => v !== ''))];
  if (list.length === 0) {
    exitError('--venues needs at least one venue slug, comma-separated (see "oxa sports venues").', EXIT.VALIDATION);
  }
  return list;
}

function eventIdArg(raw: string | undefined): string {
  const id = (raw ?? '').trim();
  if (id === '') {
    exitError('An event id is required: take one from "oxa sports events".', EXIT.VALIDATION);
  }
  return id;
}

function timeWindow(options: { start?: string; end?: string }): { start?: number; end?: number } {
  const start = options.start !== undefined ? parseTimestamp(options.start, 'start') : undefined;
  const end = options.end !== undefined ? parseTimestamp(options.end, 'end') : undefined;
  if (start !== undefined && end !== undefined && start > end) {
    exitError('--start must not be after --end', EXIT.VALIDATION);
  }
  return { start, end };
}

/** Run one sports call, mapping failures to exit codes. */
async function withSports(options: BaseOptions, run: (sports: SportsResource) => Promise<void>): Promise<void> {
  const apiKey = resolveApiKey(options.apiKey);
  const sports = getSportsResource(createClient(apiKey));
  try {
    await run(sports);
    process.exit(EXIT.SUCCESS);
  } catch (error) {
    handleError(error, apiKey);
  }
}

function rows(data: unknown): unknown[] {
  return Array.isArray(data) ? data : [];
}

function teamName(team: unknown): string {
  return cell(field(team, 'name', 'abbr', 'teamId', 'team_id'));
}

/** One row per outcome: venue, market, line, side and price. */
function oddsRows(venues: unknown): string[][] {
  const out: string[][] = [];
  for (const v of rows(venues)) {
    for (const m of rows(field(v, 'markets'))) {
      for (const o of rows(field(m, 'outcomes'))) {
        out.push([
          cell(field(v, 'venue')),
          cell(field(m, 'marketType', 'market_type')),
          cell(field(o, 'line') ?? null),
          field(m, 'main') ? 'yes' : 'no',
          cell(field(o, 'side')),
          cell(field(o, 'prob') ?? null),
          cell(field(o, 'american') ?? null),
          cell(field(o, 'bidProb', 'bid_prob') ?? null),
          cell(field(field(o, 'feeAdjusted', 'fee_adjusted'), 'prob') ?? null),
          cell(field(o, 'status')),
          cell(field(o, 'time', 'observedAt', 'observed_at')),
        ]);
      }
    }
  }
  return out;
}

const ODDS_HEADERS = ['Venue', 'Market', 'Line', 'Main', 'Side', 'Prob', 'American', 'Bid', 'Fee-adj Prob', 'Status', 'Time (UTC)'];

function printOdds(venues: unknown): void {
  const table = oddsRows(venues);
  const notCollected = rows(venues)
    .filter((v) => field(v, 'collected') === false)
    .map((v) => cell(field(v, 'venue')));
  if (notCollected.length) prettyField('Not collecting', notCollected.join(', '));
  if (table.length === 0) {
    prettyDim('No prices.');
    return;
  }
  const shown = table.slice(0, 40);
  prettyTable(ODDS_HEADERS, shown);
  if (table.length > shown.length) prettyDim(`... and ${table.length - shown.length} more (use JSON output for every price)`);
}

// ── leagues ─────────────────────────────────────────────────────────────

export async function sportsLeaguesCommand(options: BaseOptions): Promise<void> {
  const format = validateFormat(options.format);
  await withSports(options, async (sports) => {
    const leagues = await sports.leagues.list();
    emitDocument(leagues, { format }, () => {
      prettyHeader(`Sports Leagues, ${leagues.length} leagues`);
      if (leagues.length === 0) {
        prettyDim('No leagues.');
        return;
      }
      prettyTable(
        ['League', 'Name', 'Sport', 'Way', 'Venues'],
        leagues.map((l) => [
          cell(field(l, 'league')),
          cell(field(l, 'name')),
          cell(field(l, 'sport')),
          cell(field(l, 'way')),
          rows(field(l, 'venues')).map(String).join(', '),
        ]),
      );
    });
  });
}

// ── venues ──────────────────────────────────────────────────────────────

export async function sportsVenuesCommand(options: BaseOptions): Promise<void> {
  const format = validateFormat(options.format);
  await withSports(options, async (sports) => {
    const venues = await sports.venues.list();
    emitDocument(venues, { format }, () => {
      prettyHeader(`Sports Venues, ${venues.length} venues`);
      if (venues.length === 0) {
        prettyDim('No venues.');
        return;
      }
      prettyTable(
        ['Venue', 'Name', 'Kind', 'Price Format', 'Clock', 'Bid', 'Fee Schedule', 'Available From'],
        venues.map((v) => [
          cell(field(v, 'venue')),
          cell(field(v, 'name')),
          cell(field(v, 'kind')),
          cell(field(v, 'priceFormat', 'price_format')),
          cell(field(v, 'clock')),
          field(v, 'hasBid', 'has_bid') ? 'yes' : 'no',
          cell(field(field(v, 'feeSchedule', 'fee_schedule'), 'schedule') ?? 'none'),
          cell(field(v, 'availableFrom', 'available_from') ?? null),
        ]),
      );
    });
  });
}

// ── coverage ────────────────────────────────────────────────────────────

export async function sportsCoverageCommand(options: CoverageOptions): Promise<void> {
  const format = validateFormat(options.format);
  const venues = parseVenues(options.venues);
  const { start, end } = timeWindow(options);
  await withSports(options, async (sports) => {
    const coverage = await sports.coverage.get(compact({ venues, start, end }));
    emitDocument(coverage, { format }, () => {
      prettyHeader(`Sports Coverage, ${coverage.length} venues`);
      if (coverage.length === 0) {
        prettyDim('No venues.');
        return;
      }
      prettyTable(
        ['Venue', 'Available From', 'Gaps'],
        coverage.map((c) => [
          cell(field(c, 'venue')),
          cell(field(c, 'availableFrom', 'available_from') ?? null),
          String(rows(field(c, 'gaps')).length),
        ]),
      );
      const gaps = coverage.flatMap((c) =>
        rows(field(c, 'gaps')).map((g) => [
          cell(field(c, 'venue')),
          cell(field(g, 'from')),
          cell(field(g, 'to') ?? 'open'),
          cell(field(g, 'reason')),
        ]),
      );
      if (gaps.length) {
        process.stdout.write('\n');
        prettyTable(['Venue', 'Gap From (UTC)', 'Gap To (UTC)', 'Reason'], gaps.slice(0, 40));
        if (gaps.length > 40) prettyDim(`... and ${gaps.length - 40} more`);
      }
    });
  });
}

// ── events ──────────────────────────────────────────────────────────────

export async function sportsEventsCommand(options: EventsOptions): Promise<void> {
  const format = validateFormat(options.format);
  const status = parseChoice(options.status, 'status', SPORTS_EVENT_STATUSES);
  const limit = parseIntInRange(options.limit, 'limit', 1, SPORTS_EVENTS_MAX_LIMIT);
  const { start, end } = timeWindow(options);
  if (options.cursor !== undefined && start === undefined) {
    // The default start moves with the clock, and the API binds a cursor to its window.
    exitError('--cursor pages a window: pass the same --start (and --end) as the first page.', EXIT.VALIDATION);
  }
  const league = options.league?.trim() || undefined;
  const venue = options.venue?.trim() || undefined;
  await withSports(options, async (sports) => {
    const result = await sports.events.list(compact({ league, status, venue, start, end, limit, cursor: options.cursor }));
    const page = toPage(result);
    const meta = pickMeta(result.meta, PAGE_META);
    if (meta) page.meta = meta;
    const events = rows(page.data);

    emitPage(page, { format, out: options.out }, compact({ league, status, venue }), () => {
      prettyHeader(`Sports Events, ${events.length} events`);
      prettyField('League', league ?? 'all');
      prettyField('Notice', field(meta, 'notice') as string | undefined);
      if (events.length === 0) {
        prettyDim(page.has_more ? 'No events on this page; more of the window follows.' : 'No events in this window.');
        printMore(0, 0, page);
        return;
      }
      const shown = events.slice(0, 30);
      prettyTable(
        ['Start (UTC)', 'League', 'Away', 'Home', 'Status', 'Venues', 'Event ID'],
        shown.map((e) => [
          cell(field(e, 'scheduledStart', 'scheduled_start')),
          cell(field(e, 'league')),
          teamName(field(e, 'away')),
          teamName(field(e, 'home')),
          cell(field(e, 'status')),
          rows(field(e, 'venues')).map((v) => cell(field(v, 'venue'))).join(', '),
          cell(field(e, 'eventId', 'event_id')),
        ]),
      );
      printMore(shown.length, events.length, page);
    });
  });
}

// ── event <event_id> ────────────────────────────────────────────────────

export async function sportsEventCommand(eventIdRaw: string, options: EventOptions): Promise<void> {
  const format = validateFormat(options.format);
  const eventId = eventIdArg(eventIdRaw);
  await withSports(options, async (sports) => {
    const result = await sports.events.get(eventId);
    const page = toPage(result);
    const meta = pickMeta(result.meta, EVENT_META);
    if (meta) page.meta = meta;
    const event = page.data;

    emitPage(page, { format, out: options.out }, { event_id: eventId }, () => {
      prettyHeader(
        `${teamName(field(event, 'away'))} at ${teamName(field(event, 'home'))} (${cell(field(event, 'leagueName', 'league_name', 'league'))})`,
      );
      prettyField('Event ID', cell(field(event, 'eventId', 'event_id')));
      prettyField('Scheduled start', field(event, 'scheduledStart', 'scheduled_start') as string | undefined);
      prettyField('Status', field(event, 'status') as string | undefined);
      if (field(event, 'homeKnown', 'home_known') === false) prettyField('Home and away', 'provisional');
      prettyField('Prices as of', field(meta, 'asOf') as string | undefined);
      prettyField('Notice', field(meta, 'notice') as string | undefined);
      const listings = rows(field(event, 'venues'));
      if (listings.length) {
        process.stdout.write('\n');
        prettyTable(
          ['Venue', 'Venue Event ID', 'Title', 'Method', 'Confidence'],
          listings.map((v) => [
            cell(field(v, 'venue')),
            cell(field(v, 'venueEventId', 'venue_event_id')),
            cell(field(v, 'title') ?? null),
            cell(field(v, 'method')),
            cell(field(v, 'confidence')),
          ]),
        );
      }
      process.stdout.write('\n');
      printOdds(field(field(event, 'odds'), 'venues'));
    });
  });
}

// ── odds <event_id> ─────────────────────────────────────────────────────

export async function sportsOddsCommand(eventIdRaw: string, options: OddsOptions): Promise<void> {
  const format = validateFormat(options.format);
  const eventId = eventIdArg(eventIdRaw);
  const market = parseChoice(options.market, 'market', SPORTS_MARKETS);
  const lines = parseChoice(options.lines, 'lines', LINES);
  const outcomes = parseChoice(options.outcomes, 'outcomes', OUTCOMES);
  const venues = parseVenues(options.venues);
  const timestamp = options.timestamp !== undefined ? parseTimestamp(options.timestamp, 'timestamp') : undefined;
  await withSports(options, async (sports) => {
    const filters = compact({ market, venues, lines, outcomes });
    const result =
      timestamp === undefined
        ? await sports.odds.current(eventId, filters)
        : await sports.odds.get(eventId, { ...filters, timestamp });
    const page = toPage(result);
    const meta = pickMeta(result.meta, EVENT_META);
    if (meta) page.meta = meta;

    emitPage(page, { format, out: options.out }, { event_id: eventId }, () => {
      prettyHeader(`Sports Odds, event ${eventId}`);
      prettyField('As of', field(meta, 'asOf') as string | undefined);
      prettyField('Market', market ?? 'all');
      prettyField('Lines', lines ?? 'main');
      prettyField('Notice', field(meta, 'notice') as string | undefined);
      process.stdout.write('\n');
      printOdds(field(page.data, 'venues'));
      const other = rows(field(page.data, 'venues')).reduce<number>(
        (n, v) => n + rows(field(v, 'otherOutcomes', 'other_outcomes')).length,
        0,
      );
      if (other > 0) prettyDim(`${other} outcomes off the canonical lines (otherOutcomes) are in the JSON output.`);
    });
  });
}

// ── history <event_id> ──────────────────────────────────────────────────

export async function sportsHistoryCommand(eventIdRaw: string, options: HistoryOptions): Promise<void> {
  const format = validateFormat(options.format);
  const eventId = eventIdArg(eventIdRaw);
  const market = parseChoice(options.market, 'market', SPORTS_MARKETS);
  const outcomes = parseChoice(options.outcomes, 'outcomes', OUTCOMES);
  const venues = parseVenues(options.venues);
  const limit = parseIntInRange(options.limit, 'limit', 1, SPORTS_HISTORY_MAX_LIMIT);
  const { start, end } = timeWindow(options);
  if (options.cursor !== undefined && end === undefined) {
    // The default end is now, and the API binds a cursor to its window.
    exitError('--cursor pages a window: pass the same --start and --end as the first page.', EXIT.VALIDATION);
  }
  await withSports(options, async (sports) => {
    const result = await sports.odds.history(
      eventId,
      compact({ market, venues, outcomes, start, end, limit, cursor: options.cursor }),
    );
    const page = toPage(result);
    const meta = pickMeta(result.meta, PAGE_META);
    if (meta) page.meta = meta;
    const changes = rows(page.data);

    emitPage(page, { format, out: options.out }, { event_id: eventId }, () => {
      prettyHeader(`Sports Odds History, event ${eventId}, ${changes.length} changes`);
      prettyField('Market', market ?? 'all');
      prettyField('Notice', field(meta, 'notice') as string | undefined);
      prettyField('Coverage from', field(meta, 'coverageFrom') as string | undefined);
      if (changes.length === 0) {
        prettyDim('No price changes in this window.');
        printMore(0, 0, page);
        return;
      }
      const shown = changes.slice(0, 30);
      prettyTable(
        ['Time (UTC)', 'Venue', 'Market', 'Side', 'Line', 'Prob', 'American', 'Status', 'Kind'],
        shown.map((r) => [
          cell(field(r, 'time', 'observedAt', 'observed_at')),
          cell(field(r, 'venue')),
          cell(field(r, 'marketType', 'market_type')),
          cell(field(r, 'side')),
          cell(field(r, 'line') ?? null),
          cell(field(r, 'prob') ?? null),
          cell(field(r, 'american') ?? null),
          cell(field(r, 'status')),
          cell(field(r, 'kind')),
        ]),
      );
      printMore(shown.length, changes.length, page);
    });
  });
}
