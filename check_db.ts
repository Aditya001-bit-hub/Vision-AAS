
import mysql from "mysql2/promise";

async function check() {
  try {
    const connection = await mysql.createConnection({
      host: "127.0.0.1",
      user: "root",
      password: "",
    });
    console.log("Connected to MySQL server.");
    
    const [rows] = await connection.query("SHOW DATABASES LIKE 'attachment_processor'");
    if ((rows as any).length > 0) {
      console.log("Database 'attachment_processor' exists.");
    } else {
      console.log("Database 'attachment_processor' DOES NOT exist.");
    }
    
    await connection.end();
  } catch (err) {
    console.error("Failed to connect to MySQL:", err);
  }
}

check();
