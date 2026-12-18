// The @0xarchive/sdk resources newer than the first releases the CLI used:
// breadth, CVD, the HIP-3 oracle, HIP-4 questions and outcome slugs, wallet
// classification, the symbol universe, liquidation and trigger levels, data
// quality, Spot L4 history, webhooks, capabilities, the WebSocket channel
// table, the Build-and-above datasets (trade intent, USDC flows, breadth
// above the n-day moving average, and positioning), sports odds, and SEC
// EDGAR filings and financial facts.
//
// The interfaces below describe the calls the CLI makes, so the commands
// type-check on their own and fail with a clear message on an SDK install
// older than the floor, the same way the positions commands do.

import type { OxArchive } from '@0xarchive/sdk';
import * as sdk from '@0xarchive/sdk';
import { exchangeLabel, requireExchange, sdkTooOld, validateExchange } from './client.js';

/** The Hyperliquid venues that serve breadth, CVD, wallets, and levels. */
export type HyperliquidVenue = 'hyperliquid' | 'hip3';

export const HYPERLIQUID_VENUES: readonly HyperliquidVenue[] = ['hyperliquid', 'hip3'];

/** Validate `--exchange` for a route served on Hyperliquid core and HIP-3 only. */
export function hyperliquidVenue(raw: string, feature: string): HyperliquidVenue {
  const exchange = validateExchange(raw);
  requireExchange(exchange, HYPERLIQUID_VENUES, feature);
  return exchange;
}

/** One page of a cursor-paged SDK method. */
export interface SdkPage<T = unknown> {
  data: T;
  nextCursor?: string;
  meta?: Record<string, unknown>;
}

export interface BreadthResource {
  current(): Promise<unknown>;
  history(params?: Record<string, unknown>): Promise<SdkPage<unknown[]>>;
}

export interface CvdResource {
  history(symbol: string, params?: Record<string, unknown>): Promise<SdkPage<unknown[]>>;
}

export interface OracleResource {
  externalPrice(symbol: string): Promise<unknown>;
  discoveryBounds(symbol: string): Promise<unknown>;
}

export interface QuestionsResource {
  list(params?: Record<string, unknown>): Promise<SdkPage<unknown[]>>;
  get(questionId: number | string): Promise<unknown>;
}

export interface OutcomesResource {
  getBySlug(slug: string): Promise<unknown>;
}

export interface DataQualityResource {
  status(): Promise<unknown>;
  coverage(): Promise<unknown>;
  exchangeCoverage(exchange: string): Promise<unknown>;
  symbolCoverage(exchange: string, symbol: string, options?: { from?: number; to?: number }): Promise<unknown>;
  listIncidents(params?: Record<string, unknown>): Promise<unknown>;
  getIncident(incidentId: string): Promise<unknown>;
  latency(): Promise<unknown>;
  sla(params?: { year?: number; month?: number }): Promise<unknown>;
  positionsFreshness(): Promise<unknown[]>;
}

export interface L4HistoryResource {
  diffs(symbol: string, params: Record<string, unknown>): Promise<SdkPage<unknown[]>>;
  history(symbol: string, params: Record<string, unknown>): Promise<SdkPage<unknown[]>>;
}

export interface WalletsResource {
  classify(params?: Record<string, unknown>): Promise<unknown>;
}

export interface SymbolsResource {
  /** `exchange` needs @0xarchive/sdk 1.18.0; earlier releases ignore it and list every venue. */
  list(params?: { exchange?: string | readonly string[] }): Promise<unknown[]>;
}

/**
 * Trade intent (`client.hyperliquid.tradeIntent`, `client.hyperliquid.hip3.tradeIntent`):
 * USD volume by why it traded, per bucket. Build and above.
 */
export interface TradeIntentResource {
  history(symbol: string, params?: Record<string, unknown>): Promise<SdkPage<unknown[]>>;
}

/**
 * USDC entering and leaving HyperCore (`client.hyperliquid.usdcFlows`): every
 * flow event, and totals per bucket. Hyperliquid only; Build and above.
 */
export interface UsdcFlowsResource {
  history(params?: Record<string, unknown>): Promise<SdkPage<unknown[]>>;
  volume(params?: Record<string, unknown>): Promise<SdkPage<unknown[]>>;
}

