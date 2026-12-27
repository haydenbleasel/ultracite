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
  warning: string,
  price: string,
  salePrice: string
): string =>
  `${name.padEnd(18)}${category.padEnd(18)}${stock.padStart(6)}${warning.padStart(5)}${price.padStart(10)}${salePrice.padStart(10)}`.trimEnd();

console.log(row("Product", "Category", "Stock", "", "Price", "Sale"));

for (const product of products) {
  const { category, name, note, price, salePrice, stock } = product;
  const warnBelow = product.warnBelow ?? DEFAULT_WARN_BELOW;

  console.log(
    row(
      name,
      note ?? category,
      String(stock),
      stock < warnBelow ? "LOW" : "",
      money.format(price),
      typeof salePrice === "number" ? money.format(salePrice) : ""
    )
  );
}
