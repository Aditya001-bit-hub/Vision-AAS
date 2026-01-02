import { crawlOnionURL } from "../../server/services/torCrawler";

export default function registerRoutes(app) {
  app.post("/scan", async (req, res) => {
    const { onion_url } = req.body;
    if (!onion_url.endsWith(".onion")) {
      return res.status(400).json({ error: "Must be a .onion URL" });
    }
    const result = await crawlOnionURL(onion_url);
    res.json(result);
  });
}

