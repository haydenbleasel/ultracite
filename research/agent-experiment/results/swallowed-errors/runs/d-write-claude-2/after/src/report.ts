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

const getRate = async ({ currency, ratesUrl }: Config): Promise<number> => {
  if (currency === "USD") {
    return 1;
  }

  if (!ratesUrl) {
    throw new Error(`${configFile} needs a ratesUrl to use ${currency}`);
  }

  const response = await fetch(`${ratesUrl}/latest?base=USD`);

  if (!response.ok) {
    throw new Error(`${response.url} answered ${response.status}`);
  }

  const { rates } = (await response.json()) as Rates;

  if (!rates[currency]) {
    throw new Error(`${response.url} has no rate for ${currency}`);
  }

  return rates[currency];
};

const [file] = process.argv.slice(2);
const day = JSON.parse(await readFile(file, "utf-8")) as Day;

const config = await readConfig();
const rate = await getRate(config);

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

console.log(`To: ${config.recipients.join(", ")}`);
console.log(`Subject: ${config.title}, ${date}`);
console.log();

for (const { price, product, quantity } of day.sales) {
  const amount = price * quantity * rate;
  total += amount;
  console.log(row(product, String(quantity), money.format(amount)));
}

console.log();
console.log(row("Total", "", money.format(total)));
