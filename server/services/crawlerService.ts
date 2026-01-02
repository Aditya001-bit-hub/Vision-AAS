
import axios from "axios";
import * as cheerio from "cheerio";
import crypto from "crypto";
import { db } from "../db";
import { crawledNodes, scanLogs } from "../db/schema";
import { eq, sql } from "drizzle-orm";
import { getTorAgent, checkTorPort } from "./torService";
import { drugDetector } from "./drugDetection";

// Constants
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 2000;
const TIMEOUT_MS = 15000;
const CONCURRENCY = 3;

interface CrawlResult {
    url: string;
    alive: boolean;
    title?: string;
    statusCode?: number;
    hash?: string;
    error?: string;
    riskLevel: "low" | "medium" | "high" | "critical";
    riskScore: number;
    responseTime?: number;
}

export class CrawlerService {

    /**
     * Validates if a URL is a valid V3 onion address.
     */
    isValidOnionUrl(url: string): boolean {
        try {
            const parsed = new URL(url);
            const hostname = parsed.hostname;
            // V3 onion: 56 chars + .onion
            return hostname.endsWith(".onion") && hostname.length === 62; // 56 + 6
        } catch {
            return false;
        }
    }

    /**
     * Logs a message to the database and console.
     */
    async log(level: "info" | "warn" | "error", message: string, metadata?: any) {
        console.log(`[${level.toUpperCase()}] ${message}`);
        try {
            await db.insert(scanLogs).values({
                level,
                message,
                metadata: metadata ? JSON.stringify(metadata) : null
            });
        } catch (e) {
            console.error("Failed to write log to DB:", e);
        }
    }

    /**
     * Checks liveness of a URL using a HEAD (or GET) request with short timeout.
     */
    async checkLiveness(url: string, retries = 1): Promise<boolean> {
        for (let i = 0; i <= retries; i++) {
            try {
                await axios.head(url, {
                    httpAgent: getTorAgent(),
                    httpsAgent: getTorAgent(),
                    timeout: 5000, // Short timeout for liveness
                    validateStatus: (status) => status < 500 // 500 is error, but 401/403 means alive
                });
                return true;
            } catch (err: any) {
                // If HEAD fails (some servers block it), try GET
                try {
                    await axios.get(url, {
                        httpAgent: getTorAgent(),
                        httpsAgent: getTorAgent(),
                        timeout: 5000,
                        maxContentLength: 1000 // Just fetch a bit
                    });
                    return true;
                } catch (getErr: any) {
                    if (i === retries) return false;
                    await new Promise(r => setTimeout(r, 1000));
                }
            }
        }
        return false;
    }

    /**
     * Calculates a SHA-256 hash of the content.
     */
    calculateHash(content: string): string {
        return crypto.createHash("sha256").update(content).digest("hex");
    }

    /**
     * Simulates a risk score based on content keywords.
     */
    /**
     * Calculates a risk score based on content keywords using the strict DrugDetectionService.
     */
    calculateRisk(content: string, title: string, url: string): { level: "low" | "medium" | "high" | "critical", score: number, report: string | null } {
        const detection = drugDetector.detectDrugs(content + " " + title, url);

        if (detection.matches.length === 0) {
            return { level: "low", score: 0, report: null };
        }

        // Calculate score based on number of matches and specific drugs if needed.
        // For now, any match is significant. 
        // Let's say: 1 match = High (50), 3+ matches = Critical (100)

        let score = 50 + (detection.matches.length * 10);
        score = Math.min(score, 100);

        let level: "low" | "medium" | "high" | "critical" = "high";
        if (score >= 80) level = "critical";

        return { level, score, report: detection.report };
    }

