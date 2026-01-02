import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import * as schema from "./schema";

const pool = mysql.createPool({
  host: "127.0.0.1",
  user: "root",
  password: "",
  database: "attachment_processor"
});

export const db = drizzle(pool, { schema, mode: "default" });
export { schema };
export { pool };
