import {chooseMove,commander} from "../src/game/ai";import * as E from "../src/game/engine";import * as C from "../src/game/conquest";import {HEROES,warrior} from "../src/game/warriors";
const [,,diff,who,n,seed]=process.argv as any;const me={...commander(who)};
const won:any={},play=Array(5).fill(0),win=Array(5).fill(0),tie=Array(5).fill(0),by:any={},foe:any={};let clear=0,ply=0,b=0;
for(let i=0;i<+n;i++){const h=HEROES[i%22]!;let c=C.newCampaign(h,diff,+seed+i*7919);let t=0;
 while(c.phase!=="lost"&&c.phase!=="won"&&t++<25){const at=c.at,rv=C.rivalAt(c),r=C.stopOf(c).hero;let s=C.battleAt(c,+seed+i*131+t*17);let g=0;
  while(!E.isOver(s)&&g++<500)s=E.reduce(s,chooseMove(s,E.turnOf(s)==="you"?me:rv));
  b++;ply+=s.ply;const p=E.points(s);if(p.you===p.rival)tie[at]++;else{play[at]++;const w=p.you>p.rival?1:0;win[at]+=w;(foe[r]??=[0,0])[0]+=w;foe[r][1]++;(by[h]??=[0,0])[0]+=w;by[h][1]++}
  c=C.settle(c,s);if(c.phase==="recruit")c=C.recruit(c,[...c.offers].sort((x,y)=>warrior(y).cost-warrior(x).cost)[0]!)}
 if(c.phase==="won")clear++}
const pc=(o:any)=>Object.entries(o).map(([k,v]:any)=>k+" "+Math.round(100*v[0]/v[1])).join(", ");
console.log(diff,who,"campaigns",n,"cleared",Math.round(100*clear/+n)+"%","| stops",win.map((w,i)=>Math.round(100*w/play[i])+"%").join(" "),"| turns",(ply/b).toFixed(1));
if(process.argv[6]){console.log(" YOU ",pc(by));console.log(" RIVAL loses ",pc(foe))}
