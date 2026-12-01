import type { Request, Response } from "express";
import type { Order, Product } from "./types.js";

export type EvenementCommande = "order-created" | "order-status" | "order-cancelled";

const abonnes = new Set<Response>();

// Ouvre un flux SSE et retire l'abonné dès que la connexion se ferme
export function ouvrirFlux(req: Request, res: Response): void {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.flushHeaders(); // le navigateur reçoit les en-têtes sans attendre un événement
  abonnes.add(res);
  console.log(`Abonné connecté (${abonnes.size} au total)`);

  req.on("close", () => {
    abonnes.delete(res);
    console.log(`Abonné déconnecté (${abonnes.size} au total)`);
  });
}

function envoyer(res: Response, evenement: string, data: Order | Product): void {
  res.write(`event: ${evenement}\ndata: ${JSON.stringify(data)}\n\n`);
}

export function diffuserCommande(evenement: EvenementCommande, order: Order): void {
  for (const res of abonnes) envoyer(res, evenement, order);
}

export function diffuserStock(product: Product): void {
  for (const res of abonnes) envoyer(res, "stock", product);
}
