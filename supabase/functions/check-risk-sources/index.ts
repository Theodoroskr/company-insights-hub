import { createClient } from 'npm:@supabase/supabase-js@2';
import { authenticateCronRequest } from '../_shared/cron-auth.ts';

// Keep in sync with SOURCES in src/lib/countryRisk.ts.
const SOURCES: Record<string, { name: string; url: string }> = {
  fatf: { name: 'FATF high-risk & monitored jurisdictions', url: 'https://www.fatf-gafi.org/en/topics/high-risk-and-other-monitored-jurisdictions.html' },
  eu: { name: 'EU high-risk third countries list', url: 'https://eur-lex.europa.eu/eli/reg_del/2016/1675' },
  sanctions: { name: 'EU Sanctions Map', url: 'https://www.sanctionsmap.eu/' },
  basel: { name: 'Basel AML Index', url: 'https://index.baselgovernance.org/ranking' },
  cpi: { name: 'Corruption Perceptions Index', url: 'https://www.transparency.org/en/cpi' },
};

async function fingerprint(url: string): Promise<string> {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 InfocreditWorld risk monitor' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = (await res.text())
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  const denied = authenticateCronRequest(req);
  if (denied) return denied;
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const now = new Date().toISOString();
  const { data: prev } = await db.from('risk_source_snapshots').select('*');
  const byKey = new Map((prev ?? []).map((r: any) => [r.source_key, r]));
  const changed: string[] = [];
  const failed: string[] = [];

  for (const [key, s] of Object.entries(SOURCES)) {
    const old = byKey.get(key);
    try {
      const hash = await fingerprint(s.url);
      const isChange = !!old?.content_hash && old.content_hash !== hash;
      if (isChange) changed.push(s.name);
      await db.from('risk_source_snapshots').upsert({
        source_key: key, url: s.url, content_hash: hash, last_checked_at: now, last_error: null,
        last_changed_at: isChange ? now : old?.last_changed_at ?? null,
      });
    } catch (e) {
      failed.push(s.name);
      await db.from('risk_source_snapshots').upsert({
        source_key: key, url: s.url, content_hash: old?.content_hash ?? null, last_checked_at: now,
        last_changed_at: old?.last_changed_at ?? null, last_error: String((e as Error).message ?? e),
      });
    }
  }

  if (changed.length || failed.length) {
    const { data: admins } = await db.from('user_roles').select('user_id').eq('role', 'super_admin');
    const parts = [
      changed.length ? `Updated since last month: ${changed.join(', ')}. Review the country risk values.` : '',
      failed.length ? `Could not be checked: ${failed.join(', ')}.` : '',
    ].filter(Boolean).join(' ');
    const rows = [...new Set((admins ?? []).map((a: any) => a.user_id))].map((user_id) => ({
      user_id, kind: 'risk_sources_changed', title: 'Country risk sources need review', body: parts, link: '/admin/risk-review',
    }));
    if (rows.length) await db.from('notifications').insert(rows);
  }

  return new Response(JSON.stringify({ changed, failed }), { headers: { 'Content-Type': 'application/json' } });
});
