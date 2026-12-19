// `oxa sec <datatype> <verb>` and `oxa hip3 filings list`: SEC EDGAR data
// through the SDK's SEC resources. Filings with the time EDGAR accepted each one, to the second,
// one filing by accession number, the documents of a filing and the text of
// each, a company's reported XBRL values as known
// at any past time, companies with their Hyperliquid markets, and the filings
// of companies with a HIP-3 market with what each perp did after them.
// Source: SEC EDGAR. Build, Pro, Scale and Enterprise plans; 1 credit a call.

import fs from 'node:fs';
import path from 'node:path';
import { resolveApiKey, createClient } from '../lib/client.js';
import { validateFormat, prettyHeader, prettyField, prettyTable, prettyDim, outputJson, EXIT, exitError } from '../lib/output.js';
import { handleError } from '../lib/errors.js';
import { parseTimestamp } from '../lib/time.js';
import { parseChoice, parseIntInRange } from '../lib/params.js';
import {
  getHip3FilingsResource,
  getSecDocumentsResource,
  getSecResource,
  type Hip3FilingsResource,
  type SecDocumentsResource,
  type SecResource,
} from '../lib/sdk.js';
import { cell, emitDocument, emitPage, field, pickMeta, printMore, printNextPage, toPage } from '../lib/emit.js';
import { compact } from '../lib/positions.js';

/** Largest page the filings routes accept. */
export const SEC_FILINGS_MAX_LIMIT = 200;
/** Most companies one search returns. */
export const SEC_COMPANIES_MAX_LIMIT = 100;
/** Most values `--form` and `--items` take. */
export const SEC_FILTER_MAX_VALUES = 20;
/** The formats a document's text is served in (`--as`). */
export const SEC_DOCUMENT_FORMATS = ['text', 'original'] as const;
/** Characters per page of a document's text, fewest and most (the default). */
export const SEC_DOCUMENT_MIN_LIMIT = 1_000;
export const SEC_DOCUMENT_MAX_LIMIT = 1_000_000;

const ACCESSION_RE = /^\d{10}-\d{2}-\d{6}$/;
const CIK_RE = /^\d{1,10}$/;
const ITEM_RE = /^\d\.\d\d$/;

/** The response meta that changes how an SEC response reads. */
const PAGE_META = ['symbol', 'venue', 'notice', 'coverageFrom'] as const;
const FACTS_META = ['asOf'] as const;
const DOCUMENTS_META = ['notice', 'coverageFrom'] as const;

interface BaseOptions {
  apiKey?: string;
  format: string;
}

interface FilingsOptions extends BaseOptions {
  cik?: string;
  ticker?: string;
  market?: string;
  form?: string;
  items?: string;
  start?: string;
  end?: string;
  limit?: string;
  cursor?: string;
  out?: string;
}

interface Hip3FilingsOptions extends BaseOptions {
  symbol?: string;
  form?: string;
  items?: string;
  start?: string;
  end?: string;
  limit?: string;
  cursor?: string;
  out?: string;
}

interface FactsOptions extends BaseOptions {
  cik?: string;
  ticker?: string;
  concept?: string;
  unit?: string;
  start?: string;
  end?: string;
  asOf?: string;
  out?: string;
}

interface DocumentsOptions extends BaseOptions {
  out?: string;
}

interface DocumentOptions extends BaseOptions {
  as?: string;
  limit?: string;
  cursor?: string;
  all?: boolean;
  out?: string;
}

interface CompaniesOptions extends BaseOptions {
  q?: string;
  limit?: string;
}

function trimmed(raw: string | undefined): string | undefined {
  const t = raw?.trim();
  return t ? t : undefined;
}

