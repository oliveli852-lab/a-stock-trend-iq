/*
 * Trend IQ deterministic structure engine
 * Inspired by the capabilities of xiongcp/stock-skill (Apache-2.0).
 * This is an independent, mobile-browser implementation; it is not a copy
 * of the upstream Python engine and does not claim feature parity.
 * No look-ahead: swing points are emitted only after rightBars confirmation.
 */
const finite = Number.isFinite;
const mean = a => a.length ? a.reduce((s,x)=>s+x,0)/a.length : null;
const ema = (a,n) => { const k=2/(n+1), out=[]; a.forEach((v,i)=>out.push(i?v*k+out[i-1]*(1-k):v)); return out; };
function rsi(c,n=14){ if(c.length<n+1)return null; let g=0,l=0; for(let i=c.length-n;i<c.length;i++){const d=c[i]-c[i-1];if(d>0)g+=d;else l-=d;} return l===0?100:100-100/(1+g/l); }
function atr(b,n=14){ if(b.length<n+1)return null; const t=[]; for(let i=b.length-n;i<b.length;i++){const p=b[i-1].close;t.push(Math.max(b[i].high-b[i].low,Math.abs(b[i].high-p),Math.abs(b[i].low-p)));} return mean(t); }
function confirmedPivots(b,left=3,right=3){const out=[];for(let i=left;i<b.length-right;i++){let hi=true,lo=true;for(let j=i-left;j<=i+right;j++){if(j===i)continue;if(b[j].high>=b[i].high)hi=false;if(b[j].low<=b[i].low)lo=false;}if(hi)out.push({type:'高点',index:i,confirmedAt:i+right,price:b[i].high});if(lo)out.push({type:'低点',index:i,confirmedAt:i+right,price:b[i].low});}return out;}
function candlePatterns(b){if(b.length<2)return[];const x=b.at(-1),p=b.at(-2),body=Math.abs(x.close-x.open),range=Math.max(1e-9,x.high-x.low),out=[];if(body/range<.12)out.push('十字/小实体');if(x.close> x.open&&p.close<p.open&&x.close>=p.open&&x.open<=p.close)out.push('看涨吞没');if(x.close<x.open&&p.close>p.open&&x.open>=p.close&&x.close<=p.open)out.push('看跌吞没');if((Math.min(x.open,x.close)-x.low)/range>.58&&body/range<.38)out.push('下影线较长');if((x.high-Math.max(x.open,x.close))/range>.58&&body/range<.38)out.push('上影线较长');return out;}
export function analyzeStructure(bars){
 const b=bars.filter(x=>[x.open,x.high,x.low,x.close].every(finite)&&x.high>=x.low);
 if(b.length<65)return {status:'INSUFFICIENT_HISTORY',message:'至少需要65根有效K线。'};
 const c=b.map(x=>x.close),last=b.at(-1),e20=ema(c,20),e60=ema(c,60),a=atr(b),r=rsi(c),pivots=confirmedPivots(b),recent=b.slice(-20),support=Math.min(...recent.map(x=>x.low)),resistance=Math.max(...recent.map(x=>x.high));
 const fast=ema(c,12),slow=ema(c,26),dif=fast.map((v,i)=>v-slow[i]),signal=ema(dif,9),macd=(dif.at(-1)-signal.at(-1))*2;
 const returns=[];for(let i=Math.max(1,c.length-60);i<c.length;i++)returns.push(Math.log(c[i]/c[i-1]));const sd=returns.length>1?Math.sqrt(mean(returns.map(x=>(x-mean(returns))**2))):null;
 const up=last.close>e20.at(-1),mid=e20.at(-1)>e60.at(-1),mom=macd>0;
 const score=Math.max(0,Math.min(100,Math.round(50+(up?15:-15)+(mid?20:-20)+(mom?10:-10)+(r>55?5:r<45?-5:0))));
 const risk=a?{entryLow:+(last.close-.25*a).toFixed(3),entryHigh:+(last.close+.15*a).toFixed(3),stop:+(last.close-1.5*a).toFixed(3),target1:+(last.close+2*a).toFixed(3),target2:+(last.close+3*a).toFixed(3)}:null;
 const range15=sd?{low:+(last.close*Math.exp(-1.645*sd*Math.sqrt(15))).toFixed(3),high:+(last.close*Math.exp(1.645*sd*Math.sqrt(15))).toFixed(3),method:'历史日收益波动率正态近似；非方向预测，未经样本外校准'}:null;
 const lastPivots=pivots.slice(-6).map(x=>({...x,price:+x.price.toFixed(3)}));
 return {status:'OK',bars:b.length,close:last.close,ema20:+e20.at(-1).toFixed(3),ema60:+e60.at(-1).toFixed(3),rsi14:r==null?null:+r.toFixed(2),macd:+macd.toFixed(4),atr14:a==null?null:+a.toFixed(3),score,support:+support.toFixed(3),resistance:+resistance.toFixed(3),trend:score>=70?'偏强':score>=55?'略强':score>=45?'震荡':'偏弱',patterns:candlePatterns(b),confirmedPivots:lastPivots,risk,range15,disclaimer:'规则分不是胜率或上涨概率；风险点位为技术研究参考，不构成投资建议。'};
}
