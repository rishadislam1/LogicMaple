import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'

const base='http://127.0.0.1:3033'
const id='33000000-0000-4000-8000-000000000001'
const orderId='33000000-0000-4000-8000-000000000002'
const product={kind:1,id}
const course={id,title:'Solar design',summary:'Size a rooftop array',subject:'Energy',teacher:'Tutor',bio:'Engineer',edition:3,
  minutes:12,language:'en',level:'beginner',prices:[{currency:'BDT',amount:500}],outcomes:[],prerequisites:[],
  faq:[],includes:[],preview:null,outline:[]}
const line={product,title:course.title,edition:3,price:500,discount:50,tax:0,total:450,grants:[{product,edition:3,right:'course-access'}]}
const totals={currency:'BDT',code:'SAVE',subtotal:500,discount:50,taxPercent:null,tax:0,total:450,lines:[line]}
const quote={id:orderId,expires:'2030-01-01T00:00:00Z',totals}
const browser=await chromium.launch({channel:'chrome'})
try{
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(15000)
    const bn=width===768
    const t=(en,b)=>bn?b:en
    if(bn)await page.context().addCookies([{url:base,name:'lm-language',value:'bn'},{url:base,name:'lm-theme',value:'dark'}])
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const payment={state:'unpaid',gateway:'simulator',history:[],refunded:0}
    const settlement=page.locator('.settlement')
    const press=(en,b)=>settlement.getByRole('button',{name:t(en,b),exact:true}).click()
    page.on('dialog',d=>d.accept())
    let signed=false,admin=false,order,plan
    await page.route('**/api/v1/**',r=>{
      const req=r.request(),path=new URL(req.url()).pathname
      const json=value=>r.fulfill({json:value})
      if(path.endsWith('/courses'))return json([course])
      if(path.endsWith('/auth/csrf'))return json({token:'test'})
      if(path.endsWith('/auth/login')){signed=true;return json({status:'ok'})}
      if(!signed)return r.fulfill({status:401})
      if(path.endsWith('/auth/me'))return json({id,email:'buyer@example.test',roles:['student'],sessions:[],mfa:false})
      if(path.includes('/retail/admin/')&&!admin)return r.fulfill({status:403})
      if(path.endsWith('/payment')){
        if(req.method()==='POST'){
          const {action,key,line,amount}=req.postDataJSON()
          assert.ok(key)
          assert.equal(req.headers()['x-csrf'],'test')
          if(action==='refund'){assert.equal(line,id);assert.equal(amount,10);payment.refunded=amount}
          payment.state={start:'pending',success:'paid',request:'paid',refund:'partial',dispute:'disputed',won:'partial'}[action]
          assert.ok(payment.state)
          payment.history.unshift({kind:action,created:order.created,amount:amount??0})
          order.status=payment.state
        }
        return json(payment)
      }
      if(path.endsWith('/quotes')){
        assert.deepEqual(req.postDataJSON(),{products:[product],currency:'BDT',code:'SAVE'})
        return json(quote)
      }
      if(path.endsWith('/orders')&&req.method()==='POST'){
        const input=req.postDataJSON()
        assert.equal(input.total,450)
        assert.equal(input.quote,orderId)
        assert.equal(req.headers()['x-csrf'],'test')
        order={id:orderId,invoice:'LM-test',created:'2026-01-01T00:00:00Z',status:'unpaid',billing:input.billing,totals}
        return json(order)
      }
      if(path.endsWith('/orders'))return json(order?[{...order,total:450,currency:'BDT'}]:[])
      if(path.endsWith('/orders/'+orderId))return json(order)
      if(path.endsWith('/coupons')){
        if(req.method()==='GET')return json([])
        plan=req.postDataJSON()
        return json({plan:{...plan,revision:1},used:0})
      }
      if(path.includes('/prices/'))return json([{...course,release:'2026-01-01T00:00:00Z'}])
      return r.fulfill({status:404})
    })
    const audit=async()=>{
      await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
      assert.deepEqual(await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])])),[])
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    }
    await page.goto(base+'/courses')
    await page.locator('.academy-grid .primary').click()
    await page.locator('.retail-next').waitFor()
    await audit()
    await page.locator('.retail-next').click()
    await page.locator('.retail a[href*="sign-in"]').click()
    await page.locator('.account form[method="post"] button:enabled').waitFor()
    await page.locator('.account input[name=email]').fill('buyer@example.test')
    await page.locator('.account input[name=password]').fill('Synthetic-fixture-33!')
    await page.locator('.account form button').click()
    await page.waitForURL(base+'/checkout')
    const fields=page.locator('.retail fieldset input')
    await fields.nth(0).fill('Fixture Buyer')
    await page.locator('.retail textarea').fill('Test address')
    await fields.nth(2).fill('BD')
    await fields.nth(3).fill('SAVE')
    await audit()
    await page.locator('.retail .primary').click()
    await page.getByText('BDT 450.00',{exact:true}).last().waitFor()
    await audit()
    await page.locator('.retail .primary').click()
    await page.locator('.receipt').waitFor()
    await press('Start test checkout','পরীক্ষামূলক পেমেন্ট শুরু')
    await press('Success','সফল')
    await press('Request refund','ফেরত চাই')
    await settlement.getByText(t('Refund requested','ফেরত চাওয়া হয়েছে'),{exact:true}).waitFor()
    assert.equal(order.billing.country,'BD')
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('lm-retail-cart-v1')),null)
    await audit()
    if(process.env.LM_SCREENSHOTS)await page.screenshot({path:process.env.LM_SCREENSHOTS+'/receipt-'+width+'.png',fullPage:true})
    await page.goto(base+'/me/orders')
    await page.locator('.order-link').click()
    await page.locator('.receipt').waitFor()
    await page.goto(base+'/admin/commerce')
    await page.locator('.retail a[href*="sign-in"]').waitFor()
    admin=true
    await page.reload()
    await page.locator('input[name=product]').fill(id)
    await page.locator('form:has(input[name=product]) button').click()
    await page.getByText(/Solar design · #3/).waitFor()
    const campaign=page.locator('.retail fieldset')
    await campaign.locator('input[maxlength="32"]').fill('WINTER-10')
    await campaign.locator('input[type=datetime-local]').first().fill('2027-01-01T08:00')
    await campaign.locator('input[type=datetime-local]').last().fill('2027-02-01T08:00')
    await campaign.locator('button').click()
    await page.getByText(/WINTER-10 · 10%/).waitFor()
    await audit()
    await page.getByRole('button',{name:/LM-test/}).click()
    await settlement.locator('select').selectOption(id)
    await settlement.locator('input').fill('10')
    await press('Issue refund','ফেরত দিন')
    await settlement.getByText(t('Partially refunded','আংশিক ফেরত')).waitFor()
    await press('Open dispute and suspend access','বিরোধ শুরু')
    await press('Resolve · won','জয়')
    await settlement.getByText(t('Partially refunded','আংশিক ফেরত'),{exact:true}).waitFor()
    await audit()
    assert.equal(plan.code,'WINTER-10')
    assert.deepEqual(errors,[])
    console.log('Cart, sign-in, checkout, receipt, history, admin denial, pricing, payment, refund, dispute, campaign and axe passed',width)
    await page.close()
  }
}finally{await browser.close()}
