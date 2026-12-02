// Limits on the AI coach, which spends money on every question. Three layers, all enforced before the model is called:
//   1. per account: free accounts get 3 questions in total; trial accounts 10 a day; paid Premium 50 a day;
//   2. for the whole product: a daily cap on questions (a stolen or farmed set of accounts can't run up the bill);
//   3. each reservation is one atomic write, so parallel requests can't all pass a check-then-increment race.
// The store is injected so the rules are tested without a database.
export type Plan = "free" | "trial" | "premium";
export const PLANS = {
  free: { limit: 3, per: "total" as const },
  trial: { limit: 10, per: "day" as const },
  premium: { limit: 50, per: "day" as const },
};
export interface Store {
  reserve(pk: string, sk: string, limit: number): Promise<boolean>;
  release(pk: string, sk: string): Promise<void>;
}
export const planOf = (p: { premium: boolean; trial?: boolean }): Plan => (!p.premium ? "free" : p.trial ? "trial" : "premium");
export const userKey = (plan: Plan, sub: string, day: string) => ({ pk: `USER#${sub}`, sk: PLANS[plan].per === "total" ? "COACH" : `COACH#${day}` });
export const globalKey = (day: string) => ({ pk: "STATS", sk: `COACHCAP#${day}` });

export type Hold = { ok: true; release: () => Promise<void> } | { ok: false; reason: "limit" | "busy" };

export async function reserveQuestion(store: Store, plan: Plan, sub: string, day: string, globalMax: number): Promise<Hold> {
  const g = globalKey(day), u = userKey(plan, sub, day);
  // The learner's own allowance first: an account that is out of questions never touches the shared budget, so it can't
  // make the product look "busy" to everyone else by hammering it.
  if (!(await store.reserve(u.pk, u.sk, PLANS[plan].limit))) return { ok: false, reason: "limit" };
  if (!(await store.reserve(g.pk, g.sk, globalMax))) {
    await store.release(u.pk, u.sk); // the learner didn't get an answer, so they keep their question
    return { ok: false, reason: "busy" };
  }
  let released = false;
  return { ok: true, release: async () => { if (released) return; released = true; await store.release(u.pk, u.sk); await store.release(g.pk, g.sk); } };
}
