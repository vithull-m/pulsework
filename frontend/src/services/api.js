import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5001/api",
});

api.interceptors.request.use(async (config) => {
  const { default: supabase } = await import("./supabase");
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  if (data.session?.access_token) {
    config.headers.Authorization = `Bearer ${data.session.access_token}`;
  }

  return config;
});

export default api;
