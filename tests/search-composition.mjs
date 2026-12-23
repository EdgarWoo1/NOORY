// Start Vite and install Playwright with WebKit separately before running this test.
import { webkit } from 'playwright'
import assert from 'node:assert/strict'
const browser = await webkit.launch({headless:true})
try {
 const page=await browser.newPage({viewport:{width:375,height:812}})
 await page.route('**/rest/v1/**', route=>route.fulfill({status:503,contentType:'application/json',body:'{}'}))
 await page.goto(`${process.env.TEST_BASE_URL || 'http://127.0.0.1:5173'}/search`)
 const input=page.getByRole('searchbox',{name:'글 검색'})
 await input.focus()
 await input.dispatchEvent('compositionstart',{data:''})
 for (const value of ['ㅋ','카','칸','카네','카네기']) {
   await input.evaluate((el,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);el.dispatchEvent(new InputEvent('input',{bubbles:true,data:v,isComposing:true,inputType:'insertCompositionText'}))},value)
   assert.equal(await input.inputValue(), value)
   assert.equal(new URL(page.url()).searchParams.get('q'),null)
 }
 await input.dispatchEvent('compositionend',{data:'카네기'})
 await page.waitForURL('**/search?q=*')
 assert.equal(new URL(page.url()).searchParams.get('q'),'카네기')
 assert.equal(await input.inputValue(),'카네기')
 await page.getByText('기존 글만 검색하고 있어요.',{exact:false}).waitFor()
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true)
 console.log('composition URL synchronization and 375px layout passed')
} finally {await browser.close()}
