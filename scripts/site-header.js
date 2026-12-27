// Render the same navigation in the HTML of every page, including new columns.
const styles = '<link rel="stylesheet" href="/assets/site-header.css">';
const header = `<header class="pb-header">
  <nav aria-label="Main">
    <a class="pb-brand" href="/"><img src="/assets/pitblend-icon.png" width="42" height="42" alt="">PitBlend</a>
    <a class="pb-calculator" href="/guides/bbq-rub-calculator/">BBQ Rub Calculator</a>
    <div class="pb-links">
      <a class="pb-recipes" href="/recipes/">Recipes</a>
      <a href="/ingredients/">Ingredients</a>
      <a href="/guides/">Guides</a>
      <a href="/weekly-smoke/">The Weekly Smoke</a>
      <a href="/products/">Gear Picks</a>
    </div>
    <a class="pb-build" href="/#builder">Build a rub <span aria-hidden="true">→</span></a>
  </nav>
</header>`;

module.exports = { header, styles };
