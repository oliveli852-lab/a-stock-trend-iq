/*
 * Trend IQ short-term price/volume research engine.
 * Volume/amount and candle-close-location proxies only; not true order-flow,
 * institutional net flow, Level-2 aggressor data, or proof of accumulation.
 */
const finite = Number.isFinite;
const mean = xs => xs.length ? xs.reduce((s,x)=>s+x,0)/xs.length : 0;

export function analyzeVolumePrice(input) {
  const bars = (input || []).filter(x =>
    [x.open,x.high,x.low,x.close,x.volume,x.amount].every(v => finite(Number(v))) &&
    Number(x.high) >= Number(x.low) && Number(x.volume) >= 0 && Number(x.amount) >= 0
  ).map(x => ({...x,open:+x.open,high:+x.high,low:+x.low,close:+x.close,volume:+x.volume,amount:+x.amount}));
  if (bars.length < 12) return {status:'INSUFFICIENT', message:'短周期有效K线不足12根，暂不判断量价关系。'};
  const last = bars.at(-1), prev = bars.at(-2);
  const base = bars.slice(Math.max(0,bars.length-21),-1);
  const avgVol = mean(base.map(x=>x.volume));
  const avgAmt = mean(base.map(x=>x.amount));
  const volumeRatio = avgVol > 0 ? last.volume/avgVol : null;
  const amountRatio = avgAmt > 0 ? last.amount/avgAmt : null;
  const change1 = prev.close ? (last.close/prev.close-1)*100 : 0;
  const ref3 = bars.at(-4) || prev;
  const change3 = ref3.close ? (last.close/ref3.close-1)*100 : 0;
  const range = Math.max(1e-9,last.high-last.low);
  const closeLocation = ((last.close-last.low)-(last.high-last.close))/range;
  const tail = bars.slice(-5);
  const pressureDen = tail.reduce((s,x)=>s+x.amount,0);
  const pressureProxy = pressureDen > 0
    ? tail.reduce((s,x)=>s+x.amount*((2*x.close-x.high-x.low)/Math.max(1e-9,x.high-x.low)),0)/pressureDen
    : 0;
  const obvDelta = tail.slice(1).reduce((s,x,i)=>s+(x.close>tail[i].close?x.volume:x.close<tail[i].close?-x.volume:0),0);
  const obvNorm = tail.slice(1).reduce((s,x)=>s+x.volume,0);
  const obvBias = obvNorm > 0 ? obvDelta/obvNorm : 0;
  const priceUp = change1 > 0.15, priceDown = change1 < -0.15;
  const active = volumeRatio !== null && volumeRatio >= 1.5;
  let label, detail, bias='中性';
  if (active && priceUp && closeLocation > 0.15) {
    label='放量上涨'; detail='价格上涨且成交量明显高于前序均值，收盘靠近本根K线高位，呈现量价偏强特征。'; bias='偏强';
  } else if (active && priceDown && closeLocation < -0.15) {
    label='放量下跌'; detail='价格下跌且成交量明显放大，收盘靠近本根K线低位，抛压特征增强。'; bias='偏弱';
  } else if (active && Math.abs(change1) <= 0.15) {
    label='放量窄幅震荡'; detail='成交活跃但价格推进有限，可能是换手或多空分歧，不能单凭此项判断吸筹或出货。'; bias='分歧';
  } else if (!active && priceUp) {
    label='缩量上涨'; detail='价格上涨但成交量未明显跟上，追价资金跟进程度有限。'; bias='谨慎偏强';
  } else if (!active && priceDown) {
    label='缩量回落'; detail='价格回落但成交量未放大，暂未见明显放量抛压。'; bias='观察';
  } else {
    label='量价整理'; detail='当前量价关系没有形成明显方向性特征。'; bias='中性';
  }
  if (pressureProxy > 0.2 && obvBias > 0.1) detail += ' 最近5根K线的收盘位置与OBV方向代理偏正。';
  else if (pressureProxy < -0.2 && obvBias < -0.1) detail += ' 最近5根K线的收盘位置与OBV方向代理偏负。';
  else detail += ' 最近5根K线的方向代理不一致，暂不确认资金方向。';
  return {
    status:'OK', bars:bars.length, latestTime:last.date,
    close:last.close, change1:+change1.toFixed(3), change3:+change3.toFixed(3),
    volumeRatio:volumeRatio===null?null:+volumeRatio.toFixed(2),
    amountRatio:amountRatio===null?null:+amountRatio.toFixed(2),
    closeLocation:+closeLocation.toFixed(2),
    pressureProxy:+pressureProxy.toFixed(2), obvBias:+obvBias.toFixed(2),
    label, detail, bias,
    disclaimer:'量价代理只用于观察成交活跃度和价格推进效率，不等于真实主动买卖盘、机构净流入或主力吸筹证据。'
  };
}
