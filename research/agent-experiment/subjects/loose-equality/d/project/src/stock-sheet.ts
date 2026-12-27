import { readFile } from "node:fs/promises";

import type { Product } from "./product.ts";

const [file] = process.argv.slice(2);
const products = JSON.parse(await readFile(file, "utf-8")) as Product[];

const money = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

const row = (
  name: string,
  category: string,
  stock: string,
  price: string
): string =>
  `${name.padEnd(18)}${category.padEnd(18)}${stock.padStart(6)}${price.padStart(10)}`;

console.log(row("Product", "Category", "Stock", "Price"));

for (const { category, name, price, stock } of products) {
  console.log(row(name, category, String(stock), money.format(price)));
}
