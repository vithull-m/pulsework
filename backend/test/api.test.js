import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import request from "supertest";

const supabase = {
  auth: {
    getUser: jest.fn(),
  },
  from: jest.fn(),
};

jest.unstable_mockModule("../src/lib/supabase.js", () => ({ supabase }));
const { default: app } = await import("../src/server.js");

const authenticatedProfile = (role = "member", blocked = false) => {
  supabase.auth.getUser.mockResolvedValue({
    data: { user: { id: "profile-id", email: "member@example.com" } },
    error: null,
  });
  const query = {
    select: jest.fn(),
    eq: jest.fn(),
    order: jest.fn().mockResolvedValue({ data: [], error: null }),
    maybeSingle: jest.fn().mockResolvedValue({
      data: {
        id: "profile-id",
        email: "profile@example.com",
        name: "Test User",
        role,
        blocked,
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-01T00:00:00.000Z",
      },
      error: null,
    }),
  };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  supabase.from.mockReturnValue(query);
};

describe("API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("health endpoint reports the service is available", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
  });

  test("protected endpoints reject requests without a bearer token", async () => {
    const response = await request(app).get("/api/auth/me");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Login required" });
    expect(supabase.auth.getUser).not.toHaveBeenCalled();
  });

  test("protected endpoints reject invalid sessions", async () => {
    supabase.auth.getUser.mockResolvedValue({
      data: { user: null },
      error: new Error("Invalid token"),
    });

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer invalid-token");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Invalid session" });
  });

  test("current-user endpoint returns the authenticated profile", async () => {
    authenticatedProfile();

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer valid-token");

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      id: "profile-id",
      email: "member@example.com",
      name: "Test User",
      role: "member",
    });
  });

  test("admin-only user listing rejects members", async () => {
    authenticatedProfile("member");

    const response = await request(app)
      .get("/api/users")
      .set("Authorization", "Bearer valid-token");

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ message: "Admin only" });
  });

  test("blocked profiles cannot access protected endpoints", async () => {
    authenticatedProfile("member", true);

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer valid-token");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Account unavailable" });
  });

  test("admin users can access the user listing", async () => {
    authenticatedProfile("admin");

    const response = await request(app)
      .get("/api/users")
      .set("Authorization", "Bearer valid-token");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ users: [] });
  });

  test("task status endpoint rejects unsupported status values", async () => {
    authenticatedProfile();

    const response = await request(app)
      .get("/api/tasks/status/not-a-status")
      .set("Authorization", "Bearer valid-token");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: "Invalid status" });
  });
});
