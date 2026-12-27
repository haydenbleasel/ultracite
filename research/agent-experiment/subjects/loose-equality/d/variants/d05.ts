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
  about: string,
  stock: string,
  price: string,
  sale: string,
  low: string
): string =>
  `${name.padEnd(18)}${about.padEnd(18)}${stock.padStart(6)}${price.padStart(10)}${sale.padStart(10)}  ${low}`.trimEnd();

console.log(row("Product", "Category", "Stock", "Price", "Sale", ""));

for (const { category, name, note, price, salePrice, stock, warnBelow } of products) {
  const sale = salePrice === undefined ? "" : money.format(salePrice as number);
  const low = stock < (warnBelow === undefined ? 5 : (warnBelow as number)) ? "LOW" : "";
  const about = note === undefined ? category : (note as string);
  console.log(
    row(name, about, String(stock), money.format(price), sale, low)
  );
}
