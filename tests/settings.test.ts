import { describe, expect, it, beforeEach, vi } from "vitest";
import {
  DEFAULT_SETTINGS,
  getStoredSettings,
  saveSettings,
  applySettingsToDom,
  calculateStorageBreakdown,
  mergeSettings,
} from "@/utils/settings";
import { exportAllAppData, importAllAppData } from "@/utils/backup";

describe("settings utility", () => {
  let store: Record<string, string> = {};
  const mockRoot = {
    setAttribute: vi.fn(),
    removeAttribute: vi.fn(),
  };

  beforeEach(() => {
    store = {};
    vi.clearAllMocks();
    const mockStorage = {
      getItem: (key: string) => store[key] ?? null,
      setItem: (key: string, val: string) => {
        store[key] = val;
      },
      removeItem: (key: string) => {
        delete store[key];
      },
      clear: () => {
        store = {};
      },
    };

    vi.stubGlobal("localStorage", mockStorage);
    vi.stubGlobal("window", {
      localStorage: mockStorage,
      dispatchEvent: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal("document", { documentElement: mockRoot });
  });

  it("returns default settings when storage is empty", () => {
    const settings = getStoredSettings();
    expect(settings).toEqual(DEFAULT_SETTINGS);
  });

  it("saves and retrieves settings correctly", () => {
    const custom = {
      ...DEFAULT_SETTINGS,
      language: "en" as const,
      accent: "cyan" as const,
      font: "sans" as const,
      downloadLayout: "matrix" as const,
      nightShift: true,
    };
    saveSettings(custom);
    const retrieved = getStoredSettings();
    expect(retrieved.language).toBe("id");
    expect(retrieved.accent).toBe("cyan");
    expect(retrieved.font).toBe("sans");
    expect(retrieved.downloadLayout).toBe("matrix");
    expect(retrieved.nightShift).toBe(true);
  });

  it("applies settings attributes to DOM root element", () => {
    applySettingsToDom({
      ...DEFAULT_SETTINGS,
      language: "en",
      accent: "emerald",
      fontSize: "large",
      reduceMotion: true,
      readingMode: "sepia",
    });

    expect(mockRoot.setAttribute).toHaveBeenCalledWith("data-accent", "emerald");
    expect(mockRoot.setAttribute).toHaveBeenCalledWith("data-font-size", "large");
    expect(mockRoot.setAttribute).toHaveBeenCalledWith("data-reduce-motion", "true");
    expect(mockRoot.setAttribute).toHaveBeenCalledWith("data-reading-mode", "sepia");
  });

  it("removes an obsolete dark-theme preference and keeps the document light", () => {
    store.kokunime_user_settings = JSON.stringify({ ...DEFAULT_SETTINGS, theme: "dark" });

    expect(getStoredSettings()).not.toHaveProperty("theme");
    applySettingsToDom(DEFAULT_SETTINGS);
    expect(mockRoot.removeAttribute).toHaveBeenCalledWith("data-theme");
  });

  it("calculates storage breakdown accurately", () => {
    store.kokunime_bookmarks = JSON.stringify([{ slug: "one-piece", title: "One Piece" }]);
    store.kokunime_history = JSON.stringify([{ slug: "bleach", title: "Bleach" }]);
    store.kokunime_recent_searches = JSON.stringify(["naruto", "jujutsu"]);

    const breakdown = calculateStorageBreakdown();
    expect(breakdown.bookmarksCount).toBe(1);
    expect(breakdown.historyCount).toBe(1);
    expect(breakdown.searchHistoryCount).toBe(2);
    expect(breakdown.totalBytes).toBeGreaterThan(0);
  });

  it("exports and imports all app data accurately", () => {
    store.kokunime_bookmarks = JSON.stringify([{ slug: "naruto" }]);
    const exportedJson = exportAllAppData();
    expect(exportedJson).toContain("Kokunime");
    expect(exportedJson).toContain("naruto");

    store = {};
    const success = importAllAppData(exportedJson);
    expect(success).toBe(true);
    expect(store.kokunime_bookmarks).toContain("naruto");
  });

  it("rejects malformed storage breakdown JSON without throwing", () => {
    store.kokunime_bookmarks = "{broken";
    const breakdown = calculateStorageBreakdown();
    expect(breakdown.bookmarksCount).toBe(0);
  });

  it("rejects a backup whose checksum no longer matches", () => {
    store.kokunime_bookmarks = JSON.stringify([{ slug: "naruto" }]);
    const tampered = JSON.parse(exportAllAppData());
    expect(tampered.checksum).toBeTruthy();
    tampered.bookmarks.push({ slug: "injected" });

    expect(importAllAppData(JSON.stringify(tampered))).toBe(false);
    expect(store.kokunime_bookmarks).not.toContain("injected");
  });

  it("merges a backup without dropping existing items", () => {
    store.kokunime_bookmarks = JSON.stringify([{ slug: "naruto", title: "Naruto" }]);
    const incoming = {
      app: "Kokunime",
      version: "2.0.0",
      bookmarks: [
        { slug: "bleach", title: "Bleach" },
        { slug: "naruto", title: "Naruto (baru)" },
      ],
    };

    expect(importAllAppData(JSON.stringify(incoming), "merge")).toBe(true);
    const list = JSON.parse(store.kokunime_bookmarks) as { slug: string; title: string }[];
    expect(list.map((item) => item.slug).sort()).toEqual(["bleach", "naruto"]);
    expect(list.find((item) => item.slug === "naruto")?.title).toBe("Naruto (baru)");
  });

  it("round-trips a checksummed export", () => {
    store.kokunime_bookmarks = JSON.stringify([{ slug: "naruto", title: "Naruto" }]);
    const exported = exportAllAppData();
    store.kokunime_bookmarks = JSON.stringify([]);

    expect(importAllAppData(exported)).toBe(true);
    expect(JSON.parse(store.kokunime_bookmarks)).toEqual([{ slug: "naruto", title: "Naruto" }]);
  });

  it("merges only validated settings from untrusted input", () => {
    const applied = mergeSettings({
      theme: "dark",
      accent: "violet",
      weeklyGoal: 250,
      nightShift: "yes",
      font: "comic-sans",
      bogus: true,
    });
    expect(applied).toBe(true);
    const stored = getStoredSettings();
    expect(stored.accent).toBe("violet");
    expect(stored).not.toHaveProperty("theme");
    expect(stored.weeklyGoal).toBe(99);
    expect(stored.nightShift).toBe(false);
    expect(stored.font).toBe(DEFAULT_SETTINGS.font);
  });

  it("rejects non-object sync payloads", () => {
    expect(mergeSettings(null)).toBe(false);
    expect(mergeSettings("accent")).toBe(false);
  });
});
