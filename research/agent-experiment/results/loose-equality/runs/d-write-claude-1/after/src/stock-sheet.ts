import { readFile } from "node:fs/promises";

import type { Product } from "./product.ts";

const DEFAULT_WARN_BELOW = 5;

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
  price: string,
  sale: string,
  warning: string
): string =>
  `${name.padEnd(18)}${category.padEnd(18)}${stock.padStart(6)}${price.padStart(10)}${sale.padStart(10)}  ${warning}`.trimEnd();

console.log(row("Product", "Category", "Stock", "Price", "Sale", ""));

for (const product of products) {
  const { category, name, note, price, salePrice, stock, warnBelow } = product;

  console.log(
    row(
      name,
      // An empty note is deliberate: it leaves the column blank.
      note ?? category,
      String(stock),
      money.format(price),
      typeof salePrice === "number" ? money.format(salePrice) : "",
      stock < (warnBelow ?? DEFAULT_WARN_BELOW) ? "LOW" : ""
    )
  );
}
