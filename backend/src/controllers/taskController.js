import { supabase } from "../lib/supabase.js";

const validStatuses = ["pending", "in_progress", "completed"];
const validPriorities = ["low", "medium", "high"];
const isUuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
const taskColumns =
  "id, title, description, priority, status, assigned_to, created_by, created_at, updated_at, assigned_user:profiles!tasks_assigned_to_fkey(id, name, email)";

const toTask = (task) => ({
  _id: task.id,
  id: task.id,
  title: task.title,
  description: task.description,
  priority: task.priority,
  status: task.status,
  assignedTo: task.assigned_user
    ? {
        _id: task.assigned_user.id,
        id: task.assigned_user.id,
        name: task.assigned_user.name,
        email: task.assigned_user.email,
      }
    : null,
  createdBy: task.created_by,
  createdAt: task.created_at,
  updatedAt: task.updated_at,
});

const loadTasks = async (user, filters = {}) => {
  let query = supabase
    .from("tasks")
    .select(taskColumns)
    .order("created_at", { ascending: false });

  if (user.role !== "admin") query = query.eq("assigned_to", user.id);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.priority) query = query.eq("priority", filters.priority);
  if (filters.id) query = query.eq("id", filters.id);
  if (filters.limit) query = query.limit(filters.limit);

  return query;
};

const countTasks = async (user, status) => {
  let query = supabase.from("tasks").select("id", { count: "exact", head: true });
  if (user.role !== "admin") query = query.eq("assigned_to", user.id);
  if (status) query = query.eq("status", status);
  const { count, error } = await query;
  if (error) throw error;
  return count || 0;
};

export const getRecentTasks = async (req, res) => {
  try {
    const { data, error } = await loadTasks(req.user, { limit: 5 });
    if (error) throw error;
    return res.status(200).json({ tasks: data.map(toTask) });
  } catch (error) {
    console.error("Get recent tasks failed:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const getTasksByStatus = async (req, res) => {
  if (!validStatuses.includes(req.params.status)) {
    return res.status(400).json({ message: "Invalid status" });
  }

  try {
    const { data, error } = await loadTasks(req.user, {
      status: req.params.status,
    });
    if (error) throw error;
    return res.status(200).json({ tasks: data.map(toTask) });
  } catch (error) {
    console.error("Get tasks by status failed:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const getTasksByPriority = async (req, res) => {
  if (!validPriorities.includes(req.params.priority)) {
    return res.status(400).json({ message: "Invalid priority" });
  }

  try {
    const { data, error } = await loadTasks(req.user, {
      priority: req.params.priority,
    });
    if (error) throw error;
    return res.status(200).json({ tasks: data.map(toTask) });
  } catch (error) {
    console.error("Get tasks by priority failed:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const getTaskById = async (req, res) => {
  const { id } = req.params;
  if (!isUuid(id)) return res.status(400).json({ message: "Invalid task ID" });

  try {
    const { data, error } = await loadTasks(req.user, { id }).maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ message: "Task not found" });

    return res.status(200).json({ task: toTask(data) });
  } catch (error) {
    console.error("Get task by ID failed:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const getTasks = async (req, res) => {
  try {
    const { data, error } = await loadTasks(req.user);
    if (error) throw error;
    return res.status(200).json({ tasks: data.map(toTask) });
  } catch (error) {
    console.error("Get tasks failed:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const getTaskStats = async (req, res) => {
  try {
    const [total, pending, inProgress, completed] = await Promise.all([
      countTasks(req.user),
      countTasks(req.user, "pending"),
      countTasks(req.user, "in_progress"),
      countTasks(req.user, "completed"),
    ]);

    return res.status(200).json({
      role: req.user.role,
      total,
      pending,
      inProgress,
      completed,
    });
  } catch (error) {
    console.error("Get task stats failed:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const createTask = async (req, res) => {
  const title = String(req.body.title || "").trim();
  const description = String(req.body.description || "").trim();
  const { priority, assignedTo } = req.body;

  if (title.length < 3 || !description) {
    return res
      .status(400)
      .json({ message: "A title of at least 3 characters and description are required" });
  }
  if (priority && !validPriorities.includes(priority)) {
    return res.status(400).json({ message: "Invalid priority" });
  }
  if (!isUuid(assignedTo)) {
    return res.status(400).json({ message: "Valid active user required" });
  }

  try {
    const { data: assignedUser, error: userError } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", assignedTo)
      .eq("role", "member")
      .eq("blocked", false)
      .maybeSingle();
    if (userError) throw userError;
    if (!assignedUser) {
      return res.status(400).json({ message: "Valid active user required" });
    }

    const { data, error } = await supabase
      .from("tasks")
      .insert({
        title,
        description,
        priority: priority || "medium",
        assigned_to: assignedUser.id,
        created_by: req.user.id,
      })
      .select(taskColumns)
      .single();
    if (error) throw error;

    return res.status(201).json({ task: toTask(data) });
  } catch (error) {
    console.error("Create task failed:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const updateTaskStatus = async (req, res) => {
  const { id } = req.params;
  if (!isUuid(id)) return res.status(400).json({ message: "Invalid task ID" });
  if (!validStatuses.includes(req.body.status)) {
    return res.status(400).json({ message: "Invalid status" });
  }

  try {
    let taskQuery = supabase
      .from("tasks")
      .select("id, assigned_to")
      .eq("id", id);
    if (req.user.role !== "admin") {
      taskQuery = taskQuery.eq("assigned_to", req.user.id);
    }
    const { data: task, error: findError } = await taskQuery.maybeSingle();
    if (findError) throw findError;
    if (!task) return res.status(404).json({ message: "Task not found" });

    const { data, error } = await supabase
      .from("tasks")
      .update({ status: req.body.status, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select(taskColumns)
      .single();
    if (error) throw error;

    return res.status(200).json({ task: toTask(data) });
  } catch (error) {
    console.error("Update task status failed:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const deleteTask = async (req, res) => {
  const { id } = req.params;
  if (!isUuid(id)) return res.status(400).json({ message: "Invalid task ID" });

  try {
    const { data, error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ message: "Task not found" });

    return res.status(200).json({ message: "Deleted" });
  } catch (error) {
    console.error("Delete task failed:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};
