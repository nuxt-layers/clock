import assert from 'node:assert/strict'

export async function verifyPresentation(browser,base,sample){
  const context=await browser.newContext({viewport:{width:390,height:844},locale:'fr-FR',timezoneId:'America/New_York'})
  try{
    const page=await context.newPage()
    await page.clock.install({time:new Date('2026-11-05T14:30:00Z')})
    let status=200, requests=0, pending=null
    const fixed={...sample,instant:'2026-11-05T14:30:00Z'}
    await page.route('**/api/clock/diagnostics',async route=>{
      requests++
      if(pending)await pending
      await route.fulfill({status,contentType:'application/json',headers:{'cache-control':'no-store'},body:JSON.stringify(status===200?fixed:{code:'unclassified'})})
    })
    await page.goto(base,{waitUntil:'domcontentloaded'})
    const panel=page.locator('[data-help-context="clock.diagnostics"]')
    assert.equal(await panel.count(),0,'CLK-056 workspace must be opt-in')
    const show=page.getByRole('button',{name:'Show Clock diagnostics'})
    await show.click()
    await panel.waitFor({state:'visible'})
    const ordinary=panel.getByText('Ordinary · not verified',{exact:true})
    await ordinary.waitFor()
    assert.equal(requests,1,'CLK-057 first sample after mounting')
    const refresh=panel.getByRole('button',{name:'Refresh server sample'})
    const locale=panel.getByLabel('Locale (BCP 47)')
    await locale.fill('fr-FR')
    await panel.getByRole('button',{name:'Reset to server values'}).click()
    assert.equal(await locale.inputValue(),fixed.preferences.locale,'CLK-058 reset')
    const datePattern=panel.getByLabel('Date pattern',{exact:true})
    await datePattern.fill('yyyy-yyyy')
    await panel.getByText('CLOCK_INVALID_PATTERN',{exact:true}).first().waitFor()
    await panel.getByRole('button',{name:'Reset to server values'}).click()
    assert.equal(await datePattern.inputValue(),fixed.preferences.datePattern)
    // Visibility is an isolated browser fixture, not a claim about OS lifecycle.
    await page.evaluate(()=>Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'hidden'}))
    const beforeHidden=requests
    await page.clock.runFor(5000)
    assert.equal(requests,beforeHidden,'CLK-057 hidden workspace must not poll')
    await page.evaluate(()=>Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'visible'}))
    const polled=page.waitForResponse(r=>r.url().endsWith('/api/clock/diagnostics'))
    await page.clock.runFor(5000)
    await polled
    assert.equal(requests,beforeHidden+1)
    status=503
    await refresh.click()
    await panel.getByText('Stale sample',{exact:true}).waitFor()
    assert.equal(await panel.locator('time[datetime="2026-11-05T14:30:00Z"]').count(),0,'CLK-056 no stale current reading')
    status=403
    await refresh.click()
    await panel.getByText('No access to Clock diagnostics',{exact:true}).waitFor()
    assert.equal(await panel.getByLabel('Locale (BCP 47)').count(),0,'CLK-056/054 restricted preferences cleared')
    assert.equal(await panel.locator('time[datetime="2026-11-05T14:30:00Z"]').count(),0)
    status=200
    await refresh.click()
    await ordinary.waitFor()
    // Re-run real diagnostic facilities through the component's public interaction surface.
    await panel.getByLabel("Local date and time").fill('2026-10-25T01:30:00')
    await panel.getByLabel("DST time zone").fill('Europe/London')
    const policy=panel.getByLabel("Disambiguation")
    await policy.selectOption('reject')
    await panel.getByText('CLOCK_AMBIGUOUS_LOCAL_TIME',{exact:true}).waitFor()
    await policy.selectOption('earlier')
    await panel.getByText('2026-10-25T01:30:00+01:00[Europe/London]',{exact:true}).waitFor()
    await policy.selectOption('later')
    await panel.getByText('2026-10-25T01:30:00+00:00[Europe/London]',{exact:true}).waitFor()
    await policy.selectOption('compatible')
    await panel.getByText('2026-10-25T01:30:00+01:00[Europe/London]',{exact:true}).waitFor()
    await panel.getByLabel("Local date and time").fill('2026-03-29T01:30:00')
    await policy.selectOption('reject')
    await panel.getByText('CLOCK_NONEXISTENT_LOCAL_TIME',{exact:true}).waitFor()
    await policy.selectOption('earlier')
    await panel.getByText('2026-03-29T00:30:00+00:00[Europe/London]',{exact:true}).waitFor()
    await policy.selectOption('later')
    await panel.getByText('2026-03-29T02:30:00+01:00[Europe/London]',{exact:true}).waitFor()
    await policy.selectOption('compatible')
    await panel.getByText('2026-03-29T02:30:00+01:00[Europe/London]',{exact:true}).waitFor()
    const protocol=panel.getByLabel("Protocol format")
    for(const [format,input] of [
      ['rfc3339','2026-11-08T17:00:00Z'],['numericDate','1794157200'],['epochMilliseconds','1794157200000'],
      ['httpDate','Sun, 08 Nov 2026 17:00:00 GMT'],['rfc5322','Sun, 08 Nov 2026 17:00:00 +0000'],
      ['iso8601Basic','20261108T170000Z'],['asn1UtcTime','261108170000Z'],['asn1GeneralizedTime','20261108170000Z']
    ]){
      await protocol.selectOption(format)
      await panel.getByLabel("Protocol input").fill(input)
      await panel.getByText('2026-11-08T17:00:00Z',{exact:true}).first().waitFor()
    }
    await panel.getByLabel('Calendar date').fill('2026-01-31')
    await panel.getByLabel('Amount',{exact:true}).fill('1')
    await panel.getByLabel('Calendar unit').selectOption('months')
    await panel.getByText('2026-02-28',{exact:true}).waitFor()
    await panel.getByLabel('Start instant').fill('2026-03-29T00:00:00Z')
    await panel.getByLabel('End instant').fill('2026-03-29T23:00:00Z')
    await panel.getByLabel('Elapsed unit').selectOption('hours')
    await panel.getByText('23 hours',{exact:true}).waitFor()
    const facilities=panel.locator('[data-help-context="clock.diagnostics.facilities"]')
    await facilities.getByLabel('Date',{exact:true}).fill('2026-03-29')
    await panel.getByLabel('Civil-day time zone').fill('Europe/London')
    await panel.getByLabel('Period containing the date').selectOption('day')
    await panel.getByText('2026-03-29/2026-03-30',{exact:true}).waitFor()
    await panel.getByLabel('ISO 8601 duration').fill('PT90M')
    await panel.getByText(/90 minutes/).first().waitFor()
    await panel.getByLabel('ISO 8601 duration').fill('P1DT2H')
    await panel.getByText('CLOCK_INVALID_INPUT',{exact:false}).first().waitFor()
    const failure=panel.getByRole('button',{name:'Simulate provider failure'})
    await failure.click()
    await panel.getByText('CLOCK_PROVIDER_UNAVAILABLE',{exact:true}).waitFor()
    await panel.getByRole('button',{name:'Restore simulated provider'}).click()
    assert.equal(await panel.getByText('CLOCK_PROVIDER_UNAVAILABLE',{exact:true}).count(),0,'CLK-059 isolated recovery')
    const contexts=['overview','preferences','assurance','facilities']
    for(const name of contexts)await panel.locator('[data-help-context="clock.diagnostics.'+name+'"]').waitFor()
    for(const width of [390,768,1280]){
      await page.setViewportSize({width,height:844})
      const fits=await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1)
      assert.ok(fits,'CLK-060 container reflow '+width)
    }
    await refresh.focus()
    assert.ok(await refresh.evaluate(el=>el===document.activeElement),'CLK-060 keyboard focus')
    await page.keyboard.press('Tab')
    assert.ok(await panel.evaluate(el=>el.contains(document.activeElement)),'CLK-060 predictable keyboard navigation')
    await page.getByRole('button',{name:'Hide Clock diagnostics'}).click()
    await panel.waitFor({state:'detached'})
    const beforeRemove=requests
    await page.clock.runFor(10000)
    assert.equal(requests,beforeRemove,'CLK-057 polling stops on removal')
    // An old in-flight response must not disclose the previous workspace's sample after remount.
    let release,entered
    const arrived=new Promise(resolve=>{entered=resolve})
    const oldGate=new Promise(resolve=>{release=resolve})
    let old=true
    await page.unroute('**/api/clock/diagnostics')
    await page.route('**/api/clock/diagnostics',async route=>{
      if(old){old=false;entered();await oldGate;try{await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(fixed)})}catch{}}
      else await route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({code:'unclassified'})})
    })
    await show.click()
    await arrived
    await page.getByRole('button',{name:'Hide Clock diagnostics'}).click()
    await panel.waitFor({state:'detached'})
    await show.click()
    try{
      await panel.getByText('No access to Clock diagnostics',{exact:true}).waitFor()
    }finally{release()}
    await page.clock.runFor(100)
    assert.equal(await panel.locator('time[datetime="2026-11-05T14:30:00Z"]').count(),0,'CLK-057 late sample after remount')
    assert.equal(await panel.getByLabel('Locale (BCP 47)').count(),0)
    console.log('CLK-056–060 automated presentation checks passed; manual WCAG/visual evidence still required')
  }finally{await context.close()}
}
