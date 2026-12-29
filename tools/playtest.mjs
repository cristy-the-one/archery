// Run after npm run build. Optionally point CHROMIUM_PATH at an existing Chromium.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { levels } from '../src/levels.js'
import { readFile } from 'node:fs/promises'

const file = process.argv[2] || 'dist/index.html'
const html = await readFile(file, 'utf8')
assert.doesNotMatch(html, /(?:src|href)="\.\/?assets\//)
const browser = await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage({ viewport:{width:864, height:540},offline:true })
  const errors = []
  page.on('pageerror', e=>errors.push(e.message))
  page.on('requestfailed', r=>errors.push(r.url().slice(0,120)))
  const saved = () => page.evaluate(()=>JSON.parse(localStorage.getItem('petalshot.v1')))
  const ready = async () => {
    await page.waitForSelector('#loading',{state:'hidden',timeout:12000})
    await page.waitForFunction(()=>document.querySelectorAll('img').length===2 &&
      [...document.images].every(img=>img.naturalWidth))
  }
  const fire = async () => {
    await page.keyboard.down('Space')
    await page.waitForSelector('#power:not([hidden])')
    await page.waitForTimeout(730)
    await page.keyboard.up('Space')
  }
  const settle = async () => {
    await page.waitForSelector('#aim[hidden]', {state:'attached'})
    await page.waitForSelector('#aim:not([hidden]), dialog[open]')
  }
  const snap = async name => {
    if(process.env.SHOTS) await page.screenshot({path:'tmp/'+name+'.jpg',quality:92})
  }
  await page.goto(pathToFileURL(file).href)
  await ready()
  await page.keyboard.press('h')
  await page.waitForSelector('#controls:visible')
  await page.keyboard.press('Escape')
  await page.keyboard.press('m')
  assert.equal((await saved()).muted,true)
  await page.keyboard.press('m')
  await fire()
  await settle()
  assert.equal((await saved()).hits,1)
  await page.reload()
  await ready()
  assert.equal(await page.locator('#progress .earned').count(),1)
  await page.keyboard.down('ArrowLeft')
  await page.waitForTimeout(250)
  await page.keyboard.up('ArrowLeft')
  assert.ok(await page.locator('#aim').evaluate(e=>parseFloat(e.style.left)<50))
  await page.mouse.move(160,400)
  await page.mouse.down()
  await page.waitForSelector('#power:visible')
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await page.waitForSelector('dialog[open]')
  await page.keyboard.press('Enter')
  assert.equal((await saved()).hits,1)
  for(let i=0;i<2;i++){
    await page.mouse.click(100,400)
    await settle()
    await page.waitForTimeout(550)
  }
  assert.equal((await saved()).hits,1)
  assert.match(await page.locator('#coach').textContent(), /Pip/)
  console.log('Keyboard, pause, help, mute, resume, save and assisted retries passed')
  if(process.env.EXTRA_HELP){
    await page.keyboard.press('Escape')
    await page.check('#gentle')
    await page.check('#motion')
    await page.click('#primary')
    assert.ok((await saved()).gentle && (await saved()).reduced)
  }
  for(const [i,level] of levels.entries()){
    if(i>0) await page.keyboard.press('Enter')
    await page.waitForSelector('#distance:visible')
    await page.waitForTimeout(510)
    assert.equal((await saved()).index,i)
    assert.equal(await page.locator('#name').textContent(),level.name)
    await snap('stage'+i)
    let attempts=0
    while(!(await page.locator('dialog').isVisible())){
      assert.ok(++attempts<18,'Level did not advance')
      const target = () => page.locator('#distance').evaluate((el,{distance,radius})=>({
        x:parseFloat(el.style.left)*innerWidth/100,
        y:(parseFloat(el.style.top)/100-radius/distance-.0425)*innerHeight
      }),level)
      const point=await target()
      await page.mouse.move(point.x,point.y)
      await page.mouse.down()
      await page.waitForSelector('#power:visible',{timeout:3500})
      await page.waitForTimeout(735)
      // Track the moving target, just as a player would, without reading game state.
      const current=await target()
      await page.mouse.move(current.x,current.y)
      await page.mouse.up()
      await settle()
      if(!await page.locator('dialog').isVisible()) await page.waitForTimeout(490)
    }
    assert.equal((await saved()).hits,3)
    console.log('Completed',level.name,'in',attempts,'mouse shots, score',(await saved()).score)
  }
  assert.match(await page.locator('#heading').textContent(),/Star archer/)
  await snap('final')
  await page.keyboard.press('Enter')
  await page.waitForSelector('dialog',{state:'hidden'})
  assert.equal((await saved()).score,0)
  assert.equal((await saved()).index,0)
  assert.deepEqual(errors,[])
  console.log('All 9 levels and replay passed with no browser errors.')
} finally {
  await browser.close()
}
