import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./server/db/schema.ts",
  out: "./server/db/migrations",
  driver: "mysql2",
  dbCredentials: {
    host: "127.0.0.1",
    user: "root",
    password: "",
    database: "attachment_processor"
  }
});
