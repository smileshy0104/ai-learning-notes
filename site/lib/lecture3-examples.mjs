// Synthetic teaching examples; no probabilities come from a deployed model.
export const sigmoid = x => x >= 0 ? 1 / (1 + Math.exp(-x)) : Math.exp(x) / (1 + Math.exp(x));
export function meanNll(probabilities, mask = probabilities.map(() => 1)) {
  if (probabilities.length !== mask.length) throw new Error('Mask length mismatch');
  const selected = probabilities.filter((_, i) => mask[i]);
  if (!selected.length || selected.some(p => !(p > 0 && p <= 1))) throw new Error('Invalid active probabilities');
  return -selected.reduce((sum, p) => sum + Math.log(p), 0) / selected.length;
}
export function bitsPerByte(loss, tokens, bytes) {
  if (!(tokens > 0 && bytes > 0)) throw new Error('Positive token and byte counts required');
  return loss * tokens / bytes / Math.log(2);
}
export function matmul(a, b) {
  if (!a.length || !b.length || a.some(row => row.length !== b.length) || b.some(row => row.length !== b[0].length)) throw new Error('Matrix shape mismatch');
  return a.map(row => b[0].map((_, j) => row.reduce((sum, x, k) => sum + x * b[k][j], 0)));
}
export const rewardPair = (winner, loser) => ({ probability: sigmoid(winner - loser), loss: Math.log1p(Math.exp(-(winner - loser))) });
export function dpoPair(policy, reference, beta = 0.5) {
  if ([...policy, ...reference].some(p => !(p > 0 && p <= 1))) throw new Error('Invalid response probability');
  const margin = beta * (Math.log(policy[0] / reference[0]) - Math.log(policy[1] / reference[1]));
  return { margin, loss: Math.log1p(Math.exp(-margin)) };
}
export function loraForward(input) {
  const down=[[1,-1,0,0]];
  const up=[[.2],[.4],[.6],[-.1]];
  const compressed=matmul(down,input.map(value=>[value]));
  const change=matmul(up,compressed).flat();
  return {coefficient:compressed[0][0],change,output:input.map((value,index)=>value+change[index])};
}
export function preferenceVote(aVotes,cVotes,ties) {
  const total = aVotes+cVotes+ties;
  const chosen = aVotes>total/2 ? 'A' : cVotes>total/2 ? 'C' : null;
  return {total,chosen,rejected:chosen ? (chosen==='A'?'C':'A') : null};
}
export function verifierCases() {
  const answers = [
    {choice:'Polar', mentionsPolar:true, minutes:30},
    {choice:'Polar', mentionsPolar:true, minutes:20},
    {choice:'Panda', mentionsPolar:true},
    {choice:'Brown', mentionsPolar:false},
  ];
  const checks = [
    answer=>answer.mentionsPolar,
    answer=>answer.choice==='Polar',
    answer=>answer.choice==='Polar' && answer.minutes===15+15,
  ];
  return checks.map(check=>answers.map(answer=>Number(check(answer))));
}
export function groupAdvantages(rewards) {
  const mean = rewards.reduce((a,b) => a+b,0) / rewards.length;
  const std = Math.sqrt(rewards.reduce((sum,r) => sum+(r-mean)**2,0) / rewards.length);
  return { mean, std, values: rewards.map(r => std ? (r-mean)/std : 0) };
}
export function klDivergence(p, q) {
  if (p.length !== q.length || p.some(v => v < 0) || q.some(v => v <= 0)) throw new Error('Invalid KL distributions');
  return p.reduce((sum, v, i) => sum + (v ? v*Math.log(v/q[i]) : 0),0);
}
export function softCrossEntropy(teacher, student) {
  return -teacher.reduce((sum,p,i) => sum+(p ? p*Math.log(student[i]) : 0),0);
}
export function bestFitDecreasing(lengths, capacity) {
  if (lengths.some(n => !Number.isInteger(n) || n <= 0 || n > capacity)) throw new Error('Invalid document length');
  const bins=[];
  for (const length of [...lengths].sort((a,b)=>b-a)) {
    let index=-1, remaining=Infinity;
    bins.forEach((bin,i)=>{const free=capacity-bin.reduce((a,b)=>a+b,0)-length;if(free>=0&&free<remaining){index=i;remaining=free;}});
    if(index<0)bins.push([length]);else bins[index].push(length);
  }
  return bins;
}
export const lossExample = { tokens: ['解释','熊','的年龄','5','岁','[EOS]'], probabilities: [.1,.2,.25,.5,.8,.9], responseMask: [0,0,0,1,1,1] };
// BPB 对照：同一段 10 字节文本，用两种分词粒度切，第三个是更差模型。
export const prefixTokens = ['[BOS]','A','teddy','bear','[EOS]'];
export const targetProbabilities = [.5,.25,.8,.5];
const baseTotalNll = meanNll(targetProbabilities)*targetProbabilities.length;
export const bpbCases = [
  { tokens: 4, bytes: 10, totalNll: baseTotalNll },
  { tokens: 2, bytes: 10, totalNll: baseTotalNll },
  { tokens: 8, bytes: 10, totalNll: 3.6 },
];
// 配比的分母：文件数占比 × 平均长度 = 训练权重。
export function contextEvidence(size) {
  const sections=Array.from({length:9},(_,index)=>index+1);
  const visible=sections.slice(-size);
  return {sections,visible,stage:visible.includes(2)?2:visible.includes(6)?1:0};
}
export function tokenShares(fileShares, relativeLengths) {
  if (fileShares.length !== relativeLengths.length || !fileShares.length) throw new Error('Share and length lists must match');
  if (fileShares.some(s => !(s > 0)) || relativeLengths.some(l => !(l > 0))) throw new Error('Positive shares and lengths required');
  const weights = fileShares.map((s, i) => s * relativeLengths[i]);
  const total = weights.reduce((a, b) => a + b, 0);
  return { weights, total, shares: weights.map(w => w / total) };
}
export const mixCases = [
  { fileShares: [.7, .3], relativeLengths: [1, 1] },
  { fileShares: [.7, .3], relativeLengths: [1, 2] },
  { fileShares: [.7, .3], relativeLengths: [1, 4] },
];
// response-only loss 下，前向要处理全部 token，但只有回答位置产生损失项。
export function scoredShare(prompt, answer) {
  if (!(prompt >= 0 && answer > 0)) throw new Error('Non-negative prompt and positive answer required');
  return answer / (prompt + answer);
}
export const promptShareCases = [
  { prompt: 50, answer: 150 },
  { prompt: 500, answer: 150 },
  { prompt: 4000, answer: 150 },
];
const f = x => x.toFixed(4);
// 四个实验的面板文案；中文保持既有输出，英文为对应翻译。
const labStrings = {
  zh: {
    lossTokens: ['解释','熊','的年龄','5','岁','[EOS]'],
    lossTitle: '实验：同样的前向概率，哪些位置参与损失？',
    lossOptions: ['全文下一词损失', '只算回答损失'],
    lossHead: ['目标 token', '给定前缀的目标概率', 'loss mask', '本项 −ln p'],
    excluded: '不参与平均',
    lossNote: (count, value) => `活动位置 ${count} 个，平均损失 <strong>${value}</strong>。概率来自同一次假设前向；改变 loss mask 不会让提示从注意力输入中消失。`,
    gapTitle: '实验：奖励分差怎样影响成对偏好概率？',
    tradeTitle: '实验：改变 β，哪种策略更划算？',
    ratioTitle: '实验：A 的概率下降，DPO 损失也能下降吗？',
    ratioOptions: ['A 升 B 降','两者都升','两者都降'],
    ratioLoss: '损失',
    tradeHead: ['生成 A', '平均奖励', '代价 β × KL', '目标 J'],
    gapOptions: ['分差 −1', '分差 0', '分差 2'],
    gapNote: value => `若人类标签是 w 优于 l，成对负对数损失 <strong>${value}</strong>。分差越符合这个标签，损失越低；绝对分数平移不改变概率。`,
    groupTitle: '实验：同一道题，一组回答的相对表现',
    verifierTitle: '实验：只换判分规则，哪条回答会被奖励？',
    voteTitle: '实验：五张选票能组成一条偏好对吗？',
    rankTitle: '实验：一个投影层需要训练多少参数？',
    rankCount: '可训练参数',
    rankRatio: '占原矩阵',
    vectorTitle: '实验：同一组 A、B，换输入会怎样？',
    vectorOptions: ['前两项递减','前两项相等','前两项递增'],
    vectorLabels: ['基础输出 W₀x','增量 B(Ax)','最终输出 y'],
    voteOptions: ['优先具体','优先简洁','意见分歧'],
    voteTie: '判平',
    voteReview: '待复核，暂不生成偏好对',
    verifierOptions: ['全文搜 Polar','只看最终选择','再核对依据'],
    verifierHead: ['编号','奖励','组内优势'],
    groupOptions: ['有对有错', '全部正确', '全部错误'],
    groupHead: ['回答', '奖励', '标准化优势'],
    answer: i => `回答 ${i + 1}`,
    groupNote: (mean, std, hasStd) => `组均值 ${mean}，总体标准差 ${std}。${hasStd ? '正确回答相对更好，错误回答相对更差。' : '组内没有差异，本演示将优势置 0，不能靠组内比较分出优劣。'}真实算法还包括概率比、裁剪与可能的 KL 项；这不是完整 GRPO 更新公式。`,
    bpbTitle: '实验：换一个分母，结论会不会变？',
    bpbOptions: ['基线：4 token', '总损失相同：2 token', '总损失更高：8 token'],
    prefixTitle: '实验：这一行能读到什么，又在预测谁？',
    prefixRow: '第 〇 行',
    prefixLabels: ['输入可见范围','下一目标','目标概率','损失（nats）'],
    bpbHead: ['整段 NLL（nats）', 'token 数', '字节数', 'nats/token', 'BPB'],
    bpbNotes: [
      (ce, bpb) => `平均损失 ${ce} nats/token，BPB ${bpb}。这是后面两栏的对照基线。`,
      (ce, bpb) => `同一段文本、同一个整段似然，只因为 tokenizer 更粗，平均 token 损失翻倍到 ${ce}；BPB 仍是 ${bpb}。所以“nats/token 变大”不代表模型变差。`,
      (ce, bpb) => `平均 token 损失 ${ce}，比基线还低；但整段似然更差，BPB 升到 ${bpb}。只看 nats/token 会得出相反的结论。`,
    ],
    mixTitle: '实验：“代码占 30%”是按什么算的？',
    mixOptions: ['平均长度相同', '代码长 2 倍', '代码长 4 倍'],
    mixHead: ['来源', '文件数占比', '平均长度', '文件×长度', 'token 占比'],
    mixRows: ['网页', '代码'],
    windowTitle: '实验：保留多少段，才有足够证据？',
    windowOptions: ['末尾 3 段','末尾 6 段','全部 9 段'],
    evidence: ['第 2 段 · 蓝标对应 Polar','第 6 段 · 蓝标通过检查','第 9 段 · 哪只玩偶通过？'],
    missing: number=>`第 ${number} 段 · 窗口外`,
    verdicts: ['缺少检查结果和代号表','知道蓝标通过，缺少代号表','证据齐全，可推出 Polar'],
    mixTotal: '合计',
    mixNotes: [
      (code) => `平均长度相同时两个分母一致，代码占 ${code} token。这时说“占 30%”不会歧义。`,
      (code) => `代码平均长度是网页的 2 倍，于是 30% 的文件变成 ${code} 的 token。同一句“代码占 30%”，两种读法对应不同的训练数据。`,
      (code) => `代码长 4 倍时，30% 的文件占到 ${code} 的 token。要控制 token 配比就必须按 token 计数，不能按文件数。`,
    ],
    boundaryTitle: '实验：计分起点错一行会怎样？',
    boundaryOptions: ['提前一行','正确对齐','推迟一行'],
    boundarySummary: (count,loss)=>`计分目标 ${count} 个 · 平均损失 ${loss}`,
    promptTitle: '实验：提示变长，计分占比怎么变？',
    promptOptions: ['短问答：提示 50', '中等：提示 500', '长文档：提示 4000'],
    promptHead: ['提示 token', '回答 token', '总 token', '计分占比'],
    promptNotes: [
      (share) => `回答占 ${share}，多数目标都计分。`,
      (share, total) => `共有 ${total} 个 token，回答长度不变，计分占比降到 ${share}。`,
      (share, total) => `共 ${total} 个 token，只有 ${share} 计分。回答仍然可以依赖长提示中的证据。`,
    ],
  },
  en: {
    lossTokens: ['explain',"bear","'s age",'5','years','[EOS]'],
    lossTitle: 'Lab: with identical forward probabilities, which positions enter the loss?',
    lossOptions: ['next-token loss over everything', 'answer tokens only'],
    lossHead: ['target token', 'probability given the prefix', 'loss mask', 'term −ln p'],
    excluded: 'not averaged',
    lossNote: (count, value) => `${count} active positions, mean loss <strong>${value}</strong>. The probabilities come from one hypothetical forward pass; changing the loss mask does not remove the prompt from the attention input.`,
    gapTitle: 'Lab: how does a reward gap change the pairwise preference probability?',
    tradeTitle: 'Lab: which policy wins as β changes?',
    ratioTitle: 'Lab: can A become less likely while DPO loss falls?',
    ratioOptions: ['A up, B down','Both rise','Both fall'],
    ratioLoss: 'Loss',
    tradeHead: ['P(A)', 'Reward', 'Cost β × KL', 'Objective J'],
    gapOptions: ['gap −1', 'gap 0', 'gap 2'],
    gapNote: value => `If the human label says w is better than l, the pairwise negative log-loss is <strong>${value}</strong>. The better the gap matches the label, the lower the loss; shifting both scores leaves the probability unchanged.`,
    groupTitle: 'Lab: one problem, the relative performance of a group of answers',
    verifierTitle: 'Lab: who gets rewarded when the check changes?',
    voteTitle: 'Lab: do five votes yield a preference pair?',
    rankTitle: 'Lab: how many trainable parameters in one projection?',
    rankCount: 'Trainable',
    rankRatio: 'Share of original',
    vectorTitle: 'Lab: keep A and B fixed and change the input',
    vectorOptions: ['First > second','First = second','First < second'],
    vectorLabels: ['Base W₀x','Change B(Ax)','Output y'],
    voteOptions: ['Specificity first','Brevity first','Split decision'],
    voteTie: 'Tie',
    voteReview: 'Review votes before forming a pair',
    verifierOptions: ['Find Polar anywhere','Final choice only','Check reasons too'],
    verifierHead: ['ID','Reward','Advantage'],
    groupOptions: ['some right, some wrong', 'all correct', 'all wrong'],
    groupHead: ['Answer', 'Reward', 'Standardised advantage'],
    answer: i => `answer ${i + 1}`,
    groupNote: (mean, std, hasStd) => `group mean ${mean}, population standard deviation ${std}. ${hasStd ? 'Correct answers rank relatively better and wrong ones relatively worse.' : 'There is no variation inside the group, so this demo sets the advantage to 0; within-group comparison cannot separate them.'} A real algorithm also includes probability ratios, clipping and possibly a KL term; this is not the full GRPO update.`,
    bpbTitle: 'Lab: change the denominator — does the conclusion change?',
    bpbOptions: ['Baseline: 4 tokens', 'Same total loss: 2 tokens', 'Higher total loss: 8 tokens'],
    prefixTitle: 'Lab: what can this row read and predict?',
    prefixRow: 'Row 〇',
    prefixLabels: ['Visible input','Next target','Probability','Loss (nats)'],
    bpbHead: ['total NLL (nats)', 'tokens', 'bytes', 'nats/token', 'BPB'],
    bpbNotes: [
      (ce, bpb) => `mean loss ${ce} nats/token, BPB ${bpb}. This is the baseline the next two panels compare against.`,
      (ce, bpb) => `Same text, same total likelihood — only the tokenizer is coarser, yet the mean token loss doubles to ${ce} while BPB stays ${bpb}. A larger nats/token does not mean a worse model.`,
      (ce, bpb) => `The mean token loss ${ce} looks better than the baseline, but the total likelihood is worse and BPB rises to ${bpb}. Comparing nats/token alone would flip the conclusion.`,
    ],
    mixTitle: 'Lab: “30% code” measured how?',
    mixOptions: ['same mean length', 'code 2× longer', 'code 4× longer'],
    mixHead: ['source', 'file share', 'mean length', 'files×length', 'token share'],
    mixRows: ['web', 'code'],
    windowTitle: 'Lab: how much context gives enough evidence?',
    windowOptions: ['Last 3','Last 6','All 9'],
    evidence: ['2 · Blue means Polar','6 · Blue passed inspection','9 · Which toy passed?'],
    missing: number=>`${number} · Outside the window`,
    verdicts: ['Missing result and mapping','Blue passed, but the mapping is missing','Enough evidence to infer Polar'],
    mixTotal: 'total',
    mixNotes: [
      (code) => `With equal lengths both denominators agree and code is ${code} of the tokens. Saying “30%” is unambiguous here.`,
      (code) => `Code documents are twice as long, so 30% of files become ${code} of tokens. “30% code” can mean two very different training sets.`,
      (code) => `At 4× the length, 30% of files become ${code} of tokens. To control the token mixture you must count tokens, not files.`,
    ],
    boundaryTitle: 'Lab: what if scoring starts one row off?',
    boundaryOptions: ['One early','Aligned','One late'],
    boundarySummary: (count,loss)=>`Scored targets ${count} · Mean loss ${loss}`,
    promptTitle: 'Lab: how does prompt length affect the scored share?',
    promptOptions: ['short Q&A: prompt 50', 'medium: prompt 500', 'long document: prompt 4000'],
    promptHead: ['prompt tokens', 'answer tokens', 'total tokens', 'scored share'],
    promptNotes: [
      (share) => `The answer accounts for ${share}, so most targets are scored.`,
      (share, total) => `With ${total} tokens and the same answer length, the scored share drops to ${share}.`,
      (share, total) => `Only ${share} of ${total} tokens are scored. The answer can still depend on evidence in the long prompt.`,
    ],
  },
};

