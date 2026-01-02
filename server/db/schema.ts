
import { mysqlTable, serial, varchar, text, timestamp, int, json, mysqlEnum, boolean } from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";

export const crawledNodes = mysqlTable("crawled_nodes", {
    id: serial("id").primaryKey(),
    url: varchar("url", { length: 255 }).notNull().unique(),
    title: varchar("title", { length: 255 }),
    initialStatus: mysqlEnum("initial_status", ["alive", "dead", "error", "unknown"]).default("unknown"),
    finalStatus: mysqlEnum("final_status", ["crawled", "failed", "skipped"]).default("skipped"),
    responseCode: int("response_code"),
    responseHash: varchar("response_hash", { length: 64 }),
    failureReason: text("failure_reason"),
    riskLevel: mysqlEnum("risk_level", ["low", "medium", "high", "critical"]).default("low"),
    riskScore: int("risk_score").default(0),
    responseTimeMs: int("response_time_ms"),
    lastScannedAt: timestamp("last_scan").default(sql`CURRENT_TIMESTAMP`),
    createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`),
});

export const attachments = mysqlTable("attachments", {
    id: serial("id").primaryKey(),
    nodeId: int("node_id"),
    filePath: varchar("file_path", { length: 255 }).notNull(),
    fileType: varchar("file_type", { length: 50 }),
    shaHash: varchar("sha_hash", { length: 64 }),
    createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`),
});

export const scanLogs = mysqlTable("scan_logs", {
    id: serial("id").primaryKey(),
    level: mysqlEnum("level", ["info", "warn", "error"]).default("info"),
    message: text("message"),
    metadata: json("metadata"),
    timestamp: timestamp("timestamp").default(sql`CURRENT_TIMESTAMP`),
});
