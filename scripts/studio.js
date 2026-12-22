(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const all = JSON.parse($("data").textContent);
  const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
  const text = (id,s) => { $(id).textContent=s; };
  let dance=all.find(d=>d.id==="D39")||all[0], choices=all, sheet, bpm=dance.bpm, hit=5, pinned=false;
  let buffer=null, ctx, offset=0, taps=[], trackName="", loading=0;
  let bins=[], nodes=[], run=null, raf=0, active=-1, clock=0, source="推荐速度";
  const sec = n=>n.toFixed(3);
  const status = s=>text("status",s);
  function element(tag,content,className=""){
    const el=document.createElement(tag);
    el.textContent=content;el.className=className;
    return el;
  }
  function toggleSelected(){
    for(const el of $("choices").children)
      if (el.dataset.id) el.setAttribute("aria-pressed",String(el.dataset.id===dance.id));
  }
  function select(d){
    stop();
    dance=d;
    if(!pinned){bpm=d.bpm;hit=5;source="推荐速度";}
    toggleSelected();update();
    text("notice","");
  }
  const peak=d=>d.trend.history.reduce((a,b)=>b.rank<a.rank?b:a);
  const stamp=t=>t.date.slice(5).replace("-","/")+" 第 "+t.rank+" 名";
  function filter(){
    const isTrend=$("style").value==="抖音卡点";
    $("trending").setAttribute("aria-pressed",String(isTrend));
    $("trendFilters").hidden=!isTrend;
    $("edition").hidden=!isTrend;
    const q=$("search").value.trim().toLowerCase();
    choices=all.filter(d=>["style","level","space"].every(k=>!$(k).value||$(k).value===d[k])
       &&(!isTrend||!$("focusType").value||d.trend?.focus===$("focusType").value)
       &&[d.id,d.name,d.song||"",d.trend?.focus||"",...d.moves,...(d.counts||[])].join(" ").toLowerCase().includes(q));
    if(isTrend&&$("rankBy").value==="recent"){
      choices.sort((a,b)=>b.trend.history[0].date.localeCompare(a.trend.history[0].date)
        ||a.trend.history[0].rank-b.trend.history[0].rank);
    }
    if(isTrend&&$("rankBy").value==="rank"){
      choices.sort((a,b)=>peak(a).rank-peak(b).rank||b.trend.history.length-a.trend.history.length);
    }
    $("choices").replaceChildren();
    for(const d of choices){
      const el=element("button","","choice");
      el.dataset.id=d.id;
      el.append(element("em",d.id),d.name,element("span",d.style+" · "+d.space+" · "+d.level+" · "+d.bpm));
      if(d.trend){
        const stampText=$("rankBy").value==="rank"&&isTrend?stamp(peak(d)):stamp(d.trend.history[0]);
        el.append(element("span",d.trend.keyword+" · "+stampText));
      }
      el.onclick=()=>select(d);$("choices").append(el);
    }
    $("kpop").setAttribute("aria-pressed",String($("style").value==="韩风胯舞"));
    $("everything").setAttribute("aria-pressed",String(choices.length===all.length));
    text("count",choices.length+" / "+all.length);
    $("next").disabled=choices.length<2;
    if (!choices.length) $("choices").append(element("p","没有匹配项，右侧保留上次选舞。","muted"));
    else if(!choices.includes(dance)) select(choices[0]);
    toggleSelected();
  }
  function refreshPrompt(){
    const a=$("anchors").value.trim();
    $("prompt").value=Beat.prompt(dance,sheet,a?"可见特征为"+a+"。":"");
  }
  function update(){
    sheet=Beat.plan(dance,bpm,hit,$("loop").checked);
    $("bpm").value=bpm;$("hit").value=sec(hit);
    text("title",dance.id+"　"+dance.name);
    text("caption",dance.caption);
    text("advice","简化动作　"+dance.fallback);
    text("at","片内 "+sec(hit)+" s"+(buffer?"　原曲 "+sec(offset+hit)+" s":""));
    $("info").replaceChildren(...[dance.style,dance.level,dance.space,"推荐 "+dance.bpm+" BPM"].map(x=>element("span",x,"tag")));
    $("trackTip").hidden=!dance.song;
    $("trackTip").replaceChildren();
    if(dance.trend){
      const trend=dance.trend, last=trend.history[0], best=peak(dance);
      const bar=element("div","","chartTools");
      const copyBtn=element("button","复制话题词");
      const note=element("small","","confirm");
      copyBtn.onclick=async()=>{
        try{await navigator.clipboard.writeText(trend.keyword);note.textContent="已复制";}
        catch(_){note.textContent=trend.keyword;const r=document.createRange();r.selectNodeContents(note);
          window.getSelection().removeAllRanges();window.getSelection().addRange(r);}
      };
      const link=element("a","去抖音找原声 ↗");
      link.href="https://www.douyin.com/search/"+encodeURIComponent(trend.keyword);
      const sourceLink=element("a","榜单记录 ↗");
      sourceLink.href="https://okdata.online/zh/tools/hot-search/douyin/challenges/"+last.date+"/";
      for (const item of [link,sourceLink]){item.target="_blank";item.rel="noopener noreferrer";}
      bar.append(copyBtn,link,sourceLink,note);
      $("trackTip").append(element("strong",trend.focus+"　/　"+trend.keyword),
         element("p","最近在榜 "+stamp(last)+"　·　四日快照最高 "+stamp(best),"chartText"),dance.listen,
         bar,element("small","话题来自抖音综合挑战榜快照。单人版为原创编排，练习速度可调，需自行导入同款原声。"));
    }else if(dance.song)$("trackTip").append(element("strong","选曲参考　"+dance.song),dance.listen,
       element("small","原创动作 · 此处 BPM 为练习速度。请另行导入歌曲，按实际版本校拍。"));
    $("counts").hidden=!sheet.accents.length;
    $("counts").replaceChildren();
    sheet.accents.forEach((a,i)=>{
      const box=element("div");
      box.append(element("time",["1","和","2","和"][i]+" · "+sec(a.at)+"s"),element("b",a.cue));
      $("counts").append(box);
    });
    $("timeline").replaceChildren();
    sheet.segments.forEach((s,i)=>{
      const row=element("div","","beatline"+(i===3?" key":""));
      row.append(element("time",s.start.toFixed(2)+"–"+s.end.toFixed(2)+" s"),
                 element("b",s.label),element("p",s.cue));
      $("timeline").append(row);
    });
    active=-1;refreshPrompt();show(0);
    status(source);
  }
  function setTiming(b,h,label){
    stop();pinned=true;source=label;
    bpm=clamp(Math.round(b*10)/10,80,160);
    hit=clamp(Math.round(h*1000)/1000,4,6);
    update();
  }
  function draw(){
    const canvas=$("strip"), c=canvas.getContext("2d");
    const dpr=Math.min(2,window.devicePixelRatio||1);
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
    c.fillStyle="#ff8d9814";c.fillRect(w*.4,0,w*.2,h);
    c.fillStyle="#91a1aa";
    bins.forEach((amp,i)=>c.fillRect(i*w/bins.length,(h-18)*(1-amp)/2,Math.max(w/bins.length-.5,.6),amp*(h-18)));
    c.font="11px sans-serif";
    for(let i=0;i<10;i++){c.fillStyle="#c0c6cf";c.fillText(i+"s",i*w/10+3,h-4);}
    for(const t of sheet.beats){
      const key=Math.abs(t-hit)<.001;
      c.fillStyle=key?"#ff8d98":"#d9dfed63";
      c.fillRect(t*w/10-0.5,0,key?3:1,h-17);
    }
    for (const a of sheet.accents){
      c.fillStyle="#ff8d98";c.fillRect(a.at*w/10-1.5,1,3,11);
    }
    c.fillStyle="#c9ef84";c.fillRect(clock*w/10,0,2,h-15);
  }
  function show(t){
    clock=t;
    text("now",sec(t)+" s");
    let i=sheet.segments.findIndex(s=>s.end>t);
    if(i<0)i=6;
    if(i!==active){
      active=i;
      Array.from($("timeline").children).forEach((row,j)=>row.classList.toggle("active",j===i));
      const s=sheet.segments[i];
      $("live").replaceChildren(element("strong",s.label+"　"+sec(s.start)+"s"),element("span",s.cue));
    }
    sheet.accents.forEach((a,j)=>{
      const end=sheet.accents[j+1]?.at??sheet.segments[3].end;
      $("counts").children[j].classList.toggle("on",t>=a.at && t<end);
    });
    draw();
  }
  function stop(){
    run=null;cancelAnimationFrame(raf);
    for(const n of nodes){try{n.stop();}catch(_){} n.disconnect();}
    nodes=[];text("play","▶ 试听 10 秒");text("focus","试听主拍前后");
  }
  function audioContext(){
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)throw Error("浏览器未提供 Web Audio");
    if(!ctx)ctx=new Context();
    return ctx;
  }
  async function play(focus){
    if(run){stop();show(0);return;}
    try{
      const ac=audioContext();await ac.resume();
      stop();
      const from=focus?hit-1.5:0,to=focus?hit+1.7:10,zero=ac.currentTime+.065;
      run={zero,from,to};
      if(buffer){
        const src=ac.createBufferSource();src.buffer=buffer;src.connect(ac.destination);
        src.start(zero,offset+from,to-from);nodes.push(src);
      }
      const halves=sheet.accents.filter((a,i)=>i%2===1).map(a=>a.at);
      if(!buffer||$("clicks").checked)for(const t of sheet.beats.concat(halves)){
        if(t<from||t>=to)continue;
        const when=zero+t-from, key=Math.abs(t-hit)<.001;
        const osc=ac.createOscillator(),gain=ac.createGain();
        osc.frequency.value=key?1350:halves.includes(t)?540:790;
        gain.gain.setValueAtTime(key?.28:.13,when);gain.gain.exponentialRampToValueAtTime(.0001,when+.063);
        osc.connect(gain);gain.connect(ac.destination);osc.start(when);osc.stop(when+.065);nodes.push(osc);
      }
      text("play","■ 停止");text("focus","停止试听");
      function tick(){
        if(!run)return;
        const t=Math.max(from,from+ac.currentTime-zero);
        if(t>=to){stop();show(to);return;}
        show(t);raf=requestAnimationFrame(tick);
      }
      tick();
    }catch(e){stop();status("无法播放。请在支持 Web Audio 的浏览器中打开此文件。");}
  }
  function analyse(){
    if(!buffer)return;
    stop();taps=[];
    const rate=buffer.sampleRate, first=Math.round(offset*rate);
    const samples=buffer.getChannelData(0).subarray(first,first+rate*10);
    bins=[];
    for(let i=0;i<620;i++){
      let a=0;
      for(let j=Math.floor(i*samples.length/620);j<Math.floor((i+1)*samples.length/620);j++)
        a=Math.max(a,Math.abs(samples[j]));
      bins.push(a);
    }
    const peak=Math.max(.001,...bins);bins=bins.map(x=>Math.sqrt(x/peak));
    const result=Beat.detect(samples,rate);
    if(result)setTiming(result.bpm,result.hit,"自动估拍 · "+result.quality+"，请试听确认。");
    else setTiming(dance.bpm,5,"鼓点不明显，暂用推荐速度。请跟拍点按或手动设置。");
  }
  async function load(file){
    if(!file)return;
    const id=++loading;
    stop();status("正在本地读取音频…");
    try{
      const ac=audioContext();
      const clip=await ac.decodeAudioData(await file.arrayBuffer());
      if(id!==loading)return;
      if(clip.duration<10){status("这段音乐不足 10 秒。请选择更长的片段，当前设置未改变。");return;}
      buffer=clip;offset=0;trackName=file.name;stop();
      text("track",trackName+"　/　"+clip.duration.toFixed(2)+" s · 仅在本机处理");
      $("reset").hidden=false;$("trim").style.display="flex";
      for(const k of ["start","snippet"]){$(k).max=Math.floor((clip.duration-10)*100)/100;$(k).value="0";}
      analyse();
    }catch(e){if(id===loading)status("无法解码这段音频。请尝试本地 MP3 或 WAV。");}
  }
  function trim(v){
    if(!buffer)return;
    offset=clamp(Math.round(v*100)/100,0,+$("start").max);
    $("start").value=offset.toFixed(2);$("snippet").value=offset;analyse();
  }
  function save(name,data,type){
    const url=URL.createObjectURL(new Blob([data],{type}));
    const link=document.createElement("a");link.href=url;link.download=name;
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function wav(){
    if(!buffer)return;
    const rate=buffer.sampleRate, channels=Math.min(buffer.numberOfChannels,2);
    const frames=rate*10, bytes=frames*channels*2;
    const out=new ArrayBuffer(44+bytes),v=new DataView(out);
    function put(pos,s){for(let i=0;i<s.length;i++)v.setUint8(pos+i,s.charCodeAt(i));}
    const u32=(i,n)=>v.setUint32(i,n,true),u16=(i,n)=>v.setUint16(i,n,true);
    put(0,"RIFF");u32(4,36+bytes);put(8,"WAVEfmt ");u32(16,16);u16(20,1);u16(22,channels);
    u32(24,rate);u32(28,rate*channels*2);u16(32,channels*2);u16(34,16);put(36,"data");u32(40,bytes);
    for(let c=0;c<channels;c++){
      const data=buffer.getChannelData(c),base=Math.round(offset*rate);
      for(let i=0;i<frames;i++)v.setInt16(44+2*(i*channels+c),Math.round(clamp(data[base+i],-1,1)*32767),true);
    }
    save(dance.id+"-BGM-"+offset.toFixed(2)+"s.wav",out,"audio/wav");
  }
  async function copy(value,isPrompt){
    try{await navigator.clipboard.writeText(value);text("notice",isPrompt?"提示词已复制。":"配文已复制。");}
    catch(e){
      if(isPrompt){$("details").open=true;$("prompt").focus();$("prompt").select();}
      else{const r=document.createRange();r.selectNodeContents($("caption"));
           window.getSelection().removeAllRanges();window.getSelection().addRange(r);}
      text("notice","浏览器限制自动复制，已选中文字，请手动复制。");
    }
  }
  for(const k of ["style","level","space"]){
    for(const v of new Set(all.map(d=>d[k])))$(k).add(new Option(v,v));
    $(k).onchange=filter;
  }
  $("search").oninput=filter;
  $("focusType").onchange=filter;
  $("rankBy").onchange=()=>{filter();if(choices.length)select(choices[0]);};
  $("trending").onclick=()=>{
    for(const k of ["space","level","search","rankBy","focusType"])$(k).value="";
    $("style").value="抖音卡点";filter();select(choices[0]);
  };
  $("clear").onclick=()=>{for(const k of ["style","space","level","search","rankBy","focusType"])$(k).value="";filter();};
  $("everything").onclick=()=>$("clear").onclick();
  $("kpop").onclick=()=>{
    for(const k of ["space","level","search"])$(k).value="";
    $("style").value="韩风胯舞";filter();
  };
  $("next").onclick=()=>{
    if(choices.length)select(choices[(choices.indexOf(dance)+1)%choices.length]);
    $("choices").querySelector('[aria-pressed="true"]')?.scrollIntoView({block:"nearest",inline:"nearest"});
  };
  $("tempo").onclick=()=>{setTiming(dance.bpm,buffer?hit:5,"舞蹈推荐速度 · 请试听确认");pinned=!!buffer;};
  $("loop").onchange=()=>{stop();update();};$("anchors").oninput=refreshPrompt;
  $("bpm").onchange=()=>setTiming(+$("bpm").value||bpm,hit,"手动速度 · 试听检查拍点");
  $("hit").onchange=()=>setTiming(bpm,+$("hit").value||hit,"手动主拍");
  $("strip").onclick=e=>{
    const rect=$("strip").getBoundingClientRect(),t=(e.clientX-rect.left)*10/rect.width;
    if(t>=4&&t<=6)setTiming(bpm,t,"手动主拍");
    else status("点击 4–6 秒的粉色区域，或先改变音乐截取起点。");
  };
  $("back").onclick=()=>setTiming(bpm,hit-.02,"手动主拍");
  $("forward").onclick=()=>setTiming(bpm,hit+.02,"手动主拍");
  $("tap").onclick=()=>{
    const now=performance.now();
    if(taps.length&&now-taps[taps.length-1]>1100)taps=[];
    taps.push(now);taps=taps.slice(-9);
    const speed=Beat.tapBpm(taps);
    if(!speed){status(taps.length<4?"已点 "+taps.length+" 次，至少四次。":"速度超出 80–160，请改用半拍或两拍一次。");return;}
    if(run){
      const t=run.from+ctx.currentTime-run.zero;
      const p=60/speed;
      // Preserve playback while retapping. New click track takes effect on restart.
      bpm=speed;hit=+clamp(t+Math.round((5-t)/p)*p,4,6).toFixed(3);
      pinned=true;source="手动跟拍 · 重新试听可听到更新的节拍器";
      update();
    }else setTiming(speed,hit,"手动跟拍 · 已更新速度");
  };
  $("play").onclick=()=>play(false);$("focus").onclick=()=>play(true);
  $("clicks").onchange=()=>{if(run){stop();show(0);}status("有音乐时按勾选状态叠加节拍器，无音乐时只试听节拍。");};
  function useBacking(speed,title){
    try{
      ++loading;stop();
      const ac=audioContext(),rate=44100, samples=backing(speed,rate);
      buffer=ac.createBuffer(2,10*rate,rate);
      samples.forEach((channel,i)=>buffer.getChannelData(i).set(channel));
      offset=0;trackName=title;
      $("reset").hidden=false;$("trim").style.display="flex";
      for(const k of ["start","snippet"]){$(k).max="0";$(k).value="0";}
      text("track","示范伴奏 · "+title+"　/　10.00 s");
      analyse();setTiming(speed,5,"编曲已知速度 · 第 5 秒主拍");
      $("clicks").checked=false;
      play(false);
    }catch(e){status("请用支持 Web Audio 的浏览器试听。");}
  }
  $("slow").onclick=()=>useBacking(96,"暮色律动");
  $("pop").onclick=()=>useBacking(120,"霓虹切拍");
  $("fast").onclick=()=>useBacking(144,"追光脚步");
  $("pick").onclick=()=>$("audio").click();
  $("audio").onchange=e=>{load(e.target.files[0]);e.target.value="";};
  $("start").onchange=()=>trim(+$("start").value);
  $("snippet").oninput=()=>{stop();$("start").value=(+$("snippet").value).toFixed(2);};
  $("snippet").onchange=()=>trim(+$("snippet").value);
  $("analyse").onclick=analyse;$("wav").onclick=wav;
  $("reset").onclick=()=>{
    ++loading;stop();buffer=null;bins=[];taps=[];offset=0;trackName="";pinned=false;
    $("trim").style.display="none";$("reset").hidden=true;
    text("track","未导入音乐 · 可先选舞，用节拍器排练。");select(dance);
  };
  $("copy").onclick=()=>copy($("prompt").value,true);
  $("copyLine").onclick=()=>copy(dance.caption,false);
  $("textfile").onclick=()=>save(dance.id+"-"+dance.name+".txt",$("prompt").value,"text/plain;charset=utf-8");
  $("sheet").onclick=()=>save(dance.id+"-plan.json",JSON.stringify({
    format:"muse-dance-v1.4",...sheet,topic:dance.trend?.keyword,offset_s:offset,source,music_loaded:!!buffer
  },null,2),"application/json");
  window.addEventListener("resize",draw);$("style").value="抖音卡点";filter();update();
})();
