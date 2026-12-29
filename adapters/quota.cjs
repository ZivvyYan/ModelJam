'use strict';

// Only pass display data through IPC. Raw account snapshots also contain private
// account and plan metadata which the renderer does not need.
function codexQuota(snapshot, modelId, now = Date.now()) {
  const byId = snapshot?.rateLimitsByLimitId;
  const model = typeof modelId === 'string' ? modelId : '';
  const specific = model && byId && Object.hasOwn(byId, model) ? byId[model] : null;
  const fallback = snapshot?.rateLimits;
  // Do not substitute a different product's limits (e.g. code review).
  const legacy = !fallback?.limitId || fallback.limitId === 'codex' || fallback.limitId === model ? fallback : null;
  const bucket = specific || byId?.codex || legacy;
  const windows = [];
  for (const value of [bucket?.primary, bucket?.secondary]) {
    if (!Number.isFinite(value?.usedPercent)) continue;
    const remaining = Math.max(0, Math.min(100, 100 - value.usedPercent));
    const minutes = Number.isSafeInteger(value.windowDurationMins) && value.windowDurationMins > 0
      ? value.windowDurationMins : null;
    const resetAt = Number.isSafeInteger(value.resetsAt) && value.resetsAt > 0 && value.resetsAt < 8640000000000
      ? value.resetsAt * 1000 : null;
    if (resetAt && resetAt <= now) continue;
    windows.push({ remaining, minutes, resetAt });
  }
  if (!windows.length) return { kind: 'unknown', reason: 'no-data' };
  return {
    kind: 'limits', scope: specific || bucket?.limitId === model ? 'model' : 'account',
    remaining: Math.min(...windows.map(w => w.remaining)), windows, checkedAt: now
  };
}

function antigravityQuota(report, modelId, now = Date.now()) {
  const unknown = { kind: 'unknown', reason: 'no-data' };
  if (report?.command?.name !== 'usage' || !/^(?:gemini(?:-|$)|pro$|flash(?:_lite)?$)/i.test(modelId)) return unknown;
  const groups = report.command.data?.groups;
  if (!Array.isArray(groups)) return unknown;
  // The same report contains a separate third-party pool for some plans.
  // Only Gemini's own group belongs to the active Antigravity connection.
  const windows = [];
  for (const group of groups) {
    if (!Array.isArray(group?.buckets)) continue;
    for (const bucket of group.buckets) {
      if (!/^gemini-(weekly|daily|\d+[mhd])$/i.test(bucket?.id)) continue;
      const fraction = bucket.remaining_fraction;
      if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) continue;
      const span = /^(\d+)([mhd])$/.exec(bucket.window);
      const minutes = bucket.window === 'weekly' ? 10080 : bucket.window === 'daily' ? 1440 :
        span ? Number(span[1]) * ({ m: 1, h: 60, d: 1440 }[span[2]]) : null;
      const reset = Date.parse(bucket.reset_time);
      const resetAt = Number.isFinite(reset) ? reset : null;
      if (resetAt && resetAt <= now) continue;
      windows.push({ remaining: fraction * 100, minutes, resetAt });
    }
  }
  return windows.length ? {
    kind: 'limits', scope: 'account', source: 'antigravity', windows,
    remaining: Math.min(...windows.map(w => w.remaining)), checkedAt: now
  } : unknown;
}

function deepSeekBalance(snapshot, now = Date.now()) {
  const balances = [];
  for (const entry of Array.isArray(snapshot?.balance_infos) ? snapshot.balance_infos : []) {
    if (!['CNY', 'USD'].includes(entry?.currency)) continue;
    const amount = entry.total_balance;
    if (typeof amount !== 'string' || !/^-?\d+(\.\d+)?$/.test(amount) || !Number.isFinite(Number(amount))) continue;
    balances.push({ currency: entry.currency, amount });
  }
  return balances.length
    ? { kind: 'balance', balances, checkedAt: now }
    : { kind: 'unknown', reason: 'no-data' };
}

module.exports = { codexQuota, antigravityQuota, deepSeekBalance };
