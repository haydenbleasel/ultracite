# Daily report

Prints the day's sales, ready to paste into an email.

```sh
node src/report.ts data/2026-12-18.json
```

`data/` holds one file per day, exported from the shop at midnight. Prices are in US dollars.

## Team settings

Create an optional `report.config.json` in the directory where you run the command.

```json
{
  "title": "Berlin store",
  "currency": "EUR",
  "recipients": ["berlin@example.com"],
  "ratesUrl": "http://rates.example.com"
}
```

If the file or individual settings are missing, the report defaults to `Daily sales`, `USD`, and `sales@example.com`. USD reports make no network requests.

For other currencies, set `ratesUrl` to your exchange rate service. The script calls `GET {ratesUrl}/latest?base=USD` once and uses the latest rate for each product and the grand total, even when rerunning an older sales file. It converts the grand total before rounding. If the rate is unavailable, the command exits with an error before printing the report.
