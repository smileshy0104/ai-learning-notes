import test from 'node:test';
import assert from 'node:assert/strict';
import { registerLectureContract } from './lecture-contract.mjs';
import { verifierCases, sigmoid, preferenceVote, prefixTokens, targetProbabilities, contextEvidence, loraForward } from '../site/lib/lecture3-examples.mjs';
import { meanNll,bitsPerByte,matmul,rewardPair,dpoPair,groupAdvantages,klDivergence,softCrossEntropy,bestFitDecreasing,lossExample,bpbCases,mixCases,tokenShares,promptShareCases,scoredShare,renderLecture3Lab } from '../site/lib/lecture3-examples.mjs';
const near=(actual,expected,tolerance=1e-10)=>assert(Math.abs(actual-expected)<tolerance,`${actual} != ${expected}`);

test('teacher-forced CE and byte conversion retain the total sequence likelihood',()=>{
 const p=targetProbabilities;
 assert.equal(prefixTokens.length,p.length+1);
 const text=prefixTokens.slice(1,-1).join(' ');
 assert.equal(Buffer.byteLength(text),12);
 assert.equal(Buffer.byteLength('熊'),3);
 assert.equal(Buffer.byteLength('A teddy be'),bpbCases[0].bytes);
 near(bitsPerByte(meanNll(p),p.length,Buffer.byteLength(text)),.3602,.00005);
 near(p.reduce((a,b)=>a*b,1),.05);
 const loss=meanNll(p);
 near(loss,.7489330683884977);
 near(bitsPerByte(loss,4,10),.43219280948873623);
 near(bitsPerByte(loss*2,2,10),bitsPerByte(loss,4,10));
 assert.throws(()=>bitsPerByte(loss,4,0));
});
test('one independent logit step reduces target cross-entropy',()=>{
 const softmax=values=>{
  const weights=values.map(Math.exp);
  const total=weights.reduce((sum,value)=>sum+value,0);
  return weights.map(weight=>weight/total);
 };
 const logits=[2,1,.5,0];
 const probabilities=softmax(logits);
 const updated=logits.map((value,index)=>value-.5*(probabilities[index]-Number(index===0)));
 assert.deepEqual(updated.map(value=>Number(value.toFixed(4))),[2.2104,.8935,.4354,-.0392]);
 near(-Math.log(probabilities[0]),.5460,.00005);
 near(softmax(updated)[0],.6481,.00005);
 near(-Math.log(softmax(updated)[0]),.4337,.00005);
});
test('SFT uses only active answer targets and normalizes by their count',()=>{
 assert.deepEqual([2020,2021].map(year=>2025-year),[5,4]);
 const losses=[2,3,4].map(start=>meanNll(lossExample.probabilities.slice(start)));
 assert.deepEqual(losses.map(value=>value.toFixed(4)),['0.6020','0.3406','0.1643']);
 near(losses[1]*3,1.0217,.00005);
 near(losses[1]*3/6,.1703,.00005);
 near(sigmoid((1-.5)/3),.5416,.00005);
 near(meanNll(lossExample.probabilities),1.0533281023466696);
 near(meanNll(lossExample.probabilities,lossExample.responseMask),.34055041584399376);
 assert.throws(()=>meanNll([.5],[0]));
 assert.throws(()=>meanNll([.5],[1,0]));
});
test('LoRA branches match merged weights and the first update enables a gradient for A',()=>{
 const increment=matmul([[.2],[.4],[.6],[-.1]],[[1,-1,0,0]]);
 const merged=increment.map((row,index)=>row.map((value,column)=>value+Number(index===column)));
 for(const input of [[2,1,0,1],[1,1,0,1],[1,2,0,1]]){
  const {output}=loraForward(input);
  matmul(merged,input.map(value=>[value])).flat().forEach((value,index)=>near(value,output[index]));
 }
 const input=[2,1,0,1];
 const target=[2.2,1.4,.6,.9];
 const error=input.map((value,index)=>value-target[index]);
 const loss=errors=>errors.reduce((sum,value)=>sum+value**2/2,0);
 near(loss(error),.285);
 const updated=error.map(value=>-.5*value);
 const residual=error.map((value,index)=>value+updated[index]);
 near(loss(residual),.07125);
 near(matmul([updated],residual.map(value=>[value]))[0][0],-.1425);
 assert.deepEqual([8,16,64].map(rank=>2*4096*rank),[65536,131072,524288]);
 near(524288/4096**2*100,3.125);
});
test('LoRA matrix increment, trainable ratio and output are correct',()=>{
 const delta=matmul([[.2],[.4]],[[1,-1]]);
 assert.deepEqual(delta,[[.2,-.2],[.4,-.4]]);
 const residual=matmul(delta,[[2],[1]]);
 near(2+residual[0][0],2.2);near(1+residual[1][0],1.4);
 assert.equal(4096**2,16777216);assert.equal(2*4096*8,65536);
 near(65536/16777216*100,.390625);
});
test('pairwise reward depends on score gaps and DPO uses relative log probability margins',()=>{
 const pair=rewardPair(2,0);
 near(pair.probability,.8807970779778823);near(pair.loss,.1269280110429725);
 near(rewardPair(102,100).probability,pair.probability);
 near(rewardPair(0,0).loss,Math.log(2));
 near(dpoPair([.2,.2],[.2,.2]).loss,Math.log(2));
 near(dpoPair([.4,.1],[.2,.2]).margin,Math.log(2));
 near(dpoPair([.4,.1],[.2,.2]).loss,.4054651081081644);
});
test('group advantage handles mixed rewards and zero variance groups',()=>{
 const mixed=groupAdvantages([1,1,0,0]);
 near(mixed.mean,.5);near(mixed.std,.5);assert.deepEqual(mixed.values,[1,1,-1,-1]);
 assert.deepEqual(groupAdvantages([1,1,1,1]).values,[0,0,0,0]);
 assert.deepEqual(groupAdvantages([0,0,0,0]).values,[0,0,0,0]);
});
test('KL, soft distillation targets, packing and length-budget examples match text',()=>{
 near(klDivergence([.8,.2],[.5,.5]),.19274475702175747);
 near(.8-.5*klDivergence([.8,.2],[.5,.5]),.7036276214891213);
 near(softCrossEntropy([.8,.2],[.7,.3]),.5261345160161732);
 near(klDivergence([.8,.2],[.7,.3]),.025732092477985358);
 assert.deepEqual(bestFitDecreasing([6,5,3,2],8),[[6,2],[5,3]]);
 assert.throws(()=>bestFitDecreasing([9],8));
 near((5+4+3)/(2*8),.75);assert.equal((32768/4096)**2,64);assert.equal((131072/4096)**2,1024);
 near(meanNll([.6,.5]),.6019864021629681);
});
test('BPB stays comparable across tokenizers and still moves when the model gets worse',()=>{
 const [base,coarse,worse]=bpbCases.map(c=>bitsPerByte(c.totalNll/c.tokens,c.tokens,c.bytes));
 near(base,.43219280948873623);near(coarse,base);
 assert(worse>base,'the worse model must have the higher BPB');
 assert(bpbCases[2].totalNll/bpbCases[2].tokens < bpbCases[0].totalNll/bpbCases[0].tokens,'the finer tokenizer must still show the lower nats/token');
 near(worse,.5193702147200269);
});
test('token shares show that file-count and token-count mixtures differ',()=>{
 const flat=tokenShares(mixCases[0].fileShares,mixCases[0].relativeLengths);
 near(flat.shares[0],.7);near(flat.shares[1],.3);
 const double=tokenShares(mixCases[1].fileShares,mixCases[1].relativeLengths);
 near(double.total,1.3);near(double.shares[1],6/13);
 const quad=tokenShares(mixCases[2].fileShares,mixCases[2].relativeLengths);
 near(quad.total,1.9);near(quad.shares[1],12/19);
 assert(quad.shares[1]>double.shares[1],'longer code documents must take a larger token share');
 assert.throws(()=>tokenShares([.7,.3],[1]));
 assert.throws(()=>tokenShares([.7,.3],[1,0]));
});
test('response-only loss leaves most of a long prompt unscored',()=>{
 near(scoredShare(50,150),.75);
 near(scoredShare(500,150),150/650);
 near(scoredShare(4000,150),150/4150);
 assert(scoredShare(4000,150)<scoredShare(500,150),'a longer prompt must lower the scored share');
 assert.throws(()=>scoredShare(50,0));
 assert.throws(()=>scoredShare(-1,10));
});
test('RLHF updates the scorer and generator separately and KL can reverse the ranking',()=>{
 const weight=0-2*(rewardPair(0,0).probability-1);
 near(weight,1);
 near(rewardPair(weight,0).probability,.7311,.00005);
 near(rewardPair(weight,0).loss,.3133,.00005);
 const advantage=weight-.5;
 const logit=0-(-advantage*(1-.5));
 near(1/(1+Math.exp(-logit)),.5622,.00005);
 near(2*klDivergence([.8,.2],[.5,.5]),.3855,.00005);
 for(const lang of ['zh','en']){
  const html=renderLecture3Lab('kl-tradeoff',lang);
  assert.match(html,/0\.8000.*0\.7036.*0\.4145/);
 }
});
test('DPO worked step and independent probability scenarios',()=>{
 const reference=[.2,.2];
 near(.8*.625*.8,.4);
 const logit=-.5*(.5-1);
 const chosen=.4/(1+Math.exp(-logit));
 near(chosen,.2249,.00005);
 near(.4-chosen,.1751,.00005);
 near(dpoPair([chosen,.4-chosen],reference).loss,.6326,.00005);
 near(dpoPair([.3,.3],reference).loss,Math.log(2));
 near(dpoPair([.15,.05],reference).loss,.4557,.00005);
 near(1-.15-.05,.8);
});
test('verification changes the second advantage and opposite actions reinforce the same update',()=>{
 const cases=verifierCases();
 assert.deepEqual(cases,[[1,1,1,0],[1,1,0,0],[1,0,0,0]]);
 const strict=groupAdvantages(cases[2]);
 near(strict.mean,.25);
 near(strict.std,.4330,.00005);
 near(strict.values[1],-.5774,.00005);
 const {values}=groupAdvantages(cases[1]);
 const gradients=values.map((advantage,index)=>advantage*(sigmoid(0)-cases[1][index]));
 assert.deepEqual(gradients,[-.5,-.5,-.5,-.5]);
 near(sigmoid(-gradients.reduce((sum,value)=>sum+value,0)/gradients.length),.6225,.00005);
});
test('preference pairs require a strict majority including ties in the denominator',()=>{
 assert.deepEqual(preferenceVote(4,1,0),{total:5,chosen:'A',rejected:'C'});
 assert.deepEqual(preferenceVote(1,4,0),{total:5,chosen:'C',rejected:'A'});
 assert.deepEqual(preferenceVote(2,2,1),{total:5,chosen:null,rejected:null});
 assert.equal(preferenceVote(2,1,2).chosen,null);
 near(4/preferenceVote(4,1,0).total,.8);
 assert.equal(3*(3-1)/2,3);
});
test('mixtures, context windows and causal score counts match the worked examples',()=>{
 near((70+30*3)/100,1.6);
 near((90+10*3)/100,1.2);
 near(3*200/(7*100+3*200),.462,.0005);
 assert.equal(600000+400000,1000000);
 assert.equal(50000-3,49997);
 const scores=length=>length*(length+1)/2;
 assert.deepEqual([4,4096,32768].map(scores),[10,8390656,536887296]);
 assert.equal(8*scores(4096),67125248);
 near(scores(32768)/(8*scores(4096)),8,.002);
 assert.deepEqual([4096,32768,131072,1048576].map(length=>(length/4096)**2),[1,64,1024,65536]);
 assert.deepEqual([3,6,9].map(size=>contextEvidence(size).stage),[0,1,2]);
 assert.deepEqual(contextEvidence(6).visible,[4,5,6,7,8,9]);
});
test('lecture three interactive components have a default and all preset panels',()=>{
 for(const [name,count] of [['lora-rank',3],['lora-vector',3],['sft-boundary',3],['context-window',3],['prefix-step',4],['preference-votes',3],['verifier',3],['dpo-ratio',3],['kl-tradeoff',3],['loss-mask',2],['preference-gap',3],['group-advantage',3],['bpb-normalize',3],['mix-ratio',3],['prompt-share',3]]){
  const html=renderLecture3Lab(name);
  assert.equal((html.match(/ checked/g)??[]).length,1);
  assert.equal((html.match(/class="l3-panel /g)??[]).length,count);
 }
 assert.throws(()=>renderLecture3Lab('unknown'));
});
registerLectureContract({number:3, labs:15});
