import { expect, test } from "bun:test";
import { addResourcePackLanguages, hasExistingModTranslation, shouldTranslateMod } from "../mod-language";
import { usesModelSamplingDefaults } from "../../constants/defaults";
import type { TranslationTarget } from "../../types/minecraft";

const mod = (namespace: string, extra: Partial<TranslationTarget> = {}): TranslationTarget => ({
  type: "mod", id: namespace, name: namespace, path: `${namespace}.jar`, selected: true,
  availableLanguagesByNamespaceAndFormat: { [namespace]: { json: ["en_us"] } },
  resourcePackLanguagesByNamespaceAndFormat: {}, ...extra
});

test("a finished translation marks only its own mod, so the same mod is not translated twice", () => {
  const before = [mod("first", { forceTranslationLanguage: "ja_jp" }), mod("second")];
  const [first, second] = addResourcePackLanguages(before, [{ resourceNamespace: "first", fileExtension: "json" }], "ja_JP");
  expect(hasExistingModTranslation(first, "ja_jp")).toBe(true);
  expect(shouldTranslateMod(first, "ja_jp")).toBe(false);
  expect(hasExistingModTranslation(first, "ko_kr")).toBe(false);
  // The resource pack index is shared by all mods: another mod's translation must not count.
  expect(hasExistingModTranslation(second, "ja_jp")).toBe(false);
  expect(shouldTranslateMod(second, "ja_jp")).toBe(true);
  expect(before[0].resourcePackLanguagesByNamespaceAndFormat).toEqual({});
});

test("asking for a new translation does not hide that one exists", () => {
  const target = mod("first", {
    forceTranslationLanguage: "ja_jp",
    resourcePackLanguagesByNamespaceAndFormat: { first: { json: ["ja_jp"] } }
  });
  expect(hasExistingModTranslation(target, "ja_jp")).toBe(true);
  expect(shouldTranslateMod(target, "ja_jp")).toBe(true);
});

test("Gemini Helium uses the model's own sampling defaults", () => {
  expect(usesModelSamplingDefaults("gemini", "gemini-helium")).toBe(true);
});
