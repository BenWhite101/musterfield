import os; ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
import time,sys
U="file://"+ROOT+"/dist/index.html"; t0=time.time()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]); e=[]
    pg=b.new_context(viewport={"width":360,"height":646},has_touch=True,reduced_motion="reduce").new_page(); pg.on("pageerror",lambda x:e.append(str(x))); pg.on("console",lambda m:e.append(m.text) if m.type=="error" and "accounts" not in m.text and "ERR_" not in m.text else None)
    pg.goto(U); pg.wait_for_timeout(300); pg.locator(".begin").click(); pg.get_by_role("button",name="Play").first.click(); pg.locator("label.quest").click(); pg.locator(".levels button").first.click(); pg.wait_for_timeout(300); pg.locator("dialog .btn.main").click(); pg.wait_for_timeout(300)
    log=[]; over=0; n=0; half=False
    while time.time()-t0<float(sys.argv[1]):
        ov=pg.evaluate("Math.max(document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight)"); over=max(over,ov)
        main=pg.locator(".actions .main:not([disabled])"); m=pg.locator("main").get_attribute("class") or ""
        if "conquest" in m:
            log.append(pg.locator("h1").inner_text()+": "+(pg.locator(".stop-about h2, .ending h2").first.inner_text().replace("\n"," ") if pg.locator(".stop-about h2, .ending h2").count() else ""))
            if "on-recruit" in m: pg.locator(".offers-three button").first.click()
            if "on-won" in m or "on-lost" in m: print(pg.locator(".ending p").inner_text()); break
            pg.locator(".actions .main").click(); pg.wait_for_timeout(300); continue
        if "over" in m.split(): log.append(pg.locator(".result h2").inner_text()+" | "+main.inner_text()); main.click(); pg.wait_for_timeout(300); continue
        if pg.locator(".offers button").count() and not main.count(): pg.locator(".offers button").first.click(); pg.wait_for_timeout(100); pg.locator(".actions .main").click(); pg.wait_for_timeout(200); continue
        btn=pg.locator(".actions .btn").last; txt=btn.inner_text()
        if "Pass" not in txt: pg.wait_for_timeout(150); continue
        n+=1
        if n==6 and not half:
            half=True; pg.locator("header .btn").first.click(); pg.wait_for_timeout(200); log.append("stepped away: "+pg.locator(".actions .main").inner_text()); pg.reload(); pg.wait_for_timeout(300); pg.locator(".begin").click(); pg.get_by_role("button",name="Conquest").first.click(); pg.wait_for_timeout(200); log.append("after reload: "+pg.locator(".actions .main").inner_text()); continue
        cards=pg.locator(".card:not(.dear)"); k=cards.count()
        if not k: btn.click(); pg.wait_for_timeout(200); continue
        cards.nth(k-1).click(); pg.wait_for_timeout(60); cells=pg.locator(".cell[data-open]"); c=cells.count()
        if not c: cards.nth(k-1).click(); btn.click(); pg.wait_for_timeout(200); continue
        cells.nth(0).click(); pg.wait_for_timeout(60); pg.locator(".actions .main").click(); pg.wait_for_timeout(200)
    print("\n".join(log)); print("moves",n,"overflow",over,"errors",e); b.close()