/**
 * Breadth above the n-day moving average (`client.hyperliquid.breadthMa`,
 * `client.hyperliquid.hip3.breadthMa`). `n` is required. Build and above.
 */
export interface BreadthMaResource {
  current(params: { n: number }): Promise<unknown>;
  history(params: { n: number } & Record<string, unknown>): Promise<SdkPage<unknown[]>>;
}

/**
 * The positioning cross-section (`client.hyperliquid.positioning`,
 * `client.hyperliquid.hip3.positioning`): every listed perp over the current
 * trailing window, unpaged, with `meta.asOf`. Build and above.
 */
export interface PositioningResource {
  current(params: { window: string }): Promise<SdkPage<unknown[]>>;
}

/**
 * Sports odds (`client.sports`, @0xarchive/sdk 1.21.0): the leagues and venues
 * served, each venue's coverage, canonical events, and each venue's prices
 * for an event now, at an instant, and over a window.
 */
export interface SportsResource {
  leagues: { list(): Promise<unknown[]> };
  venues: { list(): Promise<unknown[]> };
  coverage: { get(params?: Record<string, unknown>): Promise<unknown[]> };
  events: {
    list(params?: Record<string, unknown>): Promise<SdkPage<unknown[]>>;
    get(eventId: string): Promise<SdkPage<unknown>>;
  };
  odds: {
    current(eventId: string, params?: Record<string, unknown>): Promise<SdkPage<unknown>>;
    get(eventId: string, params?: Record<string, unknown>): Promise<SdkPage<unknown>>;
    history(eventId: string, params?: Record<string, unknown>): Promise<SdkPage<unknown[]>>;
  };
}

/**
 * SEC EDGAR (`client.sec`, @0xarchive/sdk 1.22.0): filings, one filing by
 * accession number, a company's reported XBRL values as known at a time, and
 * companies with their Hyperliquid markets.
 */
export interface SecResource {
  filings: {
    list(params?: Record<string, unknown>): Promise<SdkPage<unknown[]>>;
    get(accession: string): Promise<unknown>;
  };
  facts: { history(params: Record<string, unknown>): Promise<SdkPage<unknown[]>> };
  companies: { list(params?: Record<string, unknown>): Promise<unknown[]> };
}

/**
 * The text of SEC filings (`client.sec.filings`, @0xarchive/sdk 1.23.0): a
 * filing's documents, and one page of a document's text.
 */
export interface SecDocumentsResource {
  documents(accession: string): Promise<SdkPage<unknown[]>>;
  document(accession: string, seq: number, params?: Record<string, unknown>): Promise<SdkPage<unknown>>;
}

/** Filings of companies with a HIP-3 market (`client.hyperliquid.hip3.filings`, @0xarchive/sdk 1.22.0). */
export interface Hip3FilingsResource {
  list(params?: Record<string, unknown>): Promise<SdkPage<unknown[]>>;
}

export interface LiquidationLevelsResource {
  levels(symbol: string, params?: Record<string, unknown>): Promise<unknown>;
  levelsHistory(symbol: string, params?: Record<string, unknown>): Promise<SdkPage<unknown[]>>;
}

export interface TriggerLevelsResource {
  triggerLevels(symbol: string, params?: Record<string, unknown>): Promise<unknown>;
  triggerLevelsHistory(symbol: string, params?: Record<string, unknown>): Promise<SdkPage<unknown[]>>;
}

export interface WebhooksResource {
  eventTypes(): Promise<unknown[]>;
  limits(): Promise<unknown>;
  listEndpoints(): Promise<unknown[]>;
  createEndpoint(params: { url: string; description?: string }): Promise<unknown>;
  deleteEndpoint(endpointId: string): Promise<void>;
  enableEndpoint(endpointId: string): Promise<void>;
  rotateSecret(endpointId: string): Promise<unknown>;
  testEndpoint(endpointId: string): Promise<unknown>;
  listDeliveries(endpointId: string, params?: { limit?: number }): Promise<unknown[]>;
  redeliver(deliveryId: string): Promise<unknown>;
  listSubscriptions(): Promise<unknown[]>;
  createSubscription(params: {
    endpointId: string;
    eventType: string;
    filters?: Record<string, unknown>;
  }): Promise<unknown>;
  updateSubscription(
    subscriptionId: string,
    params: { filters?: Record<string, unknown>; enabled?: boolean },
  ): Promise<unknown>;
  deleteSubscription(subscriptionId: string): Promise<void>;
  resumeSubscription(subscriptionId: string): Promise<unknown>;
  resumeAllSubscriptions(): Promise<unknown>;
  estimate(params: {
    eventType: string;
    config?: Record<string, unknown>;
    lookbackDays?: number;
  }): Promise<unknown>;
  dryRun(params: {
    eventType: string;
    config?: Record<string, unknown>;
    lookbackS?: number;
    limit?: number;
  }): Promise<unknown>;
  listAddresses(): Promise<unknown>;
  addAddress(params: { address: string; label?: string }): Promise<unknown>;
  deleteAddress(addressId: string): Promise<void>;
}

