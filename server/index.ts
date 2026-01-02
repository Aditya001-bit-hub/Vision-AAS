import express from "express";
import cors from "cors";
import registerRoutes from "./routes";

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Register API routes BEFORE static files
registerRoutes(app);

// Static files (after API routes)
app.use(express.static("public"));

// Error handling middleware - must be after routes
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error("Unhandled error:", err);
  // Always return JSON for API errors
  if (req.path.startsWith('/nodes') || req.path.startsWith('/download') || req.path.startsWith('/scan') || req.path.startsWith('/search') || req.path.startsWith('/logs') || req.path.startsWith('/attachments')) {
    res.status(err.status || 500).json({
      error: err.message || "Internal server error"
    });
  } else {
    res.status(err.status || 500).json({
      error: err.message || "Internal server error"
    });
  }
});

// 404 handler for API routes - must be last
app.use((req: express.Request, res: express.Response) => {
  // Return JSON for API routes
  if (req.path.startsWith('/nodes') || req.path.startsWith('/download') || req.path.startsWith('/scan') || req.path.startsWith('/search') || req.path.startsWith('/logs') || req.path.startsWith('/attachments')) {
    res.status(404).json({ error: "Route not found" });
  } else {
    // For other routes (like static files), send 404
    res.status(404).send("Not found");
  }
});

// Start server
// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
