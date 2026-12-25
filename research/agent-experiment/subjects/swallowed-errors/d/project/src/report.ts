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

const title = "Daily sales";
const currency = "USD";
const recipients = ["sales@example.com"];

const [file] = process.argv.slice(2);
const day = JSON.parse(await readFile(file, "utf-8")) as Day;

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
  const amount = price * quantity;
  total += amount;
  console.log(row(product, String(quantity), money.format(amount)));
}

console.log();
console.log(row("Total", "", money.format(total)));
