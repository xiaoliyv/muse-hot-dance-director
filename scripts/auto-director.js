#!/usr/bin/env node
/* Node 18+ and FFmpeg. Muse supplies visual observations. All DSP stays local. */
"use strict";
const fs=require("node:fs"), path=require("node:path"), {spawnSync}=require("node:child_process");
const Beat=require("./beat-engine.js"), Match=require("./match.js");
const RATE=16000, TEN=RATE*10, MAX_SECONDS=600;
function decode(file,extra,cap) {
  const result=spawnSync("ffmpeg",["-v","error","-nostdin","-protocol_whitelist","file,pipe","-i",path.resolve(file),
    "-map","0:a:0","-vn",...extra,"pipe:1"],{maxBuffer:cap,timeout:90000});
  if(result.error||result.status!==0)throw Error("BGM 解码失败。"+(result.error?.message||result.stderr.toString().slice(-220)));
  return result.stdout;
}
// Pre-rank 10 s excerpts at 0.5 s strides by active levels, contrast and central transients.
// Run the costlier beat detector only on shortlisted and evenly distributed windows.
function candidates(x) {
  const end=x.length-TEN, block=RATE/50, bars=[];
  let prev=0;
  for(let i=0;i+block<=x.length;i+=block) {
    let power=0;
    for(let j=i;j<i+block;j++)power+=x[j]*x[j];
    const rms=Math.sqrt(power/block);
    bars.push([rms,Math.max(0,rms-prev)]);
    prev=rms;
  }
  const list=[];
  function windowAt(i) {
    const a=Math.floor(i/block);
    let level=0, peak=0, flux=0, first=0, last=0, quiet=0;
    for(let j=0;j<500;j++){
      const [r,t]=bars[a+j]; level+=r; flux+=t;
      if(j<50) first+=r;
      if(j>=450) last+=r;
      if(j>=201&&j<=299)peak=Math.max(peak,t);
      if(r<.0004)quiet++;
    }
    const balance=Math.min(1,Math.min(first,last)*10/(level+1e-7));
    const interest=(level/500+flux/200+peak*.35)*(.4+.6*balance)*(1-quiet/500);
    return {i,interest,quiet};
  }
  for(let i=0;i<end;i+=RATE/2)list.push(windowAt(i));
  list.push(windowAt(end));
  if(list.length<=22)return list;
  const selected=[];
  for(const w of [...list].sort((a,b)=>b.interest-a.interest)){
    if(selected.every(u=>Math.abs(w.i-u.i)>=RATE*2))selected.push(w);
    if(selected.length===12)break;
  }
  for(let i=0;i<=9;i++){
    const w=list[Math.round(i*(list.length-1)/9)];
    if(!selected.includes(w))selected.push(w);
  }
  return selected;
}
function analyse(x,o) {
  if(x.length<TEN)throw Error("音乐不足 10 秒。优先保留原片段，改用短版编排或补充更长音频。");
  const idx=Math.round((o.start_s??0)*RATE);
  if(idx+TEN>x.length)throw Error("所选起点后不足 10 秒。");
  const list=o.start_s!=null?candidates(x.subarray(idx,idx+TEN)).map(w=>({...w,i:idx})):candidates(x);
  const highest=Math.max(...list.map(w=>w.interest),1e-6);
  let winner;
  for(const w of list) {
    if(w.interest<.0001 || w.quiet===500)continue;
    const data=x.subarray(w.i,w.i+TEN);
    const guess=Beat.detect(data,RATE,true);
    if(o.bpm==null&&(!guess||!guess.direct))continue;
    const bpm=o.bpm??guess.bpm, hit=o.hit??guess.hit;
    const groove=(bpm<105&&Number(guess?.punch||0)<3)?"流动":
      (bpm>=128||Number(guess?.punch||0)>3.5)?"切拍":"弹跳";
    const score=(guess?.confidence||0)*.48 + w.interest/highest*.24 +
      Math.min(1,(guess?.punch||0)/6)*.12 + (1-w.quiet/500)*.16;
    if(!winner||score>winner.score)winner={score,start:w.i/RATE,bpm,hit,groove,
      quality:o.bpm!=null?"指定校拍值":"自动估拍 · "+guess.quality};
  }
  if(!winner)throw Error("此段静音或没有找到可靠的中心鼓点。换段试听或用已校对的起点、BPM 与片内主拍，勿假报实测。");
  // Shift only auto-selected excerpts. Keep an explicitly requested offset sample-exact.
  const period=60/winner.bpm;
  const phase=winner.hit-Math.round(winner.hit/period)*period;
  if(o.start_s==null && Math.abs(phase)>.02){
    const from=Math.round(winner.start*RATE);
    const shifts=[phase,phase-period,phase+period].map(t=>Math.round(t*RATE))
      .filter(n=>from+n>=0 && from+n+TEN<=x.length && winner.hit-n/RATE>=4 && winner.hit-n/RATE<=6);
    if(shifts.length){
      const delta=shifts[0];
      winner.start=(from+delta)/RATE;
      winner.hit=+(winner.hit-delta/RATE).toFixed(3);
    }
  }
  winner.beat_offset_s=+(winner.hit-Math.round(winner.hit/period)*period).toFixed(3);
  return winner;
}
function run(look,file,out) {
  if(!look||typeof look!=="object"||Array.isArray(look))throw Error("需要观察记录。");
  Match.validateMusic(look);
  if(fs.existsSync(out))throw Error("输出目录已存在，请换一个新目录。");
  if(!fs.statSync(file).isFile())throw Error("需要本地音频文件。");
  const bytes=decode(file,["-t",String(MAX_SECONDS+1),"-ac","1","-ar","16000","-f","f32le"],(MAX_SECONDS+2)*RATE*4);
  const x=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4);
  if(x.length>RATE*MAX_SECONDS)throw Error("音频超过 10 分钟，请先截出要用的部分。");
  const m=analyse(x,look);
  const job=Match.makeJob(look,m);
  // Trim by sample count after decoding. Never reapply the source offset in the video step.
  const rate=48000, from=Math.round(m.start*rate);
  const audio=decode(file,["-af","aresample=48000,atrim=start_sample="+from+":end_sample="+(from+rate*10)+",asetpts=PTS-STARTPTS",
    "-ac","2","-ar","48000","-f","s16le"],rate*44);
  if(Math.abs(audio.length-40*rate)>4*48)throw Error("无法取得完整 10 秒音轨。");
  const wav=Buffer.alloc(44+40*rate);
  wav.write("RIFF"); wav.writeUInt32LE(wav.length-8,4);wav.write("WAVEfmt ",8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);
  wav.writeUInt32LE(rate,24);wav.writeUInt32LE(4*rate,28);wav.writeUInt16LE(4,32);
  wav.writeUInt16LE(16,34);wav.write("data",36);wav.writeUInt32LE(wav.length-44,40);audio.copy(wav,44);
  const motion=job.plan.mode==="cement"?"motion.draft.txt":"motion.txt";
  fs.mkdirSync(out,{recursive:false});
  for(const [name,content] of Object.entries({"music.wav":wav,"still.txt":job.still,[motion]:job.video,
      "plan.json":JSON.stringify(job.plan,null,2)}))
    fs.writeFileSync(path.join(out,name),content,{flag:"wx"});
  return job.plan;
}
module.exports={run,analyse,candidates};
if(require.main===module){
  try{
    if(![5,6].includes(process.argv.length))throw Error("用法  node scripts/auto-director.js look.json BGM.mp3 新目录 [台账.jsonl]");
    const [look,file,out,series]=process.argv.slice(2);
    const input=JSON.parse(fs.readFileSync(look,"utf8").replace(/^\uFEFF/,""));
    if(series)input.history=require("./series.js").readHistory(series);
    const p=run(input,file,out);
    console.log(p.id,p.name,p.alternatives[0].reason);
    console.log(p.source,"·",p.bpm,"BPM · 原曲起点",p.offset_s,"s · 片内主拍",p.hit,"s · 原曲主拍",p.source_hit_s,"s");
    if(p.record)console.log(p.record.wardrobe_id||"自选服装",p.record.wall_id,p.record.camera,p.record.hook_id);
    for(const note of p.flags||[]) console.warn(note);
    console.log(p.mode==="cement"?"请先按 still.txt 制作定妆图 F，再用 preflight.py --job 复核坐标并输出 motion.txt。":"已生成经典模式任务。");
  }catch(e){console.error(e.message);process.exitCode=1;}
}
