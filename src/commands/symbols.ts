// `oxa symbols`: the public symbol universe across every venue family, with
// coverage dates and data types. Without --exchange the API returns the whole
// list in one response (every HIP-4 outcome side is an entry). --exchange
// (one venue family or a comma-separated list) is sent to the API, which then
// returns only those venues. The same filter also runs locally, so the output
// is the same with an API or SDK release that does not filter yet. --symbol
// filters locally.

import { resolveApiKey, createClient, listOr } from '../lib/client.js';
import { validateFormat, prettyHeader, prettyTable, prettyDim, EXIT, outputJson, prettyField, exitError } from '../lib/output.js';
import { handleError } from '../lib/errors.js';
import { writeOutputFile } from '../lib/file.js';
import { parseChoice } from '../lib/params.js';
import { getSymbolsResource } from '../lib/sdk.js';
import { cell, field } from '../lib/emit.js';

/** Venue families in the symbol list (`exchange` on each entry). */
export const SYMBOL_EXCHANGES = ['hyperliquid', 'hip3', 'hip4', 'spot', 'lighter', 'rh-lighter'] as const;

/** One venue family in the symbol list. */
export type SymbolExchange = (typeof SYMBOL_EXCHANGES)[number];

const PRETTY_ROWS = 100;

interface SymbolsOptions {
  exchange?: string;
  symbol?: string;
  out?: string;
  apiKey?: string;
  format: string;
}

/**
 * Parse --exchange: one venue family or a comma-separated list
 * (`hip3,spot`). Each value must be one of SYMBOL_EXCHANGES; repeats collapse.
 */
export function parseSymbolExchanges(raw: string | undefined): SymbolExchange[] | undefined {
  if (raw === undefined) return undefined;
  const values = raw
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (values.length === 0) {
    exitError(`Invalid --exchange "${raw}". Must be ${listOr(SYMBOL_EXCHANGES)}.`, EXIT.VALIDATION);
  }
  return [...new Set(values.map((value) => parseChoice(value, 'exchange', SYMBOL_EXCHANGES)!))];
}

/**
 * Keep entries matching --exchange (one venue family or several) and
 * --symbol. A bare HIP-4 number also matches `#<n>`.
 */
export function filterSymbols(entries: unknown[], exchange?: string | readonly string[], symbol?: string): unknown[] {
  const exchanges = exchange === undefined ? undefined : typeof exchange === 'string' ? [exchange] : exchange;
  return entries.filter((entry) => {
    const entryExchange = field(entry, 'exchange');
    if (exchanges !== undefined && !exchanges.includes(entryExchange as string)) return false;
    if (symbol === undefined) return true;
    const entrySymbol = field(entry, 'symbol');
    return entrySymbol === symbol || (entryExchange === 'hip4' && entrySymbol === `#${symbol}`);
  });
}

export async function symbolsCommand(options: SymbolsOptions): Promise<void> {
  const format = validateFormat(options.format);
  const exchanges = parseSymbolExchanges(options.exchange);
  const exchange = exchanges?.join(',');
  const apiKey = resolveApiKey(options.apiKey);
  const client = createClient(apiKey);

  const symbols = getSymbolsResource(client);
  try {
    // The API filters by venue; an SDK release without the parameter ignores
    // it and the local filter below gives the same result.
    const all = exchanges ? await symbols.list({ exchange: exchanges }) : await symbols.list();
    const entries = filterSymbols(Array.isArray(all) ? all : [], exchanges, options.symbol);

    if (options.out) {
      writeOutputFile(options.out, entries);
      const summary = {
        written_to: options.out,
        records: entries.length,
        ...(exchange ? { exchange } : {}),
        ...(options.symbol ? { symbol: options.symbol } : {}),
      };
      if (format === 'pretty') {
        prettyHeader(`Written to ${options.out}`);
        prettyField('Symbols', entries.length);
        process.stdout.write('\n');
      } else {
        outputJson(summary);
      }
    } else if (format === 'pretty') {
      prettyHeader(`Symbols${exchanges ? ` (${exchanges.join(', ')})` : ''}, ${entries.length} entries`);
      if (entries.length === 0) {
        prettyDim('No symbols match.');
      } else {
        const shown = entries.slice(0, PRETTY_ROWS);
        prettyTable(
          ['Exchange', 'Symbol', 'Coverage From', 'Coverage To', 'Data Types'],
          shown.map((s) => {
            const types = field(s, 'dataTypes', 'data_types');
            return [
              cell(field(s, 'exchange')),
              cell(field(s, 'symbol')),
              cell(field(s, 'coverageFrom', 'coverage_from')),
              cell(field(s, 'coverageTo', 'coverage_to')),
              Array.isArray(types) ? types.join(', ') : '-',
            ];
          }),
        );
        if (entries.length > shown.length) {
          prettyDim(`... and ${entries.length - shown.length} more (narrow with --exchange or --symbol, or use --format json)`);
        }
      }
      process.stdout.write('\n');
    } else {
      outputJson(entries);
    }
    process.exit(EXIT.SUCCESS);
  } catch (error) {
    handleError(error, apiKey);
  }
}
