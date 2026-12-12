import { test, expect } from '@playwright/test';
import fs from 'node:fs';
const manifest=JSON.parse(fs.readFileSync(new URL('../dist/site-manifest.json',import.meta.url),'utf8'));
for(const javaScriptEnabled of [true,false]) for(const width of [1440,390]) {
 test(`site works at ${width}px with scripts ${javaScriptEnabled?'enabled':'disabled'}`,async({browser})=>{
  const context=await browser.newContext({javaScriptEnabled,viewport:{width,height:1000}});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  for(const url of ['index.html','courses.html','library.html','map.html','labs.html',...manifest.articles.map(a=>a.url)]) {
   await page.goto(`http://127.0.0.1:18766/${url}`);
   await expect(page.locator('nav.topnav')).toBeVisible();
   await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveCount(1);
   await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
   await expect(page.locator('main h1')).toHaveCount(1);
   const sizes=await page.evaluate(()=>({full:document.documentElement.scrollWidth,view:innerWidth}));
   expect(sizes.full,`${url}: document overflow`).toBeLessThanOrEqual(sizes.view+1);
  }
  await page.goto('http://127.0.0.1:18766/topics/cme295/basics.html');
  await expect(page.locator('.panel-upd-before')).toBeVisible();
  await page.locator('label[for=upd-single]').click();
  await expect(page.locator('.panel-upd-single')).toBeVisible();
  await expect(page.locator('.panel-upd-single')).toContainText('39.1%');
  await expect(page.locator('.panel-upd-before')).toBeHidden();
  await page.locator('label[for=upd-after]').click();
  await expect(page.locator('.panel-upd-after')).toBeVisible();
  await expect(page.locator('.panel-upd-single')).toBeHidden();
  await expect(page.locator('.panel-upd-before')).toBeHidden();
  await page.goto('http://127.0.0.1:18766/topics/cme295/mask.html');
  await expect(page.locator('#mask-2')).toBeChecked();
  const maskTargets=['喜欢','熊','。','[EOS]'];
  for(const [index,target] of maskTargets.entries()){
   const position=index+1;
   await page.locator(`label[for=mask-${position}]`).click();
   const row=page.locator('#mask .mask tbody tr').nth(index);
   await expect(row).toHaveCSS('outline-style','solid');
   await expect(row.locator('td')).toHaveText([...maskTargets.map((_,column)=>column<=index?'可读':'遮住'),target]);
   await expect(page.locator('#mask .mask-desc:visible')).toHaveCount(1);
   await expect(page.locator(`#mask .desc-${position}`)).toBeVisible();
  }
  await page.goto('http://127.0.0.1:18766/topics/cme295/attention.html');
  await page.locator('label[for=qpreset-2]').click();
  await expect(page.locator('.panel-p2')).toBeVisible();
  await expect(page.locator('.panel-p2')).toContainText('0.955, 0.277');
  const weightTable=page.locator('.panel-p2 .attn-weights');
  const positions=await weightTable.locator('tbody th').evaluateAll(cells=>cells.map(cell=>{
   const {left,top}=cell.getBoundingClientRect();
   return {left,top};
  }));
  expect(new Set(positions.map(position=>position.left)).size).toBe(width===390?3:1);
  expect(new Set(positions.map(position=>position.top)).size).toBe(width===390?1:3);
  expect(await weightTable.evaluate(table=>table.parentElement.scrollWidth<=table.parentElement.clientWidth)).toBe(true);
  if(javaScriptEnabled) {
   await expect(page.locator('#slider-demo')).toBeVisible();
   await page.locator('#q1').fill('0');
   await page.locator('#q2').fill('0');
   await expect(page.locator('#attention-result')).toContainText('0.667, 1.000');
  }else await expect(page.locator('#slider-demo')).toBeHidden();
  await page.goto('http://127.0.0.1:18766/topics/cme295/tokens.html');
  await page.locator('label[for=bpe-4]').click();
  await expect(page.locator('.panel-bpe4')).toBeVisible();
  await page.goto('http://127.0.0.1:18766/topics/cme295/architecture.html');
  await page.locator('label[for=gen-3]').click();
  await expect(page.locator('.panel-gen3')).toBeVisible();
  await page.goto('http://127.0.0.1:18766/collections/cme295.html');
  await expect(page.locator('#lecture-1 .reading-row')).toHaveCount(13);
  await expect(page.locator('#lecture-2 .reading-row')).toHaveCount(10);
  await expect(page.locator('#lecture-3 .reading-row')).toHaveCount(12);
  await expect(page.locator('#lecture-4 .reading-row')).toHaveCount(11);
  await expect(page.locator('#lecture-5 .reading-row')).toHaveCount(12);
  await expect(page.locator('#lecture-6 .reading-row')).toHaveCount(13);
  for(const [slug,name,presets] of [
   ['l6-metrics','retrieval-metrics',['0.53072','0.76536','1.00000']],
   ['l6-tools','tool-gate',['允许进入执行','暂停等待确认','允许进入执行','参数缺失或越界','权限不允许']],
   ['l6-caching','prefix',['0个块','1个块','0个块']],
   ['l6-harness','agent-loop',['传感器读到65°F','只有计划','不能说实际室温已经70°F']],
   ['l6-memory','compaction',['不要购买，只比较','未发生交易']]
  ]) {
   await page.goto(`http://127.0.0.1:18766/topics/cme295/${slug}.html`);
   await expect(page.locator('.article-heading .eyebrow')).toContainText('Lecture 6');
   for(const [i,text] of presets.entries()) {
    await page.locator(`label[for=${name}-${i}]`).click();
    await expect(page.locator(`.${name}-panel-${i}`)).toContainText(text);
    await expect(page.locator(`.${name}-panel-${i}`)).toBeVisible();
    await expect(page.locator('.l6-panel:visible')).toHaveCount(1);
   }
  }
  for(const [slug,name,presets] of [
   ['l5-flash','online',['6.0000','1001.3863']],
   ['l5-zero','zero',['16.0000','7.0000','5.5000','4.0000']],
   ['l5-latency-roofline','roofline',['10 TFLOP/s','ridge point','100 TFLOP/s']],
   ['l5-kv-paging','paging',['36','40','48']],
   ['l5-speculative','speculative',['0.4000','0.3900']]
  ]) {
   await page.goto(`http://127.0.0.1:18766/topics/cme295/${slug}.html`);
   await expect(page.locator('.article-heading .eyebrow')).toContainText('Lecture 5');
   for(const [i,text] of presets.entries()) {
    await page.locator(`label[for=${name}-${i}]`).click();
    await expect(page.locator(`.${name}-panel-${i}`)).toBeVisible();
    await expect(page.locator(`.${name}-panel-${i}`)).toContainText(text);
    await expect(page.locator('.l5-panel:visible')).toHaveCount(1);
   }
   if(width===390 && name==='speculative') {
    await expect(page.locator('.l5-scroll-hint')).toBeVisible();
    const scrolled=await page.locator('.l5-lab').evaluate(el=>{el.scrollLeft=el.scrollWidth;return el.scrollLeft;});
    expect(scrolled).toBeGreaterThan(0);
   }
  }
  await page.goto('http://127.0.0.1:18766/topics/cme295/l4-baselines.html');
  await expect(page.locator('.article-heading .eyebrow')).toContainText('Lecture 4');
  await page.locator('label[for=baseline-1]').click();
  await expect(page.locator('.baseline-panel-1')).toContainText('0.0000');
  await expect(page.locator('.baseline-panel-0')).toBeHidden();
  await page.locator('label[for=baseline-0]').click();
  await expect(page.locator('.baseline-panel-0')).toContainText('2525.0625');
  await page.goto('http://127.0.0.1:18766/topics/cme295/l4-ppo.html');
  await page.locator('label[for=ppo-clip-1]').click();
  await expect(page.locator('.ppo-clip-panel-1')).toContainText('-1.5000');
  await expect(page.locator('.ppo-clip-panel-0')).toBeHidden();
  await page.goto('http://127.0.0.1:18766/topics/cme295/l4-grpo-refinements.html');
  await page.locator('label[for=length-weight-1]').click();
  await expect(page.locator('.length-weight-panel-1')).toContainText('0.1250');
  await expect(page.locator('.length-weight-panel-0')).toBeHidden();
  await page.goto('http://127.0.0.1:18766/topics/cme295/l4-opd.html');
  for(const preset of [1,2,0]) {
   await page.locator(`label[for=kl-direction-${preset}]`).click();
   await expect(page.locator(`.kl-direction-panel-${preset}`)).toBeVisible();
  }
  await expect(page.locator('.kl-direction-panel-0')).toContainText('0.0000');
  for(const prefix of ['en/','']){
   await page.goto(`http://127.0.0.1:18766/${prefix}topics/cme295/l3-pretraining.html`);
   const panel=page.locator('.l3-prefix:visible');
   const rows=page.locator('.l3-causal tbody tr');
   await expect(rows).toHaveCount(4);
   for(const [index,target] of ['A','teddy','bear','[EOS]'].entries()){
    const cells=rows.nth(index).locator('td');
    await expect(cells).toHaveText([...Array(index+1).fill('✓'),...Array(3-index).fill('×'),target]);
    await expect(cells).toHaveClass([...Array(index+1).fill('allowed'),...Array(3-index).fill('blocked'),'']);
    await page.locator(`label[for=prefix-step-${index}]`).click();
    await expect(panel.locator('.masked')).toHaveCount(3-index);
    await expect(panel.locator('strong').first()).toHaveText(target);
    await expect(panel.locator('strong').last()).toHaveText(['0.6931','1.3863','0.2231','0.6931'][index]);
   }
  }
  await page.locator('label[for=bpb-normalize-1]').click();
  await expect(page.locator('.bpb-normalize-panel-1')).toContainText('0.4322');
  await expect(page.locator('.bpb-normalize-panel-1')).toBeVisible();
  await expect(page.locator('.bpb-normalize-panel-0')).toBeHidden();
  await page.locator('label[for=bpb-normalize-2]').click();
  await expect(page.locator('.bpb-normalize-panel-2')).toContainText('0.5194');
  await expect(page.locator('.l3-figure-scroll')).toHaveCount(3);
  for(const prefix of ['en/','']){
   await page.goto(`http://127.0.0.1:18766/${prefix}topics/cme295/l3-data.html`);
   const contextPanel=page.locator('.l3-context:visible');
   for(const [index,size] of [3,6,9].entries()){
    await page.locator(`label[for=context-window-${index}]`).click();
    await expect(contextPanel.locator('.inside')).toHaveCount(size);
    if(size===9) await expect(contextPanel.locator('strong')).toContainText('Polar');
    else await expect(contextPanel).not.toContainText('Polar');
   }
  }
  await expect(page.locator('.l3-figure-scroll')).toHaveCount(3);
  await page.locator('label[for=mix-ratio-1]').click();
  await expect(page.locator('.mix-ratio-panel-1')).toContainText('46.2%');
  await expect(page.locator('.mix-ratio-panel-1')).toBeVisible();
  await expect(page.locator('.mix-ratio-panel-0')).toBeHidden();
  await page.locator('label[for=mix-ratio-2]').click();
  await expect(page.locator('.mix-ratio-panel-2')).toContainText('63.2%');
  for(const prefix of ['en/','']){
   await page.goto(`http://127.0.0.1:18766/${prefix}topics/cme295/l3-sft.html`);
   const boundary=page.locator('.l3-panel[class*="sft-boundary"]:visible');
   for(const [index,loss] of ['0.6020','0.3406','0.1643'].entries()){
    await page.locator(`label[for=sft-boundary-${index}]`).click();
    await expect(boundary.locator('.scored')).toHaveCount(4-index);
    await expect(boundary).toContainText(loss);
   }
  }
  await expect(page.locator('.article-heading .eyebrow')).toContainText('Lecture 3');
  await expect(page.locator('.l3-figure-scroll')).toHaveCount(3);
  await page.locator('label[for=prompt-share-2]').click();
  await expect(page.locator('.prompt-share-panel-2')).toContainText('3.6%');
  await expect(page.locator('.prompt-share-panel-2')).toBeVisible();
  await expect(page.locator('.prompt-share-panel-0')).toBeHidden();
  await page.locator('label[for=loss-mask-0]').click();
  await expect(page.locator('.loss-mask-panel-0')).toContainText('1.0533');
  await page.locator('label[for=loss-mask-1]').click();
  await expect(page.locator('.loss-mask-panel-1')).toContainText('0.3406');
  for(const prefix of ['','en/']){
   await page.goto(`http://127.0.0.1:18766/${prefix}topics/cme295/l3-lora.html`);
   for(const [index,count] of ['65,536','131,072','524,288'].entries()){
    await page.locator(`label[for=lora-rank-${index}]`).click();
    await expect(page.locator('.l3-rank:visible')).toContainText(count);
    await page.locator(`label[for=lora-vector-${index}]`).click();
    await expect(page.locator('.l3-vector:visible > div:last-child span')).toHaveText([
     ['2.2','1.4','0.6','0.9'],['1','1','0','1'],['0.8','1.6','-0.6','1.1']
    ][index]);
   }
   await page.goto(`http://127.0.0.1:18766/${prefix}topics/cme295/l3-preferences.html`);
   for(const [index,result] of ['chosen = A · rejected = C','chosen = C · rejected = A',prefix?'Review votes':'待复核'].entries()){
    await page.locator(`label[for=preference-votes-${index}]`).click();
    await expect(page.locator('.l3-votes:visible strong')).toContainText(result);
   }
   await page.goto(`http://127.0.0.1:18766/${prefix}topics/cme295/l3-dpo.html`);
   await expect(page.locator('.rlhf-map')).toHaveCount(2);
   for(const [index,value] of ['0.4055','0.6931','0.4557'].entries()){
    await page.locator(`label[for=dpo-ratio-${index}]`).click();
    await expect(page.locator('.l3-panel[class*="dpo-ratio"]:visible')).toContainText(value);
   }
  }
  await page.goto('http://127.0.0.1:18766/topics/cme295/l3-rlhf.html');
  await page.locator('label[for=preference-gap-2]').click();
  await expect(page.locator('.preference-gap-panel-2')).toContainText('0.8808');
  await expect(page.locator('.rlhf-map')).toHaveCount(3);
  for(const [index,value] of [[1,'0.7036'],[2,'0.4145'],[0,'0.8000']]){
   await page.locator(`label[for=kl-tradeoff-${index}]`).click();
   await expect(page.locator('.l3-panel[class*="kl-tradeoff"]:visible')).toContainText(value);
  }
  for(const prefix of ['en/','']){
   await page.goto(`http://127.0.0.1:18766/${prefix}topics/cme295/l3-reasoning.html`);
   for(const [index,value] of ['0.5774','1.0000','-0.5774'].entries()){
    await page.locator(`label[for=verifier-${index}]`).click();
    await expect(page.locator('.l3-panel[class*="verifier-panel"]:visible tbody tr:nth-child(2) td:last-child')).toHaveText(value);
   }
  }
  await page.locator('label[for=group-advantage-1]').click();
  await expect(page.locator('.group-advantage-panel-1')).toContainText('组内没有差异');
  await page.goto('http://127.0.0.1:18766/topics/cme295/l2-moe.html');
  await expect(page.locator('.article-heading .eyebrow')).toContainText('Lecture 2');
  await page.locator('label[for=route-1]').click();
  await expect(page.locator('.route-panel-1')).toBeVisible();
  await page.locator('label[for=route-2]').click();
  await expect(page.locator('.route-panel-2')).toContainText('1.3750, 1.2500');
  await page.goto('http://127.0.0.1:18766/topics/cme295/l2-attention-cache.html');
  await page.locator('label[for=window-3]').click();
  await expect(page.locator('.window-panel-3 .reachable')).toHaveCount(6);
  await page.goto('http://127.0.0.1:18766/topics/cme295/l2-decoding.html');
  await page.locator('label[for=temp-0]').click();
  await expect(page.locator('.temp-panel-0')).toBeVisible();
  await expect(page.locator('.temp-panel-0')).toContainText('86.50%');
  await page.goto('http://127.0.0.1:18766/labs.html');
  await page.locator('label[for=lab-c]').click();
  await expect(page.locator('.panel-c')).toBeVisible();
  await expect(page.locator('.panel-c')).toContainText('0.667, 1.000');
  if(javaScriptEnabled) {
   await page.goto('http://127.0.0.1:18766/courses.html');
   await page.getByRole('button',{name:'框架专题',exact:true}).click();
   await expect(page.locator('[data-category]:visible')).toHaveCount(3);
   await page.goto('http://127.0.0.1:18766/library.html');
   await page.locator('#knowledge-query').fill('LangGraph');
   await expect(page.locator('.article-card:visible')).toContainText(['Eino','LangChain','LangGraph']);
   await page.locator('#knowledge-query').fill('遗忘门');
   await expect.poll(()=>page.locator('.article-card:visible').count()).toBeGreaterThan(0);
   await page.locator('#knowledge-query').fill('does-not-exist-anywhere-1234');
   await expect(page.locator('[data-empty]')).toBeVisible();
   await page.goto('http://127.0.0.1:18766/index.html');
   const github=page.locator('a.icon-link');
   await expect(github).toBeVisible();
   await expect(github).toHaveAttribute('href','https://github.com/smileshy0104/ai-learning-notes');
   await expect(github).toHaveAttribute('target','_blank');
   await expect(github).toHaveAttribute('rel',/noopener/);
   await expect(github).toHaveAttribute('aria-label',/GitHub/);
   const themeToggle=page.locator('[data-theme-toggle]');
   await expect(themeToggle).toBeVisible();
   await themeToggle.click();
   await expect(page.locator('html')).toHaveAttribute('data-theme','light');
   await themeToggle.click();
   await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
   await expect(page.locator('body')).toHaveCSS('background-color','rgb(14, 19, 16)');
   const darkSizes=await page.evaluate(()=>({full:document.documentElement.scrollWidth,view:innerWidth}));
   expect(darkSizes.full,`${width}px dark: document overflow`).toBeLessThanOrEqual(darkSizes.view+1);
   await page.goto('http://127.0.0.1:18766/topics/cme295/attention.html');
   await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
   await expect(page.locator('body')).toHaveCSS('background-color','rgb(14, 19, 16)');
   await page.locator('label[for=qpreset-2]').click();
   await expect(page.locator('.panel-p2')).toBeVisible();
   await expect(page.locator('.panel-p2')).toContainText('0.955, 0.277');
   await page.locator('[data-theme-toggle]').click();
   await expect(page.locator('html')).not.toHaveAttribute('data-theme',/.*/);
  }else{
   await expect(page.locator('[data-theme-toggle]')).toBeHidden();
  }
  expect(errors).toEqual([]);
  await context.close();
 });
}

