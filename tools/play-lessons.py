import os; ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from PIL import Image
import io,sys
W,H=(int(x) for x in sys.argv[1:3])
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]); e=[]; sets={}
    pg=b.new_context(viewport={"width":W,"height":H}).new_page(); pg.on("pageerror",lambda x:e.append(str(x))); pg.goto("file://"+ROOT+"/dist/index.html"); pg.wait_for_timeout(300); pg.locator(".begin").click(); pg.wait_for_timeout(500)
    cur=sets.setdefault("menu",[]); s=lambda:cur.append(Image.open(io.BytesIO(pg.screenshot())).convert("RGB"))
    s(); 
    # start a real match first, to check it survives
    pg.locator(".btn.play").click(); pg.locator(".commanders button").nth(2).click(); pg.locator(".pick .btn.main").click(); pg.locator(".pick .btn.main").click(); pg.wait_for_timeout(300); pg.get_by_role("button",name="Menu").click(); pg.wait_for_timeout(200); s()
    for name in ("basics","mythology","weather"):
        cur=sets.setdefault(name,[])
        pg.get_by_role("button",name="Tutorial").click(); 
        if name=="basics": sets["menu"].append(Image.open(io.BytesIO(pg.screenshot())).convert("RGB"))
        pg.locator(f".lessons .{name}").click(); worst=0
        for t in range(200):
            pg.wait_for_timeout(250); worst=max(worst,pg.evaluate("document.documentElement.scrollHeight-innerHeight"))
            if pg.get_by_role("button",name="Play a match").count(): pg.wait_for_timeout(500); s(); break
            if pg.locator(".offers").count(): pg.wait_for_timeout(1300); s(); pg.locator(".offers button").first.click(); pg.wait_for_timeout(100); s(); pg.locator(".actions .btn").click(); continue
            btn=pg.locator(".actions .btn").last; tx=btn.inner_text()
            if "thinking" in tx: continue
            pg.wait_for_timeout(1700); s()
            if tx.startswith("Drag"):
                a=pg.locator(".card.nudge"); a.scroll_into_view_if_needed(); r=a.bounding_box(); pg.mouse.move(r["x"]+30,r["y"]+40); pg.mouse.down(); pg.mouse.move(r["x"]+30,r["y"]+20,steps=3); pg.wait_for_timeout(60); c=pg.locator(".cell.open").bounding_box(); pg.mouse.move(c["x"]+25,c["y"]+25,steps=6); pg.mouse.up()
            elif "god" in tx: pg.locator(".patron").click(); pg.wait_for_timeout(100); s(); pg.locator(".cell.hot").first.click(); pg.wait_for_timeout(100); s(); pg.locator(".call").click()
            elif "warrior" in tx: pg.locator(".cell.nudge").click(); pg.wait_for_timeout(100); s(); pg.locator(".actions .btn").last.click()
            else: btn.click()
        print(name,"shots",len(cur),"overflow",worst)
        pg.locator("header .btn").first.click(); pg.wait_for_timeout(200)
        print("  own match kept:",pg.locator(".btn.play").inner_text().replace("\n"," | "))
    pg.get_by_role("button",name="Tutorial").click(); pg.wait_for_timeout(200); sets["menu"].append(Image.open(io.BytesIO(pg.screenshot())).convert("RGB")); print(e); b.close()
for k,v in sets.items():
    per=9
    rows=(len(v)+per-1)//per; c=Image.new("RGB",((W+8)*min(per,len(v)),(H+8)*rows),"white")
    for i,x in enumerate(v): c.paste(x,((i%per)*(W+8),(i//per)*(H+8)))
    f=min(1,2500/c.width); c.resize((int(c.width*f),int(c.height*f))).save(f"/tmp/l_{k}_{W}.png")
