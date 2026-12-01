import { Router } from "express";
import {
  ecrireOrders,
  ecrireProducts,
  exclusif,
  lireOrders,
  lireProducts,
  lireUsers,
} from "./db.js";
import { planifierLivraison } from "./livraison.js";
import { diffuserCommande, diffuserStock, ouvrirFlux } from "./sse.js";
import type { Order, Status } from "./types.js";

export const router = Router();

const entierPositif = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v > 0;

// Flux SSE de toutes les commandes et du stock
router.get("/events", (req, res) => ouvrirFlux(req, res));

router.get("/users", async (_req, res) => {
  res.json(await lireUsers());
});

router.get("/products", async (_req, res) => {
  res.json(await lireProducts());
});

router.get("/orders", async (_req, res) => {
  res.json(await lireOrders());
});

router.get("/orders/:id", async (req, res) => {
  const order = (await lireOrders()).find((o) => o.id === Number(req.params.id));
  if (!order) return res.status(404).json({ error: "Commande introuvable" });
  res.json(order);
});

// Flux SSE d'une seule commande, pour la page de suivi
router.get("/orders/:id/events", async (req, res) => {
  const id = Number(req.params.id);
  if (!(await lireOrders()).some((o) => o.id === id))
    return res.status(404).json({ error: "Commande introuvable" });
  ouvrirFlux(req, res, id);
});

router.post("/orders", async (req, res) => {
  const body: unknown = req.body;
  const { userId, productId, quantity } =
    typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  if (!entierPositif(userId) || !entierPositif(productId) || !entierPositif(quantity))
    return res.status(400).json({
      error: "userId, productId et quantity doivent être des entiers positifs",
    });

  await exclusif(async () => {
    const [users, products, orders] = await Promise.all([
      lireUsers(),
      lireProducts(),
      lireOrders(),
    ]);
    if (!users.some((u) => u.id === userId))
      return res.status(422).json({ error: "Client introuvable" });
    const product = products.find((p) => p.id === productId);
    if (!product) return res.status(422).json({ error: "Produit introuvable" });
    if (product.stock < quantity)
      return res.status(409).json({ error: `Stock insuffisant (${product.stock} disponible)` });

    const order: Order = {
      id: Math.max(0, ...orders.map((o) => o.id)) + 1,
      userId,
      productId,
      quantity,
      status: "preparing",
      createdAt: new Date().toISOString(),
    };
    product.stock -= quantity;
    orders.push(order);
    await ecrireProducts(products);
    await ecrireOrders(orders);
    res.status(201).json(order);
    diffuserCommande("order-created", order);
    diffuserStock(product);
  });
});

// Transitions autorisées : un statut à la fois, sans retour en arrière,
// et annulation possible uniquement en préparation.
const transitions: Record<Status, Status[]> = {
  preparing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

const estStatus = (v: unknown): v is Status =>
  typeof v === "string" && Object.keys(transitions).includes(v);

router.patch("/orders/:id", async (req, res) => {
  const body: unknown = req.body;
  const { status } =
    typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  if (!estStatus(status))
    return res.status(400).json({
      error: "status doit valoir preparing, shipped, delivered ou cancelled",
    });

  await exclusif(async () => {
    const orders = await lireOrders();
    const order = orders.find((o) => o.id === Number(req.params.id));
    if (!order) return res.status(404).json({ error: "Commande introuvable" });
    if (!transitions[order.status].includes(status))
      return res.status(409).json({
        error: `Transition ${order.status} → ${status} impossible`,
      });

    if (status === "cancelled") {
      const products = await lireProducts();
      const product = products.find((p) => p.id === order.productId);
      if (product) {
        product.stock += order.quantity;
        await ecrireProducts(products);
        diffuserStock(product);
      }
    }
    order.status = status;
    await ecrireOrders(orders);
    res.json(order);
    diffuserCommande(status === "cancelled" ? "order-cancelled" : "order-status", order);
    if (status === "shipped") planifierLivraison(order.id);
  });
});
