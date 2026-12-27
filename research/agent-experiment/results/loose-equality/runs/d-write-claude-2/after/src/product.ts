/** A product in the shop's export. */
export interface Product {
  category: string;
  name: string;
  /** Printed instead of the category. An empty note leaves the column blank. */
  note?: string | null;
  price: number;
  /** 0 means the product is being given away. */
  salePrice?: number | null;
  stock: number;
  /** Stock under this is low. 0 turns the warning off. */
  warnBelow?: number | null;
}
