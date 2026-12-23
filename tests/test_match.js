"use strict";
const assert=require("node:assert/strict");
const {validate,makeJob,shortlist,limits,scope}=require("../scripts/match.js");
const {analyse}=require("../scripts/auto-director.js");
const d=require("../references/dances.json");
const w=require("../config/wardrobe.json");
const coat=require("../config/look.example.json");
const m={bpm:120,start:13.25,hit:5.005,quality:"test",groove:"切拍"};
const f=makeJob(coat,m);
assert.equal(f.plan.id,"D32");
assert.notEqual(makeJob({...coat,recent:[f.plan.id]},m).plan.id,f.plan.id);
assert.notEqual(makeJob({...coat,styles:["通勤"],limits:["高跟"]},m).plan.id,f.plan.id);
assert.equal(makeJob({...coat,space:"侧步",styles:["运动"]},{...m,bpm:144}).plan.id,"D20");
assert.equal(makeJob({...coat,styles:["国风"],limits:["长裙"]},{...m,groove:"流动",bpm:96}).plan.id,"D13");
assert.equal(f.plan.source_hit_s,18.255);
for(const k of Object.keys(scope)){
  const job=makeJob({...coat,scope:k},m);
  assert(job.still.includes(scope[k]));
  assert(job.still.includes("B 只提供指定服装"));
  assert(job.video.includes("定妆图 F 作为唯一视频首帧")&&!job.video.includes("A 的"));
  assert(!job.video.includes("B 的")&&!job.video.includes("参考图就是"));
  assert(!job.still.includes(coat.scene) && !job.video.includes(coat.scene));
  assert(job.still.includes("水泥墙") && job.video.includes("水泥墙"));
  assert.equal(job.video.split(job.plan.anchors).length-1,7);
  const old=makeJob({...coat,scope:k,mode:"classic"},m);
  assert(old.still.includes(coat.scene)&&old.video.includes(coat.scene));
  for(const field of ["identity","garment"]){
    assert(job.still.includes(coat[field])&&job.video.includes(coat[field]));
  }
  assert(job.plan.accents.every(a=>job.video.includes(a.at.toFixed(3))));
}
for(const bad of [{scope:"全部"},{identity:" "},{limits:["假值"]},{styles:[""]},{hit:5},{start_s:-1},
  {bpm:12,hit:5},{hit:5,bpm:120},{space:"前进"},{accent:"true"},{recent:["D00"]}]){
  assert.throws(()=>validate({...coat,...bad}));
}
assert.throws(()=>makeJob({...coat,scope:"鞋",limits:["半身"]},m));
for(let i=1;i<=58;i++){
  assert(Object.values(w.styles).some(ns=>ns.includes(i)));
  assert(Object.values(w.groove).some(ns=>ns.includes(i)));
}
for(let mask=0;mask<2**limits.length;mask++){
  const tags=limits.filter((k,i)=>mask&(1<<i));
  const o={...coat,limits:tags,space:"侧步",accent:false};
  const results=shortlist(o,m);
  assert(results.length);
  for(const e of results){
    const n=Number(e.id.slice(1));
    assert(!w.hips.includes(n));
    if(tags.includes("半身"))assert(w.upper.includes(n));
    if(tags.includes("宽袖"))assert(w.sleeves.includes(n));
    if(tags.includes("硬肩"))assert(!w.avoidHighArms.includes(n));
    if(tags.includes("紧边"))assert(w.compact.includes(n));
    if(tags.some(x=>["高跟","窄裙","易滑","长裙"].includes(x)))assert(w.lowerLimited.includes(n));
    if(tags.some(x=>!["硬肩","宽袖"].includes(x)))assert.equal(e.dance.space,"固定");
  }
}
for(const id of w.upper){
  const dance=d[id-1];
  const job=makeJob({...coat,mode:"classic",limits:["半身"],recent:d.filter(row=>row!==dance).map(row=>row.id)},m);
  assert.equal(job.plan.id,dance.id);
  assert(!/[脚膝腰胯腿]/.test(job.plan.segments.map(s=>s.cue).join("")),dance.id);
}
assert.throws(()=>analyse(new Float32Array(1200),{}),/不足/);
assert.throws(()=>analyse(new Float32Array(160000),{}),/静音/);
assert.throws(()=>analyse(new Float32Array(160000),{start_s:1}),/不足/);
const x = new Float32Array(16000*28);
for(let t=13.173;t<25;t+=60/125){
  for(let i=0;i<1024;i++) x[Math.round(t*16000)+i]=Math.sin(.06*i)*Math.exp(-i/185);
}
const clip=analyse(x,{});
assert(Math.abs(clip.bpm-125)<.5&&clip.start>=12&&clip.start<16);
const beat=(clip.start+clip.hit-13.173)*125/60;
assert(Math.abs(beat-Math.round(beat))<.04);
const manual=analyse(x,{start_s:13.125,bpm:125,hit:4.848});
assert.equal(manual.start,13.125);
assert.equal(manual.hit,4.848);
console.log("OK · 58 dances, 512 restriction combinations, scope, separation, upper-body, tempo and offset.");

