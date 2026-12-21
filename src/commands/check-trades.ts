import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import BigNumber from 'bignumber.js';
import { emitDocument } from '../lib/emit.js';
import { EXIT, exitError, prettyField, prettyHeader, validateFormat } from '../lib/output.js';

type Row = Record<string, unknown>;

async function records(path: string): Promise<Row[]> {
  switch (extname(path).toLowerCase()) {
    case '.csv': {
      const { parse } = await import('csv-parse/sync');
      const [names, ...rows] = parse(await readFile(path), { bom: true, skip_empty_lines: true });
      if (!names) return [];
      if (names.length !== new Set(names).size) throw new Error('Duplicate column names');
      return rows.map(row => Object.fromEntries(names.map((key, i) => [key, row[i]])));
    }
    case '.pq':
    case '.parquet': {
      const { asyncBufferFromFile, parquetMetadataAsync, parquetReadObjects } = await import('hyparquet');
      const { compressors } = await import('hyparquet-compressors');
      // Decode DECIMAL from physical integers, not hyparquet's rounded JS numbers.
      const file = await asyncBufferFromFile(path);
      const metadata = await parquetMetadataAsync(file);
      const scales = new Map<string, number>();
      for (const field of metadata.schema) {
        if (field.converted_type === 'DECIMAL' || field.logical_type?.type === 'DECIMAL') {
          const scale = field.logical_type?.type === 'DECIMAL' ? field.logical_type.scale : field.scale ?? 0;
          if (Math.abs(scale) > 100) throw new Error('Unsupported decimal scale');
          scales.set(field.name, scale);
          delete field.converted_type;
          delete field.logical_type;
        }
      }
      const rows = await parquetReadObjects({
        file, metadata, compressors, utf8: false,
        // Avoid collapsing distinct trades within a millisecond into one JS Date.
        parsers: {
          timestampFromMilliseconds: n => n,
          timestampFromMicroseconds: n => n,
          timestampFromNanoseconds: n => n,
        },
      });
      for (const row of rows) {
        for (const [name, scale] of scales) {
          let value = row[name];
          if (value == null) continue;
          if (value instanceof Uint8Array) {
            // Big-endian two's complement for (FIXED_LEN_)BYTE_ARRAY.
            let n = value[0] & 128 ? -1n : 0n;
            for (const byte of value) n = (n << 8n) + BigInt(byte);
            value = n;
          }
          row[name] = new BigNumber(String(value)).shiftedBy(-scale).toFixed();
        }
      }
      return rows;
    }
    default: throw new Error('Expected a CSV or Parquet file');
  }
}

function direction(value: string): number {
  if (['buy', 'buyer', 'b', 'bid', '1', '+1'].includes(value.toLowerCase())) return 1;
  if (['sell', 'seller', 's', 'ask', 'a', '-1'].includes(value.toLowerCase())) return -1;
  throw new Error('Expected a buy or sell side');
}

function flag(value: string): boolean {
  if (['true', '1', 'yes'].includes(value.toLowerCase())) return true;
  if (['false', '0', 'no'].includes(value.toLowerCase())) return false;
  throw new Error('Expected a boolean flag');
}

function amount(value: string): BigNumber {
  if (!/^\+?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(value)) {
    throw new Error('Expected a positive decimal price and size');
  }
  const n = new BigNumber(value);
  if (!n.isFinite() || !n.gt(0) || n.e! > 100 || n.dp()! > 100) {
    throw new Error('Price or size is zero or out of range');
  }
  return n;
}

interface Trade {
  size: BigNumber;
  roles: Set<string>;
  sides: Set<number>;
  evidence: Set<number>;
}

