'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

async function ctx() {
  const db = await supabaseServer();
  const { data } = await db.auth.getUser();
  if (!data.user) redirect('/login');
  return { db, who: data.user.email ?? data.user.id };
}

function amountOf(v: FormDataEntryValue | null): number | null {
  const n = Number(String(v ?? '').replace(',', '.').replace(/[$\s]/g, ''));
  return isFinite(n) && n >= 0 && n < 1_000_000 ? Math.round(n * 100) / 100 : null;
}

function back(f: FormData, msg: string) {
  const qs = String(f.get('qs') || '');
  const p = new URLSearchParams(qs);
  p.set('msg', msg);
  revalidatePath('/', 'layout');
  redirect('/spend?' + p.toString());
}

export async function saveDefault(f: FormData) {
  const { db, who } = await ctx();
  const from = String(f.get('valid_from') || ''), amount = amountOf(f.get('amount'));
  if (!ISO.test(from) || amount == null) back(f, 'Enter a start date and an amount.');
  const { error } = await db.from('ad_spend_defaults').upsert({ valid_from: from, amount_usd: amount, created_by: who }, { onConflict: 'valid_from' });
  back(f, error ? 'Could not save: ' + error.message : `Daily ad spend set to $${amount} from ${from}.`);
}

export async function deleteDefault(f: FormData) {
  const { db } = await ctx();
  const { error } = await db.from('ad_spend_defaults').delete().eq('id', Number(f.get('id')));
  back(f, error ? 'Could not delete: ' + error.message : 'Daily amount removed.');
}

export async function saveDay(f: FormData) {
  const { db, who } = await ctx();
  const day = String(f.get('day') || ''), amount = amountOf(f.get('amount'));
  if (!ISO.test(day) || amount == null) back(f, 'Enter an amount for the day.');
  const { error } = await db.from('ad_spend_days').upsert({ day, amount_usd: amount, updated_by: who, updated_at: new Date().toISOString() }, { onConflict: 'day' });
  back(f, error ? 'Could not save: ' + error.message : `${day} corrected to $${amount}.`);
}

export async function resetDay(f: FormData) {
  const { db } = await ctx();
  const { error } = await db.from('ad_spend_days').delete().eq('day', String(f.get('day')));
  back(f, error ? 'Could not reset: ' + error.message : `${f.get('day')} uses the daily amount again.`);
}
