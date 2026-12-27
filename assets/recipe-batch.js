// The static recipe and both builder links start at 100 g without JavaScript.
const sizes = document.querySelector(".sizes");
sizes.addEventListener("click", event => {
  const selected = event.target.closest("button[data-grams]");
  if (!selected) return;
  const grams = Number(selected.dataset.grams);
  for (const button of sizes.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button === selected));
  }
  for (const cell of document.querySelectorAll("[data-pct]")) {
    cell.textContent = Number((grams * Number(cell.dataset.pct) / 100).toFixed(2)) + " g";
  }
  for (const label of document.querySelectorAll("[data-yield]")) label.textContent = grams + " g";
  for (const link of document.querySelectorAll("a[data-recipe]")) {
    const url = new URL(link.href);
    url.searchParams.set("grams", grams);
    link.href = url.href;
  }
});
sizes.hidden = false;