/** The SDK's webhook signature helpers, used by `oxa webhooks verify`. */
export interface WebhookVerifier {
  constructWebhookEvent(options: {
    payload: Uint8Array | string;
    secret: string | string[];
    signature?: string;
    toleranceSeconds?: number;
    subtle?: unknown;
  }): Promise<Record<string, unknown>>;
  parseWebhookSignatureHeader(
    header: string,
  ): { timestamp: string; timestampSeconds: number; signatures: string[] } | null;
  WebhookSignatureError: new (...args: never[]) => Error & { reason: string };
}

/**
 * One row of `GET /v1/capabilities`: what a venue serves for one datatype,
 * over REST and WebSocket, and from when.
 */
export interface CapabilityRow {
  venue: string;
  datatype: string;
  restRoutes: string[];
  wsChannels: string[];
  live: boolean;
  replay: boolean;
  availableFrom: string | null;
  cadence: string;
  pageLimit: number | null;
  intervals: string[];
  notes: string | null;
  /**
   * The only WebSocket endpoint that serves the datatype's channels, e.g.
   * `wss://stream.0xarchive.io/ws` for `mempool`. Absent when they are served
   * on the default endpoint, `wss://api.0xarchive.io/ws`.
   */
  wsEndpoint?: string;
  /** The plans that include the datatype. Absent when every plan includes it. */
  plans?: string[];
}

/** What one WebSocket channel offers, from the SDK's channel table. */
export interface WsChannelCapability {
  venue: string;
  datatype: string;
  live: boolean;
  replay: boolean;
  /** Bulk replay: single-channel, an explicit end, speed ignored, an `l4_snapshot` then `l4_batch` pages. */
  bulkReplay: boolean;
  /**
   * The only endpoint that serves the channel, e.g.
   * `wss://stream.0xarchive.io/ws` for `mempool`. Absent when it is served on
   * the default endpoint. `oxa stream` connects there unless `--url` or
   * `OXA_WS_URL` says otherwise.
   */
  wsEndpoint?: string;
  /** The plans that include the channel. Absent when every plan includes it. */
  plans?: readonly string[];
}

/** `client.capabilities()`: `GET /v1/capabilities`. */
export function getCapabilities(client: OxArchive): () => Promise<CapabilityRow[]> {
  const capabilities = (client as unknown as { capabilities?: () => Promise<CapabilityRow[]> }).capabilities;
  if (typeof capabilities !== 'function') sdkTooOld('capabilities');
  return () => capabilities.call(client);
}

/**
 * The SDK's WebSocket channel table (`WS_CHANNEL_CAPABILITIES`), which mirrors
 * `/v1/capabilities`. The stream and replay commands allow exactly what it
 * allows, so the CLI keeps no channel list of its own.
 */
export function wsChannelCapabilities(): Readonly<Record<string, WsChannelCapability>> {
  const table = installedWsChannelCapabilities();
  if (!table) sdkTooOld('the WebSocket channel table');
  return table;
}

/** The SDK's channel table, or undefined on an SDK release older than the floor. */
export function installedWsChannelCapabilities(): Readonly<Record<string, WsChannelCapability>> | undefined {
  const table = (sdk as unknown as { WS_CHANNEL_CAPABILITIES?: Record<string, WsChannelCapability> })
    .WS_CHANNEL_CAPABILITIES;
  return table && typeof table === 'object' ? table : undefined;
}

function venueClient(client: OxArchive, venue: HyperliquidVenue): unknown {
  return venue === 'hip3' ? client.hyperliquid.hip3 : client.hyperliquid;
}

