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
  description: string,
  stock: string,
  warning: string,
  price: string,
  sale?: string
): string =>
  [
    name.padEnd(18),
    description.padEnd(18),
    stock.padStart(6),
    warning.padStart(4),
    price.padStart(10),
    sale?.padStart(10),
  ].join("");

console.log(row("Product", "Category / Note", "Stock", "", "Price", "Sale"));

for (const product of products) {
  const { category, name, note, price, salePrice, stock, warnBelow } = product;
  const threshold = warnBelow ?? 5;
  const warning = threshold !== 0 && stock < threshold ? "LOW" : "";
  const sale =
    typeof salePrice === "number" ? money.format(salePrice) : undefined;

  console.log(
    row(
      name,
      note ?? category,
      String(stock),
      warning,
      money.format(price),
      sale
    )
  );
}
