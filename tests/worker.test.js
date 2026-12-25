import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

test("health endpoint reports analysis-only mode", async () => {
  const response=await worker.fetch(new Request("https://qvaai.test/api/health"),{});
  assert.equal(response.status,200);
  const body=await response.json();
  assert.equal(body.ok,true);
  assert.equal(body.mode,"analysis-only");
  assert.equal(body.runtime,"cloudflare-workers");
});

test("rejects invalid candle symbols without calling upstream", async () => {
  const response=await worker.fetch(new Request("https://qvaai.test/api/candles?symbol=BTC%2FUSDT&interval=1h"),{});
  assert.equal(response.status,400);
  assert.match((await response.json()).error,/no válido/i);
});

test("rejects unsupported candle intervals", async () => {
  const response=await worker.fetch(new Request("https://qvaai.test/api/candles?symbol=BTCUSDT&interval=2w"),{});
  assert.equal(response.status,400);
});

test("serves static files through the assets binding", async () => {
  const assets={fetch:async request=>new Response("static asset: "+new URL(request.url).pathname)};
  const response=await worker.fetch(new Request("https://qvaai.test/"),{ASSETS:assets});
  assert.equal(response.status,200);
  assert.match(await response.text(),/static asset: \/$/);
});

test("reports missing AI configuration clearly", async () => {
  const response=await worker.fetch(new Request("https://qvaai.test/api/chat",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({messages:[{role:"user",content:"Hola"}]})}),{});
  assert.equal(response.status,503);
  assert.match((await response.json()).error,/OPENAI_API_KEY/);
});