function resource<T>(owner: unknown, name: string, feature: string): T {
  const value = (owner as Record<string, unknown> | undefined)?.[name];
  if (!value) sdkTooOld(feature);
  return value as T;
}

/** Breadth above the UTC-session VWAP: `client.hyperliquid.breadth` or `client.hyperliquid.hip3.breadth`. */
export function getBreadthResource(client: OxArchive, venue: HyperliquidVenue): BreadthResource {
  return resource<BreadthResource>(venueClient(client, venue), 'breadth', `${exchangeLabel(venue)} breadth`);
}

export function getCvdResource(client: OxArchive, venue: HyperliquidVenue): CvdResource {
  return resource<CvdResource>(venueClient(client, venue), 'cvd', `${exchangeLabel(venue)} CVD`);
}

/** Trade intent: `client.hyperliquid.tradeIntent` or `client.hyperliquid.hip3.tradeIntent`. */
export function getTradeIntentResource(client: OxArchive, venue: HyperliquidVenue): TradeIntentResource {
  const intent = resource<Partial<TradeIntentResource>>(
    venueClient(client, venue),
    'tradeIntent',
    `${exchangeLabel(venue)} trade intent`,
  );
  if (typeof intent.history !== 'function') sdkTooOld(`${exchangeLabel(venue)} trade intent`);
  return intent as TradeIntentResource;
}

/** USDC flows: `client.hyperliquid.usdcFlows` (Hyperliquid only). */
export function getUsdcFlowsResource(client: OxArchive): UsdcFlowsResource {
  const flows = resource<Partial<UsdcFlowsResource>>(client.hyperliquid, 'usdcFlows', 'USDC flows');
  if (typeof flows.history !== 'function' || typeof flows.volume !== 'function') sdkTooOld('USDC flows');
  return flows as UsdcFlowsResource;
}

/** Breadth above the n-day moving average: `client.hyperliquid.breadthMa` or `client.hyperliquid.hip3.breadthMa`. */
export function getBreadthMaResource(client: OxArchive, venue: HyperliquidVenue): BreadthMaResource {
  const feature = `${exchangeLabel(venue)} moving-average breadth`;
  const breadthMa = resource<Partial<BreadthMaResource>>(venueClient(client, venue), 'breadthMa', feature);
  if (typeof breadthMa.current !== 'function' || typeof breadthMa.history !== 'function') sdkTooOld(feature);
  return breadthMa as BreadthMaResource;
}

/** Positioning: `client.hyperliquid.positioning` or `client.hyperliquid.hip3.positioning`. */
export function getPositioningResource(client: OxArchive, venue: HyperliquidVenue): PositioningResource {
  const feature = `${exchangeLabel(venue)} positioning`;
  const positioning = resource<Partial<PositioningResource>>(venueClient(client, venue), 'positioning', feature);
  if (typeof positioning.current !== 'function') sdkTooOld(feature);
  return positioning as PositioningResource;
}

/** Sports odds: `client.sports`. */
export function getSportsResource(client: OxArchive): SportsResource {
  const sports = resource<Partial<SportsResource>>(client, 'sports', 'sports odds');
  if (
    typeof sports.leagues?.list !== 'function' ||
    typeof sports.venues?.list !== 'function' ||
    typeof sports.coverage?.get !== 'function' ||
    typeof sports.events?.list !== 'function' ||
    typeof sports.events?.get !== 'function' ||
    typeof sports.odds?.current !== 'function' ||
    typeof sports.odds?.get !== 'function' ||
    typeof sports.odds?.history !== 'function'
  ) {
    sdkTooOld('sports odds');
  }
  return sports as SportsResource;
}

/** SEC EDGAR: `client.sec`. */
export function getSecResource(client: OxArchive): SecResource {
  const sec = resource<Partial<SecResource>>(client, 'sec', 'SEC filings');
  if (
    typeof sec.filings?.list !== 'function' ||
    typeof sec.filings?.get !== 'function' ||
    typeof sec.facts?.history !== 'function' ||
    typeof sec.companies?.list !== 'function'
  ) {
    sdkTooOld('SEC filings');
  }
  return sec as SecResource;
}

