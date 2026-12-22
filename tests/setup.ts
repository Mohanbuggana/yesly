import { vi } from "vitest";

// `after()` needs a live Next request scope; run the callback inline in tests.
vi.mock("next/server", async (importOriginal) => {
  const mod = await importOriginal<typeof import("next/server")>();
  return { ...mod, after: (fn: () => unknown) => void Promise.resolve().then(fn) };
});