/** `--form 8-K,10-Q` or `--items 2.02,9.01` as a list, or undefined when not given. */
function parseList(raw: string | undefined, flag: string, check?: (v: string) => boolean, what?: string): string[] | undefined {
  if (raw === undefined) return undefined;
  const list = [...new Set(raw.split(',').map((v) => v.trim()).filter((v) => v !== ''))];
  if (list.length === 0) {
    exitError(`--${flag} needs at least one value, comma-separated.`, EXIT.VALIDATION);
  }
  if (list.length > SEC_FILTER_MAX_VALUES) {
    exitError(`--${flag} takes at most ${SEC_FILTER_MAX_VALUES} values (got ${list.length}).`, EXIT.VALIDATION);
  }
  const bad = check ? list.find((v) => !check(v)) : undefined;
  if (bad !== undefined) {
    exitError(`--${flag} "${bad}" is not ${what}.`, EXIT.VALIDATION);
  }
  return list;
}

function parseCik(raw: string | undefined): string | undefined {
  const cik = trimmed(raw);
  if (cik === undefined) return undefined;
  if (!CIK_RE.test(cik) || Number(cik) === 0) {
    exitError(`--cik must be a CIK: up to 10 digits, leading zeros allowed (got ${cik}).`, EXIT.VALIDATION);
  }
  return cik;
}

/** One of `--cik`, `--ticker` and `--market` (the ones the command takes). */
function company(options: { cik?: string; ticker?: string; market?: string }, flags: readonly ('cik' | 'ticker' | 'market')[]) {
  const given = flags.filter((f) => trimmed(options[f]) !== undefined);
  if (given.length > 1) {
    exitError(`Pass one of ${flags.map((f) => `--${f}`).join(', ')}, not ${given.map((f) => `--${f}`).join(' and ')}.`, EXIT.VALIDATION);
  }
  return {
    cik: parseCik(options.cik),
    ticker: trimmed(options.ticker),
    market: trimmed(options.market),
  };
}

function timeWindow(options: { start?: string; end?: string }): { start?: number; end?: number } {
  const start = options.start !== undefined ? parseTimestamp(options.start, 'start') : undefined;
  const end = options.end !== undefined ? parseTimestamp(options.end, 'end') : undefined;
  if (start !== undefined && end !== undefined && start > end) {
    exitError('--start must not be after --end', EXIT.VALIDATION);
  }
  return { start, end };
}

function accessionArg(raw: string | undefined): string {
  const acc = (raw ?? '').trim();
  if (!ACCESSION_RE.test(acc)) {
    exitError(`An accession number is required, such as 0001045810-26-000088 (got "${acc}").`, EXIT.VALIDATION);
  }
  return acc;
}

function rows(data: unknown): unknown[] {
  return Array.isArray(data) ? data : [];
}

function itemCodes(filing: unknown): string {
  const codes = rows(field(filing, 'items')).map((i) => cell(field(i, 'code')));
  return codes.length ? codes.join(', ') : '-';
}

function companyNames(filing: unknown): string {
  return rows(field(filing, 'companies')).map((c) => cell(field(c, 'name'))).join('; ') || '-';
}

/** Run one SEC call, mapping failures to exit codes. */
async function withSec(options: BaseOptions, run: (sec: SecResource) => Promise<void>): Promise<void> {
  const apiKey = resolveApiKey(options.apiKey);
  const sec = getSecResource(createClient(apiKey));
  try {
    await run(sec);
    process.exit(EXIT.SUCCESS);
  } catch (error) {
    handleError(error, apiKey);
  }
}

// ── filings ─────────────────────────────────────────────────────────────