/** The text of SEC filings: `client.sec.filings.documents` and `client.sec.filings.document`. */
export function getSecDocumentsResource(client: OxArchive): SecDocumentsResource {
  const sec = resource<{ filings?: Partial<SecDocumentsResource> }>(client, 'sec', 'SEC filing text');
  const filings = sec.filings;
  if (typeof filings?.documents !== 'function' || typeof filings?.document !== 'function') {
    sdkTooOld('SEC filing text');
  }
  return filings as SecDocumentsResource;
}

/** HIP-3 filings with each perp's reaction: `client.hyperliquid.hip3.filings`. */
export function getHip3FilingsResource(client: OxArchive): Hip3FilingsResource {
  const filings = resource<Partial<Hip3FilingsResource>>(venueClient(client, 'hip3'), 'filings', 'HIP-3 filings');
  if (typeof filings.list !== 'function') sdkTooOld('HIP-3 filings');
  return filings as Hip3FilingsResource;
}

export function getWalletsResource(client: OxArchive, venue: HyperliquidVenue): WalletsResource {
  return resource<WalletsResource>(venueClient(client, venue), 'wallets', 'wallet classification');
}

export function getLiquidationLevelsResource(
  client: OxArchive,
  venue: HyperliquidVenue,
): LiquidationLevelsResource {
  const liquidations = resource<Partial<LiquidationLevelsResource>>(
    venueClient(client, venue),
    'liquidations',
    'liquidation levels',
  );
  if (typeof liquidations.levels !== 'function' || typeof liquidations.levelsHistory !== 'function') {
    sdkTooOld('liquidation levels');
  }
  return liquidations as LiquidationLevelsResource;
}

export function getTriggerLevelsResource(client: OxArchive, venue: HyperliquidVenue): TriggerLevelsResource {
  const orders = resource<Partial<TriggerLevelsResource>>(venueClient(client, venue), 'orders', 'trigger levels');
  if (typeof orders.triggerLevels !== 'function' || typeof orders.triggerLevelsHistory !== 'function') {
    sdkTooOld('trigger levels');
  }
  return orders as TriggerLevelsResource;
}

export function getHip3OracleResource(client: OxArchive): OracleResource {
  return resource<OracleResource>(client.hyperliquid.hip3, 'oracle', 'the HIP-3 oracle');
}

export function getHip4QuestionsResource(client: OxArchive): QuestionsResource {
  const hip4 = (client.hyperliquid as unknown as { hip4?: unknown }).hip4;
  return resource<QuestionsResource>(hip4, 'questions', 'HIP-4 questions');
}

export function getHip4OutcomesResource(client: OxArchive): OutcomesResource {
  const hip4 = (client.hyperliquid as unknown as { hip4?: unknown }).hip4;
  const outcomes = resource<Partial<OutcomesResource>>(hip4, 'outcomes', 'HIP-4 outcome lookup by slug');
  if (typeof outcomes.getBySlug !== 'function') sdkTooOld('HIP-4 outcome lookup by slug');
  return outcomes as OutcomesResource;
}

export function getDataQualityResource(client: OxArchive, feature = 'data quality'): DataQualityResource {
  const dataQuality = resource<Partial<DataQualityResource>>(client, 'dataQuality', feature);
  return dataQuality as DataQualityResource;
}

export function getSpotL4Resource(client: OxArchive): L4HistoryResource {
  const spot = (client as unknown as { spot?: unknown }).spot;
  const l4 = resource<Partial<L4HistoryResource>>(spot, 'l4Orderbook', 'Spot L4 history');
  if (typeof l4.diffs !== 'function' || typeof l4.history !== 'function') sdkTooOld('Spot L4 history');
  return l4 as L4HistoryResource;
}

export function getSymbolsResource(client: OxArchive): SymbolsResource {
  return resource<SymbolsResource>(client, 'symbols', 'the symbol list');
}

export function getWebhooksResource(client: OxArchive): WebhooksResource {
  return resource<WebhooksResource>(client, 'webhooks', 'webhooks');
}

export function getWebhookVerifier(): WebhookVerifier {
  const api = sdk as unknown as Partial<WebhookVerifier>;
  if (
    typeof api.constructWebhookEvent !== 'function' ||
    typeof api.parseWebhookSignatureHeader !== 'function' ||
    typeof api.WebhookSignatureError !== 'function'
  ) {
    sdkTooOld('webhook signature verification');
  }
  return api as WebhookVerifier;
}
