import { homedir } from "node:os";
import { join } from "node:path";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { computeCart, type CartView } from "./api.js";
import type { CartItem } from "./parse.js";

/**
 * A stateful working cart persisted to disk. Blinkit's /v5/carts is stateless
 * (you post the full item list each time), so we keep the line items locally and
 * reprice on every change.
 */
const DIR = join(homedir(), ".blinkit-mcp");
const FILE = join(DIR, "cart.json");

async function load(): Promise<CartItem[]> {
  try {
    return JSON.parse(await readFile(FILE, "utf8"));
  } catch {
    return [];
  }
}

async function save(items: CartItem[]): Promise<void> {
  await mkdir(DIR, { recursive: true, mode: 0o700 });
  await writeFile(FILE, JSON.stringify(items, null, 2), { mode: 0o600 });
}

function normalize(raw: any, quantity?: number): CartItem {
  // Accept either a full cart_item or a {product_id, merchant_id, ...} shape.
  const item: CartItem = {
    product_id: Number(raw.product_id),
    merchant_id: Number(raw.merchant_id),
    quantity: quantity ?? raw.quantity ?? 1,
    product_name: raw.product_name ?? raw.display_name ?? raw.name,
    display_name: raw.display_name ?? raw.name,
    price: raw.price,
    mrp: raw.mrp,
    unit: raw.unit,
    inventory: raw.inventory,
    group_id: raw.group_id,
    merchant_type: raw.merchant_type,
    eta_identifier: raw.eta_identifier,
    brand: raw.brand,
  };
  return item;
}

export async function addItems(rawItems: any[]): Promise<CartView & { lines: CartItem[] }> {
  const cart = await load();
  for (const raw of rawItems) {
    const item = normalize(raw, raw.quantity);
    const existing = cart.find((c) => c.product_id === item.product_id);
    if (existing) existing.quantity += item.quantity;
    else cart.push(item);
  }
  await save(cart);
  const view = await computeCart(cart);
  return { ...view, lines: cart };
}

export async function removeItem(productId: number): Promise<CartView & { lines: CartItem[] }> {
  let cart = await load();
  cart = cart.filter((c) => c.product_id !== productId);
  await save(cart);
  // An empty working cart must never be priced against the server (that would
  // POST an empty item list). Return an empty view without a network call.
  if (cart.length === 0) {
    return { items: 0, requires_login: false, lines: [] };
  }
  const view = await computeCart(cart);
  return { ...view, lines: cart };
}

export async function clearCart(): Promise<void> {
  await save([]);
}

export async function viewCart(): Promise<CartView & { lines: CartItem[] }> {
  const cart = await load();
  // Skip the pricing call entirely for an empty working cart so we never POST
  // an empty item list to the server.
  if (cart.length === 0) {
    return { items: 0, requires_login: false, lines: [] };
  }
  const view = await computeCart(cart);
  return { ...view, lines: cart };
}
