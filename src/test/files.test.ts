import { describe, expect, it } from "vitest";
import { fileContentType, isAndroidPackage, MAX_FILE_BYTES } from "@/lib/files";

describe("Arquivos publicados", () => {
  it("preserva arquivos Roblox como arquivos originais, não APKs", () => {
    expect(fileContentType("jogo.rbxl", "")).toBe("application/octet-stream");
    expect(isAndroidPackage("jogo.rbxl")).toBe(false);
    expect(isAndroidPackage("jogo.rbx")).toBe(false);
  });
  it("identifica APKs enviados sem trocar o formato de outros arquivos", () => {
    expect(fileContentType("jogo.APK", "")).toBe("application/vnd.android.package-archive");
    expect(isAndroidPackage("jogo.APK")).toBe(true);
    expect(fileContentType("foto.png", "image/png")).toBe("image/png");
  });
  it("mantém o limite de 500 MB por arquivo", () => {
    expect(MAX_FILE_BYTES).toBe(524_288_000);
  });
});