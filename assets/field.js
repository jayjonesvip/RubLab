const inputs = document.querySelectorAll("input[type=number]");
function recalculate(){
  const [first,second] = Array.from(inputs,input=>input.valueAsNumber);
  const grams = inputs.length===2 ? first*second : first;
  const valid = [...inputs].every(input=>input.valueAsNumber>=0.01) && grams>=0.01 && grams<=100000;
  document.querySelector("#result").textContent = valid ? +grams.toFixed(3)+" g batch" : "Enter positive amounts for a batch of 0.01 to 100,000 g.";
  for(const cell of document.querySelectorAll("[data-pct]")){
    const amount = grams*Number(cell.dataset.pct)/100;
    cell.textContent = valid ? (+amount.toFixed(3)||"<0.001") : "—";
  }
  const link=document.querySelector(".cta");
  const size=valid && grams>=1?+grams.toFixed(3):50;
  link.href="/?recipe="+link.dataset.recipe+"&grams="+size+"#builder";
  link.textContent="Customize "+size+" g in the builder →";
}
for(const input of inputs) input.addEventListener("input",recalculate);
