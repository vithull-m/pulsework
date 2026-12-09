import { supabase } from "../lib/supabase.js";

const isUuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );

const toUser = (profile) => ({
  _id: profile.id,
  id: profile.id,
  name: profile.name,
  email: profile.email,
  role: profile.role,
  blocked: profile.blocked,
  createdAt: profile.created_at,
  updatedAt: profile.updated_at,
});

export const getUsers = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;

    return res.status(200).json({ users: data.map(toUser) });
  } catch (error) {
    console.error("Get users failed:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const getUserStats = async (req, res) => {
  try {
    const countProfiles = async (filters = {}) => {
      let query = supabase
        .from("profiles")
        .select("id", { count: "exact", head: true });
      if (filters.role) query = query.eq("role", filters.role);
      if (filters.blocked) query = query.eq("blocked", true);
      const { count, error } = await query;
      if (error) throw error;
      return count || 0;
    };

    const [total, admins, members, blocked] = await Promise.all([
      countProfiles(),
      countProfiles({ role: "admin" }),
      countProfiles({ role: "member" }),
      countProfiles({ blocked: true }),
    ]);

    return res.status(200).json({ total, admins, members, blocked });
  } catch (error) {
    console.error("Get user stats failed:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const createUser = async (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "")
    .toLowerCase()
    .trim();
  const password = String(req.body.password || "");

  if (!name || !email || !password) {
    return res
      .status(400)
      .json({ message: "Name, email and password are required" });
  }

  let authUserId;
  try {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name },
    });

    if (error) {
      if (/already registered|already been registered/i.test(error.message)) {
        return res.status(400).json({ message: "Email already exists" });
      }
      if (error.status && error.status < 500) {
        return res.status(400).json({ message: error.message });
      }
      throw error;
    }

    authUserId = data.user.id;
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .insert({ id: authUserId, name, email, role: "member" })
      .select("*")
      .single();
    if (profileError) {
      const { error: cleanupError } =
        await supabase.auth.admin.deleteUser(authUserId);
      if (cleanupError) {
        console.error("Could not roll back created auth user:", cleanupError);
      }
      throw profileError;
    }

    return res.status(201).json({ user: toUser(profile) });
  } catch (error) {
    console.error("Create user failed:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const updateUserBlockedStatus = async (req, res) => {
  const { id } = req.params;
  if (!isUuid(id)) return res.status(400).json({ message: "Invalid user ID" });

  try {
    const { data, error } = await supabase
      .from("profiles")
      .update({
        blocked: Boolean(req.body.blocked),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ message: "User not found" });

    return res.status(200).json({ message: "Updated", user: toUser(data) });
  } catch (error) {
    console.error("Update user blocked status failed:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const deleteUser = async (req, res) => {
  const { id } = req.params;
  if (!isUuid(id)) return res.status(400).json({ message: "Invalid user ID" });

  try {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile || profile.role === "admin") {
      return res.status(400).json({ message: "Cannot delete admin" });
    }

    const { error } = await supabase.auth.admin.deleteUser(id);
    if (error) throw error;
    return res.status(200).json({ message: "Deleted" });
  } catch (error) {
    console.error("Delete user failed:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const updateCurrentUser = async (req, res) => {
  const name = String(req.body.name || "").trim();
  if (!name) return res.status(400).json({ message: "Name required" });

  try {
    const { data, error } = await supabase
      .from("profiles")
      .update({ name, updated_at: new Date().toISOString() })
      .eq("id", req.user.id)
      .select("*")
      .single();
    if (error) throw error;

    return res.status(200).json({ user: toUser(data) });
  } catch (error) {
    console.error("Update current user failed:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};
