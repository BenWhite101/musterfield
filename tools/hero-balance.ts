import {chooseMove,commander} from "../src/game/ai";import * as E from "../src/game/engine";import {HEROES} from "../src/game/warriors";
const mode=process.argv[2] as any,N=+process.argv[3]!,S=+process.argv[4]!;const only=process.argv[5]?.split(",");const focus=only??HEROES;
let first=0,dec=0,ply=0,fell=0;const C:any={};
for(let i=0;i<N;i++){const h=focus[i%focus.length]!,k=Math.floor(i/focus.length);const pool=HEROES.filter(x=>x!==h);const o=pool[(k*7+i)%pool.length]!;const me=k%2?"you":"rival";const heroes=(me==="you"?{you:h,rival:o}:{you:o,rival:h}) as any;
let s=E.newGame(S+i,Math.floor(k/2)%2?"you":"rival",mode,heroes);let g=0;while(!E.isOver(s)&&g++<500){s=E.reduce(s,chooseMove(s,commander("edda")));fell+=s.events.filter((e:any)=>e.type==="fell").length}
ply+=s.ply;const p=E.points(s);if(p.you===p.rival)continue;dec++;const w=p.you>p.rival?"you":"rival";if(w===s.first)first++;for(const [x,sd] of [[h,me],[o,me==="you"?"rival":"you"]] as any){C[x]??=[0,0];C[x][1]++;if(sd===w)C[x][0]++}}
console.log(mode,N,"first",(100*first/dec).toFixed(1)+"%","turns",(ply/N).toFixed(1),"leave",(fell/N).toFixed(1),"|",Object.entries(C).filter(([k])=>!only||only.includes(k)).map(([k,[w,n]]:any)=>[k,Math.round(100*w/n)]).sort((a:any,b:any)=>b[1]-a[1]).map((x:any)=>x.join(" ")).join(", "));
