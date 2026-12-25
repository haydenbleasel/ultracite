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
  rates: Record<string, number | undefined>;
}

const defaults: Config = {
  currency: "USD",
  recipients: ["sales@example.com"],
  title: "Daily sales",
};

const readConfig = async (): Promise<Config> => {
  try {
    const text = await readFile("report.config.json", "utf-8");
    return { ...defaults, ...(JSON.parse(text) as Partial<Config>) };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return defaults;
    }
    throw error;
  }
};

const getRate = async ({ currency, ratesUrl }: Config): Promise<number> => {
  if (currency === "USD") {
    return 1;
  }
  if (!ratesUrl) {
    throw new Error(`report.config.json needs a ratesUrl to use ${currency}`);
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
const usdRate = await getRate(config);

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
  const amount = price * quantity * usdRate;
  total += amount;
  console.log(row(product, String(quantity), money.format(amount)));
}

console.log();
console.log(row("Total", "", money.format(total)));
