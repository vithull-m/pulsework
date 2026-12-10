module.exports = {
  testEnvironment: "node",
  testMatch: ["<rootDir>/test/**/*.test.js"],
  transform: {},
  collectCoverageFrom: [
    "src/**/*.js",
    "!src/server.js",
    "!src/seedAdmin.js",
    "!src/lib/supabase.js",
  ],
};
