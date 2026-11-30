import { describe, it, expect } from "vitest";
import app from "../src/app.js";

describe("Health endpoint", () => {
  it("should return status 200 and confirm the API is running", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    expect(response.statusCode).toBe(200);

    expect(response.json()).toEqual({
      status: "ok",
      service: "fourfold-api",
    });
  });
});