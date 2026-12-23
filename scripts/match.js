/* Match observations made by Muse to the local dance catalogue. No image data is transmitted. */
"use strict";
const rules = require("../config/wardrobe.json");
const dances = require("../references/dances.json");
const Beat = require("./beat-engine.js");
const Direction = require("./direction.js");
const scope = {
  "上装":"只换上装，保留下装、鞋与未指定的配件",
  "外套":"只替换或加穿外套，保留内搭、下装和鞋",
  "下装":"只换下装，保留上装和鞋",
  "连衣装":"以连衣装整体替代原上装和下装，不叠穿旧裙或裤，保留鞋",
  "套装":"更换指定成套的上装和下装，保留鞋",
  "鞋":"只更换鞋，保留其余穿搭",
  "指定组合":"严格按下述清单更换，保留清单外的部分"
};
const space = ["固定","原地","侧步"];
const limits = ["长裙","窄裙","高跟","宽袖","硬肩","紧边","半身","下缘紧","易滑"];
const members = (d, list) => list.includes(Number(d.id.slice(1)));
function validateMusic(o) {
  for (const [key,lo,hi] of [["start_s",0,Infinity],["bpm",80,160],["hit",4,6]]) {
    if(o[key]!=null&&(!Number.isFinite(o[key])||o[key]<lo||o[key]>hi)) throw Error(key+" 超出范围。");
  }
  if ((o.bpm!=null)!==(o.hit!=null)) throw Error("校准时速度和片内主拍需一起提供。");
  if (o.bpm!=null && o.start_s==null) throw Error("校准时必须指定原曲起点。");
}
function validate(o) {
  if(!o || typeof o!=="object" || Array.isArray(o)) throw Error("需要 Muse 看图后填写的观察记录。");
  for (const key of ["identity","garment","scene"]) {
    if(typeof o[key]!=="string" || !o[key].trim()) throw Error("缺少看图记录 "+key);
  }
  if(!Object.hasOwn(scope, o.scope)) throw Error("请确认更换范围。");
  if(!space.includes(o.space)) throw Error("脚位上限应为固定、原地或侧步。");
  if(!Array.isArray(o.styles) || ![1,2].includes(o.styles.length) ||
     !o.styles.every(x=>Object.hasOwn(rules.styles,x))) throw Error("服装风格需为一到两个已有标签。");
  if(!Array.isArray(o.limits)||!o.limits.every(x=>limits.includes(x)))throw Error("请核对服装或画幅限制。");
  if(o.groove!=null&&!Object.hasOwn(rules.groove,o.groove))throw Error("律动类型不在配置内。");
  if(o.recent!=null&&(!Array.isArray(o.recent)||o.recent.some(id=>!dances.some(d=>d.id===id)))) throw Error("近期编号无效。");
  if(o.accent!=null&&typeof o.accent!=="boolean")throw Error("accent 应为布尔值。");
  validateMusic(o);
  return o;
}
function shortlist(o,m) {
  validate(o);
  const has = (...items)=>items.some(x=>o.limits.includes(x));
  const lower = has("长裙","窄裙","高跟","易滑");
  const fixed = lower || has("半身","紧边","下缘紧");
  const max = fixed ? 0 : space.indexOf(o.space);
  const groove = o.groove||m.groove;
  const ranked = dances.flatMap(d=>{
    const inGroup = k=>members(d,rules[k]);
    if(space.indexOf(d.space)>max ||
       (lower&&!inGroup("lowerLimited")) || (has("半身")&&!inGroup("upper")) ||
       (has("紧边")&&!inGroup("compact")) || (has("宽袖")&&!inGroup("sleeves")) ||
       (has("硬肩")&&inGroup("avoidHighArms")) ||
       (o.accent!==true&&inGroup("hips"))) return [];
    const match = o.styles.find(s=>members(d,rules.styles[s]));
    const wardrobe = match===undefined?0:(match===o.styles[0]?38:26);
    const delta = Math.abs(d.bpm-m.bpm);
    const tempo = Math.max(0,38-1.2*delta);
    const rhythm = members(d,rules.groove[groove])?16:0;
    const hip = inGroup("hips")&&o.accent===true?6:0;
    const variation = (o.recent||[]).includes(d.id)?-32:0;
    const score = Math.round((tempo+wardrobe+rhythm+hip+variation)*10)/10;
    const reason = [match?match+"穿搭":"优先满足动作限制",d.space+"脚位",
      "练习速度 "+d.bpm+" BPM",rhythm?groove+"律动":"按鼓点改编",hip?"肩胯优先":""].filter(Boolean).join("，");
    return [{id:d.id,name:d.name,score,reason,dance:d}];
  }).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  const fresh=ranked.filter(e=>!(o.recent||[]).includes(e.id));
  return fresh.length?fresh:ranked;

}
function makeJob(input,m) {
  const o=Direction.prepare(input,m);
  const winners=shortlist(o,m);
  if(!winners.length) throw Error("没有符合全部限制的动作，改为小幅肩部律动。");
  const d=winners[0].dance;
  if(o.limits.includes("半身")&&["下装","鞋"].includes(o.scope))throw Error("需要能看见目标衣物部位的人物图。");
  const half=o.limits.includes("半身");
  const framing=half?"保留 A 的半身取景，仅肩、肘、腕在已见区域小幅活动，不补下半身。":
    "保留 A 的全身取景和比例，头脚完整，两侧留出手臂活动空间。";
  const wardrobe=scope[o.scope]+"。目标衣物细节为"+o.garment+"。";
  const still=[
    "本次只做服装编辑，输出单人竖屏定妆图 F。A 是唯一人物和场景底图，B 只提供指定服装。",
    "按 A 保留脸型、五官比例、发型发色、肤色、身形、姿态和视线。"+o.identity+"。",
    "保留 A 的背景、透视、机位和光线。"+o.scene+"。"+framing,
    wardrobe,
    "仅编辑衣料覆盖区及必要遮挡交界，按 A 的身形重建贴合、接缝、褶皱、发丝与手指遮挡。不要照搬 B 的人脸、身材、姿势、配饰、背景或商品页文字。不要混合两张脸。"
  ].join("\n");
  const sheet=Beat.plan(d,m.bpm,m.hit);
  // Remove references to trousers, hats or off-frame movement if they are not part of the final look.
  for(const s of sheet.segments){
    s.cue=s.cue.replaceAll("裤缝两侧","身体两侧").replaceAll("裤缝","身侧").replaceAll("帽顶","头顶");
    if(d.space==="固定")s.cue=s.cue.replace("双脚比肩略宽","双脚保持首帧间距").replace("双脚平行","保持首帧脚位");
    if(half) s.cue=s.cue.replace("膝盖跟着浅弹","肩头跟着浅弹")
      .replace("接两次轻快的膝弹","肩头轻弹两次").replace("双脚稳定","身体保持稳定")
      .replace("膝盖微松","肩线放松").replace("，双脚压实","").replace("重心换至右腿","肩线微向右倾")
      .replaceAll("扶腰","回到肋侧").replaceAll("叉腰","贴肋").replaceAll("收腰","收至肋侧")
      .replaceAll("腰间","身前").replaceAll("腰边","肋侧").replaceAll("腰","肋");
  }
  const restrictions=[];
  if(!half&&o.limits.some(x=>["长裙","窄裙","高跟","易滑"].includes(x)))restrictions.push("不跨步、不深蹲、不大幅扭胯，膝部微动，稳定下摆");
  if(o.limits.includes("宽袖"))restrictions.push("袖口远离脸部，两臂不交叉");
  if(o.limits.includes("硬肩"))restrictions.push("肘部低于肩线");
  if(o.limits.includes("紧边"))restrictions.push("收窄横向动作，手臂留在画内");
  const directed=o.mode==="cement"?Direction.direct(o,m,d,sheet,scope[o.scope],restrictions):null;
  const video=[
    "使用已核对的换装定妆图 F 作为唯一视频首帧，人物从第一帧起就穿好目标服装。10 秒，9:16 竖屏，24 fps，固定机位，一镜到底，正常速度。",
    "全程保持 F 同一个人的脸、身形、肤色和发型。"+o.identity+"。服装锁定为 F 的穿搭，"+o.garment+"。"+o.scene+"。",
    framing.replace("A 的","F 的")+(half?"":Beat.space[d.space])+"所有左右按舞者本人方向。"+(restrictions.length?restrictions.join("，")+"。":""),
    "从 F 的原姿势自然进入第一拍。跟随配套 10 秒音频，片内 "+sheet.hit.toFixed(3)+" 秒踩主拍，按 "+m.bpm+" BPM 排练，提前蓄力，动作到点后回收。",
    ...sheet.segments.flatMap(s=>{
      const lines=[s.start.toFixed(3)+"–"+s.end.toFixed(3)+"s  "+s.label+"  "+s.cue];
      if(s.label==="重拍"&&sheet.accents.length)lines.push("四个半拍  "+sheet.accents.map(a=>a.at.toFixed(3)+"s "+a.cue).join("，"));
      return lines;
    }),
    "保持自然的皮肤、发丝和布料运动。眼鼻不被挡住，不转全背，不回到旧衣，不变脸，不换景，不切镜，不推近，无多余人物、穿模、字幕、水印或对白。"
  ].join("\n");
  const plan={format:"muse-dance-v1.5",...sheet,offset_s:m.start,source_hit_s:+(m.start+sheet.hit).toFixed(3),
    source:m.quality,music_loaded:true,groove:o.groove||m.groove,alternatives:winners.slice(0,3).map(({id,name,reason})=>({id,name,reason}))};
  plan.beat_offset_s=m.beat_offset_s??null;
  if(directed) return {still:directed.still,video:directed.video,plan:{...plan,...directed.details}};
  return {still,video,plan:{...plan,mode:"classic"}};
}
module.exports={validateMusic,validate,shortlist,makeJob,scope,limits};
