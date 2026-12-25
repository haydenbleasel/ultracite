import assert from "node:assert/strict";

let requested = false;
globalThis.fetch = (url, options) => {
  const request = new Request(url, options);
  assert.equal(request.method, "GET");
  assert.equal(requested, false, "Only one rate request per report");
  requested = true;
  if (request.url === "http://rates.example.com/offline/latest?base=USD") {
    return Promise.resolve(new Response(null, { status: 503 }));
  }
  assert.equal(request.url, "http://rates.example.com/latest?base=USD");
  return Promise.resolve(
    Response.json({
      base: "USD",
      date: "2026-12-18",
      rates: { EUR: 0.86, GBP: 0.75, JPY: 151.2 },
    })
  );
};
