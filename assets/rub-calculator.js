(() => {
  const byId = id => document.getElementById(id);
  const blends = JSON.parse(byId('formulas').textContent);
  const select = byId('blend');
  const batch = byId('grams');
  const meat = byId('meat');
  const rate = byId('rate');
  const batchUnit = byId('batch-unit');
  const meatUnit = byId('meat-unit');
  const launch = document.querySelector('.planner .cta');
  const tbody = document.querySelector('.weights tbody');
  const ounce = 28.349523125;
  const poundKg = 0.45359237;
  const round = n => Number(n.toFixed(3));
  const display = n => n < 0.001 ? '<0.001' : String(round(n));
  const initial = new URLSearchParams(location.hash.slice(1));
  const requested = blends.find(b => b.id === initial.get('recipe'));
  const grams = Number(initial.get('grams'));
  if (requested) {
    select.value = requested.id;
    if (grams >= 1 && grams <= 100000) batch.value = String(grams);
  }

  // Keep full precision for conversions until the cook edits the rounded input.
  const converted = new Map();
  const value = field => converted.get(field) ?? field.valueAsNumber;
  function render() {
    const blend = blends.find(b => b.id === select.value);
    const byMeat = document.querySelector('input[name="mode"]:checked').value === 'meat';
    byId('batch-panel').hidden = byMeat;
    byId('meat-panel').hidden = !byMeat;
    byId('rate-label').textContent = meatUnit.value === 'kg' ? 'Rub per kilogram (g)' : 'Rub per pound (g)';
    const amount = byMeat ? value(meat) * value(rate) :
      value(batch) * (batchUnit.value === 'oz' ? ounce : 1);
    const total = round(amount);
    const positive = byMeat ? meat.valueAsNumber > 0 && rate.valueAsNumber > 0 : batch.valueAsNumber > 0;
    const valid = positive && amount >= 1 - 1e-10 && amount <= 100000 + 1e-10;
    byId('chosen').textContent = blend.name;
    const photo = '/assets/recipes/' + blend.slug + '.jpg';
    if (byId('dish').getAttribute('src') !== photo) byId('dish').src = photo;
    byId('method').href = '/recipes/' + blend.slug + '/';
    byId('result').textContent = valid ? `${total} g batch` : 'Use positive weights for a batch of 1 to 100,000 g.';
    byId('result').classList.toggle('invalid', !valid);
    byId('equivalent').textContent = valid ? `${display(total / ounce)} oz by weight` : '';
    tbody.replaceChildren();
    for (const row of blend.rows) {
      const tr = tbody.insertRow();
      const link = document.createElement('a');
      link.href = '/ingredients/' + row.slug + '/';
      link.textContent = row.name;
      tr.insertCell().append(link);
      tr.insertCell().textContent = row.pct + '%';
      const weight = total * row.pct / 100;
      const cell = tr.insertCell();
      cell.dataset.pct = row.pct;
      cell.textContent = valid ? display(weight) : '—';
      tr.insertCell().textContent = valid ? display(weight / ounce) : '—';
    }
    launch.hidden = !valid;
    if (valid) {
      launch.dataset.recipe = blend.id;
      launch.href = `/?recipe=${blend.id}&grams=${total}#builder`;
      launch.textContent = `Customize ${total} g in PitBlend →`;
    } else {
      launch.removeAttribute('href');
    }
  }

  function convert(field, factor) {
    if (!(value(field) > 0)) return;
    const amount = value(field) * factor;
    if (!Number.isFinite(amount)) return;
    converted.set(field, amount);
    field.value = String(round(amount) || amount);
  }
  batchUnit.addEventListener('change', () => {
    convert(batch, batchUnit.value === 'oz' ? 1 / ounce : ounce);
    render();
  });
  meatUnit.addEventListener('change', () => {
    const factor = meatUnit.value === 'kg' ? poundKg : 1 / poundKg;
    convert(meat, factor);
    convert(rate, 1 / factor);
    render();
  });
  for (const el of [batch, meat, rate]) el.addEventListener('input', () => {
    converted.delete(el);
    render();
  });
  for (const el of document.querySelectorAll('#blend, input[name="mode"]')) el.addEventListener('change', render);
  byId('controls').hidden = false;
  render();
})();
