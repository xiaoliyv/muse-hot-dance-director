/* Ten-second planner shared by the v1.4 offline studio and v1.5 Muse workflow. */
const Beat = (() => {
  "use strict";
  const labels = ["开场", "主律动", "预备", "重拍", "回应", "收势", "结尾"];
  const space = {
    "固定": "双脚全程不离地、不前移，用肩线、手臂与移重心完成动作。",
    "原地": "只在身体下方点地、换重或提踵，不向前走，不占用额外横向空间。",
    "侧步": "横移限制在左右各一个鞋长以内，不向前走，做完回中，始终保留脚下和两侧空间。"
  };
  const round = n => Math.round(n * 1000) / 1000;
  function plan(dance, bpm, hit, loop=false) {
    if (!Number.isFinite(bpm) || bpm < 80 || bpm > 160 ||
        !Number.isFinite(hit) || hit < 4 || hit > 6) {
      throw Error("速度范围 80–160 BPM，主拍位置为片内 4–6 秒。");
    }
    const p = 60 / bpm;
    const at = i => round(hit + p*i);
    const n = dance.counts ? 2 : Math.round(1 / p);
    const last = Math.min(Math.round((9.2-hit)/p), Math.floor((9.50-hit)/p+1e-8));
    // The final pose is a 0.8 s constraint. Only the preceding change follows the grid.
    const freeze = loop ? at(last) : 9.2;
    const settle = Math.round((n+(freeze-hit)/p)/2);
    const cuts = [0,at(Math.round((-hit/p-n)/2)),at(-n),round(hit),at(n),
                  at(settle),freeze,10];
    const moves = [...dance.moves, loop
      ? "放松收势，沿最短路径回到参考图的手位、脚位与视线，让下一轮第一拍能自然接上。"
      : "保持刚才的姿势和视线至末帧，定格收尾。"];
    const beats = [];
    for (let i=-30;i<=30;i++) if (at(i)>=0 && at(i)<10) beats.push(at(i));
    const accents=(dance.counts||[]).map((cue,j)=>({at:at(j/2),cue}));
    return {id:dance.id,name:dance.name,bpm,hit:round(hit),loop,beats,accents,
      segments:labels.map((label,i)=>({label,start:cuts[i],end:cuts[i+1],cue:moves[i]}))};
  }
  function prompt(dance, sheet, anchors="") {
    let lines = [
      "10 秒竖屏舞蹈，9:16，24 fps，实时速度，固定机位，一镜到底。参考图就是第 0 帧。",
      "保留原图可见的面容、发色、服装、配饰、鞋款、背景和光线，不添加道具。" + anchors.trim(),
      "全身构图，头脚完整，膝盖微屈，左右均以舞者本人为准。" + space[dance.space],
      sheet.bpm+" BPM。主鼓点在片内 "+sheet.hit.toFixed(3)+" 秒。预备动作提前完成，重拍开头立即给出最清楚的动作落点，随后释放。"
    ];
    if(sheet.accents.length)
      lines.push("一位成年舞者，"+(dance.trend?dance.trend.focus:"韩风舞台律动")+"。以全身轮廓看清肩、胯和脚步配合，避免局部特写。");
    for (const s of sheet.segments){
      lines.push(s.start.toFixed(3)+"–"+s.end.toFixed(3)+"s  "+s.label+"  "+s.cue);
      if(s.label==="重拍" && sheet.accents.length)
        lines.push("　两拍内的四个半拍依次为 "+sheet.accents.map(a=>a.at.toFixed(3)+"s "+a.cue).join("，")+"。");
    }
    lines.push("保持真实手机拍摄的皮肤纹理和运动模糊。无切镜、变焦、服装变化、手指畸变、肢体穿模、字幕、水印或对白。");
    return lines.join("\n");
  }

  // Compare onset patterns in low drums, broadband percussion, and high transients.
  // 5 ms bins, normalized autocorrelation, then fit a constant-tempo grid.
  function detect(samples, rate, details=false) {
    const stride = Math.max(1, Math.round(rate*0.005)), hz = rate/stride;
    const count = Math.floor(samples.length/stride);
    if (count < 7*hz) return null;
    const env = [new Float64Array(count),new Float64Array(count),new Float64Array(count)];
    const a = 1-Math.exp(-2*Math.PI*165/rate);
    let low=0, prev=0, peak=0;
    for(let k=0;k<count;k++){
      let e1=0,e2=0,e3=0;
      for(let j=k*stride;j<(k+1)*stride;j++){
        const x=samples[j];
        low += a*(x-low);
        e1+=low*low; e2+=x*x; e3+=(x-prev)**2; prev=x;
      }
      env[0][k]=Math.sqrt(e1/stride); env[1][k]=Math.sqrt(e2/stride);
      env[2][k]=Math.sqrt(e3/stride); peak=Math.max(peak,env[1][k]);
    }
    if (peak<0.0005) return null;
    const on = new Float64Array(count);
    env.forEach((band,b)=>{
      const flux = new Float64Array(count);
      let sum=0;
      for(let i=3;i<count;i++){
        flux[i]=Math.max(0,Math.log(band[i]+0.008*peak)-Math.log(band[i-3]+0.008*peak));
        sum+=flux[i]*flux[i];
      }
      const scale=Math.sqrt(sum/count);
      if(scale<0.005) return;
      for(let i=0;i<count;i++) on[i]+=[1.35,1,0.68][b]*Math.min(6,flux[i]/scale);
    });
    const curve = Float64Array.from(on,(_,i)=>{
      let s=0;
      for(let j=-4;j<=4;j++)s+=(on[i+j]||0)*(5-Math.abs(j));
      return s/25;
    });
    const avg=curve.reduce((x,y)=>x+y,0)/count;
    const x = curve.map(v=>Math.max(0,v-avg*1.12));
    function corr(d){
      const lag=Math.floor(d), frac=d-lag;
      let dot=0,xx=0,yy=0;
      for(let i=0;i<count-lag-1;i++){
        const v=x[i],w=x[i+lag]*(1-frac)+x[i+lag+1]*frac;
        dot+=v*w; xx+=v*v; yy+=w*w;
      }
      return dot/Math.sqrt(xx*yy+1e-10);
    }
    let best=0, bpm=120;
    for(let step=800;step<=1600;step++){
      const lag=hz*600/step;
      const score=(corr(lag)+0.7*corr(2*lag)+0.45*corr(3*lag)+0.3*corr(4*lag))/2.45;
      if(score>best){best=score;bpm=step/10;}
    }
    if(best<0.19)return null;
    // The two endpoints are octave-related. Prefer 160 if the intervening beats are just as strong.
    if (bpm===80 && corr(60*hz/160)>0.94*corr(60*hz/80)) bpm=160;
    const period=60*hz/bpm;
    let phase=0, max=-1;
    for(let i=0;i<period;i++){
      let score=0, num=0;
      for(let t=i;t<count-1;t+=period){score+=x[Math.round(t)];num++;}
      score/=Math.max(1,num);
      if(score>max){max=score;phase=i;}
    }
    let hit=5, strength=-1;
    for(let i=phase;i<count;i+=period){
      const t=i/hz;
      if(t<4.02||t>5.98)continue;
      const w=x[Math.round(i)]*(1-0.24*Math.abs(t-5));
      if(w>strength){hit=t;strength=w;}
    }
    if (strength<=0) hit=(phase+Math.round((5*hz-phase)/period)*period)/hz;
    const detail = details ? {confidence:best, direct:strength>0, punch:Math.max(0,strength)/(avg+0.0001)} : {};
    return {...detail,bpm,hit:round(hit),quality:best>=0.5?"拍点较清楚":"需试听校准"};
  }
  function tapBpm(taps) {
    if(taps.length<4)return null;
    const gaps=taps.slice(1).map((t,i)=>t-taps[i]).sort((a,b)=>a-b);
    const mid=Math.floor(gaps.length/2);
    const gap=gaps.length%2?gaps[mid]:(gaps[mid-1]+gaps[mid])/2;
    const bpm=Math.round(600000/gap)/10;
    return bpm>=80&&bpm<=160?bpm:null;
  }
  return {plan,prompt,detect,tapBpm,space};
})();
if(typeof module!=="undefined" && module.exports)module.exports=Beat;
