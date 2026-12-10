// Antika Store — frontend config. ONE place for the backend connection.
// Change MODE to "api" and set API_BASE_URL when your own backend is ready.
// In Demo mode nothing leaves the browser: data comes from data/*.json and
// demo orders are kept in localStorage (handled only inside js/api.js).
export const CONFIG = {
  VERSION: "1.0.0",
  // "demo" | "api"
  MODE: "demo",
  // Base URL of YOUR backend, e.g. "http://localhost:3000" or "https://api.antika.example".
  // Used only when MODE is "api". Keep the trailing slash off.
  API_BASE_URL: "",
  // Demo admin is a SIMULATION, not real protection. In Demo mode the admin
  // opens with one click and no PIN. In API mode the backend checks the PIN.
  DEMO_ADMIN_NOTE: "Demo mode: admin login is simulated, not real protection.",
  DEFAULT_LANG: "ar",
  CURRENCY: "ج.م",
};