export async function secFilingsCommand(options: FilingsOptions): Promise<void> {
  const format = validateFormat(options.format);
  const { cik, ticker, market } = company(options, ['cik', 'ticker', 'market']);
  const form = parseList(options.form, 'form');
  const items = parseList(options.items, 'items', (v) => ITEM_RE.test(v), 'a Form 8-K item code (such as 2.02)');
  const limit = parseIntInRange(options.limit, 'limit', 1, SEC_FILINGS_MAX_LIMIT);
  const { start, end } = timeWindow(options);
  await withSec(options, async (sec) => {
    const result = await sec.filings.list(compact({ cik, ticker, market, form, items, start, end, limit, cursor: options.cursor }));
    const page = toPage(result);
    const meta = pickMeta(result.meta, PAGE_META);
    if (meta) page.meta = meta;
    const filings = rows(page.data);

    emitPage(page, { format, out: options.out }, compact({ cik, ticker, market }), () => {
      prettyHeader(`SEC Filings, ${filings.length} filings`);
      prettyField('Company', cik ?? ticker ?? market ?? 'all (the last 30 days by default)');
      if (filings.length === 0) {
        prettyDim(page.has_more ? 'No filings on this page; more of the window follows.' : 'No filings in this window.');
        printMore(0, 0, page);
        return;
      }
      const shown = filings.slice(0, 30);
      prettyTable(
        ['Accepted (UTC)', 'Form', 'Items', 'Companies', 'Accession'],
        shown.map((f) => [
          cell(field(f, 'acceptedAt', 'accepted_at') ?? null),
          cell(field(f, 'form')),
          itemCodes(f),
          companyNames(f),
          cell(field(f, 'accession')),
        ]),
      );
      printMore(shown.length, filings.length, page);
      prettyDim('Source: SEC EDGAR.');
    });
  });
}

// ── filing <accession> ──────────────────────────────────────────────────

export async function secFilingCommand(accessionRaw: string, options: BaseOptions): Promise<void> {
  const format = validateFormat(options.format);
  const accession = accessionArg(accessionRaw);
  await withSec(options, async (sec) => {
    const filing = await sec.filings.get(accession);
    emitDocument(filing, { format }, () => {
      prettyHeader(`${cell(field(filing, 'form'))} ${accession}`);
      prettyField('Companies', rows(field(filing, 'companies')).map((c) => `${cell(field(c, 'name'))} (CIK ${cell(field(c, 'cik'))})`).join('; '));
      prettyField('Accepted', cell(field(filing, 'acceptedAt', 'accepted_at') ?? null));
      // Null for filings loaded from SEC's archive, where the time 0xArchive
      // first held them was not recorded: shown as such, never as a time.
      const observed = field(filing, 'observedAt', 'observed_at');
      prettyField('Observed', observed === undefined ? "not recorded (loaded from SEC's archive)" : cell(observed));
      prettyField('Filed', field(filing, 'filedDate', 'filed_date') as string | undefined);
      prettyField('Period of report', cell(field(filing, 'periodOfReport', 'period_of_report') ?? null));
      for (const item of rows(field(filing, 'items'))) {
        prettyField(`Item ${cell(field(item, 'code'))}`, cell(field(item, 'title') ?? null));
      }
      prettyField('Primary document', cell(field(filing, 'primaryDocument', 'primary_document') ?? null));
      prettyField('Document', cell(field(filing, 'url') ?? null));
      prettyField('Index', field(filing, 'indexUrl', 'index_url') as string | undefined);
      prettyDim('Source: SEC EDGAR.');
    });
  });
}

// ── documents <accession> ───────────────────────────────────────────────

function seqArg(raw: string | undefined): number {
  const t = (raw ?? '').trim();
  const n = Number(t);
  if (!/^\d{1,6}$/.test(t) || n < 1) {
    exitError(`A document sequence number is required (1, 2, ...), from "oxa sec documents list <accession>" (got "${t}").`, EXIT.VALIDATION);
  }
  return n;
}

/** Run one call on the filing-text resource, mapping failures to exit codes. */
async function withDocuments(options: BaseOptions, run: (docs: SecDocumentsResource) => Promise<void>): Promise<void> {
  const apiKey = resolveApiKey(options.apiKey);
  const docs = getSecDocumentsResource(createClient(apiKey));
  try {
    await run(docs);
    process.exit(EXIT.SUCCESS);
  } catch (error) {
    handleError(error, apiKey);
  }
}

