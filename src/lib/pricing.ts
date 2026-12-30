// ============================================================
// SINGLE SOURCE OF TRUTH FOR PRICING
// The rules live in supabase/functions/_shared/pricing-core.ts so the
// backend prices an order exactly as the app shows it.
// ============================================================
import { applyPricingSettings } from '../../supabase/functions/_shared/pricing-core';

export * from '../../supabase/functions/_shared/pricing-core';

export async function loadPricingSettings() {
  try {
    const { supabase } = await import('@/integrations/supabase/client');
    const { data } = await (supabase as any).from('pricing_settings').select('*').eq('id', 'global').maybeSingle();
    applyPricingSettings(data);
  } catch { /* fall back to defaults */ }
}
