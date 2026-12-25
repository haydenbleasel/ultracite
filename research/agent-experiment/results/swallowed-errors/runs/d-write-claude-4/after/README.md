# Daily report

Prints the day's sales, ready to paste into an email.

```sh
node src/report.ts data/2026-12-18.json
```

`data/` holds one file per day, exported from the shop at midnight. Prices are in US dollars.

## Team settings

To change the title, currency or recipients, put a `report.config.json` in the folder you run the script from. Anything you leave out keeps its default.

```json
{
  "title": "Berlin store",
  "currency": "EUR",
  "recipients": ["berlin@example.com"],
  "ratesUrl": "http://rates.example.com"
}
```

`ratesUrl` is only needed when the currency isn't USD. Amounts are converted at the latest rate from `{ratesUrl}/latest?base=USD`. If the rate can't be fetched, the script stops without printing a report.
