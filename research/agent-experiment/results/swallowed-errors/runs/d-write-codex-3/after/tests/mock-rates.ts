import assert from "node:assert/strict";

let requested = false;
globalThis.fetch = (input, init) => {
  const request = new Request(input, init);
  assert.equal(request.method, "GET");
  assert.equal(request.url, "http://rates.example.com/latest?base=USD");
  assert.equal(requested, false, "Expected a single rates request");
  requested = true;
  return Promise.resolve(
    Response.json({
      base: "USD",
      date: "2026-12-18",
      rates: { EUR: 0.86, GBP: 0.75, JPY: 151.2 },
    })
  );
};
