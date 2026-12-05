const assert = require("node:assert/strict");
const { readFileSync, readdirSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { scaleAmount, scaleNutrition } = require("../assets/js/recipe-portions");

test("scales Danish decimals, fractions and ranges from their original amounts", () => {
  for (const [amount, multiplier, expected] of [
    ["200", 2, "400"], ["2", 0.5, "1"],
    ["1,25", 0.5, "⅝"], ["1/2", 4, "2"], ["1½", 0.5, "¾"],
    ["1¼", 2, "2½"], ["30–40", 2, "60–80"], ["1-2", 0.5, "½–1"],
    ["400", 2 / 3, "266⅔"], ["30–40", 1, "30–40"],
    ["1", 1 / 7, "0,143"], ["1/0", 2, "1/0"], ["efter behov", 2, "efter behov"],
  ]) assert.equal(scaleAmount(amount, multiplier), expected);
});

test("scales total nutrition without treating Danish thousands as a decimal", () => {
  assert.equal(scaleNutrition("1.300", 1300, 2), "2.600");
  assert.equal(scaleNutrition("110", 110, 1 / 3), "36,7");
  assert.equal(scaleNutrition("1.300", 1300, 1), "1.300");
});

const recipesDir = path.resolve(__dirname, "../_opskrifter");
for (const name of readdirSync(recipesDir).filter(name => name.endsWith(".md"))) {
  test(name + " shares every quantity between the ingredient list and method", () => {
    const source = readFileSync(path.join(recipesDir, name), "utf8");
    const [, metadata] = source.match(/^---\n([\s\S]+?)\n---\n/);
    const [, servings] = metadata.match(/^servings: ([1-9]\d?)$/m);
    assert.ok(Number(servings) > 0);
    const amounts = Object.fromEntries([...metadata.matchAll(/^  ([\p{L}0-9-]+): "([^"]+)"$/gmu)].map(([, key, amount]) => [key, amount]));
    const pickers = [...source.matchAll(/\{% include portion-picker\.html %\}/g)];
    assert.equal(pickers.length, 1);
    const methodAt = source.indexOf('<h2 id="fremgangsmaade">');
    assert.ok(methodAt > pickers[0].index);
    const refs = section => [...section.matchAll(/\{% include recipe-amount\.html key="([^"]+)" %\}/g)].map(([, key]) => key);
    assert.ok(Object.keys(amounts).length > 3);
    const ingredients = refs(source.slice(pickers[0].index, methodAt));
    assert.deepEqual(ingredients.sort(), Object.keys(amounts).sort());
    assert.deepEqual([...new Set(refs(source.slice(methodAt)))].sort(), ingredients);
    for (const raw of Object.values(amounts)) assert.notEqual(scaleAmount(raw, 2), raw);
  });
}

const expectedTotals = {
  "keto-risalamande.md": 5,
  "laekker-keto-rugbroed.md": 5,
  "keto-franskbroed.md": 3,
  "keto-crumble-pie.md": 3,
  "keto-frøboller-solsikke-solsikke-kerner.md": 3,
};

test("only total nutrition quantities are marked on the five recipes with totals", () => {
  for (const name of readdirSync(recipesDir).filter(name => name.endsWith(".md"))) {
    const source = readFileSync(path.join(recipesDir, name), "utf8");
    const matches = [...source.matchAll(/data-nutrition-total="(\d+)">([\d.]+)<\/span> (g|kcal)/g)];
    assert.equal(matches.length, expectedTotals[name] ?? 0, name);
    assert.equal((source.match(/data-recipe-yield=/g) || []).length, Number(name in expectedTotals), name);
    for (const [, base, display] of matches) assert.equal(base, display.replaceAll(".", ""), name);
  }
});
