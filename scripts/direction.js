/* One target look for still, motion and review. All choices stay local. */
"use strict";
const director = require("../config/director.json");
const character = require("../config/character.json");
const wardrobe = require("../config/wardrobe-library.json").items;
const walls = require("../config/cement-walls.json").walls;
const matching = require("../config/matching.json");
const choreography = require("../config/choreography.json");
const cameras = require("../config/camera.json").levels;
const templates = require("../config/prompt-templates.json");
const Beat = require("./beat-engine.js");

function lookup(items, id, label) {
  const match = items.find(row=>row.id===id);
  if (!match) throw Error(label+"编号无效。");
  return match;
}
function history(o) {
  const entries = o.history ?? [];
  if (!Array.isArray(entries) || entries.some(v=>!v || typeof v!=="object" || Array.isArray(v)))
    throw Error("history 只接受已采用的任务记录数组。");
  return entries.filter(v=>!v.status || v.status==="accepted");
}
function getRow(o) {
  if(o.genre==null) return null;
  const row=matching.matrix.find(m=>m.bgm===o.genre);
  if(!row) throw Error("未知曲风，请从配套表选择，或省略 genre。");
  return row;
}
function selectOutfit(o, music) {
  if(!o.wardrobe_id) return null;
  if(o.wardrobe_id!=="auto") return lookup(wardrobe,o.wardrobe_id,"服装");
  const row=getRow(o);
  const used=history(o).map(v=>v.wardrobe_id);
  const recent=new Set(used);
  const fits=wardrobe.filter(w=>!row || row.wardrobe.includes(w.category));
  const fresh=fits.filter(w=>!recent.has(w.id));
  // After exhausting a category, restart in least-recently-used order.
  const oldest=Math.min(...fits.map(w=>used.lastIndexOf(w.id)));
  const options=fresh.length?fresh:fits.filter(w=>used.lastIndexOf(w.id)===oldest);
  const score=w=>Math.abs(w.bgm.bpm-music.bpm);
  if(!options.length) throw Error("没有与曲风匹配的服装。");
  return options.sort((a,b)=>score(a)-score(b)||a.id.localeCompare(b.id))[0];
}
function prepare(input,music) {
  if(!input || typeof input!=="object" || Array.isArray(input)) throw Error("缺少观察记录。");
  const o={mode:"cement",...input};
  if(!["cement","classic"].includes(o.mode)) throw Error("mode 只接受 cement 或 classic。");
  if(o.mode==="classic"){
    if(o.wardrobe_id)throw Error("经典模式请直接填写服装描述。");
    return o;
  }
  if(o.limits!=null&&!Array.isArray(o.limits)) throw Error("limits 需要数组。");
  if(o.limits?.includes("半身")) throw Error("默认模式需要全身定妆图。保留半身时请明确选择 classic。");
  if(o.wardrobe_id==="auto" && o.garment) throw Error("已指定服装描述，请去掉 auto 或改为指定服装编号。");
  const row=getRow(o), outfit=selectOutfit(o,music);
  if(o.wall_id!=null) lookup(walls,o.wall_id,"墙面");
  if(o.camera!=null) lookup(cameras,o.camera,"运镜");
  if(o.hook_id!=null) lookup(choreography.hooks,o.hook_id,"开场");
  for(const key of ["shoes","accessories","makeup","hairstyle","ending","signature_move"]){
    if(o[key]!=null && (typeof o[key]!=="string"||!o[key].trim()))throw Error("请填写有效的 "+key);
  }
  if(o.identity==null) {
    const a=character.locked_anchors;
    o.identity=a.face+"，"+a.skin_and_body;
    o.hairstyle??=a.hairstyle;
    o.makeup??=a.makeup;
    o.accessories??=a.accessories.join("、");
    o.reference=character.default_character_reference;
  } else o.reference="A";
  if(outfit) {
    o.garment??=outfit.name+"，按服装图还原颜色、面料、领口、袖口、长度和剪裁";
    o.scope??="指定组合";
    o.styles??=matching.profiles[outfit.category];
    const limits=new Set(o.limits??[]);
    if(/旗袍|长裙|长礼服|包臀/.test(outfit.name)) limits.add("窄裙");
    if(/宽袖/.test(outfit.name)) limits.add("宽袖");
    o.limits=[...limits];
    o.space??="固定";
  }
  // Add douyin hip dance specific logic
  if(outfit && outfit.category === "女团擦边") {
    o.douyin_hip_dance = true;
    o.genre = "抖音擦边女团舞";
    // BPM adaptive selection
    if(music && music.bpm) {
      if(music.bpm >= 96 && music.bpm <= 108) {
        o.dance_style = "慢扭定格";
        o.preferred_dances = ["D64", "D66"];
      } else if(music.bpm > 108 && music.bpm <= 128) {
        o.dance_style = "标准卡点";
        o.preferred_dances = ["D59", "D60", "D61", "D63"];
      } else if(music.bpm > 128) {
        o.dance_style = "快节奏";
        o.preferred_dances = ["D62", "D65"];
      }
    }
  }
  if(o.scene==null) o.scene="原图场景仅供观察";
  const recent=history(o).slice(-20).map(v=>v.dance_id).filter(Boolean);
  if(recent.length && Array.isArray(o.recent??[])) o.recent=[...new Set([...(o.recent??[]),...recent])];
  o.outfit=outfit;
  o.matrix=row;
  return o;
}
function pick(options, previous) {
  return options.find(v=>v!==previous) ?? options[0];
}
function direct(o,m,d,sheet,scope,restrictions) {
  const last=history(o).at(-1) || {}, fit=o.matrix;
  const category=o.outfit?.category;
  const safe=o.accent!==true || o.limits.length>0;
  const styles=new Set(o.styles);
  const preferred=fit?.hook.match(/HOOK-[A-D]/g) ||
    choreography.hooks.filter(h=>h.fit.includes(category)).map(h=>h.id);
  if(!preferred.length) preferred.push(styles.has("国风")?"HOOK-D":styles.has("甜美")?"HOOK-B":"HOOK-A");
  const hookId=o.hook_id || pick([...preferred,"HOOK-C","HOOK-A"],last.hook_id);
  const hook=lookup(choreography.hooks,hookId,"开场");
  const template=templates.templates.find(v=>v.hook===hookId);
  let mid=fit?.mid.match(/^MID-[A-Z]+/)[0] ||
    choreography.mid_lines.find(v=>v.fit.includes(category))?.id || template.mid;
  // Add douyin hip dance specific mid line selection
  if(o.douyin_hip_dance) {
    mid = "MID-BODY"; // Use body line for hip dance
  }
  const preferredWall=o.outfit?.wall_id;
  const allowed=fit?.wall_ids || walls.map(v=>v.id);
  const ordered=allowed.includes(preferredWall)?[preferredWall,...allowed]:allowed;
  const freshLight=ordered.filter(id=>lookup(walls,id,"墙面").light!==last.light);
  const choices=freshLight.length?freshLight:ordered;
  const wall=lookup(walls,o.wall_id||pick(choices,last.wall_id),"墙面");
  const wallText=[wall.wall,wall.light,wall.ground].join("，");
  const cameraIds=fit?.camera.match(/CAM-[A-D]/g) || template.camera.split("/");
  const camera=lookup(cameras,o.camera || (o.limits.length?"CAM-A":pick([...cameraIds,"CAM-A"],last.camera)),"运镜");
  const ending=o.ending || pick(safe ? ["正面微笑，肩线落稳","正面抬眼，肩线呼应首帧"] :
    choreography.endings.filter(x=>x!=="飞吻"),last.ending);
  const signature=o.signature_move || sheet.segments[3].cue;
  const fc=director.framing;
  const scene=templates.scene_block.replace("{水泥墙锚点}",wallText)
    .replace("头顶画高28%",camera.id==="CAM-B"?"头顶画高30%":"头顶画高28%");
  const outfit=o.garment;
  const shoes=o.shoes || (o.scope==="鞋"?o.garment:
    o.limits.includes("高跟")?"保留已指定的高跟鞋":
    o.outfit||o.reference!=="A"?"搭配服装的平底舞鞋，核对后固定":"按指定穿搭保留鞋款");
  const anchors="〔"+[o.identity,"发型"+(o.hairstyle||"与首帧一致"),"服装"+outfit,
    "配饰"+(o.accessories||"仅保留可见项"),"妆容"+(o.makeup||"按参考图"),"鞋款"+shoes,
    "水泥墙"+wallText].join("，")+"〕";
  const actions=[...hook.actions];
  if(o.limits.length || (d.space==="固定" && hook.id==="HOOK-B")) {
    actions[0]=last.opening_gesture==="目光落向镜头，右肩轻落"?"微笑抬眼，肩线向左轻摆":"目光落向镜头，右肩轻落";
    actions[1]="肩线回中";
    actions[2]="左肩应拍";
    actions[3]="保持肩线，抬眼停住";
  }
  // Add douyin hip dance specific action guidance
  if(o.douyin_hip_dance) {
    const hipDanceGuidance = choreography.douyin_hip_dance;
    if(hipDanceGuidance) {
      // Add eye contact guidance
      actions.push("眼神主动勾镜头，挑眉微笑");
      // Add hip bounce guidance
      actions.push("臀部弹跳有弹簧感，频率匹配BPM");
    }
  }
  const p=60/m.bpm;
  const times=[0,p,2*p,Math.min(1.75,(p>.58?2.5:3)*p)];
  const opening=times.map((at,i)=>({at:+at.toFixed(3),cue:actions[i],hold:i===3}));
  const guidance=opening.map(v=>v.at.toFixed(3)+"s "+v.cue).join("，");
  const density=choreography.action_density;
  const cap=density.max_main_actions_10s-(m.bpm>128?1:0);
  const move=camera.move;
  const sceneNote=camera.id==="CAM-B"?"微推镜头请预留上方和鞋底余量。":"";
  const garmentRule=o.outfit&&o.scope==="指定组合"?"用 B 的完整穿搭替换原衣，鞋款按本次锚点。":
    (o.shoes||o.reference!=="A" ? scope.replace("，保留鞋","，鞋款按锚点").replace("、鞋与","与").replace("、下装和鞋","和下装") : scope)+"。";
  const still=[
    "输出竖屏 9:16 单人定妆图 F。A 仅用于人物一致性，B 只提供指定服装。保留面部、身形与已核对的配饰。忽略 B 的模特、背景、发型和道具。",
    garmentRule,
    "将场景替换为以下水泥墙，移除室内物品和原背景。"+scene+sceneNote,
    "第 0 帧已在动作中。"+actions[0]+"。全身可见，双脚完整，两侧为手臂留空间。"+anchors.replace("发型与首帧一致","发型按人物参考图"),
    "手机自然光质感，保留发丝、皮肤纹理与布料褶皱。无字幕、文字、水印、过度修饰。"
  ].join("\n");
  sheet.segments[0].end=2;
  sheet.segments[1].start=2;
  sheet.segments[0].cue=guidance+"，最后一个点保持姿态，衔接下一段。";
  if(m.bpm>128)sheet.segments[2].cue="延续上一动作，仅减幅蓄力，不增加新手势。";
  sheet.segments[3].cue=signature;
  sheet.segments[5].cue="沿上段动作收势，8.6 秒后减速，回到正面，为"+ending+"留出时间。";
  sheet.segments[6].cue=ending+"，呼应开场，保持至 10.000 秒，只允许自然眨眼。";
  if(o.signature_move) sheet.accents=[];
  const flags=[];
  if(!fit && o.outfit)flags.push("未指定曲风，按速度筛选服装，请复核穿搭与音乐是否协调。");
  if(o.outfit&&fit&&!fit.wardrobe.includes(category)) flags.push("指定服装与曲风推荐不一致，已保留指定服装。");
  if(Math.abs(m.beat_offset_s||0)>.02) flags.push("起点与估计节拍相差 "+Math.abs(m.beat_offset_s).toFixed(3)+" 秒，先试听校准。");
  if(o.douyin_hip_dance) {
    flags.push("抖音擦边女团舞模式:眼神要主动勾镜头,臀部动作要有弹簧感,注意BPM自适应。");
  }
  const line=lookup(choreography.mid_lines,mid,"中段");
  const rhythm=safe?"中段保持轻盈，动作幅度服从穿搭和脚位限制。" :
    ({"MID-BODY":"中段强调肩线和重心对拍。","MID-QIPAO":"中段强调身韵，避免迈大步。","MID-SKIRT":"中段强调轻快节奏，保持下摆稳定。"}[line.id]);
  const approach=d.space!=="固定" && !o.limits.length && camera.id!=="CAM-B";
  const footwork=approach ? "前 7.6 秒"+Beat.space[d.space]+"收尾按构图预检决定是否前移。" : Beat.space[d.space];
  const video=[
    "【构图待核对】使用已核对的定妆图 F 作为唯一视频首帧。10 秒，9:16，24 fps，实时速度，单人全身一镜到底。",
    scene+" "+move+"。"+camera.limits+"。"+footwork+restrictions.join("，"),
    rhythm+"左右以舞者为准。"+m.bpm+" BPM，片内 "+sheet.hit.toFixed(3)+" 秒落主拍。每拍一个主动作，全片最多 "+cap+
      " 个主动作，手势主导的比例不超过 "+Math.round(density.gesture_ratio_max*100)+"%。重拍分解属于同一组动作。保持自然皮肤、发丝与布料质感。",
    ...sheet.segments.map((v,i)=>{
      const halves=i===3&&sheet.accents.length?" 半拍分解 "+sheet.accents.map(a=>a.at.toFixed(3)+"s "+a.cue).join("，"):"";
      return v.start.toFixed(3)+"–"+v.end.toFixed(3)+"s "+v.label+" "+v.cue+halves+" "+anchors;
    }),
    templates.negative+"保持穿搭完整，避免遮挡五官，禁止换人、换景、切镜、文字、水印和对白。"
  ].join("\n");
  const record={dance_id:d.id,wardrobe_id:o.outfit?.id||null,wall_id:wall.id,hook_id:hookId,mid_line_id:mid,
    camera:camera.id,ending,signature_move:signature,bpm:m.bpm,opening_gesture:actions[0],light:wall.light,
    douyin_hip_dance:o.douyin_hip_dance||false,dance_style:o.dance_style||null};
  return {still,video,details:{mode:"cement",director_version:director.version,reference:o.reference,
    outfit_file:o.outfit?.file||null,genre:fit?.bgm||null,space:d.space,approach,opening,record,flags,
    anchors,framing:{head:fc.head_range,shoes:fc.shoe_pass_range,min_height:fc.person_min_height},
    template_id:template.id,action_limit:cap,gesture_ratio_max:density.gesture_ratio_max,
    douyin_hip_dance:o.douyin_hip_dance||false,dance_style:o.dance_style||null}};
}
module.exports={prepare,direct};
