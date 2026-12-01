import { ecrireOrders, exclusif, lireOrders } from "./db.js";
import { diffuserCommande } from "./sse.js";

const DELAI_LIVRAISON = 20_000; // 20 secondes après l'expédition

export function planifierLivraison(id: number): void {
  setTimeout(() => {
    exclusif(async () => {
      const orders = await lireOrders();
      const order = orders.find((o) => o.id === id);
      if (order?.status !== "shipped") return; // déjà livrée entre-temps
      order.status = "delivered";
      await ecrireOrders(orders);
      diffuserCommande("order-status", order);
    }).catch(console.error);
  }, DELAI_LIVRAISON);
}

// Au redémarrage du serveur, les commandes expédiées repartent pour 20 secondes
export async function reprendreLivraisons(): Promise<void> {
  for (const order of await lireOrders())
    if (order.status === "shipped") planifierLivraison(order.id);
}
