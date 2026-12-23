// Exact finite teaching examples; these are not results of training a real LLM.
export const sigmoid = x => 1 / (1 + Math.exp(-x));
export function bernoulliGradient(theta, rewards=[1,0], baseline=0) {
  const p=sigmoid(theta);
  const logGradients = [1 - p, -p];
  const samples = logGradients.map((gradient, i) => (rewards[i] - baseline) * gradient);
  const mean=p*samples[0]+(1-p)*samples[1];
  const variance=p*(samples[0]-mean)**2+(1-p)*(samples[1]-mean)**2;
  return {p,samples,mean,variance,logGradients};
}
export function importanceExpectation(oldPolicy,currentPolicy,rewards) {
  if(oldPolicy.length!==currentPolicy.length||rewards.length!==oldPolicy.length)throw new Error('Distribution length mismatch');
  if(oldPolicy.some((p,i)=>p<=0&&currentPolicy[i]>0))throw new Error('Old policy does not cover current support');
  return oldPolicy.reduce((sum,p,i)=>sum+(p? p*(currentPolicy[i]/p)*rewards[i]:0),0);
}
export function clippedSurrogate(ratio,advantage,epsilon=.2) {
  const clipped=Math.max(1-epsilon,Math.min(1+epsilon,ratio));
  return {raw:ratio*advantage,clipped:clipped*advantage,value:Math.min(ratio*advantage,clipped*advantage)};
}
export function kl(p,q) {
  if(p.length!==q.length)throw new Error('KL shape mismatch');
  return p.reduce((sum,v,i)=>sum+(v===0?0:q[i]===0?Infinity:v*Math.log(v/q[i])),0);
}
export const nonnegativeKlSample = (studentProbability,teacherProbability) => {
  const ratio=teacherProbability/studentProbability;
  return ratio-1-Math.log(ratio);
};
export function normalizationWeights(lengths) {
  return {sequence:lengths.map(n=>1/(lengths.length*n)),token:lengths.map(()=>1/lengths.reduce((a,b)=>a+b,0))};
}
export function gae(rewards,values,gamma=1,lambda=1) {
  if(values.length!==rewards.length+1)throw new Error('GAE needs terminal value');
  let carry=0;
  const output=Array(rewards.length);
  for(let t=rewards.length-1;t>=0;t--){carry=rewards[t]+gamma*values[t+1]-values[t]+gamma*lambda*carry;output[t]=carry;}
  return output;
}
const f=n=>n.toFixed(4);
const labStrings = {
 zh: {
    teddyTitle: '实验：更新一次后，选 A 的概率会变吗？',
    teddyOptions: ['只看地点', '还要符合题意'],
    teddyStages: ['更新前', '更新后'],
    teddyScores: score => `A 得 1 分，B 得 ${score} 分`,
    choiceTitle: '实验：给“Teddy 在”选下一个 token',
    locations: ['厨房', '客厅'],
    prefix: 'Teddy 在',
    choiceMetrics: ['这一步的概率', '整句概率', '最终奖励'],
    stepTitle: '实验：更新一次后，选“厨房”的概率是多少？',
    stepOptions: ['抽到厨房', '抽到客厅', '按概率平均'],
    stepMetrics: ['梯度估计 g', '学习率 η', '更新后的 θ'],
    baselineTitle: '实验：抽到不同回答，旋钮往哪边调？',
    baselineOptions: ['不减基线', '减去平均分 100.5', '只减 100'],
    directions: ['向左', '不动', '向右'],
    gradientMean: '平均梯度', gradientVariance: '方差',
    importanceTitle: '实验：换一批旧答卷，估计的平均分会变吗？',
    batchLabel: count => `答对 ${count} 次`,
    batchMetrics: ['直接平均', '加权估计', '当前期望'],
    ppoTitle: '实验：切换优势，看哪边停止变化',
    ppoOptions: ['正优势 Â = +1', '负优势 Â = −1'],
    ppoHead: ['ρ', '原始项', '裁剪项', '取较小值'],
    ppoLegend: ['原始项', 'PPO 目标'],
    ppoCaptions: ['ρ 超过 1.2 后，目标保持在 1.2。', 'ρ 低于 0.8 后，目标保持在 −0.8。'],
    lengthTitle: '实验：两条回答长度2与6，每个token拿到多大权重？',
    lengthOptions: ['逐序列平均', '全批token平均'],
    lengthHead: ['回答', '长度', '每token外部系数', '该回答总系数'],
    lengthSequence: '每条回答总权重相同，但短回答中单token权重较大。',
    lengthToken: '每token系数相同，因此长回答累积的总权重更大。',
    lengthNote: '只改平均方式，就改变了样本与token之间的权重；不等于自动修复所有长度偏差。',
    klTitle: '实验：教师支持两端、反对中间时，学生放错概率会怎样？',
    klOptions: ['匹配教师', '偏向一个模式', '把质量放到低概率区域'],
    klHead: ['候选', '教师T', '学生S', 'Sᵢ ln(Sᵢ/Tᵢ)'],
    klCandidates: ['模式A', '不合理续写', '模式B'],
    klNote: (forward, reverse) => `KL(S∥T)=<strong>${forward}</strong>，KL(T∥S)=<strong>${reverse}</strong>。单项可为负，完整KL才非负；“mode seeking”是受约束拟合中的倾向，不是任何参数空间下的定理。`,
  },
  en: {
    teddyTitle: 'Lab: how likely is A after one update?',
    teddyOptions: ['Location only', 'Also check the sealed box'],
    teddyStages: ['Before', 'After'],
    teddyScores: score => `Reward for A = 1, reward for B = ${score}`,
    choiceTitle: 'Lab: choose the next token after “Teddy is in the”',
    locations: ['kitchen', 'living room'],
    prefix: 'Teddy is in the',
    choiceMetrics: ['Next token', 'Whole answer', 'Final reward'],
    stepTitle: 'Lab: how likely is “kitchen” after one update?',
    stepOptions: ['Sample kitchen', 'Sample living room', 'Weight by probability'],
    stepMetrics: ['Gradient g', 'Step size η', 'Updated θ'],
    baselineTitle: 'Lab: which way does each sample turn the dial?',
    baselineOptions: ['No baseline', 'Subtract the mean (100.5)', 'Subtract 100'],
    directions: ['Left', 'Stay', 'Right'],
    gradientMean: 'Mean gradient', gradientVariance: 'Variance',
    importanceTitle: 'Lab: how does the estimate change across old batches?',
    batchLabel: count => `${count} correct`,
    batchMetrics: ['Raw mean', 'Weighted', 'True mean'],
    ppoTitle: 'Lab: switch the advantage and find the flat side',
    ppoOptions: ['Positive Â = +1', 'Negative Â = −1'],
    ppoHead: ['ρ', 'Raw', 'Clipped', 'Minimum'],
    ppoLegend: ['Raw term', 'PPO objective'],
    ppoCaptions: ['Above ρ = 1.2 the objective stays at 1.2.', 'Below ρ = 0.8 the objective stays at −0.8.'],
    lengthTitle: 'Lab: answers of length 2 and 6 — how much weight does each token get?',
    lengthOptions: ['average per sequence', 'average over all tokens in the batch'],
    lengthHead: ['answer', 'length', 'external per-token coefficient', 'total coefficient for this answer'],
    lengthSequence: 'Every answer has the same total weight, but tokens in the short answer carry a larger individual weight.',
    lengthToken: 'Every token has the same coefficient, so the longer answer accumulates more total weight.',
    lengthNote: 'Changing only the averaging scheme already changes the balance between samples and tokens; it does not automatically fix every length bias.',
    klTitle: 'Lab: the teacher supports both modes and rejects the middle — what happens when the student puts mass in the wrong place?',
    klOptions: ['match the teacher', 'favour one mode', 'put mass in the low-probability region'],
    klHead: ['candidate', 'teacher T', 'student S', 'Sᵢ ln(Sᵢ/Tᵢ)'],
    klCandidates: ['mode A', 'implausible continuation', 'mode B'],
    klNote: (forward, reverse) => `KL(S∥T)=<strong>${forward}</strong>, KL(T∥S)=<strong>${reverse}</strong>. Individual terms can be negative; only the complete KL is non-negative. “Mode seeking” is a tendency in constrained fitting, not a theorem for every parameter space.`,
  },
};

