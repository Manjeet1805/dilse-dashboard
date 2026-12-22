import 'server-only';
import { supabaseServer } from './supabase/server';

export type Daily = { day: string; revenue: number; purchases: number; starts: number; submits: number; spend: number };
export type FunnelRow = { stage: string; sessions: number; median_sec: number | null };
export type BreakdownRow = { value: string; starts: number; submits: number; purchases: number; revenue: number };
export type SongDay = { day: string; created: number; ready: number; failed: number; median_ready_sec: number | null };
export type SongError = { reason: string; songs: number; last_seen: string };
export type SpendDay = { day: string; amount_usd: number; kind: 'default' | 'override' | 'none' };

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T[]> {
  const { data, error } = await (await supabaseServer()).rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return ((data as T[]) ?? []).map((r: any) => {
    const o: any = {};
    for (const k in r) o[k] = typeof r[k] === 'string' && /^-?\d+(\.\d+)?$/.test(r[k]) && k !== 'value' && k !== 'reason' ? Number(r[k]) : r[k];
    return o as T;
  });
}

export const getDaily = (from: string, to: string) => rpc<Daily>('dash_daily', { p_from: from, p_to: to });
export const getFunnel = (from: string, to: string) => rpc<FunnelRow>('dash_funnel', { p_from: from, p_to: to });
export const getBreakdown = (dim: string, from: string, to: string) => rpc<BreakdownRow>('dash_breakdown', { p_dim: dim, p_from: from, p_to: to });
export const getSongsDaily = (from: string, to: string) => rpc<SongDay>('dash_songs_daily', { p_from: from, p_to: to });
export const getSongErrors = (from: string, to: string) => rpc<SongError>('dash_song_errors', { p_from: from, p_to: to });
export const getSpendDays = (from: string, to: string) => rpc<SpendDay>('dash_spend_days', { p_from: from, p_to: to });

export const sum = <T,>(rows: T[], k: keyof T) => rows.reduce((s, r) => s + (Number(r[k]) || 0), 0);
