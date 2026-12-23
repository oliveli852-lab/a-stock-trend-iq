import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeStructure } from '../structure-engine.js';

function makeBars(count = 120) {
  return Array.from({ length: count }, (_, i) => {
    const close = 10 + i * 0.035 + Math.sin(i / 4) * 0.42;
    const open = close - Math.sin(i) * 0.12;
    return {
      date: `2026-01-${String((i % 28) + 1).padStart(2, '0')}`,
      open,
      close,
      high: Math.max(open, close) + 0.16 + (i % 3) * 0.01,
      low: Math.min(open, close) - 0.15 - (i % 4) * 0.01,
      volume: 100000 + i * 100
    };
  });
}

test('returns insufficient-history state below 65 valid bars', () => {
  const result = analyzeStructure(makeBars(64));
  assert.equal(result.status, 'INSUFFICIENT_HISTORY');
});

test('calculates structure metrics and bounded research levels', () => {
  const bars = makeBars();
  const result = analyzeStructure(bars);
  assert.equal(result.status, 'OK');
  assert.equal(result.bars, 120);
  for (const key of ['ema20', 'ema60', 'rsi14', 'macd', 'atr14', 'support', 'resistance', 'score']) {
    assert.ok(Number.isFinite(result[key]), `${key} should be finite`);
  }
  assert.ok(result.score >= 0 && result.score <= 100);
  assert.ok(result.support <= result.resistance);
  assert.ok(result.risk);
  assert.ok(result.risk.stop < result.close);
  assert.ok(result.risk.target1 > result.close);
  assert.ok(result.range15);
});

test('confirmed pivots never require bars beyond the available series', () => {
  const result = analyzeStructure(makeBars());
  for (const pivot of result.confirmedPivots) {
    assert.ok(pivot.confirmedAt <= result.bars - 1);
    assert.ok(pivot.confirmedAt >= pivot.index + 3);
  }
});

test('filters malformed candles and rejects insufficient valid history', () => {
  const bars = makeBars(70);
  bars[10] = { open: NaN, high: 1, low: 0, close: 1 };
  const result = analyzeStructure(bars);
  assert.equal(result.status, 'OK');
  assert.equal(result.bars, 69);
});