export async function secDocumentsCommand(accessionRaw: string, options: DocumentsOptions): Promise<void> {
  const format = validateFormat(options.format);
  const accession = accessionArg(accessionRaw);
  await withDocuments(options, async (docs) => {
    const result = await docs.documents(accession);
    const page = toPage(result);
    const meta = pickMeta(result.meta, DOCUMENTS_META);
    if (meta) page.meta = meta;
    const list = rows(page.data);

    emitPage(page, { format, out: options.out }, { accession }, () => {
      prettyHeader(`Documents of ${accession}, ${list.length} documents`);
      prettyField('Notice', field(meta, 'notice') as string | undefined);
      prettyField('Coverage from', field(meta, 'coverageFrom') as string | undefined);
      if (list.length === 0) {
        prettyDim('No documents held for this filing.');
        return;
      }
      prettyTable(
        ['Seq', 'Type', 'File', 'Description', 'Markup', 'Size', 'Text', 'Characters'],
        list.map((d) => {
          const held = field(d, 'textAvailable', 'text_available') === true;
          return [
            cell(field(d, 'seq')),
            cell(field(d, 'type')),
            cell(field(d, 'filename') ?? null),
            cell(field(d, 'description') ?? null),
            cell(field(d, 'markup') ?? null),
            cell(field(d, 'size')),
            held ? 'yes' : `no (${cell(field(d, 'textOmitted', 'text_omitted') ?? null)})`,
            held ? cell(field(d, 'textLength', 'text_length')) : '-',
          ];
        }),
      );
      prettyDim('Read one with "oxa sec documents get <accession> <seq>". Source: SEC EDGAR.');
    });
  });
}

// ── document <accession> <seq> ──────────────────────────────────────────

/** Write text exactly as served (not JSON) to a file. */
function writeTextFile(filePath: string, text: string): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    exitError(`Output directory does not exist: ${dir}`, EXIT.VALIDATION);
  }
  try {
    fs.writeFileSync(filePath, text);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'EACCES') {
      exitError(`Permission denied writing to: ${filePath}`, EXIT.VALIDATION);
    }
    throw err;
  }
}

export async function secDocumentCommand(accessionRaw: string, seqRaw: string, options: DocumentOptions): Promise<void> {
  const format = validateFormat(options.format);
  const accession = accessionArg(accessionRaw);
  const seq = seqArg(seqRaw);
  const as = parseChoice(options.as, 'as', SEC_DOCUMENT_FORMATS);
  const limit = parseIntInRange(options.limit, 'limit', SEC_DOCUMENT_MIN_LIMIT, SEC_DOCUMENT_MAX_LIMIT);
  if (options.all && options.cursor !== undefined) {
    exitError('--all reads every page from the start; leave out --cursor.', EXIT.VALIDATION);
  }
  await withDocuments(options, async (docs) => {
    const params = compact({ format: as, limit });
    if (options.all) {
      // Every page, joined: the text goes to stdout as served, or to --out.
      const parts: string[] = [];
      let cursor: string | undefined;
      let pages = 0;
      let first: unknown;
      for (;;) {
        const result = await docs.document(accession, seq, compact({ ...params, cursor }));
        pages += 1;
        first ??= result.data;
        parts.push(String(field(result.data, 'text') ?? ''));
        const next = result.nextCursor;
        if (!next) break;
        if (next === cursor) {
          throw new Error(`The API returned the cursor it was sent (${next}); stopped to avoid a loop. Retry, or page by hand with --cursor.`);
        }
        cursor = next;
      }
      const text = parts.join('');
      if (options.out) {
        writeTextFile(options.out, text);
        outputJson({
          written_to: options.out,
          accession,
          seq,
          format: as ?? 'text',
          characters: [...text].length,
          pages,
          url: field(first, 'url') ?? null,
        });
      } else {
        process.stdout.write(text.endsWith('\n') ? text : `${text}\n`);
      }
      return;
    }

    const result = await docs.document(accession, seq, compact({ ...params, cursor: options.cursor }));
    const page = toPage(result);
    const doc = page.data;
    emitPage(page, { format, out: options.out }, { accession, seq }, () => {
      prettyHeader(`${cell(field(doc, 'type'))} ${cell(field(doc, 'filename') ?? null)} (document ${seq} of ${accession})`);
      prettyField('Description', field(doc, 'description') as string | undefined);
      prettyField('Format', `${cell(field(doc, 'format'))} (markup: ${cell(field(doc, 'markup'))})`);
      const offset = Number(field(doc, 'offset') ?? 0);
      const length = Number(field(doc, 'length') ?? 0);
      prettyField('Characters', `${offset + 1} to ${offset + length} of ${cell(field(doc, 'textLength', 'text_length'))}`);
      if (field(doc, 'textTruncated', 'text_truncated') === true) prettyField('Truncated', 'yes: the document was longer than 64 MB as filed');
      prettyField('SEC copy', field(doc, 'url') as string | undefined);
      process.stdout.write('\n' + String(field(doc, 'text') ?? '') + '\n\n');
      printNextPage(page);
      prettyDim('Source: SEC EDGAR.');
    });
  });
}