function lab(name, labels, panels, selected = 0) {
  return `<div class="l3-lab"><p class="l3-lab-title">${labels.title}</p>${labels.options.map((_,i)=>`<input class="l3-radio" type="radio" name="${name}" id="${name}-${i}" ${i===selected?'checked':''}>`).join('')}<div class="l3-choices">${labels.options.map((label,i)=>`<label for="${name}-${i}">${label}</label>`).join('')}</div>${panels.map((html,i)=>`<div class="l3-panel ${name}-panel-${i}">${html}</div>`).join('')}</div>`;
}
export function renderLecture3Lab(name, lang = 'zh') {
  const S = labStrings[lang] ?? labStrings.zh;
  if (name==='dpo-ratio') {
    const reference = [0.2,0.2];
    const panels = [[0.4,0.1],[0.3,0.3],[0.15,0.05]].map(policy=>{
      const {margin,loss} = dpoPair(policy,reference);
      const [chosen,rejected] = policy;
      return `<div class="flow"><span class="chip">A ${chosen*100}% · B ${rejected*100}%</span><span class="arrow">→</span><span class="chip">A/B = ${Number((chosen/rejected).toFixed(4))}</span><span class="arrow">→</span><span class="chip">${S.ratioLoss} ${f(loss)}</span></div><p>m = ${f(margin)} · σ(m) = ${f(sigmoid(margin))}</p>`;
    });
    return lab(name,{title:S.ratioTitle,options:S.ratioOptions},panels);
  }
  if (name==='kl-tradeoff') {
    const budgets = [0, 0.5, 2];
    const header = S.tradeHead.map(label=>`<th>${label}</th>`).join('');
    const panels = budgets.map(beta=>{
      const rows = [0.5, 0.8].map(probability=>{
        const cost = beta * klDivergence([probability,1-probability],[0.5,0.5]);
        return `<tr><th>${probability*100}%</th><td>${probability}</td><td>${f(cost)}</td><td><strong>${f(probability-cost)}</strong></td></tr>`;
      });
      return `<table><thead><tr>${header}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
    });
    return lab(name,{title:S.tradeTitle,options:budgets.map(beta=>`β = ${beta}`)},panels,1);
  }
  if (name==='sft-boundary') {
    const {probabilities,responseMask}=lossExample;
    const panels=[-1,0,1].map(offset=>{
      const start=responseMask.indexOf(1)+offset;
      const mask=probabilities.map((_,index)=>Number(index>=start));
      const targets=S.lossTokens.map((token,index)=>`<span class="${mask[index]?'scored':'ignored'}">${token}<br>${mask[index]}</span>`).join('');
      const count=mask.reduce((sum,active)=>sum+active,0);
      return `<div class="l3-targets">${targets}</div><p>${S.boundarySummary(count,f(meanNll(probabilities,mask)))}</p>`;
    });
    return lab(name,{title:S.boundaryTitle,options:S.boundaryOptions},panels,1);
  }
  if (name==='loss-mask') {
    const {probabilities,responseMask}=lossExample;
    const tokens=S.lossTokens;
    return lab('loss-mask',{title:S.lossTitle,options:S.lossOptions},[probabilities.map(()=>1),responseMask].map(mask=>`<table><thead><tr><th>${S.lossHead[0]}</th><th>${S.lossHead[1]}</th><th>${S.lossHead[2]}</th><th>${S.lossHead[3]}</th></tr></thead><tbody>${tokens.map((token,i)=>`<tr><th>${token}</th><td>${probabilities[i]}</td><td>${mask[i]}</td><td>${mask[i]?f(-Math.log(probabilities[i])):S.excluded}</td></tr>`).join('')}</tbody></table><p>${S.lossNote(mask.reduce((a,b)=>a+b,0), f(meanNll(probabilities,mask)))}</p>`),1);
  }
  if (name==='preference-gap') {
    return lab('preference-gap',{title:S.gapTitle,options:S.gapOptions},[-1,0,2].map(gap=>{const r=rewardPair(gap,0);return `<div class="flow"><span class="chip">r_w−r_l = ${gap}</span><span class="arrow">→ sigmoid →</span><span class="chip">P(w≻l) = ${f(r.probability)}</span></div><p>${S.gapNote(f(r.loss))}</p>`;}),1);
  }
  if (name==='prefix-step') {
    const inputs=prefixTokens.slice(0,-1);
    const options=inputs.map((token,index)=>S.prefixRow.replace('〇',index+1));
    const panels=targetProbabilities.map((probability,row)=>{
      const cells=inputs.map((token,index)=>`<span class="${index>row?'masked':index===row?'current':'visible'}">${index>row?'•••':token}</span>`).join('');
      const values=[prefixTokens[row+1],probability,f(-Math.log(probability))];
      const stats=values.map((value,index)=>`<div>${S.prefixLabels[index+1]}<strong>${value}</strong></div>`).join('');
      return `<div class="l3-prefix">${S.prefixLabels[0]}<div>${cells}</div><div>${stats}</div></div>`;
    });
    return lab(name,{title:S.prefixTitle,options},panels,1);
  }
  if (name==='bpb-normalize') {
    const num = v => Number.isInteger(v) ? String(v) : f(v);
    return lab('bpb-normalize',{title:S.bpbTitle,options:S.bpbOptions},bpbCases.map((c,i)=>{
      const ce=c.totalNll/c.tokens, value=bitsPerByte(ce,c.tokens,c.bytes);
      const cells=[c.totalNll,c.tokens,c.bytes,ce,value];
      return `<table><thead><tr>${S.bpbHead.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody><tr>${cells.map(v=>`<td>${num(v)}</td>`).join('')}</tr></tbody></table><p>${S.bpbNotes[i](f(ce),f(value))}</p>`;
    }),0);
  }
  if (name==='context-window') {
    const panels=[3,6,9].map(size=>{
      const {sections,visible,stage}=contextEvidence(size);
      const strip=sections.map(number=>`<span class="${visible.includes(number)?'inside':'outside'}">${number}</span>`).join('');
      const facts=[2,6,9].map((number,index)=>`<div>${visible.includes(number)?S.evidence[index]:S.missing(number)}</div>`).join('');
      return `<div class="l3-context"><div aria-hidden="true">${strip}</div>${facts}<strong>${S.verdicts[stage]}</strong></div>`;
    });
    return lab(name,{title:S.windowTitle,options:S.windowOptions},panels);
  }
  if (name==='mix-ratio') {
    const pct = v => `${(v*100).toFixed(1)}%`;
    return lab('mix-ratio',{title:S.mixTitle,options:S.mixOptions},mixCases.map((c,i)=>{
      const r=tokenShares(c.fileShares,c.relativeLengths);
      const rows=c.fileShares.map((share,k)=>[S.mixRows[k],pct(share),String(c.relativeLengths[k]),f(r.weights[k]),pct(r.shares[k])]);
      const body=rows.map(cells=>`<tr>${cells.map((v,k)=>k===0?`<th>${v}</th>`:`<td>${v}</td>`).join('')}</tr>`).join('')
        +`<tr><th>${S.mixTotal}</th><td>100.0%</td><td></td><td>${f(r.total)}</td><td>100.0%</td></tr>`;
      return `<table><thead><tr>${S.mixHead.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table><p>${S.mixNotes[i](pct(r.shares[1]))}</p>`;
    }),0);
  }
  if (name==='prompt-share') {
    const pct = v => `${(v*100).toFixed(1)}%`;
    return lab('prompt-share',{title:S.promptTitle,options:S.promptOptions},promptShareCases.map((c,i)=>{
      const total=c.prompt+c.answer, share=scoredShare(c.prompt,c.answer);
      const cells=[c.prompt,c.answer,total,pct(share)];
      return `<table><thead><tr>${S.promptHead.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody><tr>${cells.map(v=>`<td>${v}</td>`).join('')}</tr></tbody></table><p>${S.promptNotes[i](pct(share),String(total))}</p>`;
    }),0);
  }
  if (name==='lora-rank') {
    const ranks=[8,16,64];
    const width=4096;
    const panels=ranks.map(rank=>{
      const count=rank*(width+width);
      const ratio=count/(width*width)*100;
      return `<div class="l3-rank"><span>A · ${rank} × ${width}</span><span>B · ${width} × ${rank}</span><span>${S.rankCount}<strong>${count.toLocaleString('en-US')}</strong></span><span>${S.rankRatio}<strong>${ratio}%</strong></span></div>`;
    });
    return lab(name,{title:S.rankTitle,options:ranks.map(rank=>`r = ${rank}`)},panels);
  }
  if (name==='lora-vector') {
    const panels=[[2,1,0,1],[1,1,0,1],[1,2,0,1]].map(input=>{
      const {coefficient,change,output}=loraForward(input);
      const rows=[input,change,output].map((vector,index)=>`<div><strong>${S.vectorLabels[index]}</strong>${vector.map(value=>`<span>${Number(value.toFixed(2))}</span>`).join('')}</div>`);
      return `<div class="l3-vector">Ax = ${input[0]} − ${input[1]} = ${coefficient}${rows.join('')}</div>`;
    });
    return lab(name,{title:S.vectorTitle,options:S.vectorOptions},panels);
  }
  if (name==='preference-votes') {
    const panels = [[4,1,0],[1,4,0],[2,2,1]].map(counts=>{
      const {total,chosen,rejected} = preferenceVote(...counts);
      const bars = counts.map((count,index)=>`<label>${['A','C',S.voteTie][index]}<progress value="${count}" max="${total}"></progress>${count}/${total}</label>`).join('');
      const result = chosen ? `chosen = ${chosen} · rejected = ${rejected}` : S.voteReview;
      return `<div class="l3-votes">${bars}<strong>${result}</strong></div>`;
    });
    return lab(name,{title:S.voteTitle,options:S.voteOptions},panels);
  }
  if (name==='verifier') {
    const header = S.verifierHead.map(label=>`<th>${label}</th>`).join('');
    const panels = verifierCases().map(rewards=>{
      const {values} = groupAdvantages(rewards);
      const rows = rewards.map((reward,index)=>`<tr><th>${index+1}</th><td>${reward}</td><td>${f(values[index])}</td></tr>`);
      return `<table><thead><tr>${header}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
    });
    return lab(name,{title:S.verifierTitle,options:S.verifierOptions},panels,1);
  }
  if (name==='group-advantage') {
    return lab('group-advantage',{title:S.groupTitle,options:S.groupOptions},[[1,1,0,0],[1,1,1,1],[0,0,0,0]].map(rewards=>{
      const a=groupAdvantages(rewards);
      return `<table><thead><tr><th>${S.groupHead[0]}</th><th>${S.groupHead[1]}</th><th>${S.groupHead[2]}</th></tr></thead><tbody>${rewards.map((r,i)=>`<tr><th>${S.answer(i)}</th><td>${r}</td><td>${f(a.values[i])}</td></tr>`).join('')}</tbody></table><p>${S.groupNote(f(a.mean), f(a.std), Boolean(a.std))}</p>`;
    }));
  }
  throw new Error(`Unknown lecture 3 lab: ${name}`);
}
