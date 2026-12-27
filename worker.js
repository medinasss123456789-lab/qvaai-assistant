const BITUNIX_API = "https://fapi.bitunix.com";
const intervals = new Set(["1m","5m","15m","30m","1h","2h","4h","6h","8h","12h","1d","3d","1w","1M"]);
const cache = new Map();
const chatWindows = new Map();
const privateCheckWindows = new Map();
const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
const num = value => { const n=Number(value); return Number.isFinite(n) ? n : null; };
const validSymbol = value => /^[A-Z0-9]{3,24}$/.test(value);
async function bitunix(path, params={}) {
  const url = new URL(BITUNIX_API + path);
  for (const [key,value] of Object.entries(params)) if (value !== undefined) url.searchParams.set(key,String(value));
  const response = await fetch(url, {headers:{accept:"application/json"}, signal:AbortSignal.timeout(9000)});
  if (!response.ok) throw new Error("Bitunix respondió HTTP " + response.status);
  const body = await response.json();
  if (body.code !== 0) throw new Error(body.msg || "Respuesta no válida de Bitunix");
  return body.data;
}
async function cached(key, loader, ttl=7000) {
  const item=cache.get(key);
  if (item && Date.now()-item.time < ttl) return item.value;
  const value=await loader();
  if (cache.size > 1500) for (const [k,v] of cache) if (Date.now()-v.time > 60000) cache.delete(k);
  cache.set(key,{time:Date.now(),value});
  return value;
}