function checkTrades(rows: Row[]) {
  if (!rows.length) throw new Error('No trade rows');
  const trades = new Map<string, Trade>();
  const before: Record<number, BigNumber> = { 1: new BigNumber(0), '-1': new BigNumber(0) };
  const after = { ...before, 0: new BigNumber(0) } as Record<number, BigNumber>;
  let duplicates = 0, flips = 0, pairs = 0, unpaired = 0;
  for (const [index, row] of rows.entries()) {
    const fields = new Map<string, string>();
    for (const [name, value] of Object.entries(row)) {
      const key = name.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (fields.has(key)) throw new Error('Ambiguous column names');
      const text = String(value ?? '').trim();
      fields.set(key, /^(none|nan|<na>|nat|null)$/i.test(text) ? '' : text);
    }
    const get = (...names: string[]) => {
      for (const name of names) if (fields.get(name)) return fields.get(name)!;
      return '';
    };
    const tid = get('tradeid', 'tid', 'matchid', 'id', 'eventid', 'txhash', 'hash');
    const time = get('timestamp', 'time', 'ts', 'timestampms', 'timems', 'datetime', 'tradetime');
    if (!tid || !time) throw new Error(`Missing trade ID or timestamp in record ${index + 1}`);
    const price = amount(get('price', 'px', 'p', 'rate'));
    const size = amount(get('size', 'sz', 'quantity', 'qty', 'amount', 'volume', 'q'));
    const aggressor = get('aggressorside', 'takerside', 'aggressor');
    let side = direction(get('side', 'tradeside', 'buysell') || aggressor);
    before[side] = before[side].plus(size);
    const crossed = get('crossed', 'istaker');
    const role = crossed ? (flag(crossed) ? 'taker' : 'maker') : 'trade';
    if (role === 'maker') side = -side; // A passive buy belongs to an aggressive sell.

    const evidence = new Set<number>();
    if (aggressor) evidence.add(direction(aggressor));
    const buyerMaker = get('isbuyermaker', 'buyermaker');
    if (buyerMaker) evidence.add(flag(buyerMaker) ? -1 : 1);
    const parts = [
      get('venue', 'exchange'), get('symbol', 'coin', 'market', 'instrument', 'pair'),
      tid, get('tid'), get('eventid'), get('txhash', 'hash'), time, price.toFixed(), size.toFixed(),
    ];
    // Keep participants in the key, but not their side assignment.
    for (const suffix of ['', 'tid']) {
      const party = (name: string) => {
        if (suffix) return get(name + suffix);
        const v = get(name + 'address', name + 'addr', name + 'id', name);
        return v.startsWith('0x') ? v.toLowerCase() : v;
      };
      const buyer = party('buyer'), seller = party('seller');
      const maker = party('maker'), taker = party('taker');
      parts.push(...[buyer, seller].sort(), ...[maker, taker].sort());
      if (buyer !== seller) {
        for (const [participant, sign] of [[taker, 1], [maker, -1]] as const) {
          if (participant && participant === buyer) evidence.add(sign);
          if (participant && participant === seller) evidence.add(-sign);
        }
      }
    }
    const key = JSON.stringify(parts);
    const trade: Trade = trades.get(key) ?? { size, roles: new Set(), sides: new Set(), evidence: new Set() };
    if (trade.roles.has(role)) duplicates++;
    trade.roles.add(role);
    trade.sides.add(side);
    for (const sign of evidence) trade.evidence.add(sign);
    trades.set(key, trade);
  }
  for (const { roles, sides, evidence, size } of trades.values()) {
    if (roles.has('maker') && roles.has('taker')) pairs++;
    else if (roles.has('maker') || roles.has('taker')) unpaired++;
    if (new Set([...sides, ...evidence]).size > 1) flips++;
    const directions = evidence.size ? evidence : sides;
    const side = directions.size === 1 ? [...directions][0] : 0;
    after[side] = after[side].plus(size);
  }
  return {
    status: duplicates || flips ? 'FAIL' : 'PASS',
    rows_read: rows.length, distinct_trades: trades.size, duplicates, side_flips: flips,
    paired_fills: pairs, unpaired_fills: unpaired,
    volume_before: before[1].plus(before[-1]).toFixed(),
    volume_after: after[1].plus(after[-1]).plus(after[0]).toFixed(),
    buy_before: before[1].toFixed(), sell_before: before[-1].toFixed(),
    buy_after: after[1].toFixed(), sell_after: after[-1].toFixed(), unknown_after: after[0].toFixed(),
  };
}

export async function checkTradesCommand(path: string, options: { format: string }): Promise<void> {
  validateFormat(options.format);
  let report;
  try {
    report = checkTrades(await records(path));
  } catch (error) {
    exitError(error instanceof Error ? error.message : 'Cannot read trades', EXIT.VALIDATION);
  }
  emitDocument(report, options, () => {
    prettyHeader(`Trade check: ${report.status}`);
    prettyField('Rows read', report.rows_read);
    prettyField('Distinct trades', report.distinct_trades);
    prettyField('Duplicates', report.duplicates);
    prettyField('Side flips', report.side_flips);
    if (report.paired_fills || report.unpaired_fills) {
      prettyField('Maker/taker pairs', report.paired_fills);
      prettyField('Fills with unknown counterpart', report.unpaired_fills);
    }
    prettyHeader('Volume in base units');
    prettyField('Before (rows)', `${report.volume_before}  |  buy ${report.buy_before}  sell ${report.sell_before}`);
    prettyField('After (trades)', `${report.volume_after}  |  buy ${report.buy_after}  sell ${report.sell_after}  unknown ${report.unknown_after}`);
  });
  process.exit(report.status === 'PASS' ? EXIT.SUCCESS : EXIT.VALIDATION);
}