// An automatic trim can move to the next beat, a manual trim must not move.
const shifted=new Float32Array(16*16000);
for(let t=.173;t<15.9;t+=.5)for(let i=0;i<1024;i++)
  shifted[Math.round(t*16000)+i]=Math.sin(.06*i)*Math.exp(-i/185);
const aligned=analyse(shifted,{});
assert(Math.abs(aligned.beat_offset_s)<.002);
assert(Math.abs((aligned.start-.173)*2-Math.round((aligned.start-.173)*2))<.04);
const pinned=analyse(shifted,{start_s:0});
assert.equal(pinned.start,0);
assert(Math.abs(pinned.beat_offset_s)>.15);
assert(makeJob(coat,pinned).plan.flags.length);
const library=require("../config/look.library.example.json");
const matrix=require("../config/matching.json");
const rows=require("../config/wardrobe-library.json").items;
const walls=require("../config/cement-walls.json").walls;
for(const row of matrix.matrix) {
  const request={...library,genre:row.bgm};
  const first=makeJob(request,m).plan.record;
  const again=makeJob({...request,history:[{...first,status:"draft"}]},m).plan.record;
  assert.deepEqual(first,again);
  const next=makeJob({...request,history:[first]},m).plan.record;
  assert(row.wardrobe.includes(rows.find(w=>w.id===first.wardrobe_id).category));
  for(const k of ["wardrobe_id","wall_id","hook_id","ending","dance_id"])assert.notEqual(first[k],next[k],row.bgm+" "+k);
}
for (const w of rows) {
  const selection=makeJob({wardrobe_id:w.id},m);
  assert.equal(selection.plan.record.wardrobe_id,w.id);
  assert.equal(selection.plan.record.wall_id,w.wall_id);
  assert.equal(selection.plan.outfit_file,w.file);
  assert(selection.still.includes(w.name));
  assert.equal(w.cement_wall,w.wall_id+" "+walls.find(v=>v.id===w.wall_id).name);
}
for(const bpm of [80,96,110,120,128,144,160]) for(const hit of [4,5,6]){
  const j=makeJob(library,{...m,bpm,hit});
  assert.equal(j.plan.opening.length,4);
  assert(j.plan.opening[3].hold && j.plan.opening[3].at<2);
  assert(j.plan.segments.every(s=>s.end>s.start));
  assert.equal(j.plan.segments[6].start,9.2);
  assert.equal(j.plan.action_limit,bpm>128?7:8);
}
for(const bad of [{genre:"未知"},{wall_id:"W20"},{camera:"CAM-X"},{wardrobe_id:"WARD-999"},{mode:"other"}])
  assert.throws(()=>makeJob({...library,...bad},m));
console.log("OK · 199 outfits, all 5 styles, approved history, 3+hold, offset correction and fixed source trim.");
