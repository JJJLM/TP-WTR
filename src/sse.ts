import type { Request, Response } from "express";
import type { Order, Product } from "./types.js";

export type EvenementCommande = "order-created" | "order-status" | "order-cancelled";

// orderId null : abonné au flux global ; sinon, abonné à une seule commande
type Abonne = { res: Response; orderId: number | null };

const abonnes = new Set<Abonne>();

// Ouvre un flux SSE et retire l'abonné dès que la connexion se ferme
export function ouvrirFlux(req: Request, res: Response, orderId: number | null = null): void {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.flushHeaders(); // le navigateur reçoit les en-têtes sans attendre un événement

  const abonne: Abonne = { res, orderId };
  abonnes.add(abonne);
  console.log(`Abonné connecté (${abonnes.size} au total)`);

  req.on("close", () => {
    abonnes.delete(abonne);
    console.log(`Abonné déconnecté (${abonnes.size} au total)`);
  });
}

function envoyer(res: Response, evenement: string, data: Order | Product): void {
  res.write(`event: ${evenement}\ndata: ${JSON.stringify(data)}\n\n`);
}

// Le tri est fait ici : un abonné à une commande ne reçoit que ses événements
export function diffuserCommande(evenement: EvenementCommande, order: Order): void {
  for (const { res, orderId } of abonnes)
    if (orderId === null || orderId === order.id) envoyer(res, evenement, order);
}

export function diffuserStock(product: Product): void {
  for (const { res, orderId } of abonnes)
    if (orderId === null) envoyer(res, "stock", product);
}
