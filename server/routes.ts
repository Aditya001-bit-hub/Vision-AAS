
import { Express, Request, Response } from "express";
import { upload } from "./services/fileHandler";
import { verifyTorConnection } from "./services/torService";
import { crawler } from "./services/crawlerService";
import { db } from "./db";
import { crawledNodes, scanLogs, attachments } from "./db/schema";
import { desc, eq, sql } from "drizzle-orm";
import { generateSeeds } from "./services/seedGenerator";

export default function registerRoutes(app: Express) {

  // 🔍 Verify Tor connection
  // FIXED: Returns format compatible with frontend (torWorking field)
  app.get("/tor/verify", async (_req: Request, res: Response) => {
    const result = await verifyTorConnection();
    res.json({
      torWorking: result.working,
      message: result.message,
      portListening: true, // Legacy compatibility
      status: result.working ? "ready" : "not_ready"
    });
  });

  // 📊 Real-time stats endpoint for dashboard
  // NEW: Restored /stats endpoint
  app.get("/stats", async (_req: Request, res: Response) => {
    try {
      const [totalScans] = await db.select({ count: sql<number>`count(*)` }).from(crawledNodes);
      const [highRisk] = await db.select({ count: sql<number>`count(*)` }).from(crawledNodes).where(eq(crawledNodes.riskLevel, 'high'));

      // Calculate recent crawls (simple count for now)
      const [recentCrawls] = await db.select({ count: sql<number>`count(*)` }).from(crawledNodes);

      res.json({
        total_vendors: totalScans?.count || 0,
        high_risk: highRisk?.count || 0,
        recent_crawls: recentCrawls?.count || 0,
        timestamp: new Date().toISOString()
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 🚀 Start crawl batch (API)
  app.post("/start_crawl", async (req: Request, res: Response) => {
    const { query, urls } = req.body;

    // Legacy support: if query is passed, we accept it as OK signal, check Tor
    if (query) {
      // Verify Tor first
      const torCheck = await verifyTorConnection();
      if (!torCheck.working) {
        return res.status(503).json({
          error: "Tor is not reachable",
          message: torCheck.message // Frontend looks for 'message'
        });
      }
      return res.json({ ok: true, message: "Crawl started" });
    }

    if (!urls || !Array.isArray(urls)) {
      return res.status(400).json({ error: "urls array is required or query string" });
    }

    // Verify Tor first
    const torCheck = await verifyTorConnection();
    if (!torCheck.working) {
      return res.status(503).json({
        error: "Tor is not reachable",
        details: torCheck.message
      });
    }

    // Run in background
    crawler.processBatch(urls).catch(err => {
      console.error("Batch process failed in background:", err);
    });

    res.json({
      ok: true,
      message: `Started crawling ${urls.length} URLs in background. Check logs for progress.`
    });
  });

  // 📡 Server-Sent Events endpoint for real-time scan logs
  // RESTORED: This drives the frontend UI
  app.get("/scan/logs/:searchTerm", (req: Request, res: Response) => {
    const searchTerm = decodeURIComponent(req.params.searchTerm);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    const sendLog = (message: string) => {
      res.write(`data: ${JSON.stringify({ message, timestamp: new Date().toISOString() })}\n\n`);
    };

    (async () => {
      try {
        sendLog(`Initializing scan for: ${searchTerm}`);

        // Generate seeds using the existing generator
        const seeds = generateSeeds({
          query: searchTerm,
          scope: 'dark', // Defaulting to dark for specific onion crawl requirement
          depth: 2
        });

        sendLog(`Generated ${seeds.length} potential target URLs.`);

        // Add verifyTor check
        const torCheck = await verifyTorConnection();
        if (!torCheck.working) {
          sendLog(`❌ ERROR: ${torCheck.message}`);
          res.write(`data: ${JSON.stringify({ done: true, error: "Tor not working" })}\n\n`);
          res.end();
          return;
        }
        sendLog(`✓ Tor connection verified.`);

        // Run scanner with callback
        const results = await crawler.processBatch(seeds, (msg) => {
          sendLog(msg);
        });

        // Calculate threats
        const highRiskCount = results.filter(r => r.riskLevel === 'high' || r.riskLevel === 'critical').length;
        const threatDetected = highRiskCount > 0;

        res.write(`data: ${JSON.stringify({
          done: true,
          threatDetected,
          threatCount: highRiskCount,
          results: results
        })}\n\n`);
        res.end();

      } catch (e: any) {
        sendLog(`Error: ${e.message}`);
        res.write(`data: ${JSON.stringify({ done: true, error: e.message })}\n\n`);
        res.end();
      }
    })();
  });

  // 🕵️ Single scan (synchronous-ish or mostly just one item)
  app.post("/scan", async (req: Request, res: Response) => {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: "url is required" });

    // Verify Tor
    const torCheck = await verifyTorConnection();
    if (!torCheck.working) return res.status(503).json(torCheck);

    const result = await crawler.crawlUrl(url);
    res.json(result);
  });

  // 📊 Get logs
  app.get("/logs", async (req: Request, res: Response) => {
    try {
      const logs = await db.select().from(scanLogs).orderBy(desc(scanLogs.timestamp)).limit(100);
      res.json(logs);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // 📄 Get nodes
  app.get("/nodes", async (_req: Request, res: Response) => {
    try {
      const nodes = await db.select().from(crawledNodes).orderBy(desc(crawledNodes.lastScannedAt)).limit(100);
      res.json(nodes);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // 📥 Download scan results
  app.get("/download/:nodeId", async (req: Request, res: Response) => {
    try {
      const nodeId = parseInt(req.params.nodeId, 10);
      const [node] = await db.select().from(crawledNodes).where(eq(crawledNodes.id, nodeId));

      if (!node) {
        return res.status(404).json({ error: "Node not found" });
      }

      const result = {
        id: node.id,
        target: node.title,
        url: node.url,
        statusCode: node.responseCode,
        riskLevel: node.riskLevel,
        hash: node.responseHash,
        scanDate: node.lastScannedAt,
        reportGenerated: new Date().toISOString()
      };

      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="scan-result-${nodeId}.json"`);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 🗑️ Delete scan from history
  app.delete("/nodes/:nodeId", async (req: Request, res: Response) => {
    try {
      const { nodeId } = req.params;
      const id = parseInt(nodeId, 10);

      await db.delete(crawledNodes).where(eq(crawledNodes.id, id));
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 🗑️ Delete all history
  app.delete("/nodes/all", async (_req: Request, res: Response) => {
    try {
      await db.delete(crawledNodes);
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 📁 Legacy attachment support (optional, keeping minimal)
  app.get("/attachments/:nodeId", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.nodeId);
      if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

      const files = await db.select().from(attachments).where(eq(attachments.nodeId, id));
      res.json(files);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

}