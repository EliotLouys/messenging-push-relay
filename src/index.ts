import express, { Request, Response, NextFunction } from "express";
import { Expo, ExpoPushMessage } from "expo-server-sdk";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());

const EXPO_ACCESS_TOKEN = process.env.EXPO_ACCESS_TOKEN;
const RELAY_SECRET = process.env.RELAY_SECRET;
const PORT = process.env.PORT || 4000;

if (!EXPO_ACCESS_TOKEN || !RELAY_SECRET) {
  console.error(
    "ERREUR FATALE: EXPO_ACCESS_TOKEN et RELAY_SECRET sont requis.",
  );
  process.exit(1);
}

const expo = new Expo({ accessToken: EXPO_ACCESS_TOKEN });

// Middleware pour bloquer le spam
const requireSecret = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const authHeader = req.headers.authorization;
  if (authHeader !== `Bearer ${RELAY_SECRET}`) {
    res.status(401).json({ error: "Non autorisé. Secret invalide." });
    return;
  }
  next();
};

app.post(
  "/push",
  requireSecret,
  async (req: Request, res: Response): Promise<void> => {
    const messages: ExpoPushMessage[] = req.body;

    if (!Array.isArray(messages)) {
      res
        .status(400)
        .json({ error: "Le body doit être un tableau de messages." });
      return;
    }

    try {
      const chunks = expo.chunkPushNotifications(messages);
      const tickets = [];

      for (const chunk of chunks) {
        // C'est ici que l'appel part chez Expo avec ton EXPO_ACCESS_TOKEN
        const ticketChunk = await expo.sendPushNotificationsAsync(chunk);
        tickets.push(...ticketChunk);
      }

      res.status(200).json({ success: true, tickets });
    } catch (error) {
      console.error("Erreur SDK Expo:", error);
      res
        .status(500)
        .json({ error: "Erreur interne lors du transfert vers Expo" });
    }
  },
);

app.listen(PORT, () => {
  console.log(`🚀 Serveur Relais Push démarré sur le port ${PORT}`);
});
