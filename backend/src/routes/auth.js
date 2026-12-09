import { Router } from "express";
import { auth } from "../middleware/auth.js";
import { getCurrentUser } from "../controllers/authController.js";

const r = Router();

r.get("/me", auth, getCurrentUser);

export default r;
