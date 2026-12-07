// Run after npm run build, with Vite preview on 127.0.0.1:5173.
// Install browser tooling locally: npm install --no-save --package-lock=false @playwright/test@1.56.1
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
const engine = process.env.CC_BROWSER || 'chromium';
const browsers = { chromium, firefox, webkit };
assert.ok(browsers[engine], 'Unsupported browser: ' + engine);
await mkdir('test-results', { recursive: true });

const views = [[320,480],[320,568],[360,640],[375,667],[390,844],[412,915],[430,932],[768,1024],[820,1180],[884,1104],[1024,1366],[568,320],[667,375],[915,412],[1024,600],[1280,720],[1366,768],[1920,1080],[2560,1440],[3440,1440],[3840,2160],[900,900],[800,750],[600,600],[500,500],[280,653],[268,499],[360,600],[412,730],[412,800],[980,1650],[1024,768],[800,1280]];
const flag = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200"><rect width="300" height="200" fill="red"/><rect width="300" height="100" fill="white"/></svg>');
const countries = [
  { name: { common: 'Democratic Republic of the Congo' }, population: 1450000000, cca2: 'CD', cca3: 'COD', ccn3: '180', flags: { svg: flag } },
  { name: { common: 'Central African Republic' }, population: 5000000, cca2: 'CF', cca3: 'CAF', ccn3: '140', flags: { svg: flag } },
];
const browser = await browsers[engine].launch();
let failed = 0;
// Explicitly emulate phones reporting desktop-sized CSS viewports.
const wideTouchViews = engine === 'firefox' ? [] : [[768,1024,true],[980,1650,true],[1080,1920,true],[1200,2200,true]];
for (const [width, height, wideTouch = false] of [...views,...wideTouchViews]) {
  const mobile = wideTouch || (width <= 430 && width / height <= .8);
  const page = await browser.newPage({
    viewport: { width, height }, reducedMotion: 'reduce',
    ...(mobile && engine !== 'firefox' ? {isMobile:true,hasTouch:true,deviceScaleFactor:3} : {})
  });
  const label = width + 'x' + height + (wideTouch ? '-wide-touch' : '');
  try {
    await page.route('https://restcountries.com/**', route => route.fulfill({ json: countries, headers: { 'access-control-allow-origin': '*' } }));
    await page.goto(process.env.CC_URL || 'http://127.0.0.1:5173/country-clash/');
    await page.locator('.card').first().waitFor();
    assert.equal(await page.locator('.card').count(), 2);
    // Headless browsers can report different pointer capabilities even in
    // non-mobile contexts. Derive the expected layout from capabilities,
    // not the emulation label, and separately require explicit touch cases.
    const touchSignal = await page.evaluate(() => matchMedia('(hover: none), (pointer: coarse)').matches);
    if (wideTouch) assert.ok(touchSignal, 'Wide touch simulation must expose a touch media signal');
    const mobileCleanup = width / height <= .8 && (width <= 600 || touchSignal);
    async function verify(stage) {
      await page.mouse.move(0, 0); // Measure resting geometry, not hover effects.
      const result = await page.evaluate(() => {
        const bounds = e => { const r = e.getBoundingClientRect(); return { x:r.x, y:r.y, w:r.width, h:r.height, right:r.right, bottom:r.bottom }; };
        const elements = [...document.querySelectorAll('.top,.board,.footer,.card,.outline,.flag,.name,.meta,.pop,.score,.vs,.modal')];
        const cards = [...document.querySelectorAll('.card')];
        return { scrollWidth:document.documentElement.scrollWidth, scrollHeight:document.documentElement.scrollHeight, elements:elements.map(bounds), cards:cards.map(bounds), parts:cards.map(card=>Object.fromEntries(['.name','.meta','.outline','.flag'].map(selector=>[selector,bounds(card.querySelector(selector))]))), vs:bounds(document.querySelector('.vs')), media:[...document.querySelectorAll('.outline,.flag')].map(bounds), contained:cards.every(card => {const c=bounds(card);return [...card.querySelectorAll('.outline,.flag,.name,.meta,.pop')].every(e=>{const r=bounds(e);return r.x>=c.x-1&&r.y>=c.y-1&&r.right<=c.right+1&&r.bottom<=c.bottom+1;});}) };
      });
      assert.ok(result.scrollWidth <= width+1 && result.scrollHeight <= height+1, stage + ': document overflow');
      for (const r of result.elements) assert.ok(r.x>=-1 && r.y>=-1 && r.right<=width+1 && r.bottom<=height+1, stage + ': element outside viewport ' + JSON.stringify(r));
      assert.ok(result.contained, stage + ': content outside card');
      assert.ok(result.media.every(r=>r.w>=24&&r.h>=24), stage + ': map or flag too small');
      assert.ok(Math.abs(result.cards[0].w-result.cards[1].w)<=1 && Math.abs(result.cards[0].h-result.cards[1].h)<=1, stage + ': unequal cards');
      const [first, second] = result.cards;
      const cx = r => r.x + r.w / 2;
      const cy = r => r.y + r.h / 2;
      const stacked = second.y >= first.bottom - 1;
      const targetX = stacked ? (cx(first) + cx(second)) / 2 : (first.right + second.x) / 2;
      const targetY = stacked ? (first.bottom + second.y) / 2 : (cy(first) + cy(second)) / 2;
      assert.ok(Math.abs(cx(result.vs) - targetX) <= 1.5, stage + ': VS not horizontally centered');
      assert.ok(Math.abs(cy(result.vs) - targetY) <= 1.5, stage + ': VS not vertically centered');
      if (stacked) {
        const [upper, lower] = result.parts;
        const endsBefore = (a,b) => a.bottom <= b.y + 1;
        assert.ok(endsBefore(upper['.outline'],upper['.name']) && endsBefore(upper['.flag'],upper['.name']), stage + ': upper media must precede name');
        assert.ok(endsBefore(upper['.name'],upper['.meta']), stage + ': upper population must follow name');
        if (mobileCleanup) {
          assert.ok(endsBefore(lower['.meta'],lower['.name']), stage + ': phone lower population must precede name');
          assert.ok(endsBefore(lower['.name'],lower['.outline']) && endsBefore(lower['.name'],lower['.flag']), stage + ': phone lower name must precede media');
          assert.ok(Math.abs((first.bottom-upper['.meta'].bottom)-(lower['.meta'].y-second.y))<=1.5, stage + ': population rows must mirror the inner card edges');
          assert.ok(Math.abs(cx(upper['.meta'])-cx(result.vs))<=1.5 && Math.abs(cx(lower['.meta'])-cx(result.vs))<=1.5, stage + ': population rows must align with VS');
        } else {
          assert.ok(endsBefore(lower['.name'],lower['.meta']), stage + ': tablet lower name must precede population');
          assert.ok(endsBefore(lower['.meta'],lower['.outline']) && endsBefore(lower['.meta'],lower['.flag']), stage + ': tablet lower population must precede media');
        }
      }
      if (stacked) assert.ok(result.cards[0].w>=width*.94, stage + ': portrait card under 94% of viewport width');
    }
    await verify('initial');
    const initialUI = await page.evaluate(() => ({
      questionVisible: [...document.querySelectorAll('.card .hidden')].map(e => getComputedStyle(e).display !== 'none'),
      touch: matchMedia('(hover: none), (pointer: coarse)').matches,
      headerVisible: !!document.querySelector('.top p').getClientRects().length,
      scoreFont: parseFloat(getComputedStyle(document.querySelector('.score')).fontSize),
      scoreWidth: document.querySelector('.score').getBoundingClientRect().width
    }));
    assert.equal(initialUI.touch,touchSignal,'Pointer capabilities must stay stable');
    assert.equal(initialUI.questionVisible.length,2,'Both unknown population placeholders must exist');
    assert.ok(initialUI.questionVisible.every(v=>v===!mobileCleanup),'Question visibility must match compact portrait layout');
    assert.ok(initialUI.headerVisible,'Main question must remain visible');
    if(mobileCleanup) {
      assert.ok(Math.abs(initialUI.scoreFont-Math.min(35.2,Math.max(17.6,width*.05)))<=.2,'Mobile score font size');
      assert.ok(initialUI.scoreWidth<=width,'Mobile score fits viewport');
      console.log('PASS mobile cleanup '+engine+' '+label);
    }
    if (['268x499','412x730','412x915','980x1650','915x412','320x568','768x1024','1024x768','1366x768','1920x1080','2560x1440'].includes(label)) {
      await page.screenshot({ path: 'test-results/' + engine + '-' + label + '-initial.png' });
    }
    await page.getByRole('button', { name: 'Elegir Central African Republic' }).click();
    await page.locator('.pop').first().waitFor();
    assert.equal(await page.locator('.card:disabled').count(), 2, 'Both choices must be disabled during reveal');
    await verify('revealed');
    assert.equal(await page.locator('.pop.emph').first().evaluate(e => getComputedStyle(e).animationName), 'none', 'Reduced motion must disable reveal animation');
    const fontSizes = await page.evaluate(() => ({
      population:parseFloat(getComputedStyle(document.querySelector('.pop')).fontSize),
      names:[...document.querySelectorAll('.name')].map(e=>parseFloat(getComputedStyle(e).fontSize))
    }));
    if (width / height <= .8) {
      const short = height <= 560;
      const pop = short ? Math.min(32,Math.max(21.6,width*.081)) : Math.min(56,Math.max(23.2,width*.086));
      const name = short ? Math.min(26.4,Math.max(18.4,width*.062)) : Math.min(44,Math.max(20,width*.064));
      assert.ok(Math.abs(fontSizes.population-pop)<=.2, 'Portrait population size');
      assert.ok(fontSizes.names.every(s=>Math.abs(s-name)<=.2), 'Portrait name size');
    } else if (width >= 850 && height >= 701) {
      assert.ok(fontSizes.population >= Math.min(42.4,Math.max(27.2,width*.028))-.2, 'Large-screen population size');
      assert.ok(fontSizes.names.every(s=>s>=Math.min(34.4,Math.max(23.2,width*.022))-.2), 'Large-screen name size');
    }
    assert.equal(await page.locator('.card-incorrect .answer-feedback').count(), 1);
    assert.match(await page.locator('.sr-only').innerText(), /Incorrecto/);
    // Never insert a screenshot before assertions on a transient reveal.
    // CSS-scale captures avoid expensive full-DPR PNG encoding.
    await page.locator('.modal').waitFor();
    async function verifyResultDialog(stage) {
      const m = await page.evaluate(() => {
        const dialog = document.querySelector('.modal');
        const title = dialog.querySelector('h2');
        const subtitle = dialog.querySelector('.modal-sub');
        const button = dialog.querySelector('.btn');
        const bounds = e => {const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};
        const d=bounds(dialog), b=bounds(button);
        const children=[title,subtitle,button].map(bounds);
        const textChecks=[title,subtitle,button].map(e=>{
          const range=document.createRange();range.selectNodeContents(e);
          const r=range.getBoundingClientRect(), box=e.getBoundingClientRect();
          return {element:e.tagName, fits:r.left>=box.left-1&&r.right<=box.right+1&&r.top>=box.top-1&&r.bottom<=box.bottom+1, text:r.toJSON(), box:box.toJSON()};
        });
        return {d,b,children,textChecks,titleFont:parseFloat(getComputedStyle(title).fontSize),subFont:parseFloat(getComputedStyle(subtitle).fontSize),buttonFont:parseFloat(getComputedStyle(button).fontSize)};
      });
      assert.ok(m.children.every(r=>r.x>=m.d.x-1&&r.right<=m.d.right+1&&r.y>=m.d.y-1&&r.bottom<=m.d.bottom+1),stage+': result content within dialog');
      assert.ok(m.textChecks.every(c=>c.fits),stage+': result text must fit its element '+JSON.stringify(m.textChecks.filter(c=>!c.fits)));
      assert.ok(m.children[0].bottom<=m.children[1].y+1&&m.children[1].bottom<=m.children[2].y+1,stage+': result content must not overlap');
      if(mobileCleanup) {
        assert.ok(m.d.w>=Math.min(width-24,width*.92,1080)-1,stage+': portrait dialog width');
        assert.ok(Math.abs(m.titleFont-Math.min(64,Math.max(28.8,width*.07)))<=.2,stage+': enlarged title');
        assert.ok(Math.abs(m.subFont-Math.min(44,Math.max(19.2,width*.046)))<=.2,stage+': enlarged score');
        assert.ok(Math.abs(m.buttonFont-Math.min(40,Math.max(18.4,width*.044)))<=.2,stage+': enlarged restart text');
        assert.ok(m.b.h>=48&&m.b.w>=m.d.w*.78,stage+': large touch target');
      } else {
        assert.ok(Math.abs(m.d.w-Math.min(520,width-24))<=1,stage+': desktop dialog width unchanged');
        assert.ok(Math.abs(m.titleFont-Math.min(32,Math.max(25.6,width*.028)))<=.2,stage+': desktop title unchanged');
        assert.ok(Math.abs(m.buttonFont-16)<=.2,stage+': desktop button unchanged');
      }
      console.log('PASS result dialog '+engine+' '+label+' '+stage);
    }
    await verify('loss modal');
    await verifyResultDialog('loss');
    assert.equal(await page.locator('.modal button').evaluate(e => e === document.activeElement), true);
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('.modal button').evaluate(e => e === document.activeElement), true);
    if (['412x915','915x412','1366x768'].includes(label)) {
      await page.screenshot({ path: 'test-results/' + engine + '-' + label + '-loss.png' });
    }
    await page.getByRole('button', { name: 'Reiniciar partida' }).click();
    await page.locator('.modal').waitFor({ state:'detached' });
    await verify('restart');
    assert.equal(await page.locator('.card:disabled').count(), 0);
    const correctCard = page.getByRole('button', { name: 'Elegir Democratic Republic of the Congo' });
    const correctIndex = await correctCard.evaluate(e => Array.from(document.querySelectorAll('.card')).indexOf(e));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.keyboard.press(correctIndex === 0 ? '1' : '2');
    await page.locator('.card-correct .answer-feedback').waitFor();
    const peak = await page.evaluate(() => {
      const pops = [...document.querySelectorAll('.pop.emph')];
      const animations = pops.map(pop => pop.getAnimations().find(a => a.animationName === 'adaptivePop'));
      if (pops.length !== 2 || animations.some(a => !a)) return null;
      for (const animation of animations) { animation.pause(); animation.currentTime = 165; }
      const results = pops.map(pop => {
        const p = pop.getBoundingClientRect();
        const c = pop.closest('.card').getBoundingClientRect();
        const card = pop.closest('.card');
        const name = card.querySelector('.name').getBoundingClientRect();
        const media = ['.outline','.flag'].map(selector => card.querySelector(selector).getBoundingClientRect());
        const badge = card.querySelector('.answer-feedback')?.getBoundingClientRect();
        const overlaps = (a,b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
        const range = document.createRange();
        range.selectNodeContents(pop);
        const text = range.getBoundingClientRect();
        const within = r => r.left >= c.left - 1 && r.right <= c.right + 1 && r.top >= c.top - 1 && r.bottom <= c.bottom + 1;
        return { scale: new DOMMatrixReadOnly(getComputedStyle(pop).transform).a, contained: within(p) && within(text), noNameOverlap: !overlaps(p,name), noMediaOverlap: media.every(r=>!overlaps(p,r)), noBadgeOverlap: !badge || (!overlaps(p,badge) && !overlaps(name,badge)) };
      });
      const geometry = { results, width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight };
      return geometry;
    });
    assert.ok(peak, 'Both reveal animations must exist');
    for (const m of peak.results) {
      assert.ok(Math.abs(m.scale - 1.10) <= .015, 'Reveal must reach 110% scale');
      assert.ok(m.contained && m.noNameOverlap && m.noMediaOverlap && m.noBadgeOverlap, 'Animated population exceeds card or overlaps name, media or feedback');
    }
    assert.ok(peak.width <= width+1 && peak.height <= height+1, 'Animation causes viewport overflow');
    console.log('PASS animation ' + engine + ' ' + label);
    if (mobileCleanup && (wideTouch || ['268x499','412x730','412x915'].includes(label))) {
      // The game timer can complete during image encoding, so capture only
      // after all reveal assertions, without requiring another transient state.
      await page.screenshot({path:'test-results/'+engine+'-'+label+'-mirrored-population.png',scale:'css'});
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('heading', { name: '¡Ganaste!' }).waitFor();
    await verify('win modal');
    await verifyResultDialog('win');
    if (mobileCleanup && (wideTouch || label==='412x915')) await page.screenshot({path:'test-results/'+engine+'-'+label+'-win-dialog.png',scale:'css'});
    assert.match(await page.locator('.score').innerText(), /Puntaje:\s*1/);
    await page.getByRole('button', { name: 'Reiniciar partida' }).click();
    await page.locator('.modal').waitFor({ state: 'detached' });
    await verify('restart after win');
    if(mobileCleanup) assert.ok(await page.locator('.card .hidden').evaluateAll(elements=>elements.every(e=>getComputedStyle(e).display==='none')),'Unknown population stays hidden after restart');
    assert.match(await page.locator('.score').innerText(), /Mejor:\s*1/);
    await page.reload();
    await page.locator('.card').first().waitFor();
    assert.match(await page.locator('.score').innerText(), /Mejor:\s*1/);
    await verify('reload with saved record');
    if (width === 412 && height === 915) {
      await page.setViewportSize({width:412,height:730});
      const fits = await page.evaluate(() => {
        const v=window.visualViewport;
        return document.documentElement.scrollHeight <= v.height+1 &&
          [...document.querySelectorAll('.card,.vs,.score')].every(e=> {
            const r=e.getBoundingClientRect(); return r.top>=-1&&r.bottom<=v.height+1&&r.left>=-1&&r.right<=v.width+1;
          });
      });
      assert.ok(fits,'Layout must adapt when browser chrome reduces available height');
      console.log('PASS browser chrome resize '+engine);
    }
    if (wideTouch) console.log('PASS wide touch layout '+engine+' '+label);
    console.log('PASS ' + engine + ' ' + label);
  } catch (error) {
    failed++;
    console.error('FAIL ' + engine + ' ' + label + ': ' + error.message);
    await page.screenshot({ path: 'test-results/' + engine + '-' + label + '.png', fullPage: true }).catch(() => {});
  } finally { await page.close(); }
}
// Compare actual touch and mouse contexts without relying on hover.
if (engine === 'chromium') {
  for (const touch of [true, false]) {
    const page = await browser.newPage({ viewport: touch ? {width:412,height:915} : {width:2560,height:1440}, hasTouch:touch, isMobile:touch, reducedMotion:'reduce' });
    try {
      await page.route('https://restcountries.com/**', route => route.fulfill({ json: countries, headers: {'access-control-allow-origin':'*'} }));
      await page.goto(process.env.CC_URL || 'http://127.0.0.1:5173/country-clash/');
      await page.locator('.outline svg path').first().waitFor();
      const result = await page.evaluate(() => {
        const p = document.querySelector('.outline svg path');
        const s = getComputedStyle(p);
        return { touch:matchMedia('(hover: none), (pointer: coarse)').matches, stroke:s.stroke, fill:s.fill, width:parseFloat(s.strokeWidth), filter:s.filter };
      });
      assert.equal(result.touch,touch,'Expected pointer media query');
      assert.equal(result.stroke,touch?'rgb(147, 197, 253)':'rgb(67, 81, 101)','Map outline color at rest');
      assert.equal(result.fill,touch?'rgb(30, 41, 59)':'rgb(15, 23, 42)','Map fill color at rest');
      assert.equal(result.width,touch?1.5:1.1,'Map stroke width at rest');
      assert.equal(result.filter.includes('drop-shadow'),touch,'Only touch has a persistent glow');
      await page.screenshot({path:'test-results/chromium-map-'+(touch?'touch':'desktop')+'.png'});
      console.log('PASS map contrast '+(touch?'touch':'desktop'));
    } catch(error) {
      failed++;
      console.error('FAIL map contrast '+(touch?'touch':'desktop')+': '+error.message);
    } finally { await page.close(); }
  }
}
await browser.close();
if (failed) process.exitCode = 1;
