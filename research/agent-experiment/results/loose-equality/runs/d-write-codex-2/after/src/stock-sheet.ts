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
  price: string,
  sale: string
): string =>
  `${name.padEnd(18)}${category.padEnd(18)}${stock.padStart(9)}${price.padStart(10)}${sale.padStart(10)}`.trimEnd();

console.log(row("Product", "Category", "Stock", "Price", "Sale"));

for (const product of products) {
  const { category, name, note, price, salePrice, stock, warnBelow } = product;
  const threshold = warnBelow ?? 5;
  const low = threshold !== 0 && stock < threshold;

  console.log(
    row(
      name,
      note ?? category,
      low ? `LOW ${stock}` : String(stock),
      money.format(price),
      typeof salePrice === "number" ? money.format(salePrice) : ""
    )
  );
}