function lab(name,title,options,panels,checked=0) {
 return `<div class="l4-lab"><p class="l4-lab-title">${title}</p>${options.map((_,i)=>`<input class="l4-radio" type="radio" name="${name}" id="${name}-${i}" ${i===checked?'checked':''}>`).join('')}<div class="l4-choices">${options.map((label,i)=>`<label for="${name}-${i}">${label}</label>`).join('')}</div>${panels.map((html,i)=>`<div class="l4-panel ${name}-panel-${i}">${html}</div>`).join('')}</div>`;
}
function probabilityBars(stages, before, after, digits = 1) {
  return [before, after].map((probability, index) => {
    const stage = stages[index];
    return `<div class="teddy-probability"><span>${stage}</span><progress aria-label="${stage}" value="${probability}" max="1"></progress><strong>${(probability * 100).toFixed(digits)}%</strong></div>`;
  }).join('');
}

function metricsRow(labels, values) {
  const cells = labels.map((label, index) => `<div><span>${label}</span><strong>${values[index]}</strong></div>`);
  return `<div class="l4-choice-metrics">${cells.join('')}</div>`;
}

function ppoPanel(advantage, caption, strings) {
  const ratios = [0.5, 0.8, 1, 1.2, 1.5];
  const samples = ratios.map(ratio => ({ratio, ...clippedSurrogate(ratio, advantage)}));
  const x = ratio => 46 + (ratio - 0.5) * 324;
  const topValue = advantage > 0 ? 1.5 : -0.5;
  const y = value => 18 + (topValue - value) * 150;
  const ticks = samples.map(({ratio, raw}) =>
    `<line x1="${x(ratio)}" x2="${x(ratio)}" y1="18" y2="168"/>` +
    `<text x="${x(ratio)}" y="190">${ratio.toFixed(1)}</text>` +
    `<text x="34" y="${y(raw) + 4}" text-anchor="end">${raw.toFixed(1)}</text>`
  );
  const points = samples.map(({ratio, value}) => `${x(ratio)},${y(value)}`);
  const rawLine = samples.map(({ratio, raw}) => `${x(ratio)},${y(raw)}`);
  const markers = samples.map(({ratio, value}) => `<circle cx="${x(ratio)}" cy="${y(value)}" r="4"/>`);
  const chart = [
    `<svg class="l4-ppo-plot" role="img" aria-label="${caption}" viewBox="0 0 400 202" text-anchor="middle">`,
    `<rect x="${x(0.8)}" y="18" width="${x(1.2) - x(0.8)}" height="150" fill="var(--soft)"/>`,
    ...ticks,
    '<line x1="46" x2="370" y1="168" y2="168"/><text x="392" y="190">ρ</text>',
    `<polyline points="${rawLine.join(' ')}" stroke="var(--muted)" stroke-dasharray="5 5"/>`,
    `<polyline points="${points.join(' ')}" stroke="var(--accent)" stroke-width="3"/>`,
    ...markers,
    '</svg>',
  ].join('');
  const legend = strings.ppoLegend.map(label => `<span>${label}</span>`).join('');
  const headers = strings.ppoHead.map(label => `<th>${label}</th>`).join('');
  const rows = samples.map(({ratio, raw, clipped, value}) =>
    `<tr><th>${ratio.toFixed(1)}</th><td>${raw.toFixed(1)}</td><td>${clipped.toFixed(1)}</td><td><strong>${f(value)}</strong></td></tr>`
  ).join('');
  return `<div class="l4-ppo-key">${legend}</div>${chart}<p>${caption}</p><table class="l4-ppo-values"><thead><tr>${headers}</tr></thead><tbody>${rows}</tbody></table>`;
}

