"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const Beat=require("../scripts/beat-engine.js");
const all=require("../references/dances.json");
assert.equal(all.length,58);
assert.equal(new Set(all.map(d=>d.name)).size,58);
assert.equal(new Set(all.map(d=>d.style)).size,12);
for (let i=0;i<6;i++)assert.equal(new Set(all.map(d=>d.moves[i])).size,58);
for(const d of all){
  assert.ok(Beat.space[d.space] && d.fallback && d.caption);
  const s=Beat.plan(d,d.bpm,5);
  assert.equal(s.segments[3].start,5);
  assert(Beat.prompt(d,s).includes(d.moves[3]));
  assert(Beat.plan(d,d.bpm,5,true).segments[6].cue.includes("参考图"));
}
for(let b=80;b<=160;b+=.5)for(let i=400;i<=600;i++){
  const hit=i/100,s=Beat.plan(all[0],b,hit);
  assert.equal(s.segments[0].start,0);
  assert.equal(s.segments[6].end,10);
  assert.equal(s.segments[3].start,hit);
  assert.equal(s.segments.length,7);
  assert.equal(s.segments[6].start,9.2);
  assert(Beat.plan(all[31],b,hit).segments[6].start===9.2);
  for(const seg of s.segments){
    if(seg.start>0 && seg!==s.segments[6])assert(s.beats.includes(seg.start));
    assert(seg.end-seg.start>=.499);
  }
}
for(const d of all.slice(30)){
  assert.equal(d.counts.length,4);
  for(const b of [80,93,108,120,125.5,144,160]) for(const h of [4,4.257,5,5.818,6]){
    const plan=Beat.plan(d,b,h);
    assert.equal(plan.accents.length,4);
    assert(plan.segments.every(x=>x.end>x.start));
    plan.accents.forEach((x,i)=>{
      assert(Math.abs(x.at-(h+30*i/b))<.00051);
      assert.equal(x.cue,d.counts[i]);
      assert(x.at<plan.segments[3].end);
      assert(Beat.prompt(d,plan).includes(x.at.toFixed(3)+"s "+x.cue));
    });
    assert(!Beat.prompt(d,plan).includes(d.song));
    if(d.trend){
      assert(!Beat.prompt(d,plan).includes(d.trend.keyword));
      assert(!Beat.prompt(d,plan).includes("韩风舞台律动"));
      assert(Beat.prompt(d,plan).includes(d.trend.focus));
    }
  }
}
assert.equal(Beat.tapBpm([0,500,1000,1500,2000]),120);
assert.equal(Beat.tapBpm([0,500]),null);
assert.equal(Beat.detect(new Float32Array(160000),16000),null);
for(const speed of [80,86.5,90,96,102,108,117,120,126,132,140,144,150,156,160]){
  const x=new Float32Array(160000);
  for(let t=.15;t<10;t+=60/speed)
    for(let i=0;i<1024;i++) x[Math.round(t*16000)+i]=Math.sin(0.04*i)*Math.exp(-i/160);
  const guess=Beat.detect(x,16000);
  assert(Math.abs(guess.bpm-speed)<.6,JSON.stringify({speed,guess}));
  const periods=(guess.hit-.15)*speed/60;
  assert(Math.abs(periods-Math.round(periods))*60/speed<.022);
}
if(process.argv[2]){
  const raw=fs.readFileSync(process.argv[2]);
  const estimated=Beat.detect(new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4),16000);
  console.log("Sample audio, first 10s estimate:",estimated);
}
console.log("OK: 58 dances, 12 styles, 32,361 timing grids, silence, tap and 15 pulse tracks.");
const backing=require("../scripts/accompaniment.js");
for(const tempo of [96,120,144]){
  const channels=backing(tempo);
  for(const ch of channels){
    assert.equal(ch.length,441000);
    assert(ch.every(v=>Number.isFinite(v)&&Math.abs(v)<1));
  }
  const estimated=Beat.detect(channels[0],44100);
  assert(Math.abs(estimated.bpm-tempo)<.25);
  assert(Math.abs(estimated.hit-5)<.03);
}
console.log("OK: 3 rehearsal tracks, stereo PCM, 10 seconds, 5-second hit.");