// ── facts ───────────────────────────────────────────────────────────────

export async function secFactsCommand(options: FactsOptions): Promise<void> {
  const format = validateFormat(options.format);
  const { cik, ticker } = company(options, ['cik', 'ticker']);
  if (cik === undefined && ticker === undefined) {
    exitError('--cik or --ticker is required.', EXIT.VALIDATION);
  }
  const concept = trimmed(options.concept);
  if (concept === undefined) {
    exitError('--concept is required: an XBRL concept such as NetIncomeLoss or us-gaap:Revenues.', EXIT.VALIDATION);
  }
  const unit = trimmed(options.unit);
  const { start, end } = timeWindow(options);
  const asOf = options.asOf !== undefined ? parseTimestamp(options.asOf, 'as-of') : undefined;
  await withSec(options, async (sec) => {
    const result = await sec.facts.history(compact({ cik, ticker, concept, unit, start, end, asOf }));
    const page = toPage(result);
    const meta = pickMeta(result.meta, FACTS_META);
    if (meta) page.meta = meta;
    const facts = rows(page.data);

    emitPage(page, { format, out: options.out }, compact({ cik, ticker, concept, unit }), () => {
      prettyHeader(`${concept} (${cik ?? ticker}), ${facts.length} periods`);
      prettyField('As of', (field(meta, 'asOf') as string | undefined) ?? 'now');
      if (facts.length === 0) {
        prettyDim('No reported values for this concept in this window.');
        return;
      }
      const shown = facts.slice(-40);
      prettyTable(
        ['Period Start', 'Period End', 'Value', 'Unit', 'Form', 'FY', 'FP', 'Accepted (UTC)', 'Reports', 'First Value'],
        shown.map((f) => [
          cell(field(f, 'periodStart', 'period_start') ?? null),
          cell(field(f, 'periodEnd', 'period_end')),
          cell(field(f, 'value')),
          cell(field(f, 'unit')),
          cell(field(f, 'form')),
          cell(field(f, 'fy') ?? null),
          cell(field(f, 'fp') ?? null),
          cell(field(f, 'acceptedAt', 'accepted_at') ?? null),
          cell(field(f, 'reports')),
          cell(field(f, 'firstValue', 'first_value')),
        ]),
      );
      if (facts.length > shown.length) prettyDim(`... and ${facts.length - shown.length} earlier periods (use JSON output for every period)`);
      prettyDim('Source: SEC EDGAR.');
    });
  });
}

// ── companies [query] ───────────────────────────────────────────────────

export async function secCompaniesCommand(queryArg: string | undefined, options: CompaniesOptions): Promise<void> {
  const format = validateFormat(options.format);
  const positional = trimmed(queryArg);
  const flag = trimmed(options.q);
  if (positional !== undefined && flag !== undefined && positional !== flag) {
    exitError('Pass the search once: as the argument or as --q, not both.', EXIT.VALIDATION);
  }
  const q = positional ?? flag;
  if (q !== undefined && q.length > 100) {
    exitError('The search is a CIK, a ticker or part of a company name, at most 100 characters.', EXIT.VALIDATION);
  }
  const limit = parseIntInRange(options.limit, 'limit', 1, SEC_COMPANIES_MAX_LIMIT);
  await withSec(options, async (sec) => {
    const companies = await sec.companies.list(compact({ q, limit }));
    emitDocument(companies, { format }, () => {
      prettyHeader(q === undefined ? `SEC Companies with a Hyperliquid market, ${companies.length}` : `SEC Companies matching "${q}", ${companies.length}`);
      if (companies.length === 0) {
        prettyDim('No companies.');
        return;
      }
      prettyTable(
        ['CIK', 'Name', 'Tickers', 'Exchanges', 'SIC', 'Markets'],
        companies.map((c) => [
          cell(field(c, 'cik')),
          cell(field(c, 'name')),
          rows(field(c, 'tickers')).map(String).join(', ') || '-',
          rows(field(c, 'exchanges')).map(String).join(', ') || '-',
          cell(field(c, 'sic')),
          rows(field(c, 'markets')).map((m) => cell(field(m, 'symbol'))).join(', ') || '-',
        ]),
      );
      prettyDim('Source: SEC EDGAR.');
    });
  });
}

