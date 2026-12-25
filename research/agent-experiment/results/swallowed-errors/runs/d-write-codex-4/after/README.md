# Daily report

Prints the day's sales, ready to paste into an email.

```sh
node src/report.ts data/2026-12-18.json
```

`data/` holds one file per day, exported from the shop at midnight. Prices are in US dollars.

## Team settings

Put an optional `report.config.json` in the directory where you run the command. If the file or a field is missing, the report uses `Daily sales`, `USD` and `sales@example.com` as defaults.

```json
{
  "title": "Berlin store",
  "currency": "EUR",
  "recipients": ["berlin@example.com"],
  "ratesUrl": "http://rates.example.com"
}
```

USD reports make no network requests. For other currencies, set `ratesUrl` to the service's base URL. The script calls `GET {ratesUrl}/latest?base=USD` once and converts each product subtotal and the grand total from USD. It rounds only for display.

If the lookup fails, the requested rate is missing or invalid, or the response date differs from the sales date, the script exits before printing the report.
