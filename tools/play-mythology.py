import os; ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from PIL import Image
import sys
W,H=(int(x) for x in (sys.argv[1:3] or (412,800)))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]); e=[]
    pg=b.new_context(viewport={"width":W,"height":H},device_scale_factor=1.5).new_page(); pg.on("pageerror",lambda x:e.append(str(x))); pg.on("console",lambda m:m.type=="error" and e.append(m.text)); pg.goto("file://"+ROOT+"/dist/index.html"); pg.wait_for_timeout(300); pg.locator(".begin").click()
    n=0
    def s():
        global n; pg.screenshot(path=f"/tmp/v{n}.png"); n+=1
    pg.locator(".btn.play").click(); pg.locator("label.mythology").click(); pg.wait_for_timeout(200); s()
    pg.locator(".commanders button").nth(1).click(); pg.locator(".heroes button").nth(4).click(); pg.locator(".pick .btn.main").click(); pg.locator(".temple button").nth(4).click(); pg.wait_for_timeout(400); s()
    pg.locator(".pick .btn.main").click(); pg.wait_for_timeout(700); s()
    pg.locator(".pick .btn.main").click(); pg.wait_for_timeout(600); s()
    print("overflow",pg.evaluate("[document.documentElement.scrollHeight,innerHeight,document.documentElement.scrollWidth,innerWidth]"))
    offers=0; called=0
    for t in range(700):
        if pg.locator(".match.over").count(): s(); break
        if pg.locator(".offers").count():
            pg.wait_for_timeout(1500); 
            if offers==0: s()
            pg.locator(".offers button").nth(0).click(); pg.wait_for_timeout(100)
            if offers==0: s(); print("offer overflow",pg.evaluate("[document.documentElement.scrollHeight,innerHeight]"))
            offers+=1; pg.locator(".actions .btn").click(); pg.wait_for_timeout(200); continue
        mine=pg.locator(".actions .btn:not(:disabled)").count() and "Pass" in pg.locator(".actions .btn").first.inner_text()
        if not mine: 
            if pg.locator(".flyer.summon").count(): pg.wait_for_timeout(500); s(); 
            pg.wait_for_timeout(150); continue
        if pg.locator(".patron:not(.idle)").count() and t%3==0:
            pg.locator(".patron").click(); pg.wait_for_timeout(100)
            for k in range(3):
                if pg.locator(".call:not(:disabled)").count(): break
                if pg.locator(".cell.hot:not(.pointed)").count(): pg.locator(".cell.hot:not(.pointed)").first.click(); pg.wait_for_timeout(80)
            if called<2: s()
            if pg.locator(".call:not(:disabled)").count():
                pg.locator(".call").click(); pg.wait_for_timeout(350)
                if called<2: s(); pg.wait_for_timeout(400); s()
                called+=1; pg.wait_for_timeout(1500)
        c=pg.locator(".hand .card:not(.dear)")
        done=False
        for i in range(c.count()):
            c.nth(i).click(); 
            if pg.locator(".cell.open").count(): pg.locator(".cell.open").first.click(); pg.locator(".actions .btn").click(); done=True; break
        if not done: pg.locator(".cell").first.click(force=True) if False else None; pg.locator(".card.up").count() and pg.locator(".card.up").click(); pg.locator(".actions .btn").click()
        pg.wait_for_timeout(300)
    print("shots",n,"offers",offers,"called",called,"errors",e); b.close()
im=[Image.open(f"/tmp/v{i}.png").convert("RGB") for i in range(n)]
for k in range(0,n,4):
    g=im[k:k+4]; c=Image.new("RGB",(sum(i.width+10 for i in g),max(i.height for i in g)),"white"); x=0
    for i in g: c.paste(i,(x,0)); x+=i.width+10
    c.save(f"/tmp/w{k//4}.png")
