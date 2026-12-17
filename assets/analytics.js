// Use one tag on every page. Keep local previews and tests out of production reports.
(() => {
  const id = "G-DT2ZSV299F";
  if (!["pitblend.com", "www.pitblend.com"].includes(location.hostname)) return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag("js", new Date());
  window.gtag("config", id);
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
  document.head.appendChild(script);

  // Delegate so dynamically rendered recipe links are included. Never send
  // user-entered blend names, notes or local recipe IDs.
  function trackLink(event) {
    if (event.type === "auxclick" && event.button !== 1) return;
    const link = event.target.closest("a[href]");
    if (!link) return;
    if (link.relList.contains("sponsored")) {
      window.gtag("event", "affiliate_click", {
        item_id: link.dataset.item,
        placement: link.dataset.placement,
        link_domain: link.hostname
      });
    } else if (link.dataset.recipe) {
      window.gtag("event", "recipe_click", {
        recipe_id: link.dataset.recipe,
        placement: link.dataset.placement
      });
    }
  }
  document.addEventListener("click", trackLink);
  document.addEventListener("auxclick", trackLink);
})();
