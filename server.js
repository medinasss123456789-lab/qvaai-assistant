import "dotenv/config";
import express from "express";
import rateLimit from "express-rate-limit";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash, randomBytes } from "node:crypto";

const app=express(), root=path.dirname(fileURLToPath(import.meta.url));
app.set("trust proxy",1);
app.use(express.json({limit:"64kb"}));
const chatLimiter=rateLimit({windowMs:15*60*1000,limit:20,standardHeaders:"draft-7",legacyHeaders:false,message:{error:"Has alcanzado el límite temporal del chat. Inténtalo más tarde."}});
const privateCheckLimiter=rateLimit({windowMs:15*60*1000,limit:5,standardHeaders:"draft-7",legacyHeaders:false,message:{error:"Límite de verificaciones alcanzado. Espera 15 minutos."}});
app.use(express.static(path.join(root,"public")));
const API="https://fapi.bitunix.com";
const intervals=new Set(["1m","5m","15m","30m","1h","2h","4h","6h","8h","12h","1d","3d","1w","1M"]);
const cache=new Map();
async function api(path,params={}) {
  const url=new URL(API+path);
  for(const [k,v] of Object.entries(params)) if(v!==undefined) url.searchParams.set(k,String(v));
  const response=await fetch(url,{signal:AbortSignal.timeout(9000),headers:{accept:"application/json"}});
  if(!response.ok) throw new Error("Bitunix respondió HTTP "+response.status);
  const body=await response.json();
  if(body.code!==0) throw new Error(body.msg||"Respuesta no válida de Bitunix");
  return body.data;
}

function sha256Hex(value){return createHash("sha256").update(value,"utf8").digest("hex");}
async function bitunixPrivateRead(path,params={}) {
  const apiKey=process.env.BITUNIX_API_KEY,secret=process.env.BITUNIX_API_SECRET;
  if(!apiKey||!secret)throw new Error("Faltan BITUNIX_API_KEY o BITUNIX_API_SECRET en las variables del servidor");
  const nonce=randomBytes(16).toString("hex"),timestamp=String(Date.now());
  const query=Object.keys(params).sort().map(k=>k+String(params[k])).join(""),body="";
  const digest=sha256Hex(nonce+timestamp+apiKey+query+body),sign=sha256Hex(digest+secret);
  const url=new URL(API+path);for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
  const response=await fetch(url,{method:"GET",headers:{"api-key":apiKey,nonce,timestamp,sign,"language":"en-US","Content-Type":"application/json"},signal:AbortSignal.timeout(10000)});
  let payload;try{payload=await response.json();}catch{throw new Error("Bitunix devolvió una respuesta no válida");}
  if(!response.ok||String(payload?.code)!=="0")throw new Error(String(payload?.msg||"Error de autenticación o permisos")+" (HTTP "+response.status+(payload?.code!==undefined?", código "+payload.code:"")+")");
  return payload.data;
}

