import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../preview/volume-price-engine.js', import.meta.url), 'utf8');
const mod = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const { analyzeVolumePrice } = mod;

function sampleBars(n=24) {
  return Array.from({length:n},(_,i)=>{
    const close=100+i*0.02;
    return {date:'2026-12-23 10:'+String(i).padStart(2,'0'),open:close-0.03,close,high:close+0.12,low:close-0.12,volume:100,amount:100000};
  });
}

test('reports insufficient short-term history',()=>{
  assert.equal(analyzeVolumePrice(sampleBars(8)).status,'INSUFFICIENT');
});

test('detects a high-volume rising candle as a price-volume strength pattern',()=>{
  const bars=sampleBars();
  const p=bars.at(-1).close;
  bars.push({date:'2026-12-23 11:00',open:p,close:p*1.012,high:p*1.014,low:p*0.999,volume:300,amount:300000});
  const result=analyzeVolumePrice(bars);
  assert.equal(result.status,'OK');
  assert.equal(result.label,'放量上涨');
  assert.ok(result.volumeRatio>1.5);
});

test('does not label a low-volume pullback as high-volume selling',()=>{
  const bars=sampleBars();
  const p=bars.at(-1).close;
  bars.push({date:'2026-12-23 11:00',open:p,close:p*0.997,high:p*1.001,low:p*0.995,volume:40,amount:40000});
  const result=analyzeVolumePrice(bars);
  assert.equal(result.status,'OK');
  assert.equal(result.label,'缩量回落');
});