test('attention projections reproduce the map, presets and live slider outputs',async({page})=>{
 const inputs=[[1,0,0],[0,1,0],[1,1,1]];
 const project=matrix=>inputs.map(row=>matrix[0].map((_,column)=>
  row.reduce((sum,value,index)=>sum+value*matrix[index][column],0)));
 const queries=project([[1,0],[0,1],[1,1]]);
 const keys=project([[1,0],[0,1],[0,0]]);
 const values=project([[1,0],[0,2],[0,-1]]);
 const attention=query=>{
  const dots=keys.map(key=>key.reduce((sum,value,index)=>sum+value*query[index],0));
  const scaled=dots.map(dot=>dot/Math.sqrt(query.length));
  const exponentials=scaled.map(Math.exp);
  const total=exponentials.reduce((sum,value)=>sum+value,0);
  const weights=exponentials.map(value=>value/total);
  const output=values[0].map((_,column)=>weights.reduce((sum,weight,index)=>sum+weight*values[index][column],0));
  const percent=weights.map(weight=>`${(100*weight).toFixed(2)}%`);
  const steps=scaled.flatMap((score,index)=>[
   score.toFixed(4),
   score===0?'exp(0) = 1':`exp(${score.toFixed(4)}) ≈ ${exponentials[index].toFixed(4)}`,
   `${exponentials[index].toFixed(4)} ÷ ${total.toFixed(4)}`,
   percent[index],
  ]);
  return {percent,steps,total:total.toFixed(4),vector:`[${output.map(value=>value.toFixed(3)).join(', ')}]`};
 };
 for(const prefix of ['','en/']){
  await page.goto(`http://127.0.0.1:18766/${prefix}topics/cme295/attention.html`);
  for(const [index,query] of queries.entries()){
   const {percent,vector}=attention(query);
   await expect(page.locator('.attn-map tbody tr').nth(index).locator('td')).toHaveText(percent);
   await expect(page.locator('#attention')).toContainText(`z${'₁₂₃'[index]} ≈ ${vector}`);
  }
  const presets=[[1,0],[2,-2],[0,0],[2,2],[-2,2]];
  for(const [index,query] of presets.entries()){
   await page.locator(`label[for=qpreset-${index+1}]`).click();
   const {steps,total,vector}=attention(query);
   const panel=page.locator('#attention .panel:visible');
   await expect(panel.locator('.math')).toContainText(vector);
   await page.locator('#q1').fill(String(query[0]));
   await page.locator('#q2').fill(String(query[1]));
   for(const demo of [panel,page.locator('#slider-demo')]){
    await expect(demo.locator('tbody td:nth-last-child(-n+4)')).toHaveText(steps);
    await expect(demo.locator('tfoot b')).toHaveText(total);
   }
   await expect(page.locator('#attention-result')).toContainText(vector);
  }
  await page.locator('#reset').click();
  await expect(page.locator('#attention-result')).toContainText(attention(queries[0]).vector);
 }
});

