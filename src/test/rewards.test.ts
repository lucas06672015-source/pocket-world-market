import { describe, expect, it } from "vitest";
import { canExchangePoints, downloadPoints } from "@/lib/rewards";

describe("Recompensas de download", () => {
  it("dá 10 pontos no primeiro download de outro autor", () => {
    expect(downloadPoints(false, false)).toBe(10);
  });
  it("não recompensa downloads repetidos", () => {
    expect(downloadPoints(false, true)).toBe(0);
  });
  it("não recompensa o próprio autor", () => {
    expect(downloadPoints(true, false)).toBe(0);
  });
  it("exige 100 pontos para trocar por um crédito", () => {
    expect(canExchangePoints(99)).toBe(false);
    expect(canExchangePoints(100)).toBe(true);
  });
});