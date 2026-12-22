import 'server-only';
import crypto from 'node:crypto';
import { supabaseAdmin } from './supabase/admin';

const API_VERSION = '2025-10';
const shop = () => process.env.SHOPIFY_STORE_DOMAIN || '54pmtt-yf.myshopify.com';

let cachedToken: { value: string; expires: number } | null = null;

/** Admin API token: a fixed token (custom app) or one fetched with client credentials (Dev Dashboard app). */
async function adminToken(): Promise<string> {
  if (process.env.SHOPIFY_ADMIN_TOKEN) return process.env.SHOPIFY_ADMIN_TOKEN;
  if (cachedToken && cachedToken.expires > Date.now() + 60_000) return cachedToken.value;
  const id = process.env.SHOPIFY_CLIENT_ID, secret = process.env.SHOPIFY_CLIENT_SECRET;
  if (!id || !secret) throw new Error('Shopify is not connected: set SHOPIFY_ADMIN_TOKEN or SHOPIFY_CLIENT_ID and SHOPIFY_CLIENT_SECRET.');
  const res = await fetch(`https://${shop()}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }),
  });
  if (!res.ok) throw new Error(`Shopify token request failed (${res.status})`);
  const j = (await res.json()) as { access_token: string; expires_in?: number };
  cachedToken = { value: j.access_token, expires: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return j.access_token;
}

async function gql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await fetch(`https://${shop()}/admin/api/${API_VERSION}/graphql.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': await adminToken() },
    body: JSON.stringify({ query, variables }),
    cache: 'no-store',
  });
  const j = await res.json();
  if (!res.ok || j.errors) throw new Error('Shopify API: ' + JSON.stringify(j.errors ?? res.status).slice(0, 300));
  return j.data as T;
}

const ORDERS_QUERY = `
query Orders($cursor: String, $q: String!) {
  orders(first: 100, after: $cursor, query: $q, sortKey: CREATED_AT) {
    pageInfo { hasNextPage endCursor }
    nodes {
      id legacyResourceId name createdAt cancelledAt test displayFinancialStatus
      discountCodes
      currentTotalPriceSet { shopMoney { amount } presentmentMoney { amount currencyCode } }
      totalRefundedSet { shopMoney { amount } }
      billingAddress { countryCodeV2 }
      customAttributes { key value }
      lineItems(first: 5) { nodes { customAttributes { key value } } }
      customerJourneySummary {
        firstVisit { utmParameters { source medium campaign content } }
        lastVisit { utmParameters { source medium campaign content } }
      }
    }
  }
}`;

type Attr = { key: string; value: string | null };
type GqlOrder = {
  legacyResourceId: string; name: string; createdAt: string; cancelledAt: string | null; test: boolean;
  displayFinancialStatus: string | null; discountCodes: string[];
  currentTotalPriceSet: { shopMoney: { amount: string }; presentmentMoney: { amount: string; currencyCode: string } };
  totalRefundedSet: { shopMoney: { amount: string } } | null;
  billingAddress: { countryCodeV2: string | null } | null;
  customAttributes: Attr[];
  lineItems: { nodes: { customAttributes: Attr[] }[] };
  customerJourneySummary: { firstVisit: { utmParameters: Utm | null } | null; lastVisit: { utmParameters: Utm | null } | null } | null;
};
type Utm = { source: string | null; medium: string | null; campaign: string | null; content: string | null };

function songIdOf(attrs: Attr[]): string | null {
  const a = attrs.find((x) => x.key === '_songId' || x.key === 'songId');
  return a?.value || null;
}

function toRow(o: GqlOrder) {
  const songId = o.lineItems.nodes.map((l) => songIdOf(l.customAttributes)).find(Boolean) ?? songIdOf(o.customAttributes);
  const utm = o.customerJourneySummary?.lastVisit?.utmParameters ?? o.customerJourneySummary?.firstVisit?.utmParameters ?? null;
  return {
    id: o.legacyResourceId,
    name: o.name,
    created_at: o.createdAt,
    financial_status: o.displayFinancialStatus?.toLowerCase() ?? null,
    total_usd: Number(o.currentTotalPriceSet.shopMoney.amount),
    refunded_usd: Number(o.totalRefundedSet?.shopMoney.amount ?? 0),
    presentment_currency: o.currentTotalPriceSet.presentmentMoney.currencyCode,
    presentment_total: Number(o.currentTotalPriceSet.presentmentMoney.amount),
    country: o.billingAddress?.countryCodeV2 ?? null,
    song_id: songId,
    discount_codes: o.discountCodes,
    utm_source: utm?.source ?? null,
    utm_medium: utm?.medium ?? null,
    utm_campaign: utm?.campaign ?? null,
    utm_content: utm?.content ?? null,
    cancelled: !!o.cancelledAt,
    test: o.test,
    synced_at: new Date().toISOString(),
  };
}

/** Pull orders updated since a date and upsert them. Returns how many were saved. */
export async function syncOrders(sinceIso: string): Promise<number> {
  const db = supabaseAdmin();
  let cursor: string | null = null, saved = 0;
  for (let page = 0; page < 50; page++) {
    const data: { orders: { pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: GqlOrder[] } } =
      await gql(ORDERS_QUERY, { cursor, q: `updated_at:>='${sinceIso}'` });
    const rows = data.orders.nodes.map(toRow);
    if (rows.length) {
      const { error } = await db.from('orders').upsert(rows, { onConflict: 'id' });
      if (error) throw new Error('Saving orders failed: ' + error.message);
      saved += rows.length;
    }
    if (!data.orders.pageInfo.hasNextPage) break;
    cursor = data.orders.pageInfo.endCursor;
  }
  return saved;
}

/** Order webhook payload (REST JSON) -> row. Used for instant updates; the daily sync fills in journey data. */
export function webhookToRow(o: any) {
  const attrs: Attr[] = [];
  for (const li of o.line_items ?? []) for (const p of li.properties ?? []) attrs.push({ key: p.name, value: p.value });
  for (const p of o.note_attributes ?? []) attrs.push({ key: p.name, value: p.value });
  return {
    id: String(o.id),
    name: o.name,
    created_at: o.created_at,
    financial_status: o.financial_status ?? null,
    total_usd: Number(o.current_total_price ?? o.total_price ?? 0),
    refunded_usd: (o.refunds ?? []).reduce((s: number, r: any) =>
      s + (r.transactions ?? []).reduce((t: number, x: any) => t + (x.kind === 'refund' && x.status === 'success' ? Number(x.amount) : 0), 0), 0),
    presentment_currency: o.presentment_currency ?? null,
    presentment_total: Number(o.current_total_price_set?.presentment_money?.amount ?? o.total_price ?? 0),
    country: o.billing_address?.country_code ?? o.customer?.default_address?.country_code ?? null,
    song_id: songIdOf(attrs),
    discount_codes: (o.discount_codes ?? []).map((d: any) => d.code),
    cancelled: !!o.cancelled_at,
    test: !!o.test,
    synced_at: new Date().toISOString(),
  };
}

export function verifyShopifyHmac(rawBody: string, hmacHeader: string | null): boolean {
  const secret = process.env.SHOPIFY_WEBHOOK_SECRET;
  if (!secret || !hmacHeader) return false;
  const digest = crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('base64');
  const a = Buffer.from(digest), b = Buffer.from(hmacHeader);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
