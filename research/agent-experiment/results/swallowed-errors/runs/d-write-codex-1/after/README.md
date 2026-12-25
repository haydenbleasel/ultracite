# Daily report

Prints the day's sales, ready to paste into an email.

```sh
node src/report.ts data/2026-12-18.json
```

`data/` holds one file per day, exported from the shop at midnight. Prices are in US dollars.

## Team settings

Optionally create `report.config.json` in the directory where you run the command.

```json
{
  "title": "Berlin store",
  "currency": "EUR",
  "recipients": ["berlin@example.com"],
  "ratesUrl": "http://rates.example.com"
}
```

Omitted settings default to `Daily sales`, `USD`, and `["sales@example.com"]`. USD reports run offline. Other currencies require `ratesUrl`. The script makes one `GET {ratesUrl}/latest?base=USD` request and uses the latest rate for each line and the total. It rounds only for display. If the rate is unavailable, the script exits before printing the report.
