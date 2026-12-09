import { supabase } from "../lib/supabase.js";

export async function auth(req, res, next) {
  try {
    const authorization = req.get("authorization") || "";
    const token = /^Bearer\s+(.+)$/i.exec(authorization)?.[1];
    if (!token) return res.status(401).json({ message: "Login required" });

    const {
      data: { user: authUser },
      error: authError,
    } = await supabase.auth.getUser(token);
    if (authError || !authUser)
      return res.status(401).json({ message: "Invalid session" });

    const { data: profile, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", authUser.id)
      .maybeSingle();
    if (error) {
      console.error("Could not load authenticated profile:", error);
      return res.status(500).json({ message: "Internal server error" });
    }

    if (!profile || profile.blocked)
      return res.status(401).json({ message: "Account unavailable" });

    req.user = {
      ...profile,
      _id: profile.id,
      email: authUser.email,
      createdAt: profile.created_at,
      updatedAt: profile.updated_at,
    };
    next();
  } catch (error) {
    console.error("Authentication check failed:", error);
    res.status(500).json({ message: "Internal server error" });
  }
}

export function admin(req, res, next) {
  if (req.user.role !== "admin")
    return res.status(403).json({ message: "Admin only" });
  next();
}
