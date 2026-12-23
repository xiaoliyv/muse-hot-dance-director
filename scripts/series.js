/* Append only when the operator chooses a take. No history is updated during planning. */
"use strict";
const fs=require("node:fs"),path=require("node:path");
function readHistory(file) {
  const raw=fs.readFileSync(file,"utf8").replace(/^\uFEFF/,"");
  const rows=raw.split(/\r?\n/).filter(s=>s.trim()).map(s=>JSON.parse(s));
  if(rows.some(r=>r?.status!=="accepted"||!r.dance_id||!r.wall_id))throw Error("无法识别台账记录。");
  return rows;
}
function accept(job,file) {
  const plan=JSON.parse(fs.readFileSync(path.join(job,"plan.json"),"utf8"));
  if(!plan.record || plan.mode!=="cement")throw Error("请选择带有导演记录的水泥墙任务。");
  const gate=JSON.parse(fs.readFileSync(path.join(job,"preflight.json"),"utf8"));
  if(gate.status!=="pass")throw Error("请先完成构图复核。");
  const items=fs.existsSync(file)?readHistory(file):[];
  if(items.some(r=>r.task===path.resolve(job)))throw Error("此任务已经入账。");
  const row={...plan.record,task:path.resolve(job),status:"accepted",accepted_at:new Date().toISOString()};
  const newline=items.length && !fs.readFileSync(file,"utf8").endsWith("\n")?"\n":"";
  fs.appendFileSync(file,newline+JSON.stringify(row)+"\n","utf8");
  return row;
}
module.exports={readHistory,accept};
if(require.main===module) {
  try {
    if(process.argv.length!==4)throw Error("用法  node scripts/series.js 已采用任务目录 台账.jsonl");
    console.log("已采用",accept(process.argv[2],process.argv[3]).dance_id);
  }catch(e){console.error(e.message);process.exitCode=1;}
}
