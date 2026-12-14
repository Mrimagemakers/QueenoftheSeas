import asyncio, base64, time, os
src=open('/tmp/indep.py').read(); exec(src[:src.index('async def main():\n  async with')])
IW=open('/tmp/t3/iwer.js').read()
CLOCK = r"""
(() => {
  const realNow = performance.now.bind(performance), realDate = Date.now, realRaf = window.requestAnimationFrame.bind(window), realCaf = window.cancelAnimationFrame.bind(window);
  let fake = false, t = 0, creep = 0, dateBase = 0; const cbs = new Map(); let id = 1e6;
  performance.now = () => fake ? t + (creep += 0.0005) : realNow();
  Date.now = () => fake ? Math.floor(dateBase + t + creep) : realDate();
  window.requestAnimationFrame = cb => { if (!fake) return realRaf(cb); id++; cbs.set(id, cb); return id; };
  window.cancelAnimationFrame = i => { cbs.delete(i); realCaf(i); };
  window.__fakeOn = () => { t = realNow(); dateBase = realDate() - t; fake = true; };
  window.__step = dt => { t += dt; creep = 0; const list = [...cbs.values()]; cbs.clear(); for (const cb of list) { try { cb(t); } catch (e) { console.error(e); } } };
  window.__now = () => t;
})();
"""
async def open_page(b, xr=True):
    ctx = await b.new_context(viewport={'width':1920,'height':1080})
    pg = await ctx.new_page(); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.add_init_script(CLOCK + (IW + "; xrDevice.primaryInputMode='hand';" if xr else ''))
    await pg.route('**/*', strict)
    return ctx, pg, errs
async def run_frames(pg, n, per_frame_js, outdir, start_index, dt=1000/30):
    """Step the page clock n times; per_frame_js(i) runs before each step; save JPEG frames."""
    os.makedirs(outdir, exist_ok=True); i = 0
    while i < n:
        k = min(15, n - i)
        datas = await pg.evaluate("""async ([k, dt, body, i0]) => {
            const f = new Function('i', body); const out = [];
            for (let j = 0; j < k; j++) { f(i0 + j); window.__step(dt); out.push(QOS.S.renderer.domElement.toDataURL('image/jpeg', 0.92)); }
            return out; }""", [k, dt, per_frame_js, start_index + i])
        for j, d in enumerate(datas):
            open(f'{outdir}/f{start_index+i+j:05d}.jpg', 'wb').write(base64.b64decode(d.split(',')[1]))
        i += k
