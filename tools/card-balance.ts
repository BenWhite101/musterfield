import {chooseMove,commander} from "../src/game/ai";import * as E from "../src/game/engine";
const [mode,N0,seed0,list]=[process.argv[2] as any,+process.argv[3]!,+process.argv[4]!,process.argv[5]!.split(",")];
let first=0,dec=0,ply=0,fell=0,n=0;const C:any={};for(const c of list)C[c]=[0,0];const t0=Date.now();
for(let i=0;i<N0;i++){const c=list[i%list.length]!,k=Math.floor(i/list.length);const me=k%2?"you":"rival",other=k%2?"rival":"you";let s=E.newGame(seed0+Math.floor(k/2),k%4<2?"you":"rival",mode);const strip=(a:string[])=>a.filter(x=>x!==c);
s={...s,hands:{...s.hands,[me]:[...strip(s.hands[me]).slice(0,s.hands[me].length-1),c],[other]:strip(s.hands[other])} as any,decks:{...s.decks,[me]:strip(s.decks[me]),[other]:strip(s.decks[other])} as any};
let g=0;while(!E.isOver(s)&&g++<400){s=E.reduce(s,chooseMove(s,commander("edda")));fell+=s.events.filter((e:any)=>e.type==="fell").length}
n++;ply+=s.ply;const p=E.points(s);if(p.you===p.rival)continue;dec++;const w=p.you>p.rival?"you":"rival";if(w===s.first)first++;C[c][1]++;if(w===me)C[c][0]++}
console.log(mode,"n",n,"first",Math.round(100*first/dec)+"%","turns",(ply/n).toFixed(1),"leave",(fell/n).toFixed(1),"|",Object.entries(C).map(([k,[w,m]]:any)=>k+" "+Math.round(100*w/m)).join(", "),"|",((Date.now()-t0)/1000).toFixed(0)+"s");
