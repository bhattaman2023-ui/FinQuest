type ProbabilityValue = number | null;

function probability(value: unknown): ProbabilityValue {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1
    ? value
    : null;
}

/** Normalize FastAPI snake_case/nested probabilities for the React client. */
export function mapMlPrediction(payload: Record<string, any>) {
  const probabilities = payload.probabilities ?? {};
  return {
    ...payload,
    confidenceUp: probability(probabilities.UP ?? payload.confidenceUp ?? payload.confidence_up),
    confidenceDown: probability(probabilities.DOWN ?? payload.confidenceDown ?? payload.confidence_down),
    confidenceSideways: probability(probabilities.SIDEWAYS ?? payload.confidenceSideways ?? payload.confidence_sideways),
    dataSource: payload.data_source ?? payload.dataSource ?? null,
    lastDataDate: payload.last_data_date ?? payload.lastDataDate ?? null,
    confidenceLevel: ['HIGH', 'LOW'].includes(payload.confidence_level) ? payload.confidence_level : null,
    moveThresholdPct: payload.move_threshold_pct ?? null,
    keyIndicators: payload.key_indicators ?? payload.keyIndicators ?? null,
    insights: Array.isArray(payload.insights) ? payload.insights : [],
    horizonDays: payload.horizon_days ?? payload.horizonDays ?? 5,
  };
}

/** Flatten FastAPI /model/info (snake_case, nested meta) for the React client. */
export function mapModelInfo(payload: Record<string, any>) {
  const meta = payload.meta ?? {};
  return {
    modelVersion: payload.model_version ?? meta.model_version ?? 'unknown',
    trainedAt: meta.trained_at ?? null,
    trainDateRange: { start: meta.train_start ?? null, end: meta.train_end ?? null },
    testAccuracy: meta.test_accuracy ?? null,
    baselineAccuracy: meta.baseline_accuracy ?? null,
    balancedAccuracy: meta.balanced_accuracy ?? null,
    confidenceTiers: meta.confidence_tiers ?? null,
    macroF1: meta.macro_f1 ?? null,
    features: meta.feature_list ?? [],
    dataSource: meta.data_source ?? null,
    disclaimer: payload.disclaimer ?? null,
  };
}
