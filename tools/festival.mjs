// Play the packaged game offline with the mouse, keyboard and visible HUD.
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader']
})
try {
  const width=1080, height=675
  const page=await browser.newPage({offline:true,viewport:{width,height},reducedMotion:'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url().slice(0,120)))
  const snap=async name=>{
    if(process.env.SHOTS)await page.screenshot({path:'tmp/festival-'+name+'.jpg',quality:94})
  }
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('petalshot.v1')))
  const key=name=>page.keyboard.press(name)
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  const markers=selector=>page.locator(selector+':not([hidden])').evaluateAll(elements=>
    elements.map(el=>({
      x:parseFloat(el.style.left)*innerWidth/100,
      y:parseFloat(el.style.top)*innerHeight/100
    })).sort((a,b)=>a.x-b.x))
  // The range tags sit one target radius and a small gap below each bullseye.
  const targets=async()=>(await markers('.distance')).map(({x,y})=>({x,y:y-height*(1.18/15+.0425)}))
  const balloons=()=>markers('.balloon')
  const pop=async({x,y},name,points)=>{
    await page.mouse.click(x,y)
    await page.getByText(name,{exact:true}).waitFor()
    assert.equal(await page.textContent('#points'),String(points))
    assert.equal(await page.textContent('#tally'),'0 targets')
  }
  const hits=n=>page.waitForFunction(count=>parseInt(document.querySelector('#tally').textContent)>=count,n)

  await page.goto(pathToFileURL('Petalshot.html').href)
  await page.waitForSelector('#loading',{state:'hidden'})
  await key('Escape')
  await page.getByLabel('Extra aim help').check()
  await click('Resume')
  await key('r')
  await page.mouse.click(width/2,height*.454)
  await page.waitForSelector('#progress .earned')
  await key('Escape')
  const journey=await saved()
  assert.equal(journey.hits,1)
  assert.ok(journey.gentle && journey.score>0)
  await click('Practice')
  await page.getByRole('button',{name:/Balloon Festival/}).click()
  assert.equal(await page.textContent('#name'),'Balloon Festival')
  assert.equal(await page.textContent('#level'),'Free play')
  assert.equal(await page.textContent('#points'),'0')
  assert.equal(await page.isVisible('#progress'),false)
  assert.equal(await page.getAttribute('#rapid','aria-pressed'),'true')

  // Synchronize on the rising balloons so even slow software rendering gets
  // enough simulation steps to distinguish the three paths.
  const start=await targets()
  const pair=await balloons()
  assert.equal(start.length,3)
  assert.equal(pair.length,2)
  await page.waitForFunction(y=>parseFloat(document.querySelector('.balloon').style.top)<y,pair[1].y/height*100-1)
  const moved=await targets()
  const shifts=moved.map(({x,y},i)=>({x:x-start[i].x,y:y-start[i].y}))
  for(const [i,a] of shifts.entries()){
    assert.ok(Math.hypot(a.x,a.y)>.5,'each target moves')
    for(const b of shifts.slice(0,i))assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>.5,'targets move independently')
  }
  const higher=await balloons()
  assert.ok(higher.every((b,i)=>b.y<pair[i].y))
  await snap('range')
  await pop((await balloons())[1],'Rainbow aim',50)
  await pop((await balloons())[0],'Freeze',100)
  assert.equal((await balloons()).length,0)
  const frozen=await targets()
  // Wait for the next right-hand balloon to rise clear of the ground.
  await page.waitForFunction(()=>[...document.querySelectorAll('.balloon:not([hidden])')].some(el=>
    parseFloat(el.style.left)>50 && parseFloat(el.style.top)<55))
  assert.deepEqual(await targets(),frozen,'Freeze holds all targets while balloons continue rising')
  await pop((await balloons()).at(-1),'Double points',150)
  assert.equal(await page.locator('#charms .charm:visible').count(),3)
  await snap('charms')

  // A deliberately high shot needs Rainbow aim to get a bullseye. With
  // Double points the award should be 200. Sweep without releasing the bow.
  const [left,top,right]=frozen
  await page.mouse.move(top.x,top.y-height*.164)
  await page.mouse.down()
  await hits(1)
  assert.equal(await page.textContent('#points'),'350')
  await page.mouse.move(left.x,left.y)
  await hits(2)
  await page.mouse.move(right.x,right.y)
  await hits(3)
  await key('f')
  await page.mouse.move(top.x,top.y)
  await hits(4)
  await page.mouse.up()
  await snap('volley')
  await key('Escape')
  assert.match(await page.textContent('#description'),/Balloon Festival · [4-9] targets/)
  const paused=await balloons()
  await snap('pause')
  await page.waitForTimeout(300)
  assert.deepEqual(await balloons(),paused)
  assert.deepEqual(await saved(),journey)
  await click('Back to journey')
  assert.equal(await page.textContent('#name'),'Blossom Glade')
  assert.equal(await page.textContent('#points'),String(journey.score))
  assert.equal(await page.isVisible('#tally'),false)
  assert.equal(await page.locator('#charms .charm:visible').count(),0)
  await page.reload()
  await page.waitForSelector('#progress .earned')
  assert.equal(await page.locator('#progress .earned').count(),1)
  assert.deepEqual(await saved(),journey)
  assert.deepEqual(errors,[])
  console.log('Balloon Festival passed: three moving targets, rising balloons, all three charms, rapid sweep, respawns, pause and saved journey.')
} finally {
  await browser.close()
}