// ── hip3 filings ────────────────────────────────────────────────────────

function pct(point: unknown): string {
  const v = field(point, 'movePct', 'move_pct');
  return typeof v === 'number' ? `${v > 0 ? '+' : ''}${v}%` : cell(v ?? null);
}

export async function hip3FilingsCommand(options: Hip3FilingsOptions): Promise<void> {
  const format = validateFormat(options.format);
  const symbol = trimmed(options.symbol);
  const form = parseList(options.form, 'form');
  const items = parseList(options.items, 'items', (v) => ITEM_RE.test(v), 'a Form 8-K item code (such as 2.02)');
  const limit = parseIntInRange(options.limit, 'limit', 1, SEC_FILINGS_MAX_LIMIT);
  const { start, end } = timeWindow(options);
  const apiKey = resolveApiKey(options.apiKey);
  const filingsResource: Hip3FilingsResource = getHip3FilingsResource(createClient(apiKey));
  try {
    const result = await filingsResource.list(compact({ symbol, form, items, start, end, limit, cursor: options.cursor }));
    const page = toPage(result);
    const meta = pickMeta(result.meta, PAGE_META);
    if (meta) page.meta = meta;
    const filings = rows(page.data);

    emitPage(page, { format, out: options.out }, compact({ symbol }), () => {
      prettyHeader(`HIP-3 Filings, ${filings.length} filings`);
      prettyField('Market', symbol ?? 'every market of a company that files with the SEC');
      prettyField('Notice', field(meta, 'notice') as string | undefined);
      prettyField('Coverage from', field(meta, 'coverageFrom') as string | undefined);
      if (filings.length === 0) {
        prettyDim(page.has_more ? 'No filings on this page; more of the window follows.' : 'No filings in this window.');
        printMore(0, 0, page);
        return;
      }
      const table: string[][] = [];
      for (const f of filings) {
        const markets = rows(field(f, 'markets'));
        for (const m of markets.length ? markets : [undefined]) {
          const r = field(m, 'reaction');
          table.push([
            cell(field(f, 'acceptedAt', 'accepted_at') ?? null),
            cell(field(f, 'form')),
            itemCodes(f),
            cell(field(m, 'symbol') ?? null),
            r === undefined ? 'not measured' : cell(field(r, 'status')),
            r === undefined ? '-' : cell(field(field(r, 'at'), 'mid') ?? null),
            r === undefined ? '-' : pct(field(r, '5m')),
            r === undefined ? '-' : pct(field(r, '1h')),
            r === undefined ? '-' : pct(field(r, '24h')),
            r === undefined ? '-' : pct(field(r, 'nextOpen', 'next_open')),
            cell(field(f, 'accession')),
          ]);
        }
      }
      const shown = table.slice(0, 30);
      prettyTable(['Accepted (UTC)', 'Form', 'Items', 'Market', 'Reaction', 'Mid at', '5m', '1h', '24h', 'Next Open', 'Accession'], shown);
      printMore(shown.length, table.length, page);
      prettyDim('Moves are from the mid at acceptance; null where the book had no mid within 15 minutes. For information only; not investment advice. Source: SEC EDGAR.');
    });
    process.exit(EXIT.SUCCESS);
  } catch (error) {
    handleError(error, apiKey);
  }
}
