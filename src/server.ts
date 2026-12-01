import express from "express";
import { initialiser } from "./db.js";
import { reprendreLivraisons } from "./livraison.js";
import { router } from "./routes.js";

const app = express();
app.use(express.json());
app.use(express.static("public"));
app.use(router);

await initialiser();
await reprendreLivraisons();

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => console.log(`http://localhost:${PORT}`));
