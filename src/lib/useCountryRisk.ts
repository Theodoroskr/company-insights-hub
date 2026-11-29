import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { applyRiskOverride, getCountryRisk, type CountryRisk, type RiskOverrideRow } from './countryRisk';

/** Built-in public-source values, replaced by a staff override when one exists. */
export function useCountryRisk(iso2?: string | null): CountryRisk | null {
  const cc = iso2?.toUpperCase() ?? null;
  const { data } = useQuery({
    queryKey: ['country-risk-override', cc],
    enabled: !!cc,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data } = await supabase.from('country_risk_overrides').select('*').eq('country_code', cc!).maybeSingle();
      return (data as RiskOverrideRow | null) ?? null;
    },
  });
  return applyRiskOverride(getCountryRisk(cc), data);
}
