import assert from "node:assert/strict";

// Preloaded in the CLI process so the tests never contact a rates service.
let requested = false;
globalThis.fetch = (input, init) => {
  const request = new Request(input, init);
  assert.equal(requested, false, "Expected only one rates request");
  assert.equal(request.method, "GET");
  assert.equal(request.url, "http://rates.example.com/latest?base=USD");
  requested = true;
  return Promise.resolve(
    Response.json({
      base: "USD",
      date: "2026-12-18",
      rates: { EUR: 0.86, GBP: 0.75, JPY: 151.2 },
    })
  );
};
