import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

// Live access-control regression; supply a temporary account token to run.
const token = process.env["STORAGE_TEST_ACCESS_TOKEN"];

describe.skipIf(token === undefined)("Storage access for published apps", () => {
  const url = z.url().parse(import.meta.env["VITE_SUPABASE_URL"]);
  const key = z.string().min(1).parse(import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"]);
  const visitor = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storageKey: "storage-test-visitor" },
  });
  const owner = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storageKey: "storage-test-owner" },
    global: { headers: { Authorization: `Bearer ${token ?? ""}` } },
  });
  let userId = "";
  let path = "";
  let appId: string | null = null;
  const buckets = ["app-files", "app-icons"];

  beforeAll(async () => {
    if (token === undefined) {
      throw new Error("A temporary account token is required.");
    }
    const user = await owner.auth.getUser(token);
    expect(user.error).toBeNull();
    if (user.data.user === null) {
      throw new Error("The temporary account must be signed in.");
    }
    userId = user.data.user.id;
    path = `${userId}/security-test-${crypto.randomUUID()}.png`;
    const uploads = await Promise.all(buckets.map((bucket) =>
      owner.storage.from(bucket).upload(path, new Uint8Array([1, 2, 3]), {
        contentType: "image/png",
      }),
    ));
    for (const upload of uploads) {
      expect(upload.error).toBeNull();
    }
  }, 30_000);

  afterAll(async () => {
    if (appId !== null) {
      const removed = await owner.from("apps").delete().eq("id", appId);
      expect(removed.error).toBeNull();
    }
    if (path !== "") {
      const removals = await Promise.all(buckets.map((bucket) => owner.storage.from(bucket).remove([path])));
      for (const removed of removals) {
        expect(removed.error).toBeNull();
      }
    }
  }, 30_000);

  it("denies visitors access to unpublished files and icons", async () => {
    const results = await Promise.all(buckets.map((bucket) => visitor.storage.from(bucket).createSignedUrl(path, 60)));
    for (const signed of results) {
      expect(signed.data).toBeNull();
      expect(signed.error).not.toBeNull();
    }
  });

  it("allows the uploader to read unpublished files and icons", async () => {
    const results = await Promise.all(buckets.map((bucket) => owner.storage.from(bucket).createSignedUrl(path, 60)));
    for (const signed of results) {
      expect(signed.error).toBeNull();
      expect(signed.data?.signedUrl).toContain("/object/sign/");
    }
  });

  it("allows only the exact bucket referenced by a published app", async () => {
    const published = await owner.from("apps").insert({
      owner_id: userId,
      title: "Temporary storage security test",
      file_path: path,
      file_name: "security-test.png",
    }).select("id").single();
    expect(published.error).toBeNull();
    if (published.data === null) {
      throw new Error("The test publication could not be created.");
    }
    appId = published.data.id;
    const file = await visitor.storage.from("app-files").createSignedUrl(path, 60);
    expect(file.error).toBeNull();
    expect(file.data?.signedUrl).toContain("/object/sign/");
    const icon = await visitor.storage.from("app-icons").createSignedUrl(path, 60);
    expect(icon.data).toBeNull();
    expect(icon.error).not.toBeNull();

    const updated = await owner.from("apps").update({ icon_path: path }).eq("id", appId);
    expect(updated.error).toBeNull();
    const publishedIcon = await visitor.storage.from("app-icons").createSignedUrl(path, 60);
    expect(publishedIcon.error).toBeNull();
    expect(publishedIcon.data?.signedUrl).toContain("/object/sign/");
  });

  it("prevents the publisher from choosing a download count", async () => {
    if (appId === null) {
      throw new Error("A published fixture is required.");
    }
    const update = await owner.from("apps").update({ downloads: 999 }).eq("id", appId);
    expect(update.error).not.toBeNull();
    const app = await owner.from("apps").select("downloads").eq("id", appId).single();
    expect(app.error).toBeNull();
    expect(app.data?.downloads).toBe(0);
  });

  it("prevents bypassing the counter through direct calls", async () => {
    if (appId === null) {
      throw new Error("A published fixture is required.");
    }
    const results = await Promise.all([
      visitor.rpc("increment_downloads", { _app_id: appId }),
      owner.rpc("increment_downloads", { _app_id: appId }),
      owner.rpc("record_verified_download", { _app_id: appId, _user_id: userId }),
      owner.rpc("reward_download", { _app_id: appId }),
    ]);
    for (const result of results) {
      expect(result.error).not.toBeNull();
    }
  });

  it("prevents a publisher from setting the count on a new app", async () => {
    const result = await owner.from("apps").insert({
      owner_id: userId, title: "Forbidden count fixture", file_path: path,
      file_name: "fixture.png", downloads: 999,
    });
    expect(result.error).not.toBeNull();
  });

  it("does not expose another account's download history", async () => {
    const result = await owner.from("app_downloads").select("app_id").eq("user_id", crypto.randomUUID());
    expect(result.error).toBeNull();
    expect(result.data).toEqual([]);
  });

  it("rejects developer enrollment on behalf of another account", async () => {
    const result = await owner.from("developer_accounts").insert({
      user_id: crypto.randomUUID(), email: "wrong-account@example.com",
    });
    expect(result.error).not.toBeNull();
  });
});