// Use one tag on every page. Keep local previews and tests out of production reports.
(() => {
  // Enable only after approval of the hosted consent form and its privacy terms.
  const signupUrl = "";
  function offerSignup(){
    const panel = document.querySelector("#newsletter");
    if(!panel || !signupUrl.startsWith("https://")) return;
    const link = document.createElement("a");
    link.href = signupUrl;
    link.textContent = "Sign up for Thursday emails";
    panel.querySelector("p").replaceChildren(link);
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",offerSignup);
  else offerSignup();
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
      const gear = link.dataset.placement === "product";
      const info = {
        product_category: gear ? "equipment" : "ingredient",
        page_path: location.pathname,
        item_id: link.dataset.item,
        placement: link.dataset.placement,
        link_domain: link.hostname
      };
      window.gtag("event", "affiliate_click", info);
      // These describe outbound intent only. No transaction or value is sent.
      window.gtag("event", gear ? "equipment_purchase_click" : "ingredient_purchase_click", info);
    } else if (link.dataset.recipe) {
      window.gtag("event", "recipe_click", {
        recipe_id: link.dataset.recipe,
        placement: link.dataset.placement
      });
    }
  }
  // Reserved for a future consented provider's successful confirmation callback.
  window.addEventListener("pitblend:subscription-confirmed", () => {
    window.gtag("event", "newsletter_signup", {placement:"weekly_smoke"});
  }, {once:true});
  document.addEventListener("click", trackLink);
  document.addEventListener("auxclick", trackLink);
})();
