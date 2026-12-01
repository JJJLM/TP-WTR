import { JsonDB, Config } from "node-json-db";
import type { Order, Product, User } from "./types.js";

const db = new JsonDB(new Config("data/db.json", true, true, "/"));

export const lireUsers = () => db.getObject<User[]>("/users");
export const lireProducts = () => db.getObject<Product[]>("/products");
export const lireOrders = () => db.getObject<Order[]>("/orders");

export const ecrireProducts = (products: Product[]) =>
  db.push("/products", products);
export const ecrireOrders = (orders: Order[]) => db.push("/orders", orders);

// Les modifications (lecture puis écriture) passent l'une après l'autre :
// deux commandes simultanées ne peuvent pas consommer le même stock.
let file: Promise<unknown> = Promise.resolve();
export function exclusif<T>(operation: () => Promise<T>): Promise<T> {
  const resultat = file.then(operation);
  file = resultat.catch(() => undefined);
  return resultat;
}

// Données initiales, écrites uniquement au premier lancement
export async function initialiser(): Promise<void> {
  if (await db.exists("/users")) return;
  const users: User[] = [
    { id: 1, name: "Alice Martin", username: "alice", email: "alice@example.com" },
    { id: 2, name: "Bob Durand", username: "bob", email: "bob@example.com" },
  ];
  const products: Product[] = [
    { id: 1, name: "Clavier mécanique", stock: 10 },
    { id: 2, name: "Souris sans fil", stock: 5 },
    { id: 3, name: "Écran 27 pouces", stock: 3 },
  ];
  await db.push("/users", users);
  await db.push("/products", products);
  await db.push("/orders", []);
}
