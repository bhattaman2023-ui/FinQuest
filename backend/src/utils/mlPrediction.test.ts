import { mapMlPrediction, mapModelInfo } from './mlPrediction';

describe('mapMlPrediction', () => {
  it('maps all nested FastAPI class probabilities and provenance', () => {
    expect(mapMlPrediction({
      prediction: 'UP',
      probabilities: { UP: 0.61, DOWN: 0.17, SIDEWAYS: 0.22 },
      data_source: 'YFINANCE_NS',
      last_data_date: '2026-11-27',
      horizon_days: 5,
      key_indicators: { rsi: 55, macd: 1.234, macd_signal: 1.1, daily_return: 0.8, volatility: 1.4 },
    })).toMatchObject({
      confidenceUp: 0.61,
      confidenceDown: 0.17,
      confidenceSideways: 0.22,
      dataSource: 'YFINANCE_NS',
      lastDataDate: '2026-11-27',
      horizonDays: 5,
      keyIndicators: { rsi: 55, macd: 1.234, macd_signal: 1.1, daily_return: 0.8, volatility: 1.4 },
    });
  });

  it('rejects malformed probability values instead of displaying them', () => {
    expect(mapMlPrediction({ probabilities: { UP: 1.2, DOWN: '0.2', SIDEWAYS: NaN } })).toMatchObject({
      confidenceUp: null,
      confidenceDown: null,
      confidenceSideways: null,
    });
  });
});

describe('confidence level', () => {
  it('passes HIGH and LOW through and drops anything else', () => {
    expect(mapMlPrediction({ confidence_level: 'HIGH' }).confidenceLevel).toBe('HIGH');
    expect(mapMlPrediction({ confidence_level: 'LOW' }).confidenceLevel).toBe('LOW');
    expect(mapMlPrediction({ confidence_level: 'certain' }).confidenceLevel).toBeNull();
    expect(mapMlPrediction({}).confidenceLevel).toBeNull();
  });
});

describe('mapModelInfo', () => {
  it('flattens FastAPI model metadata into the fields the client reads', () => {
    expect(mapModelInfo({
      model_version: 'v2',
      meta: { test_accuracy: 0.37, baseline_accuracy: 0.32, balanced_accuracy: 0.37, macro_f1: 0.35, data_source: 'YFINANCE_NS' },
    })).toMatchObject({
      modelVersion: 'v2', testAccuracy: 0.37, baselineAccuracy: 0.32, balancedAccuracy: 0.37, macroF1: 0.35, dataSource: 'YFINANCE_NS',
    });
  });
});
