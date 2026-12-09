import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { pathToFileURL } from "node:url";
import auth from "./routes/auth.js";
import users from "./routes/users.js";
import tasks from "./routes/tasks.js";
import "./lib/supabase.js";

const app = express();
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
  }),
);
app.use(express.json({ limit: "1mb" }));
app.get("/api/health", (req, res) => res.json({ ok: true }));
app.use("/api/auth", auth);
app.use("/api/users", users);
app.use("/api/tasks", tasks);
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: "Server error" });
});
app.use((req, res) => {
  res.status(404).json({ message: "Not found" });
});
app.use("/", (req, res) => {
  res.status(200).json({ message: "Welcome to PulseWorks API" });
});
const port = process.env.PORT || 5001;
export default app;

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  app.listen(port, () => {
    console.log(`PulseWorks API running on port ${port}`);
  });
}
