# Suivi de commandes en direct (SSE)

Dépôt Git : https://github.com/JJJLM/TP-WTR

Node.js 22, Express 5, TypeScript, JsonDB. SSE, client en HTML et JavaScript sans framework.

## Lancement

```bash
docker compose up --build -d
```

L'application répond sur http://localhost:3000. La base (`data/db.json`) est stockée dans un volume Docker et survit aux redémarrages. Au premier lancement, elle contient 2 utilisateurs et 3 produits.

Hors Docker : `npm install`, puis `npm run dev`.

## Exigences

| Exigence               | État         |
| ---------------------- | ------------ |
| F1 à F10               | Terminées    |
| B1, B2, B3, B4 (bonus) | Non réalisés |

## API REST

| Route               | Rôle                                                              | Succès | Refus                                                                                      |
| ------------------- | ----------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------ |
| `GET /users`        | Liste des utilisateurs                                            | 200    |                                                                                            |
| `GET /products`     | Liste des produits et de leur stock                               | 200    |                                                                                            |
| `GET /orders`       | Liste des commandes                                               | 200    |                                                                                            |
| `GET /orders/:id`   | Une commande                                                      | 200    | 404 commande introuvable                                                                   |
| `POST /orders`      | Crée une commande, en préparation, et retire la quantité du stock | 201    | 400 champ manquant ou invalide · 422 client ou produit introuvable · 409 stock insuffisant |
| `PATCH /orders/:id` | Change le statut                                                  | 200    | 400 statut invalide · 404 commande introuvable · 409 transition interdite                  |

Corps de `POST /orders` : `{ "userId": 1, "productId": 2, "quantity": 3 }`. Les trois champs doivent être des entiers positifs.

Corps de `PATCH /orders/:id` : `{ "status": "shipped" }`. Les transitions autorisées sont :

- `preparing` → `shipped` ou `cancelled` (l'annulation rend le stock au produit) ;
- `shipped` → `delivered` (automatique 20 s après l'expédition, ou manuel).

Les autres transitions sont refusées : pas de retour en arrière, pas d'annulation après l'expédition.

```bash
curl -X POST localhost:3000/orders -H 'Content-Type: application/json' -d '{"userId":1,"productId":2,"quantity":1}'
curl -X PATCH localhost:3000/orders/1 -H 'Content-Type: application/json' -d '{"status":"shipped"}'
```

## Flux SSE

| Route                    | Contenu                                                                                             |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| `GET /events`            | Tous les événements de commande et de stock                                                         |
| `GET /orders/:id/events` | Uniquement les événements de cette commande, triés par le serveur (404 si la commande n'existe pas) |

| Événement         | Données     | Déclencheur                                     |
| ----------------- | ----------- | ----------------------------------------------- |
| `order-created`   | la commande | création                                        |
| `order-status`    | la commande | expédition, livraison (manuelle ou automatique) |
| `order-cancelled` | la commande | annulation                                      |
| `stock`           | le produit  | création ou annulation d'une commande           |

Un abonné est retiré dès que sa connexion se ferme, par exemple quand il change de page ou ferme l'onglet.

## Page de suivi

http://localhost:3000 demande un numéro de commande ; http://localhost:3000/?id=1 affiche le statut de la commande 1 et le met à jour en direct.
