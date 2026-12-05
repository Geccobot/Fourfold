import { describe, expect, it } from "vitest";
import { resolveApiUrl } from "./api";

describe("resolveApiUrl", () => {
  it("uses the configured API on the machine running it", () => {
    expect(resolveApiUrl("http://localhost:3000/", "localhost")).toBe("http://localhost:3000");
  });

  it("goes through this origin's /api proxy on another device", () => {
    expect(resolveApiUrl("http://localhost:3000", "192.168.1.20")).toBe("");
  });

  it("keeps a non-local API address everywhere", () => {
    expect(resolveApiUrl("https://api.example.com", "192.168.1.20")).toBe("https://api.example.com");
  });

  it("returns undefined when no API is configured", () => {
    expect(resolveApiUrl(undefined, "localhost")).toBeUndefined();
  });
});
