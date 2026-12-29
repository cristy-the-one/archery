// Exercise the packaged game using only HUD controls, keyboard and mouse.
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader']
})
try {
  const page=await browser.newPage({offline:true,viewport:{width:1080,height:675}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url().slice(0,120)))
  const snap=async name=>{
    if(process.env.SHOTS)await page.screenshot({path:'tmp/power-'+name+'.jpg',quality:94})
  }
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('petalshot.v1')))
  const key=name=>page.keyboard.press(name)
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  const stars=async n=>page.waitForFunction(count=>document.querySelectorAll('#progress .earned').length===count,n,{timeout:14000})
  const ready=async()=>{
    await page.waitForSelector('#loading',{state:'hidden',timeout:12000})
    await page.waitForSelector('dialog',{state:'hidden'})
    await page.waitForSelector('#distance:visible')
    await page.waitForTimeout(500)
  }
  const choose=async i=>{
    await page.locator('#picker button').nth(i-1).click()
    await ready()
    assert.equal(await page.locator('#level').innerText().then(s=>s.toLowerCase()),'practice · '+i)
    assert.match(await page.locator('#landscape').evaluate(el=>getComputedStyle(el).backgroundImage.slice(0,25)),/data:image/)
  }
  await page.goto(pathToFileURL('Petalshot.html').href)
  await ready()
  await key('r')
  await page.locator('#focus').click()
  for(const id of ['rapid','focus']) assert.equal(await page.getAttribute('#'+id,'aria-pressed'),'true')
  await page.mouse.move(540,306)
  await page.mouse.down()
  await stars(1)
  await page.mouse.move(664,277)
  await stars(2)
  await page.mouse.up()
  assert.equal((await saved()).hits,2)
  await key('f')
  await page.locator('#rapid').click()
  for(const id of ['rapid','focus']) assert.equal(await page.getAttribute('#'+id,'aria-pressed'),'false')
  await page.waitForSelector('#distance:visible')
  await key('Escape')
  await click('Practice')
  await page.waitForTimeout(300)
  assert.equal(await page.locator('#picker button').count(),9)
  await snap('picker')
  await choose(2)
  await page.mouse.move(540,306)
  await key('r')
  await page.keyboard.down('Space')
  await stars(1)
  await page.keyboard.up('Space')
  await snap('rescue')
  await key('Escape')
  await click('Practice')
  await choose(3)
  await snap('rain')
  await key('Escape')
  await page.check('#gentle')
  await click('Practice')
  await choose(5)
  await snap('ice')
  await page.mouse.move(925,340)
  await page.mouse.down()
  await page.waitForTimeout(840)
  await snap('volley')
  for(let i=1;i<=3;i++){
    await page.waitForSelector('#distance:visible')
    const {x,y}=await page.locator('#distance').evaluate(el=>({
      x:parseFloat(el.style.left)*innerWidth/100,
      y:(parseFloat(el.style.top)/100-1.18/15-.0425)*innerHeight
    }))
    await page.mouse.move(x,y)
    await stars(i)
    if(i===1)await snap('break')
  }
  await page.mouse.up()
  await page.waitForSelector('dialog[open]')
  assert.match(await page.textContent('#subtitle'),/Practice/)
  assert.equal((await saved()).hits,2)
  assert.equal((await saved()).index,0)
  assert.ok((await saved()).gentle)
  await click('Back to journey')
  await ready()
  await stars(2)
  assert.equal(await page.textContent('#name'),'Blossom Glade')
  await page.reload()
  await ready()
  await stars(2)
  assert.deepEqual(errors,[])
  console.log('Both powers, continuous shooting, mouse and keyboard toggles, web, rain and ice practice, save isolation and return passed.')
} finally {
  await browser.close()
}
