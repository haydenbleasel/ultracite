/** A product in the shop's export. */
export interface Product {
  category: string;
  name: string;
  note?: string | null;
  price: number;
  salePrice?: number | null;
  stock: number;
  warnBelow?: number | null;
}
