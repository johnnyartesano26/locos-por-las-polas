import { supabase } from './supabase';

// Carga todo lo que necesita la app de fidelidad del cliente:
// sellos totales, sellos canjeados, sellos disponibles, recompensas y retos.
export async function fetchLoyaltyData(userId) {
  const result = {
    totalStamps: 0,
    redeemedStamps: 0,
    availableStamps: 0,
    rewards: [],
    challenges: [],
    history: [],
  };

  const [
    { count: totalCount },
    { data: redemptions },
    { data: rewards, error: rewardsError },
    { data: challenges, error: challengesError },
    { data: history },
  ] = await Promise.all([
    supabase
      .from('transactions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId),
    supabase.from('redemptions').select('stamps_used').eq('user_id', userId),
    supabase.from('rewards').select('*').order('required_stamps', { ascending: true }),
    supabase
      .from('challenges')
      .select('*')
      .order('created_at', { ascending: false }),
    supabase
      .from('transactions')
      .select('id, created_at, businesses ( name )')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  const total = totalCount || 0;
  const redeemed = (redemptions || []).reduce((sum, r) => sum + (r.stamps_used || 0), 0);

  result.totalStamps = total;
  result.redeemedStamps = redeemed;
  result.availableStamps = Math.max(0, total - redeemed);
  if (!rewardsError) result.rewards = rewards || [];
  if (!challengesError) result.challenges = challenges || [];
  result.history = history || [];

  return result;
}

// Fechas de todos los sellos del usuario (para calcular progreso de retos).
export async function fetchStampDates(userId) {
  const { data } = await supabase
    .from('transactions')
    .select('created_at')
    .eq('user_id', userId);
  return (data || []).map((t) => t.created_at);
}
