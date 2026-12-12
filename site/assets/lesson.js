
'use strict';
if (document.getElementById('slider-demo')) {
const names=(document.documentElement.dataset.attnNames||'泰迪熊|可爱|阅读').split('|');
const keys=[[1,0],[0,1],[1,1]];
const values=[[1,0],[0,2],[1,1]];
function calculateAttention(q){
  const dots=keys.map(k=>q[0]*k[0]+q[1]*k[1]);
  const scores=dots.map(x=>x/Math.sqrt(2));
  const exps=scores.map(Math.exp);
  const sum=exps.reduce((a,b)=>a+b,0);
  const weights=exps.map(x=>x/sum);
  const result=[0,1].map(d=>weights.reduce((acc,w,i)=>acc+w*values[i][d],0));
  return {dots,scores,exps,sum,weights,result};
}
function renderAttention(){
  const q=[Number(document.getElementById('q1').value),Number(document.getElementById('q2').value)];
  document.getElementById('q1-value').textContent=q[0].toFixed(1);
  document.getElementById('q2-value').textContent=q[1].toFixed(1);
  const {dots,scores,exps,sum,weights,result}=calculateAttention(q);
  const total=sum.toFixed(4);
  document.getElementById('attention-exp-total').textContent=total;
  document.getElementById('attention-table').innerHTML=names.map((name,index)=>{
    const score=scores[index].toFixed(4);
    const exponential=exps[index].toFixed(4);
    const calculation=scores[index]===0?'exp(0) = 1':`exp(${score}) ≈ ${exponential}`;
    return `<tr><th scope="row">${name}</th><td>[${keys[index]}]</td><td>[${values[index]}]</td><td>${dots[index].toFixed(3)}</td><td>${score}</td><td>${calculation}</td><td>${exponential} ÷ ${total}</td><td>${(weights[index]*100).toFixed(2)}%</td></tr>`;
  }).join('');
  document.getElementById('attention-bars').innerHTML=names.map((n,i)=>`<div class="barrow"><span>${n}</span><div class="track"><div class="fill" style="width:${weights[i]*100}%"></div></div><span>${(weights[i]*100).toFixed(1)}%</span></div>`).join('');
  const out=document.getElementById('attention-result');
  out.textContent=weights.map((w,i)=>`${w.toFixed(3)} × [${values[i]}]`).join(' +\n')+`\n≈ [${result.map(x=>x.toFixed(3)).join(', ')}]`;
  out.style.whiteSpace='pre-wrap';
}
const sliderDemo=document.getElementById('slider-demo');
sliderDemo.hidden=false;
['q1','q2'].forEach(id=>document.getElementById(id).addEventListener('input',renderAttention));
document.getElementById('reset').addEventListener('click',()=>{
  document.getElementById('q1').value='1';
  document.getElementById('q2').value='0';
  renderAttention();
});
renderAttention();

}
