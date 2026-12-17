const card = document.querySelector(".guide-recipe");
if (card) {
  card.querySelector(".portions").hidden = false;
  const buttons = card.querySelectorAll("[data-grams]");
  const recipe = card.querySelector("a[data-recipe]").dataset.recipe;
  buttons.forEach(button => button.addEventListener("click", () => {
    if (button.getAttribute("aria-pressed") === "true") return;
    const grams = Number(button.dataset.grams);
    buttons.forEach(option => option.setAttribute("aria-pressed", String(button === option)));
    card.querySelectorAll("[data-percent]").forEach(amount => {
      amount.textContent = (grams * Number(amount.dataset.percent) / 100) + " g";
    });
    document.querySelectorAll("a[data-recipe]").forEach(link => {
      if (link.dataset.recipe !== recipe) return;
      const url = new URL(link.href);
      url.searchParams.set("grams", grams);
      link.href = url.href;
    });
    window.gtag?.("event", "batch_select", {recipe_id: recipe, batch_grams: grams});
  }));
}