async function sha256Hex(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
async function bitunixPrivateRead(env,path,params={}) {
  if(!env.BITUNIX_API_KEY||!env.BITUNIX_API_SECRET) throw new Error("Faltan BITUNIX_API_KEY o BITUNIX_API_SECRET en los secretos del Worker");
  const nonce = crypto.randomUUID().replaceAll("-","");
  const timestamp = String(Date.now());
  const query = Object.keys(params).sort().map(k=>k+String(params[k])).join("");
  const body = "";
  const digest = await sha256Hex(nonce+timestamp+env.BITUNIX_API_KEY+query+body);
  const sign = await sha256Hex(digest+env.BITUNIX_API_SECRET);
  const url = new URL(BITUNIX_API+path);
  for(const [k,v] of Object.entries(params)) url.searchParams.set(k,String(v));
  const response = await fetch(url,{method:"GET",headers:{"api-key":env.BITUNIX_API_KEY,"nonce":nonce,"timestamp":timestamp,"sign":sign,"language":"en-US","Content-Type":"application/json"},signal:AbortSignal.timeout(10000)});
  let payload;
  try { payload=await response.json(); } catch { throw new Error("Bitunix devolvió una respuesta no válida"); }
  if(!response.ok || String(payload?.code)!=="0") {
    const code=payload?.code;
    const message=String(payload?.msg||"Error de autenticación o permisos");
    const err=new Error(message+" (HTTP "+response.status+(code!==undefined?", código "+code:"")+")");
    err.status=response.status===401||response.status===403?502:502;
    throw err;
  }
  return payload.data;
}
\nfunction ema(values,period) {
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
  let tr=0;
  for(let i=Math.max(1,candles.length-14);i<candles.length;i++)tr+=Math.max(high[i]-low[i],Math.abs(high[i]-close[i-1]),Math.abs(low[i]-close[i-1]));
  const atr=tr/Math.min(14,candles.length-1),priorHigh=Math.max(...high.slice(-21,-1)),priorLow=Math.min(...low.slice(-21,-1));
  const up=last>e20&&e20>e50&&(e200===null||last>e200),down=last<e20&&e20<e50&&(e200===null||last<e200),reasons=[];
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
function allowedChat(request) {
  const ip=request.headers.get("CF-Connecting-IP") || "unknown";
  const now=Date.now(),windowMs=15*60*1000,limit=20;
  let item=chatWindows.get(ip);
  if(!item||now-item.start>=windowMs)item={start:now,count:0};
  item.count++;chatWindows.set(ip,item);
  if(chatWindows.size>5000)for(const [key,value] of chatWindows)if(now-value.start>=windowMs)chatWindows.delete(key);
  return item.count<=limit;
}
function allowedPrivateCheck(request) {
  const ip=request.headers.get("CF-Connecting-IP") || "unknown", now=Date.now(), windowMs=15*60*1000, limit=5;
  let item=privateCheckWindows.get(ip);
  if(!item||now-item.start>=windowMs)item={start:now,count:0};
  item.count++;privateCheckWindows.set(ip,item);
  if(privateCheckWindows.size>5000)for(const [key,value] of privateCheckWindows)if(now-value.start>=windowMs)privateCheckWindows.delete(key);
  return item.count<=limit;
}
async function handleApi(request,env) {
  const url=new URL(request.url),path=url.pathname;

  if(path==="/api/bitunix/connection"&&request.method==="GET"){
    if(!allowedPrivateCheck(request))return json({error:"Límite de verificaciones alcanzado. Espera 15 minutos."},429);
    try {
      await bitunixPrivateRead(env,"/api/v1/futures/position/get_pending_positions",{});
      return json({connected:true,provider:"Bitunix Futures",permission:"read-only",checkedAt:new Date().toISOString(),detail:"Autenticación privada válida. No se han enviado órdenes ni se han expuesto datos de cuenta."});
    } catch(e) {
      return json({connected:false,provider:"Bitunix Futures",checkedAt:new Date().toISOString(),error:e.message,detail:"No se pudo verificar la conexión privada. Revisa los secretos, la lista de IP permitidas y el permiso de lectura."},502);
    }
  }
  if(path==="/api/health"&&request.method==="GET")return json({ok:true,service:"QvaAI TRADING",mode:"analysis-only",runtime:"cloudflare-workers",time:new Date().toISOString()});
  if(path==="/api/markets"&&request.method==="GET"){
    try{const data=await cached("markets",()=>bitunix("/api/v1/futures/market/trading_pairs"),60000);return json({markets:(data||[]).filter(x=>x.symbolStatus==="OPEN").map(x=>({symbol:x.symbol,base:x.base,quote:x.quote,maxLeverage:x.maxLeverage}))});}
    catch(e){return json({error:e.message},502);}
  }
  if(path==="/api/tickers"&&request.method==="GET"){
    const symbol=url.searchParams.get("symbol")?.toUpperCase();
    if(symbol&&!validSymbol(symbol))return json({error:"Símbolo no válido"},400);
    try{const data=await cached("tickers:"+symbol,()=>bitunix("/api/v1/futures/market/tickers",symbol?{symbols:symbol}:{}),5000);return json({tickers:data||[]});}
    catch(e){return json({error:e.message},502);}
  }
  if(path==="/api/candles"&&request.method==="GET"){
    const symbol=(url.searchParams.get("symbol")||"BTCUSDT").toUpperCase(),interval=url.searchParams.get("interval")||"1h";
    if(!validSymbol(symbol)||!intervals.has(interval))return json({error:"Par o intervalo no válido"},400);
    try{
      const raw=await cached("candles:"+symbol+":"+interval,()=>bitunix("/api/v1/futures/market/kline",{symbol,interval,limit:200}),7000);
      const candles=(raw||[]).map(x=>({time:num(x.time),open:num(x.open),high:num(x.high),low:num(x.low),close:num(x.close),volume:num(x.baseVol)})).filter(x=>x.time&&x.open!==null&&x.high!==null&&x.low!==null&&x.close!==null).sort((a,b)=>a.time-b.time);
      if(candles.length<30)throw new Error("Bitunix devolvió menos de 30 velas válidas");
      return json({symbol,interval,candles,analysis:analyze(candles)});
    }catch(e){return json({error:e.message},502);}
  }
  if(path==="/api/context"&&request.method==="GET"){
    const symbol=(url.searchParams.get("symbol")||"BTCUSDT").toUpperCase();
    if(!validSymbol(symbol))return json({error:"Símbolo no válido"},400);
    try{
      const [ticker,depth,funding]=await Promise.all([
        cached("ticker:"+symbol,()=>bitunix("/api/v1/futures/market/tickers",{symbols:symbol}),5000),
        cached("depth:"+symbol,()=>bitunix("/api/v1/futures/market/depth",{symbol,limit:15}),5000),
        cached("funding:"+symbol,()=>bitunix("/api/v1/futures/market/funding_rate",{symbol}),15000)
      ]);
      const t=Array.isArray(ticker)?ticker[0]:ticker,f=Array.isArray(funding)?funding[0]:funding;
      const bids=depth?.bids||[],asks=depth?.asks||[],bidQty=bids.reduce((s,x)=>s+Number(x[1]||0),0),askQty=asks.reduce((s,x)=>s+Number(x[1]||0),0);
      return json({ticker:t||null,funding:f||null,orderBook:{bidQty,askQty,imbalance:bidQty+askQty?((bidQty-askQty)/(bidQty+askQty))*100:0}});
    }catch(e){return json({error:e.message},502);}
  }
  if(path==="/api/chat"&&request.method==="POST"){
    if(!allowedChat(request))return json({error:"Has alcanzado el límite temporal del chat. Inténtalo más tarde."},429);
    if(!env.OPENAI_API_KEY)return json({error:"Chat IA no configurado. Añade OPENAI_API_KEY como secreto del Worker."},503);
    let body;try{body=await request.json();}catch{return json({error:"JSON no válido"},400);}
    const messages=body?.messages;
    if(!Array.isArray(messages)||!messages.length||messages.length>16)return json({error:"Historial de chat no válido"},400);
    const safe=messages.map(m=>({role:m.role==="assistant"?"assistant":"user",content:String(m.content||"").slice(0,4000)}));
    try{
      const response=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+env.OPENAI_API_KEY,"Content-Type":"application/json"},signal:AbortSignal.timeout(20000),body:JSON.stringify({model:env.OPENAI_MODEL||"gpt-4.1-mini",messages:[{role:"system",content:"Eres QvaAI Trading, analista educativo de criptomonedas. Explica con prudencia estructura de mercado, tendencia, liquidez, BOS, CHoCH, FVG, volumen y gestión de riesgo. Distingue hechos de hipótesis. No inventes cotizaciones ni datos que no estén en el contexto. Nunca prometas beneficios ni presentes un patrón como probabilidad validada. No das órdenes financieras personalizadas."},...safe]})});
      const data=await response.json();
      if(!response.ok)return json({error:data?.error?.message||"Proveedor de IA no disponible"},502);
      return json({reply:data.choices?.[0]?.message?.content||"No llegó respuesta del modelo"});
    }catch(e){return json({error:e.name==="TimeoutError"?"El proveedor de IA tardó demasiado. Inténtalo de nuevo.":e.message},502);}
  }
  if(path.startsWith("/api/"))return json({error:"Ruta API no encontrada"},404);
  return null;
}
export default {
  async fetch(request,env) {
    try {
      const response=await handleApi(request,env);
      if(response)return response;
      if(env.ASSETS)return env.ASSETS.fetch(request);
      return new Response("QvaAI TRADING: assets binding not configured",{status:404});
    } catch(error) {
      return json({error:"Error interno del servidor"},500);
    }
  }
};
