"""Synthetic image, silent WAV and silent color video only. No external traffic."""
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from tempfile import TemporaryDirectory
import os,wave,subprocess
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).parent.resolve()
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=ROOT));Thread(target=server.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{server.server_port}'
def shot(page,name):
 d=os.environ.get('SHOTS')
 if d:Path(d).mkdir(parents=True,exist_ok=True);page.screenshot(path=str(Path(d)/name))
try:
 with TemporaryDirectory() as td,sync_playwright() as pw:
  td=Path(td);img=td/'synthetic.png';wav=td/'silence.wav';vid=td/'color.webm'
  im=Image.new('RGB',(960,540),(36,40,78));draw=ImageDraw.Draw(im);draw.rounded_rectangle((50,50,910,490),radius=60,fill=(85,70,130),outline=(185,167,240),width=8);draw.ellipse((300,100,650,450),fill=(160,145,230));draw.text((65,65),'MIL1N / SYNTHETIC IMAGE',fill='white');im.save(img)
  with wave.open(str(wav),'wb') as f:f.setparams((1,2,8000,0,'NONE','not compressed'));f.writeframes(bytes(8*8000*2))
  subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=0x6577AA:s=320x180:r=15:d=4','-an','-c:v','libvpx-vp9','-pix_fmt','yuv420p',str(vid)],check=True)
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--mute-audio'])
  for w,h in [(1536,730),(390,844)]:
   page=browser.new_page(viewport={'width':w,'height':h},service_workers='block',reduced_motion='reduce')
   errors=[];blocked=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else (blocked.append(r.request.url),r.abort()))
   page.goto(BASE+'/');shot(page,f'media-empty-{w}.png')
   page.locator('#files').set_input_files([str(img),str(wav),str(vid)]);expect(page.locator('.media-row')).to_have_count(3);expect(page.locator('#image')).to_be_visible()
   assert page.locator('#image').evaluate('e=>e.naturalWidth===960');shot(page,f'media-image-{w}.png')
   page.locator('[data-kind=audio]').click();expect(page.locator('.media-row')).to_have_count(1);page.locator('.media-select').click();expect(page.locator('#audio')).to_be_visible();assert page.locator('#audio').evaluate('e=>e.paused&&!e.autoplay')
   page.locator('#play').click();expect(page.locator('#play')).to_have_text('Пауза');assert page.locator('#audio').evaluate('e=>!e.paused')
   page.locator('#volume').fill('0.25');assert abs(page.locator('#audio').evaluate('e=>e.volume')-.25)<.001
   page.locator('#play').click();expect(page.locator('#play')).to_have_text('Воспроизвести')
   page.locator('[data-kind=video]').click();page.locator('.media-select').click();expect(page.locator('#video')).to_be_visible();assert page.locator('#video').evaluate('e=>e.paused&&!e.autoplay')
   page.locator('#play').click();expect(page.locator('#play')).to_have_text('Пауза');assert page.locator('#video').evaluate('e=>!e.paused')
   page.locator('[data-kind=all]').click();page.locator('.media-select').filter(has_text='synthetic.png').click();assert page.locator('#video').evaluate('e=>e.paused&&!e.hasAttribute("src")')
   page.locator('#search').fill('silence');expect(page.locator('.media-row')).to_have_count(1);page.locator('#search').fill('')
   page.locator('#lang').click();expect(page.locator('html')).to_have_attribute('lang','en')
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors;assert not blocked,blocked
   page.reload();expect(page.locator('.media-row')).to_have_count(0);assert page.evaluate("Object.keys(localStorage).every(k=>k==='mil1n-os:language')")
   print(f'Media {w}×{h}: image, silent audio/video, no autoplay, volume, stop, session reset, RU/EN PASS',flush=True);page.close()
  browser.close()
finally:server.shutdown()