test('causal mask tables show the softmax of each score treatment',async({page})=>{
 const scores=[0,1,3,0];
 const cases=[scores,...[0,-Infinity].map(fill=>scores.map((score,column)=>column<2?score:fill))];
 for(const prefix of ['','en/']){
  await page.goto(`http://127.0.0.1:18766/${prefix}topics/cme295/mask.html`);
  for(const [index,values] of cases.entries()){
   const exponentials=values.map(Math.exp);
   const sum=exponentials.reduce((total,value)=>total+value,0);
   const expected=exponentials.map(value=>value===0?'0%':`${(100*value/sum).toFixed(1)}%`);
   await expect(page.locator('.mask-comparison tbody tr').nth(index).locator('td')).toHaveText(expected);
  }
 }
});

test('system dark preference is readable without scripts',async({browser})=>{
 const context=await browser.newContext({javaScriptEnabled:false,colorScheme:'dark',viewport:{width:390,height:900}});
 const page=await context.newPage();
 await page.goto('http://127.0.0.1:18766/index.html');
 await expect(page.locator('[data-theme-toggle]')).toBeHidden();
 await expect(page.locator('a.icon-link')).toBeVisible();
 await expect(page.locator('body')).toHaveCSS('background-color','rgb(14, 19, 16)');
 await expect(page.locator('.article-card').first()).toHaveCSS('background-color','rgb(22, 29, 24)');
 await expect(page.locator('nav.topnav')).toBeVisible();
 await page.goto('http://127.0.0.1:18766/topics/cme295/basics.html');
 await page.locator('label[for=upd-after]').click();
 await expect(page.locator('.panel-upd-after')).toBeVisible();
 await context.close();
});

