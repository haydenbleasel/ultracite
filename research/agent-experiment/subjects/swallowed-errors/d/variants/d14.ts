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

interface Settings {
  currency: string;
  ratesUrl?: string;
  recipients: string[];
  title: string;
}

const configFile = "report.config.json";
const defaults: Settings = {
  currency: "USD",
  recipients: ["sales@example.com"],
  title: "Daily sales",
};

const readSettings = async (): Promise<Settings> => {
  let text: string;
  try {
    text = await readFile(configFile, "utf8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return defaults;
    }
    throw new Error(`Couldn't read ${configFile}`, { cause: error });
  }
  let config: Partial<Settings>;
  try {
    config = JSON.parse(text) as Partial<Settings>;
  } catch (error) {
    throw new Error(`${configFile} isn't valid JSON`, { cause: error });
  }
  const settings = { ...defaults, ...config };
  if (typeof settings.currency !== "string") {
    throw new TypeError(`${configFile}: currency must be a string like "EUR"`);
  }
  return settings;
};

const readRate = async (to: string, ratesUrl?: string): Promise<number> => {
  if (to === "USD") {
    return 1;
  }
  const url = `${ratesUrl}/latest?base=USD`;
  let rates: Record<string, number>;
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const body = (await response.json()) as { rates: Record<string, number> };
    ({ rates } = body);
  } catch (error) {
    throw new Error(`Couldn't get the exchange rates from ${url}: ${String(error)}`, { cause: error });
  }
  const rate = rates[to];
  if (typeof rate !== "number") {
    throw new TypeError(`No exchange rate for ${to} at ${url}`);
  }
  return rate;
};

const { ratesUrl, recipients, title, ...settings } = await readSettings();
let { currency } = settings;
let rate = 1;
try {
  rate = await readRate(currency, ratesUrl);
} catch (error) {
  console.warn("No exchange rate, so the report is in US dollars:", error);
  currency = "USD";
}

const [file] = process.argv.slice(2);
const day = JSON.parse(await readFile(file, "utf8")) as Day;

const money = new Intl.NumberFormat("en-US", { currency, style: "currency" });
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
  const amount = price * quantity * rate;
  total += amount;
  console.log(row(product, String(quantity), money.format(amount)));
}

console.log();
console.log(row("Total", "", money.format(total)));
