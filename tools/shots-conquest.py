import os; ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from PIL import Image
import io,sys,json,subprocess
W,H=int(sys.argv[1]),int(sys.argv[2]); U="file://"+ROOT+"/dist/index.html"
code="""import * as C from './src/game/conquest';import {reduce} from './src/game/engine';
let c=C.newCampaign('boudica','easy',21);c={...c,at:2,joined:['samurai','musketeer'],army:[...c.army,'samurai','musketeer'],chances:1};
const lose=(c:any,w:any)=>{const s=C.battleAt(c,3);return {...s,board:s.board.map((_,i)=>i===10?{card:'knight',side:w,strength:3}:null),passes:4}};
const rec=C.settle(c,lose(c,'you') as any);const c4={...c,at:4,joined:['samurai','musketeer','knight','king'],army:[...c.army,'knight','king']};
const won=C.settle(c4,lose({...c4},'you') as any);const lost={...c,difficulty:'normal',phase:'lost'};
const k={conquered:{easy:['joan-of-arc','arthur'],normal:[]},resting:'oda'};console.log(JSON.stringify([c,rec,won,lost,{...c,at:3,joined:['samurai','musketeer','knight']},{...c4,battle:[lose(c4,'you')]},{...c,difficulty:'normal',chances:0,battle:[lose(c,'rival')]},c].map(x=>JSON.stringify({campaign:x,...k}))))"""
ds=json.loads(subprocess.run(["npx","tsx","-e",code],capture_output=True,text=True,cwd=ROOT).stdout)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]); e=[]; im=[]; ov=[]
    pg=b.new_context(viewport={"width":W,"height":H},device_scale_factor=2).new_page(); pg.on("pageerror",lambda x:e.append(str(x)))
    def s(): 
        im.append(Image.open(io.BytesIO(pg.screenshot())).convert("RGB")); ov.append(pg.evaluate("[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight]"))
    def load(d): pg.goto(U); pg.wait_for_timeout(300); pg.evaluate("d=>{localStorage.clear();if(d)localStorage.setItem('musterfield-conquest-v1',d)}",d); pg.reload(); pg.wait_for_timeout(300); pg.locator(".begin").click(); pg.wait_for_timeout(350)
    B=lambda n,**k: pg.get_by_role("button",name=n,**k).first
    load(None); B("Play").click(); pg.wait_for_timeout(200); pg.locator("label.quest").click(); pg.wait_for_timeout(200); pg.evaluate("scrollTo(0,9999)"); s()
    pg.locator(".levels button").nth(1).click(); pg.wait_for_timeout(400); pg.locator(".heroes button").nth(3).click(); pg.wait_for_timeout(200); s()
    pg.locator("dialog .btn.main").click(); pg.wait_for_timeout(500); s()
    pg.locator(".actions .main").click(); pg.wait_for_timeout(900); s()
    load(ds[0]); s(); B("Conquest").click(); pg.wait_for_timeout(500); s(); B("Your army").click(); pg.wait_for_timeout(500); s(); pg.keyboard.press("Escape"); pg.wait_for_timeout(200); pg.locator(".actions .main").click(); pg.wait_for_timeout(700); s()
    load(ds[1]); B("Conquest").click(); pg.wait_for_timeout(400); pg.locator(".offers-three button").nth(1).click(); pg.wait_for_timeout(200); s()
    load(ds[4]); B("Conquest").click(); pg.wait_for_timeout(500); s(); pg.locator(".actions .main").click(); pg.wait_for_timeout(700); s()
    
    for k,go in ((5,"you"),(6,"rival")):
        load(ds[k]); B("Conquest").click(); pg.wait_for_timeout(300); pg.locator(".actions .main").click(); pg.wait_for_timeout(600); s(); pg.locator(".actions .main").click(); pg.wait_for_timeout(9000 if go=="you" else 700); s()
    both=json.dumps({"commander":"osric","history":json.loads(ds[6])["campaign"]["battle"]}); 
    pg.goto(U); pg.wait_for_timeout(300); g=json.loads(both); g["history"][0]["passes"]=0; pg.evaluate("([d,g])=>{localStorage.clear();localStorage.setItem('musterfield-conquest-v1',d);localStorage.setItem('musterfield-match-v1',g)}",[ds[7],json.dumps(g)]); pg.reload(); pg.wait_for_timeout(300); pg.locator(".begin").click(); pg.wait_for_timeout(400); s(); B("New match").click(); pg.wait_for_timeout(200); pg.locator("label.quest").click(); pg.wait_for_timeout(100); pg.evaluate("scrollTo(0,9999)"); s(); pg.locator(".levels button").first.click(); pg.wait_for_timeout(400); s();
    w,h=W*2,H*2; n=len(im); o=Image.new("RGB",((w+12)*7,(h+12)*3),"white"); [o.paste(x,((i%7)*(w+12),(i//7)*(h+12))) for i,x in enumerate(im)]; o=o.resize((o.width*3//5,o.height*3//5),Image.LANCZOS); o.save(sys.argv[3]); print(e,n,ov); b.close()
