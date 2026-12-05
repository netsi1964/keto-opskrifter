(() => {
  "use strict";

  const fractions = { "⅛": 1 / 8, "¼": 1 / 4, "⅓": 1 / 3, "⅜": 3 / 8, "½": 1 / 2, "⅝": 5 / 8, "⅔": 2 / 3, "¾": 3 / 4, "⅞": 7 / 8 };
  const decimal = new Intl.NumberFormat("da-DK", { maximumFractionDigits: 3 });

  function parseAmount(text) {
    const value = text.trim();
    const last = value.slice(-1);
    if (Object.hasOwn(fractions, last) && /^\d*$/.test(value.slice(0, -1))) {
      return Number(value.slice(0, -1)) + fractions[last];
    }
    const ratio = value.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (ratio) return Number(ratio[2]) ? Number(ratio[1]) / Number(ratio[2]) : NaN;
    if (/^\d+(?:[,.]\d+)?$/.test(value)) return Number(value.replace(",", "."));
    return NaN;
  }

  function scaleAmount(original, factor) {
    if (factor === 1) return original;
    const values = original.split(/[-–—]/).map(parseAmount);
    if (values.some(value => !Number.isFinite(value))) return original;
    return values.map(value => {
      const scaled = value * factor;
      const whole = Math.floor(scaled + 1e-10);
      const part = Object.entries(fractions).find(([, fraction]) => Math.abs(scaled - whole - fraction) < 1e-9);
      return part ? (whole || "") + part[0] : decimal.format(scaled);
    }).join("–");
  }

  const nutritionNumber = new Intl.NumberFormat("da-DK", { maximumFractionDigits: 1 });

  function scaleNutrition(original, base, factor) {
    return factor === 1 || !Number.isFinite(base) ? original : nutritionNumber.format(base * factor);
  }

  function setup(control) {
    const original = Number(control.dataset.originalServings);
    const input = control.querySelector("input");
    const start = Number(input.min);
    const end = Number(input.max);
    if (!Number.isInteger(original) || original < start || original > end) return;
    const recipe = control.closest(".recipe-body");
    const quantities = Array.from(recipe.querySelectorAll("[data-recipe-amount]"), el => [el, el.textContent]);
    if (!quantities.length) return;
    const totals = Array.from(recipe.querySelectorAll("[data-nutrition-total]"), el =>
      [el, el.textContent, Number(el.dataset.nutritionTotal)]);
    const yields = Array.from(recipe.querySelectorAll("[data-recipe-yield]"), el =>
      [el, ...el.dataset.recipeYield.split("|")]);
    const steps = [...control.querySelectorAll("[data-portion-step]")];
    const reset = control.querySelector("[data-portion-reset]");
    const note = control.querySelector("[data-portion-note]");
    const status = control.querySelector("[data-portion-status]");
    let current = original;

    function update(value, announce = true) {
      current = value;
      input.value = String(value);
      steps[0].disabled = value <= start;
      steps[1].disabled = value >= end;
      const factor = value / original;
      quantities.forEach(([el, raw]) => { el.textContent = scaleAmount(raw, factor); });
      totals.forEach(([el, raw, base]) => { el.textContent = scaleNutrition(raw, base, factor); });
      yields.forEach(([el, singular, plural]) => {
        el.textContent = value + " " + (value === 1 ? singular : plural);
      });
      note.hidden = value === original;
      if (announce) status.textContent = "Mængder opdateret. Antal: " + value + ".";
    }

    steps.forEach(button => button.addEventListener("click", () => update(current + Number(button.dataset.portionStep))));
    reset.addEventListener("click", () => update(original));
    input.addEventListener("input", () => {
      if (input.value && input.validity.valid) update(input.valueAsNumber);
    });
    input.addEventListener("change", () => {
      const next = input.valueAsNumber;
      const normalized = Number.isFinite(next) ? Math.min(end, Math.max(start, Math.round(next))) : current;
      if (normalized !== current) update(normalized);
      else input.value = String(current);
    });
    update(original, false);
    control.hidden = false;
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { scaleAmount, scaleNutrition, setup };
  if (typeof document !== "undefined") document.querySelectorAll("[data-portion-control]").forEach(setup);
})();
