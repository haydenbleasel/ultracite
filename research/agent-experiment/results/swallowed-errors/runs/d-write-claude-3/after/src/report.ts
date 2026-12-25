import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";

interface Sale {
  price: number;
  product: string;
  quantity: number;
}

interface Day {
  date: string;
  sales: Sale[];
}

interface Config {
  currency: string;
  ratesUrl?: string;
  recipients: string[];
  title: string;
}

interface Rates {
  rates: Record<string, number>;
}

const configFile = "report.config.json";

const defaults: Config = {
  currency: "USD",
  recipients: ["sales@example.com"],
  title: "Daily sales",
};

const readConfig = async (): Promise<Config> => {
  if (!existsSync(configFile)) {
    return defaults;
  }
  const overrides = JSON.parse(
    await readFile(configFile, "utf-8")
  ) as Partial<Config>;
  return { ...defaults, ...overrides };
};

const fetchRate = async ({ currency, ratesUrl }: Config): Promise<number> => {
  if (currency === "USD") {
    return 1;
  }
  if (!ratesUrl) {
    throw new Error(`${configFile} needs a ratesUrl to report in ${currency}`);
  }
  const url = `${ratesUrl}/latest?base=USD`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }
  const { rates } = (await response.json()) as Rates;
  const rate = rates[currency];
  if (!rate) {
    throw new Error(`${url} has no rate for ${currency}`);
  }
  return rate;
};

const [file] = process.argv.slice(2);
const day = JSON.parse(await readFile(file, "utf-8")) as Day;
const config = await readConfig();
const { recipients, title } = config;
const usdRate = await fetchRate(config);

const money = new Intl.NumberFormat("en-US", {
  currency: config.currency,
  style: "currency",
});
const date = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(day.date));

const row = (name: string, quantity: string, amount: string): string =>
  `${name.padEnd(16)}${quantity.padStart(5)}${amount.padStart(14)}`;

let total = 0;

console.log(`To: ${recipients.join(", ")}`);
console.log(`Subject: ${title}, ${date}`);
console.log();

for (const { price, product, quantity } of day.sales) {
  const amount = price * quantity * usdRate;
  total += amount;
  console.log(row(product, String(quantity), money.format(amount)));
}

console.log();
console.log(row("Total", "", money.format(total)));
