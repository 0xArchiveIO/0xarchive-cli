import { emitDocument } from '../lib/emit.js';
import { EXIT, exitError, prettyHeader, validateFormat } from '../lib/output.js';

const DATASET = '0xArchive/hyperliquid-lighter-market-data-sample';
const SIGNUP = 'https://0xarchive.io/signup?utm_source=sample&utm_medium=devtool&utm_campaign=devtools-2026-12';

// Summing fills can leave a few low bits of noise in candle totals. Only
// simplify an obvious tail for display; --format json keeps the exact double.
function displayVolume(key: string, value: unknown): unknown {
  if ((key !== 'volume' && key !== 'quote_volume') || typeof value !== 'number' ||
      !Number.isFinite(value) || Number.isInteger(value)) return value;
  const tolerance = 2 ** (Math.floor(Math.log2(Math.abs(value))) - 51); // two ULPs
  for (let digits = 1; digits <= 17; digits++) {
    const candidate = Number(value.toPrecision(digits));
    if (Math.abs(candidate - value) <= tolerance) {
      return String(candidate).length + 3 <= String(value).length ? candidate : value;
    }
  }
  return value;
}

async function firstRow(config: string): Promise<Record<string, unknown> & { symbol: string }> {
  const url = new URL('https://datasets-server.huggingface.co/rows');
  url.search = new URLSearchParams({ dataset: DATASET, config, split: 'train', offset: '0', length: '1' }).toString();
  // This is a public dataset read, never an authenticated SDK request.
  const response = await fetch(url, {
    headers: { 'User-Agent': '0xArchive-CLI/sample' },
    signal: AbortSignal.timeout(15_000),
    redirect: 'error',
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const payload = await response.json() as { rows?: { row?: Record<string, unknown> }[] };
  const row = payload?.rows?.[0]?.row;
  // The symbol will appear in executable shell and Python examples.
  if (typeof row?.symbol !== 'string' || !/^[A-Z0-9]{1,24}$/.test(row.symbol) ||
      typeof row.timestamp !== 'string' || !Number.isFinite(Date.parse(row.timestamp)) ||
      row[config.endsWith('trades') ? 'price' : 'close'] == null) {
    throw new Error('missing or invalid sample row');
  }
  return { ...row, symbol: row.symbol };
}

export async function sampleCommand(
  venue = 'hyperliquid', dataset = 'candles', options: { format: string },
): Promise<void> {
  validateFormat(options.format);
  if (!['hyperliquid', 'lighter'].includes(venue) || !['candles', 'trades'].includes(dataset)) {
    exitError('Use sample [hyperliquid|lighter] [candles|trades].', EXIT.VALIDATION);
  }
  const candles = dataset === 'candles';
  const config = `${venue}_${candles ? 'candles_1m' : 'trades'}`;
  const row = await firstRow(config).catch(error => {
    exitError(`Hugging Face sample unavailable: ${error.message}`, EXIT.NETWORK);
  });
  // Use yesterday UTC, not the fixed sample week, so Free can run all three.
  const day = 86_400_000;
  const start = Math.floor(Date.now() / day) * day - day;
  const end = start + 900_000;
  const report = {
    source: `https://huggingface.co/datasets/${DATASET}`, config, row,
    history: 'Yesterday, 00:00 to 00:15 UTC. Free: rolling 30 days. Build and up: full archive.',
    cli: `oxa ${dataset} history --exchange ${venue} --symbol ${row.symbol} \\\n` +
      `  --start ${start} --end ${end}${candles ? ' --interval 1m' : ''} --limit 10`,
    python: '# Needs oxarchive 1.24.0 or later: pip install -U oxarchive\n' +
      'from oxarchive import Client\nwith Client(integration="sample") as client:\n' +
      `    print(client.${venue}.${dataset}.history("${row.symbol}",\n` +
      `        start=${start}, end=${end}${candles ? ', interval="1m"' : ''}, limit=10).data)`,
    rest: 'curl -fsS -H "X-API-Key: $OXARCHIVE_API_KEY" -H "0xArchive-Version: 2026-10-01" \\\n' +
      `  -A '0xArchive-CLI/sample' 'https://api.0xarchive.io/v1/${venue}/${dataset}/${row.symbol}` +
      `?start=${start}&end=${end}${candles ? '&interval=1m' : ''}&limit=10'`,
    signup: SIGNUP,
  };
  emitDocument(report, options, () => {
    prettyHeader(`Hugging Face sample: ${config} (no key)`);
    process.stdout.write(`${report.source}\n${JSON.stringify(row, displayVolume, 2)}\n`);
    prettyHeader('More history with a key');
    process.stdout.write(`${report.history}\n${report.signup}\n`);
    prettyHeader('CLI (set OXA_API_KEY)');
    process.stdout.write(report.cli + '\n');
    prettyHeader('Python (set OXARCHIVE_API_KEY)');
    process.stdout.write(report.python + '\n');
    prettyHeader('REST (set OXARCHIVE_API_KEY)');
    process.stdout.write(report.rest + '\n');
  });
  process.exit(EXIT.SUCCESS);
}