async function cached(key,fn,ttl=7000) {
  const item=cache.get(key);
  if(item&&Date.now()-item.time<ttl) return item.value;
  const value=await fn(); cache.set(key,{time:Date.now(),value}); return value;
}
const number=v=>{const n=Number(v);return Number.isFinite(n)?n:null};
function ema(values,period) {
  if(values.length<period)return null;
  const k=2/(period+1);let result=values.slice(0,period).reduce((a,b)=>a+b,0)/period;
  for(let i=period;i<values.length;i++)result=values[i]*k+result*(1-k);
  return result;
}
function rsi(values,period=14) {
  if(values.length<=period)return null;
  let gains=0,losses=0;
  for(let i=1;i<=period;i++){const d=values[i]-values[i-1];gains+=Math.max(d,0);losses+=Math.max(-d,0);}
  let ag=gains/period,al=losses/period;
  for(let i=period+1;i<values.length;i++){const d=values[i]-values[i-1];ag=(ag*(period-1)+Math.max(d,0))/period;al=(al*(period-1)+Math.max(-d,0))/period;}
  return al===0?100:100-100/(1+ag/al);
}
function analyze(candles) {
  const close=candles.map(x=>x.close),high=candles.map(x=>x.high),low=candles.map(x=>x.low),last=close.at(-1);
  const e20=ema(close,20),e50=ema(close,50),e200=ema(close,200),r=rsi(close);
  let tr=0;for(let i=Math.max(1,candles.length-14);i<candles.length;i++)tr+=Math.max(high[i]-low[i],Math.abs(high[i]-close[i-1]),Math.abs(low[i]-close[i-1]));
  const atr=tr/Math.min(14,candles.length-1),priorHigh=Math.max(...high.slice(-21,-1)),priorLow=Math.min(...low.slice(-21,-1));
  const up=last>e20&&e20>e50&&(e200===null||last>e200),down=last<e20&&e20<e50&&(e200===null||last<e200);
  const reasons=[];
  if(up)reasons.push("Tendencia alcista: precio sobre EMA20 y EMA20 sobre EMA50"+(e200?" y EMA200":""));
  if(down)reasons.push("Tendencia bajista: precio bajo EMA20 y EMA20 bajo EMA50"+(e200?" y EMA200":""));
  if(r!==null)reasons.push(r>=70?"RSI en zona alta (posible sobreextensión)":r<=30?"RSI en zona baja (posible sobreextensión)":"RSI sin extremo clásico");
  const bosUp=last>priorHigh,bosDown=last<priorLow;
  if(bosUp)reasons.push("Ruptura del máximo de las 20 velas previas (BOS alcista)");
  if(bosDown)reasons.push("Ruptura del mínimo de las 20 velas previas (BOS bajista)");
  const fvgs=[];
  for(let i=Math.max(2,candles.length-30);i<candles.length;i++){
    const left=candles[i-2],right=candles[i];
    if(left.high<right.low)fvgs.push({type:"ALCISTA",low:left.high,high:right.low,time:right.time});
    if(left.low>right.high)fvgs.push({type:"BAJISTA",low:right.high,high:left.low,time:right.time});
  }
  return {price:last,ema20:e20,ema50:e50,ema200,rsi:r,atr,priorHigh,priorLow,bosUp,bosDown,fvgs:fvgs.slice(-5),direction:up&&!down?"ALCISTA":down&&!up?"BAJISTA":"LATERAL / MIXTA",reasons};
}
function validSymbol(s){return /^[A-Z0-9]{3,24}$/.test(s);}
app.get("/api/bitunix/connection",privateCheckLimiter,async(_,res)=>{try{await bitunixPrivateRead("/api/v1/futures/position/get_pending_positions",{});res.json({connected:true,provider:"Bitunix Futures",permission:"read-only",checkedAt:new Date().toISOString(),detail:"Autenticación privada válida. No se han enviado órdenes ni se han expuesto datos de cuenta."});}catch(e){res.status(502).json({connected:false,provider:"Bitunix Futures",checkedAt:new Date().toISOString(),error:e.message,detail:"No se pudo verificar la conexión privada. Revisa los secretos, la lista de IP permitidas y el permiso de lectura."});}});
app.get("/api/health",(_,res)=>res.json({ok:true,service:"QvaAI TRADING",mode:"analysis-only",time:new Date().toISOString()}));
app.get("/api/markets",async(_,res)=>{try{const data=await cached("markets",()=>api("/api/v1/futures/market/trading_pairs"),60000);res.json({markets:(data||[]).filter(x=>x.symbolStatus==="OPEN").map(x=>({symbol:x.symbol,base:x.base,quote:x.quote,maxLeverage:x.maxLeverage}))});}catch(e){res.status(502).json({error:e.message});}});
app.get("/api/tickers",async(req,res)=>{try{const symbol=req.query.symbol?String(req.query.symbol).toUpperCase():undefined;if(symbol&&!validSymbol(symbol))return res.status(400).json({error:"Símbolo no válido"});const data=await cached("tickers:"+symbol,()=>api("/api/v1/futures/market/tickers",symbol?{symbols:symbol}:{}),5000);res.json({tickers:data||[]});}catch(e){res.status(502).json({error:e.message});}});
app.get("/api/candles",async(req,res)=>{const symbol=String(req.query.symbol||"BTCUSDT").toUpperCase(),interval=String(req.query.interval||"1h");if(!validSymbol(symbol)||!intervals.has(interval))return res.status(400).json({error:"Par o intervalo no válido"});try{const raw=await cached("candles:"+symbol+":"+interval,()=>api("/api/v1/futures/market/kline",{symbol,interval,limit:200}),7000);const candles=(raw||[]).map(x=>({time:number(x.time),open:number(x.open),high:number(x.high),low:number(x.low),close:number(x.close),volume:number(x.baseVol)})).filter(x=>x.time&&x.open!==null&&x.high!==null&&x.low!==null&&x.close!==null).sort((a,b)=>a.time-b.time);if(candles.length<30)throw new Error("Bitunix devolvió menos de 30 velas válidas");res.json({symbol,interval,candles,analysis:analyze(candles)});}catch(e){res.status(502).json({error:e.message});}});
app.get("/api/context",async(req,res)=>{const symbol=String(req.query.symbol||"BTCUSDT").toUpperCase();if(!validSymbol(symbol))return res.status(400).json({error:"Símbolo no válido"});try{const [ticker,depth,funding]=await Promise.all([cached("ticker:"+symbol,()=>api("/api/v1/futures/market/tickers",{symbols:symbol}),5000),cached("depth:"+symbol,()=>api("/api/v1/futures/market/depth",{symbol,limit:15}),5000),cached("funding:"+symbol,()=>api("/api/v1/futures/market/funding_rate",{symbol}),15000)]);const t=Array.isArray(ticker)?ticker[0]:ticker,f=Array.isArray(funding)?funding[0]:funding;const bids=depth?.bids||[],asks=depth?.asks||[],bidQty=bids.reduce((s,x)=>s+Number(x[1]||0),0),askQty=asks.reduce((s,x)=>s+Number(x[1]||0),0);res.json({ticker:t||null,funding:f||null,orderBook:{bidQty,askQty,imbalance:bidQty+askQty?((bidQty-askQty)/(bidQty+askQty))*100:0}});}catch(e){res.status(502).json({error:e.message});}});
app.post("/api/chat",chatLimiter,(req,res)=>{try{
  const messages=req.body?.messages;
  if(!Array.isArray(messages)||!messages.length||messages.length>16)return res.status(400).json({error:"Historial de chat no válido"});
  const last=[...messages].reverse().find(m=>m.role==="user");
  const question=String(last?.content||"").slice(0,4000);
  const match=question.match(/Contexto técnico:\\s*(\\{[\\s\\S]*\\})\\s*$/);
  let ctx=null;
  if(match){try{ctx=JSON.parse(match[1]);}catch{}}
  const a=ctx?.analysis, c=ctx?.context||{}, ob=c.orderBook||{}, t=c.ticker||{}, f=c.funding||{};
  const q=question.replace(/\\nContexto técnico:[\\s\\S]*$/,"").toLowerCase();
  let reply="Puedo analizar el mercado de Bitunix con los datos disponibles. Pregúntame por tendencia, RSI, EMA, BOS, FVG, liquidez o riesgo.";
  if(!a) reply="Todavía no tengo el contexto del gráfico. Espera a que carguen las velas de Bitunix y vuelve a preguntarme. No necesito una conexión de IA externa: el análisis se calcula localmente en este servidor.";
  else {
    const price=Number(a.price),rsi=Number(a.rsi),direction=a.direction||"LATERAL / MIXTA";
    const reasons=Array.isArray(a.reasons)?a.reasons:[];
    const zones=Array.isArray(a.fvgs)?a.fvgs:[];
    const imbalance=Number(ob.imbalance);
    const risk="\\n\\nGestión de riesgo: espera confirmación de cierre, define invalidación antes de entrar y limita el riesgo por operación. Esta lectura no garantiza resultados ni ejecuta órdenes.";
    if(/rsi|sobrecompra|sobreventa/.test(q)) reply="RSI(14): "+(Number.isFinite(rsi)?rsi.toFixed(2):"sin dato")+". "+(rsi>=70?"Está en zona alta; puede haber sobreextensión, pero no es una señal automática de venta.":rsi<=30?"Está en zona baja; puede haber sobreextensión, pero no es una señal automática de compra.":"No está en un extremo clásico. Confirma con estructura y volumen.");
    else if(/fvg|hueco|zona/.test(q)) reply=zones.length?"Zonas FVG detectadas (heurísticas): "+zones.map(z=>z.type+" entre "+z.low+" y "+z.high).join("; ")+". Son áreas para vigilar, no órdenes ni soportes confirmados.":"No se detectaron FVG recientes en las velas cargadas.";
    else if(/liquidez|libro|order book|compras|ventas/.test(q)) reply="Desequilibrio estimado del libro: "+(Number.isFinite(imbalance)?imbalance.toFixed(2)+"%":"sin dato")+". Positivo indica más volumen agregado en bids y negativo más volumen en asks. El libro puede cambiar rápidamente y no confirma por sí solo la dirección.";
    else if(/bos|ruptura|estructura/.test(q)) reply="Estructura actual: "+(a.bosUp?"ruptura del máximo previo (BOS alcista)":a.bosDown?"ruptura del mínimo previo (BOS bajista)":"sin ruptura de los extremos de las 20 velas previas")+". Comprueba si el precio mantiene la ruptura y si existe retesteo.";
    else if(/ema|media/.test(q)) reply="Medias: EMA20 "+(a.ema20??"sin dato")+", EMA50 "+(a.ema50??"sin dato")+", EMA200 "+(a.ema200??"sin dato")+". "+(direction==="ALCISTA"?"La alineación favorece sesgo alcista.":direction==="BAJISTA"?"La alineación favorece sesgo bajista.":"Las medias no muestran alineación clara.");
    else if(/entrada|comprar|vender|operar|señal/.test(q)) reply="No hay una entrada automática validada. En "+(ctx.symbol||"el par seleccionado")+", el sesgo calculado es "+direction+" y el precio de referencia es "+(Number.isFinite(price)?price:"sin dato")+". "+reasons.join(". ")+". Espera confirmación, define stop e invalidación y evalúa el riesgo antes de decidir.";
    else reply="Lectura de "+(ctx.symbol||"Bitunix")+" ("+(ctx.interval||"intervalo seleccionado")+"): sesgo "+direction+", precio "+(Number.isFinite(price)?price:"sin dato")+", RSI "+(Number.isFinite(rsi)?rsi.toFixed(2):"sin dato")+". "+reasons.join(". ")+". "+(t.lastPrice?"Último precio reportado por Bitunix: "+t.lastPrice+". ":"")+(f.fundingRate!=null?"Funding: "+f.fundingRate+". ":"");
    reply+=risk;
  }
  res.json({reply,engine:"QvaAI local rules",externalAI:false});
}catch(e){res.status(500).json({error:"No se pudo generar el análisis local"});}});

const port=Number(process.env.PORT||3000);app.listen(port,"0.0.0.0",()=>console.log("QvaAI TRADING escuchando en "+port));
