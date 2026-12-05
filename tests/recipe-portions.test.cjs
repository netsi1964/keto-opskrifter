const assert = require("node:assert/strict");
const { readFileSync, readdirSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { scaleAmount } = require("../assets/js/recipe-portions");

test("scales Danish decimals, fractions and ranges from their original amounts", () => {
  for (const [amount, multiplier, expected] of [
    ["200", 2, "400"], ["2", 0.5, "1"],
    ["1,25", 0.5, "⅝"], ["1/2", 4, "2"], ["1½", 0.5, "¾"],
    ["1¼", 2, "2½"], ["30–40", 2, "60–80"], ["1-2", 0.5, "½–1"],
    ["400", 2 / 3, "266⅔"], ["30–40", 1, "30–40"],
    ["1", 1 / 7, "0,143"], ["1/0", 2, "1/0"], ["efter behov", 2, "efter behov"],
  ]) assert.equal(scaleAmount(amount, multiplier), expected);
});

const recipesDir = path.resolve(__dirname, "../_opskrifter");
for (const name of readdirSync(recipesDir).filter(name => name.endsWith(".md"))) {
  test(name + " has an original yield and ingredient-only quantities", () => {
    const source = readFileSync(path.join(recipesDir, name), "utf8");
    const [, metadata] = source.match(/^---\n([\s\S]+?)\n---\n/);
    const [, servings] = metadata.match(/^servings: ([1-9]\d?)$/m);
    assert.ok(Number(servings) > 0);
    const pickers = [...source.matchAll(/\{% include portion-picker\.html %\}/g)];
    assert.equal(pickers.length, 1);
    const start = pickers[0].index;
    const nextHeading = source.slice(start).search(/\n## /);
    const amounts = [...source.matchAll(/<span data-recipe-amount>([^<]+)<\/span>/g)];
    assert.ok(amounts.length > 3);
    for (const match of amounts) {
      assert.ok(match.index > start && (nextHeading === -1 || match.index < start + nextHeading));
      assert.notEqual(scaleAmount(match[1], 2), match[1]);
    }
  });
}
