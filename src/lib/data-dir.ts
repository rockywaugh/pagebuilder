import path from "node:path";

/** Persistent app data (SQLite, projects, uploads). Override with DATA_DIR on Railway. */
export function dataDir() {
  const configured = process.env.DATA_DIR?.trim();
  if (configured) return path.resolve(configured);
  return path.join(process.cwd(), "data");
}
