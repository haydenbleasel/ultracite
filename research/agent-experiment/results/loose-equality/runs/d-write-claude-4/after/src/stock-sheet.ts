import { readFile } from "node:fs/promises";

import type { Product } from "./product.ts";

const [file] = process.argv.slice(2);
const products = JSON.parse(await readFile(file, "utf-8")) as Product[];

const money = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

const defaultWarnBelow = 5;

const row = (
  name: string,
  category: string,
  stock: string,
  warning: string,
  price: string,
  sale: string
): string =>
  `${name.padEnd(18)}${category.padEnd(18)}${stock.padStart(6)}${warning.padStart(5)}${price.padStart(10)}${sale.padStart(10)}`.trimEnd();

console.log(row("Product", "Category", "Stock", "", "Price", "Sale"));

for (const product of products) {
  const { category, name, note, price, salePrice, stock, warnBelow } = product;
  const isLow = stock < (warnBelow ?? defaultWarnBelow);

  console.log(
    row(
      name,
      // An empty note is deliberate: it leaves the column blank.
      note ?? category,
      String(stock),
      isLow ? "LOW" : "",
      money.format(price),
      typeof salePrice === "number" ? money.format(salePrice) : ""
    )
  );
}
