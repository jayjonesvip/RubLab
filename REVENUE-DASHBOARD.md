# Weekly measurement sheet

Use one timezone and record the release date. In Search Console group by query and landing URL. In GA4 Explorations filter sessions to Organic Search for the search funnel and keep a second all-channel view. Break down by landing page and device. Use same-session segments for each stage. A reader may go straight to an ingredient link.

| Week | Impressions | Search clicks | Sessions | Builder completions | Lists opened | Sessions with affiliate click | Amazon clicks | Eligible orders | Net fees USD |
|---|---|---|---|---|---|---|---|---|---|
| Baseline | | | | | | | | | |

Register event-scoped placement, item_id, product_category, recipe_id and concept if needed. Use DebugView after an authorized deployment. Check event totals against the following definitions.

- recipe_click records a preset link. builder_completed records a 100% mix on a qualifying action such as saving, sharing, printing, opening the list or finishing the guided flow. Repeated identical consecutive completions are suppressed.
- shop_recipe_click counts panel opens. shopping_list_created counts the first open per page load. shopping_list_click is the older navigation event.
- affiliate_click counts outbound actions. ingredient_purchase_click and equipment_purchase_click split the same actions. Never sum these with the parent. Placement product includes jar recommendations. Exclude automatic GA outbound clicks when counting.
- recipe_saved follows successful storage. recipe_printed and the legacy recipe_print both describe a dialog request. Browser print completion is unknown.
- custom_blend_interest records a positive vote once per device storage key where available. Use recipe page visitors as a rough denominator until visibility is measured. Shared devices and cleared storage affect counts.
- newsletter_signup is dormant. Wire pitblend:subscription-confirmed only to a verified provider confirmation after consent. Downloads and visits are excluded.

Compute shopping reach as unique sessions with affiliate_click divided by sessions. Compare Associates clicks, eligible shipped orders and net fees by tracking ID. Divide net fees by Amazon clicks for earnings per click. Report missing or zero denominators as unavailable. Returns, reporting delays, consent and blockers can create differences. Without separate approved tracking IDs, do not allocate account revenue to particular URLs. No [GA4 purchase event](https://support.google.com/analytics/answer/9267735) is emitted.
