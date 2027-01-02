const {chromium}=require('playwright');(async()=>{const [,,w,h,q='']=process.argv;const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const p=await b.newPage({viewport:{width:+w,height:+h}});p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,500)));await p.goto('http://127.0.0.1:8123/world/crossing.html?shot'+q,{waitUntil:'commit'});await p.waitForFunction('window.__shotReady',null,{timeout:60000});
const go=async(s,t)=>p.evaluate(([s,t])=>{const c=__cross;c.goTo(c.INDEX[s]);for(let k=0;k<t/.05;k++)c.tick(.05)},[s,t]),T=t=>p.evaluate(t=>{for(let k=0;k<t/.05;k++)__cross.tick(.05)},t),S=f=>p.evaluate(`(()=>{const S=__cross.S,L=__cross.lights;return ${f}})()`),ok=(n,v,x='')=>console.log(v?'ok  ':'FAIL',n,x);
const mx=w/2,my=h*.36,touch=()=>p.locator('.cr-touch');
await p.getByRole('button',{name:'Take the wheel'}).click();ok('begins',await S('S.flying'));await p.waitForTimeout(1000);
await T(10.2);ok('lift moves on',await S('S.i')===1);
await go('garden',5);let y=await S('__cross.eye.position.x');await p.mouse.move(mx,my);await p.mouse.down();await p.mouse.move(mx+120,my,{steps:4});await p.mouse.up();await T(1);ok('garden drag',await S('S.turnX')>.1);
await go('point',4);await p.mouse.click(mx,my);ok('point touch',await S('S.touched>0'));
for(const n of ['line','sheet','space']){await go(n,3);const a=await S('S.grown');await touch().dispatchEvent('pointerdown');await T(1.5);await touch().dispatchEvent('pointerup');const c=await S('S.grown');ok(n+' hold',c>a+.5,[a,c]);await T(5);ok(n+' full',await S('S.grown')===1,await touch().textContent())}
await go('sheet',14);await p.mouse.move(mx-100,my);await p.mouse.move(mx+100,my+20,{steps:12});ok('sheet ripples',await S('S.used>0'));
await go('space',14);await p.mouse.move(mx,my);await p.mouse.down();await p.mouse.move(mx+100,my+30,{steps:3});await p.mouse.up();ok('space turn',await S('S.turnX')>.2);
await go('time',5);const w0=await S('S.wind');await p.mouse.move(mx,my);await p.mouse.down();await p.mouse.move(mx-180,my,{steps:4});await T(.5);await p.mouse.up();ok('time back',await S('S.wind')<w0);
await go('paths',5);await p.getByRole('button',{name:'The rose light'}).click();ok('paths choose',await S('S.chosen')===2);await T(9.5);ok('paths goes on',await S('S.i')===8,await S('S.i'));
await go('paths',5);await p.mouse.click(w*.85,h*.3);ok('paths by sky',await S('S.chosen')===3);
await go('whole',4);await p.keyboard.down('Space');await T(3);const br=await S('S.breath');await p.keyboard.up('Space');ok('breath by space key',br>.7,br);await T(.2);ok('breath counted',await S('S.breaths')===1);
await p.keyboard.press('ArrowRight');ok('arrow on',await S('S.i')===9);await T(13);ok('landed',await p.locator('.cr-end').isVisible(),await p.locator('.cr-end a').getAttribute('href'));
await p.keyboard.press('ArrowLeft');ok('arrow back',await S('S.i')===8);await p.keyboard.press('p');ok('pause',await S('S.held'));await p.keyboard.press('p');
await p.locator('.cr-dot').nth(3).click();ok('dot',await S('S.i')===3);await p.getByRole('button',{name:'Next stop'}).click();ok('next',await S('S.i')===4);
await p.getByRole('button',{name:'Sound'}).click();ok('sound off',await p.evaluate(()=>document.querySelector('.cr-sound').getAttribute('aria-pressed'))==='false');
// whole flight by itself, untouched
await p.evaluate(()=>__cross.goTo(0));let n=0;const seen=await p.evaluate(()=>{const c=__cross,at=[];let T=0,i=-1;while(T<400&&!c.S.landed){c.tick(.05);T+=.05;if(c.S.i!==i){i=c.S.i;at.push(T.toFixed(0))}}return at.concat('end '+T.toFixed(0))});ok('flies by itself',/end/.test(seen.at(-1)),seen.join(' '));
ok('no sideways scroll',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,400));process.exit(1)})
