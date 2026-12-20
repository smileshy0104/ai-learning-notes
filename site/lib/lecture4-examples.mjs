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
    ppoTitle: '实验：同样的比率，优势正负决定裁剪在哪边',
    ppoOptions: ['A=+1', 'A=−1'],
    ppoHead: ['ρ', 'ρA', 'clip(ρ)A', 'min，两者较小值'],
    ppoPositive: 'A>0：ρ超过1.2后，该样本的裁剪项不再奖励继续上推。ρ过低时仍有纠正方向的梯度。',
    ppoNegative: 'A<0：ρ低于0.8后，该样本项不再奖励继续下压。ρ过高时不会替错误方向截断惩罚。',
    ppoNote: '这里是最大化目标，不能把min换成max，也不等于把实际概率硬锁在区间内。',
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
    ppoTitle: 'Lab: same ratio — the sign of the advantage decides which side gets clipped',
    ppoOptions: ['A=+1', 'A=−1'],
    ppoHead: ['ρ', 'ρA', 'clip(ρ)A', 'min (the smaller value)'],
    ppoPositive: 'A>0: once ρ exceeds 1.2 the clipped term stops rewarding further increases. When ρ is too low there is still a gradient correcting the direction.',
    ppoNegative: 'A<0: once ρ drops below 0.8 the term stops rewarding further decreases. When ρ is too high it does not truncate the penalty for a wrong direction.',
    ppoNote: 'This is a maximisation objective: min cannot be replaced by max, and it is not the same as hard-clamping the actual probability into the interval.',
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

export function renderLecture4Lab(name, lang = 'zh') {
 const S = labStrings[lang] ?? labStrings.zh;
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
 if(name==='ppo-clip')return lab('ppo-clip',S.ppoTitle,S.ppoOptions,[1,-1].map(a=>`<table><thead><tr><th>${S.ppoHead[0]}</th><th>${S.ppoHead[1]}</th><th>${S.ppoHead[2]}</th><th>${S.ppoHead[3]}</th></tr></thead><tbody>${[.5,.8,1,1.2,1.5].map(r=>{const s=clippedSurrogate(r,a);return `<tr><th>${r.toFixed(1)}</th><td>${f(s.raw)}</td><td>${f(s.clipped)}</td><td>${f(s.value)}</td></tr>`;}).join('')}</tbody></table><p>${a>0?S.ppoPositive:S.ppoNegative}${S.ppoNote}</p>`));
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
