/* Three original ten-second rehearsal arrangements. No samples or network. */
function backing(bpm,rate=44100) {
  const count=rate*10, l=new Float32Array(count), r=new Float32Array(count);
  const beat=60/bpm, total=Math.round(10/beat), middle=total/2;
  const slow=bpm===96, fast=bpm===144;
  const pi=Math.PI*2, sin=Math.sin, exp=Math.exp;
  const key=n=>440*2**((n-69)/12);
  let seed=79;
  const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2147483648-1;};
  function add(b,len,gain,pan,fn){
    const first=Math.round(b*beat*rate), n=Math.min(Math.round(len*rate),count-first);
    const gl=gain*Math.sqrt(1-pan),gr=gain*Math.sqrt(1+pan);
    for(let i=0;i<n;i++){
      const v=fn(i/rate)*Math.min(1,(n-i)/130);
      l[first+i]+=v*gl;r[first+i]+=v*gr;
    }
  }
  function kick(b,level){
    add(b,.39,level,0,t=>Math.min(1,t*1250)*exp(-10*t)*
      (sin(pi*(51*t+2.9*(1-exp(-50*t))))+.105*random()*exp(-270*t)));
  }
  function hiss(b,open,pan,gain){
    let prev=0;
    add(b,open?.21:.065,gain,pan,t=>{
      const n=random(),v=n-prev;prev=n;
      return v*exp(-(open?21:67)*t);
    });
  }
  function clap(b){
    for(let j=0;j<3;j++){
      let z=0;
      add(b+.009*j/beat,.17,.14,j*.22-.22,t=>{
        z+=(random()-z)*.53;
        return (1.6*z+.35*sin(185*pi*t)*exp(-36*t))*exp(-(j<2?95:22)*t);
      });
    }
  }
  const chords=slow?[[38,53,57,60,64],[34,53,57,62,65],[41,53,57,60,67],[36,52,55,60,62]]:
     fast?[[33,57,60,64],[41,53,57,60],[36,55,60,64],[43,55,59,62]]:
     [[38,57,60,65],[34,53,57,62],[36,55,60,64],[33,52,57,60]];
  function pluck(b,n,level,pan,len){
    const f=key(n)*pi;
    add(b,len,level,pan,t=>{
      const phase=t*f;
      const color=slow?sin(phase+1.2*exp(-9*t)*sin(phase*2)):
        sin(phase)+.36*sin(2*phase+.24)+.18*sin(phase*3.002);
      return color*Math.min(1,t*(slow?190:420))*exp(-(slow?3.9:8.4)*t);
    });
  }
  for(let b=0;b<total;b++){
    const half=b%middle, block=Math.floor(half/4),pos=half%4;
    const chord=chords[(block+(b>=middle?2:0))%4],root=chord[0];
    const drop=b===middle-1, main=b===middle;
    if(!drop&&(main||pos===0||pos===2||(!slow&&!fast)))kick(b,main?.92:.65);
    if(slow&&pos===2&&!drop)kick(b+.63,.34);
    if(fast&&pos===3&&!drop)kick(b+.5,.38);
    if((pos===1||pos===3)&&!drop)clap(b);
    if(main){clap(b);hiss(b,true,.12,.16);}
    if(drop){hiss(b,false,-.18,.07);continue;}
    hiss(b,false,.23,.046);
    hiss(b+(slow?.56:.5),pos===3||main,-.23,.102);
    if(fast&&pos%2===0)hiss(b+.75,false,.38,.068);
    const f=pi*key(root+(pos===3?7:0));
    add(b+.048,.86*beat,.31,0,t=>Math.min(1,t*105)*exp(-3.3*t)*
      (sin(t*f)+.33*sin(2*t*f)+.13*sin(3*t*f)));
    if(pos%2===0||main){
      chord.slice(1).forEach((n,j)=>pluck(b+(slow?.04*j:.02*j)+.015,n,
        slow?.083:.077,(j%2?1:-1)*.45,beat*1.7));
    }
    const motif=slow?[2,0,3,4,0,2,1,3]:fast?[1,3,2,0,2,1,3,0]:[3,1,0,2,1,3,0,1];
    const ix=motif[(half+(b>=middle?3:0))%8];
    if(ix||main){
      const n=chord[main?chord.length-1:ix]+12;
      const start=b+(main?0:(slow?.56:(pos%2?.5:0)));
      pluck(start,n,main?.21:.126,.05,.46);
      if(!drop&&b!==middle-2)pluck(start+.75,n,.034,-.4,.25);
    }
  }
  for(let i=0;i<count;i++){
    const fade=Math.min(1,i/(.001*rate),(count-i)/(.03*rate));
    l[i]=.92*Math.tanh(1.52*l[i])*fade;r[i]=.92*Math.tanh(1.52*r[i])*fade;
  }
  return [l,r];
}
if(typeof module!=="undefined" && module.exports)module.exports=backing;