export function renderLecture4Lab(name, lang = 'zh') {
 const S = labStrings[lang] ?? labStrings.zh;
 if (name === 'importance') {
   const batchSize = 10;
   const correctCounts = [5, 4, 7];
   const oldPolicy = [0.5, 0.5];
   const currentPolicy = [0.8, 0.2];
   const rewards = [1, 0];
   const target = importanceExpectation(oldPolicy, currentPolicy, rewards);
   const weights = currentPolicy.map((probability, i) => probability / oldPolicy[i]);
   const panels = correctCounts.map(correct => {
     const counts = [correct, batchSize - correct];
     const tiles = '<b>✓</b>'.repeat(correct) + '<span>×</span>'.repeat(batchSize - correct);
     const totals = counts.map((count, i) => count * weights[i] * rewards[i]);
     const estimate = (totals[0] + totals[1]) / batchSize;
     const rows = counts.map((count, i) => {
       const equation = `${count} × ${weights[i]} × ${rewards[i]} = ${Number(totals[i].toFixed(1))}`;
       return `<div><span>${S.locations[i]} × ${count}</span><strong>${equation}</strong></div>`;
     });
     const scores = [correct / batchSize, estimate, target].map(value => value.toFixed(2));
     return `<div class="l4-papers" aria-hidden="true">${tiles}</div><div class="l4-batch">${rows.join('')}</div>${metricsRow(S.batchMetrics, scores)}`;
   });
   return lab(name, S.importanceTitle, correctCounts.map(S.batchLabel), panels);
 }
 if (name === 'policy-step') {
   const learningRate = 0.2;
   const {p, samples, mean} = bernoulliGradient(0);
   const panels = [...samples, mean].map(gradient => {
     const theta = learningRate * gradient;
     const bars = probabilityBars(S.teddyStages, p, sigmoid(theta), 2);
     return bars + metricsRow(S.stepMetrics, [gradient, learningRate, theta]);
   });
   return lab(name, S.stepTitle, S.stepOptions, panels);
 }
 if (name === 'token-choice') {
   const prefixProbability = 0.5 * 0.8;
   const panels = [0.25, 0.60].map((probability, index) => {
     const reward = index === 0 ? 1 : 0;
     const values = [`${probability * 100}%`, `${Math.round(prefixProbability * probability * 100)}%`, reward];
     return `<div class="l4-completion">${S.prefix} <strong>${S.locations[index]}</strong></div>${metricsRow(S.choiceMetrics, values)}`;
   });
   return lab(name, S.choiceTitle, S.locations, panels);
 }
 if (name === 'teddy') {
   const learningRate = 0.8;
   const panels = [1, 0].map(scoreB => {
     const {p, mean} = bernoulliGradient(0, [1, scoreB]);
     const updated = sigmoid(learningRate * mean);
     return `<div class="teddy-scores">${S.teddyScores(scoreB)}</div>${probabilityBars(S.teddyStages, p, updated)}`;
   });
   return lab(name, S.teddyTitle, S.teddyOptions, panels);
 }
 if (name === 'baseline') {
   const rewards = [101, 100];
   const panels = [0, 100.5, 100].map(baseline => {
     const {logGradients, samples, mean, variance} = bernoulliGradient(0, rewards, baseline);
     const rows = samples.map((gradient, index) => {
       const direction = Math.sign(gradient) + 1;
       const arrow = ['←', '·', '→'][direction];
       const equation = `${rewards[index] - baseline} × (${logGradients[index]}) = ${gradient}`;
       return `<div class="l4-gradient-row"><strong>${S.locations[index]}</strong><span>${equation}</span><b>${arrow} ${S.directions[direction]}</b></div>`;
     });
     return rows.join('') + `<div class="l4-gradient-summary"><span>${S.gradientMean} <strong>${mean}</strong></span><span>${S.gradientVariance} <strong>${f(variance)}</strong></span></div>`;
   });
   return lab(name, S.baselineTitle, S.baselineOptions, panels);
 }
 if (name === 'ppo-clip') {
   const panels = [1, -1].map((advantage, i) => ppoPanel(advantage, S.ppoCaptions[i], S));
   return lab(name, S.ppoTitle, S.ppoOptions, panels);
 }
 if(name==='length-weight') {
  const lengths=[2,6],w=normalizationWeights(lengths);
  return lab('length-weight',S.lengthTitle,S.lengthOptions,['sequence','token'].map(key=>`<table><thead><tr><th>${S.lengthHead[0]}</th><th>${S.lengthHead[1]}</th><th>${S.lengthHead[2]}</th><th>${S.lengthHead[3]}</th></tr></thead><tbody>${lengths.map((n,i)=>`<tr><th>${i+1}</th><td>${n}</td><td>${f(w[key][i])}</td><td>${f(n*w[key][i])}</td></tr>`).join('')}</tbody></table><p>${key==='sequence'?S.lengthSequence:S.lengthToken}${S.lengthNote}</p>`));
 }
 if(name==='kl-direction') {
  const teacher=[.49,.02,.49];
  const students=[[.49,.02,.49],[.89,.02,.09],[.3,.4,.3]];
  return lab('kl-direction',S.klTitle,S.klOptions,students.map(s=>`<table><thead><tr><th>${S.klHead[0]}</th><th>${S.klHead[1]}</th><th>${S.klHead[2]}</th><th>${S.klHead[3]}</th></tr></thead><tbody>${s.map((v,i)=>`<tr><th>${S.klCandidates[i]}</th><td>${teacher[i]}</td><td>${v}</td><td>${f(v*Math.log(v/teacher[i]))}</td></tr>`).join('')}</tbody></table><p>${S.klNote(f(kl(s,teacher)), f(kl(teacher,s)))}</p>`));
 }
 throw new Error(`Unknown lecture 4 lab: ${name}`);
}