    /**
     * Crawls a single URL with retries.
     */
    async crawlUrl(url: string): Promise<CrawlResult> {
        await this.log("info", `Crawling: ${url}`);

        // Check DB first for recent scan? (Optional, skipping for now to force crawl)

        // 1. Liveness Check
        const result: CrawlResult = {
            url,
            alive: false,
            riskLevel: "low",
            riskScore: 0
        };

        const isAlive = await this.checkLiveness(url);
        if (!isAlive) {
            await this.log("warn", `Liveness check failed: ${url}`);
            result.error = "Liveness check failed";
            await this.saveResult(result);
            return result;
        }

        result.alive = true;

        // 2. Fetch Content
        let attempts = 0;
        while (attempts < MAX_RETRIES) {
            const start = Date.now();
            try {
                const response = await axios.get(url, {
                    httpAgent: getTorAgent(),
                    httpsAgent: getTorAgent(),
                    timeout: TIMEOUT_MS,
                    responseType: "text",
                    headers: {
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; rv:91.0) Gecko/20100101 Firefox/91.0" // Tor Browser UA
                    }
                });

                result.responseTime = Date.now() - start;
                result.statusCode = response.status;

                const html = response.data;
                result.hash = this.calculateHash(html);

                const $ = cheerio.load(html);
                result.title = $("title").text().trim() || "No Title";

                const risk = this.calculateRisk(html, result.title, url);
                result.riskLevel = risk.level;
                result.riskScore = risk.score;

                if (risk.report) {
                    await this.log("warn", `DRUGS DETECTED in ${url}:\n${risk.report}`);
                }

                await this.log("info", `scanned ${url} - ${result.title} (${result.statusCode})`);
                await this.saveResult(result);
                return result;

            } catch (err: any) {
                attempts++;
                const errorMessage = err.message || "Unknown error";
                await this.log("warn", `Attempt ${attempts}/${MAX_RETRIES} failed for ${url}: ${errorMessage}`);

                if (attempts >= MAX_RETRIES) {
                    result.error = errorMessage;
                    result.statusCode = err.response?.status || 0;
                    await this.saveResult(result);
                    return result;
                }

                await new Promise(r => setTimeout(r, RETRY_DELAY_MS * Math.pow(2, attempts - 1)));
            }
        }
        return result;
    }

    async saveResult(result: CrawlResult) {
        try {
            // Upsert logic
            // We use ON DUPLICATE KEY UPDATE logic supported by Drizzle's MySQL insert
            await db.insert(crawledNodes).values({
                url: result.url,
                title: result.title || null,
                initialStatus: result.alive ? "alive" : "dead",
                finalStatus: result.error ? "failed" : "crawled",
                responseCode: result.statusCode || 0,
                responseHash: result.hash || null,
                failureReason: result.error || null,
                riskLevel: result.riskLevel,
                riskScore: result.riskScore,
                responseTimeMs: result.responseTime || 0,
                lastScannedAt: new Date(),
            }).onDuplicateKeyUpdate({
                set: {
                    title: sql`VALUES(title)`,
                    initialStatus: sql`VALUES(initial_status)`,
                    finalStatus: sql`VALUES(final_status)`,
                    responseCode: sql`VALUES(response_code)`,
                    responseHash: sql`VALUES(response_hash)`,
                    failureReason: sql`VALUES(failure_reason)`,
                    riskLevel: sql`VALUES(risk_level)`,
                    riskScore: sql`VALUES(risk_score)`,
                    responseTimeMs: sql`VALUES(response_time_ms)`,
                    lastScannedAt: new Date(),
                }
            });
        } catch (e: any) {
            console.error("DB Save Error:", e);
            await this.log("error", `DB Save Error for ${result.url}: ${e.message}`);
        }
    }

    /**
     * Process a batch of URLs with concurrency control
     */
    async processBatch(urls: string[], onLog?: (msg: string) => void) {
        const log = async (msg: string) => {
            if (onLog) onLog(msg);
            await this.log("info", msg);
        };

        await log(`Starting batch processing of ${urls.length} URLs`);

        const validUrls = urls.filter(u => this.isValidOnionUrl(u));
        const invalidCount = urls.length - validUrls.length;

        if (invalidCount > 0) {
            if (onLog) onLog(`${invalidCount} invalid .onion URLs ignored`);
            await this.log("warn", `${invalidCount} invalid .onion URLs ignored`);
        }

        const queue = [...validUrls];
        const results: CrawlResult[] = [];

        const workers = Array(Math.min(CONCURRENCY, queue.length)).fill(null).map(async (_, i) => {
            while (queue.length > 0) {
                const url = queue.shift();
                if (!url) break;

                // Wait a random bit to be polite/stealthy?
                // await new Promise(r => setTimeout(r, Math.random() * 1000));

                if (onLog) onLog(`Crawling: ${url} ...`);

                // Pass onLog to crawlUrl if we want granular updates, or just log result
                const res = await this.crawlUrl(url); // We could enhance crawlUrl to take onLog too

                if (onLog) {
                    if (res.alive) {
                        if (res.error) onLog(`✗ Error: ${res.error}`);
                        else onLog(`✓ Success: ${res.title} (${res.statusCode})`);
                    } else {
                        onLog(`☠ Dead: ${url}`);
                    }
                }

                results.push(res);
            }
        });

        await Promise.all(workers);
        await log("Batch processing completed");
        return results;
    }
}

export const crawler = new CrawlerService();