test('site icons are served with the right types',async({request})=>{
 for(const [file,type] of [['assets/icon.svg','svg'],['assets/icon-32.png','png'],['assets/icon-180.png','png']]) {
  const response=await request.get(`http://127.0.0.1:18766/${file}`);
  expect(response.status(),file).toBe(200);
  expect(response.headers()['content-type'],file).toContain(type);
 }
});

test('english edition mirrors the chinese site and switches language',async({browser})=>{
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://127.0.0.1:18766/en/index.html');
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 await expect(page.locator('nav.topnav a').first()).toHaveText('Home');
 await expect(page.locator('a.lang-switch')).toHaveAttribute('href','../index.html');
 await expect(page.locator('a.icon-link')).toBeVisible();
 await page.goto('http://127.0.0.1:18766/en/topics/cme295/introduction.html');
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 await expect(page.locator('h1')).toContainText('Introduction');
 await expect(page.locator('a.lang-switch')).toHaveAttribute('href','../../../topics/cme295/introduction.html');
 await page.locator('a.lang-switch').click();
 await expect(page).toHaveURL('http://127.0.0.1:18766/topics/cme295/introduction.html');
 await expect(page.locator('html')).toHaveAttribute('lang','zh-CN');
 await expect(page.locator('a.lang-switch')).toHaveCount(1);
 // 所有中文文章都应有英文版，并在页面上出现语言切换
 const untranslated = manifest.articles.filter(a => a.lang === 'zh' && !manifest.pages.includes(`en/${a.url}`));
 expect(untranslated.map(a => a.url), '发现尚未翻译的文章').toEqual([]);
 await page.goto(`http://127.0.0.1:18766/${manifest.articles.find(a => a.lang === 'zh').url}`);
 await expect(page.locator('a.lang-switch')).toHaveCount(1);
 await page.goto('http://127.0.0.1:18766/en/library.html');
 await page.locator('#knowledge-query').fill('attention');
 await expect.poll(()=>page.locator('.article-card:visible').count()).toBeGreaterThan(0);
 await page.goto('http://127.0.0.1:18766/en/labs.html');
 await expect(page.locator('.lab')).toBeVisible();
 await expect(page.locator('body')).not.toContainText('undefined');
 expect(errors).toEqual([]);
 await context.close();
});

test('english pages fit a 390px viewport',async({browser})=>{
 for(const colorScheme of ['light','dark']){
  const context=await browser.newContext({viewport:{width:390,height:900},colorScheme});
  const page=await context.newPage();
  for(const url of ['en/index.html','en/courses.html','en/library.html','en/labs.html','en/map.html','en/topics/cme295/introduction.html']){
   await page.goto(`http://127.0.0.1:18766/${url}`);
   const sizes=await page.evaluate(()=>({full:document.documentElement.scrollWidth,view:innerWidth}));
   expect(sizes.full,`${url} (${colorScheme})`).toBeLessThanOrEqual(sizes.view+1);
   await expect(page.locator('nav.topnav')).toBeVisible();
  }
  await context.close();
 }
});
