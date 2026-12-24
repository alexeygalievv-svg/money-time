(()=>{
 const now=Date.now(),midnight=Date.UTC(2026,11,31,21)
 if(now>=Date.UTC(2027,0,13,21))return
 document.body.classList.add('december')
 const label=document.querySelector('.intro .over')
 const originalLabel=label.textContent
 const canvas=document.createElement('canvas')
 canvas.setAttribute('aria-hidden','true')
 canvas.className='fir'
 const ctx=canvas.getContext('2d')
 canvas.width=1320;canvas.height=720
 ctx.scale(3,3)
 let seed=123
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 function spray(x,y,a,l,weight){
 ctx.save();ctx.translate(x,y);ctx.rotate(a)
 const bend=(random()-.5)*.24
 ctx.strokeStyle=['#7b9481','#60816e','#98a38b','#a5ab93'][Math.floor(random()*4)];ctx.lineCap='round'
 ctx.globalAlpha=.78;ctx.lineWidth=weight
 ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(l*.48,0,l,l*bend);ctx.stroke()
 for(let n=0;n<l*.72;n++){
 let t=random(),at=l*t
 for(const sign of [-1,1]){
 const length=(10+random()*19)*(1-.55*t*t)
 const start=at*t*bend,dx=length*(.33+t*.55),dy=length*sign*(.57+random()*.46)*(1-t*.58)
 ctx.beginPath();ctx.moveTo(at,start);ctx.quadraticCurveTo(at+dx*.6,start+dy*.35,at+dx,start+dy+dx*bend)
 ctx.globalAlpha=.34+.56*random();ctx.lineWidth=.32+random()*.46;ctx.stroke()
 }
 }
 ctx.restore()
 }
 for(const p of [[-8,-10,.21,267,1.35],[44,1,.43,148,.94],[119,18,.04,191,.9],[185,27,.29,72,.72],[27,2,.81,97,.85],[-14,-9,1.19,154,1.3],[6,44,1.51,138,.92],[12,64,.91,70,.85],[-4,99,1.29,114,.9],[227,19,-.08,131,.73]])spray(...p)
 for(const [x,y,r] of [[121,53,4],[131,57,3],[128,47,3.8],[29,134,3.4],[37,139,3],[34,129,4],[252,35,3.3],[260,34,2.7],[253,28,2.3]]){
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle='#9e3036';ctx.fill();ctx.strokeStyle='#e7b77d';ctx.lineWidth=.65;ctx.stroke()
 ctx.beginPath();ctx.arc(x-1,y-1,.8,0,Math.PI*2);ctx.fillStyle='#f8c9a0';ctx.fill()
 }
 document.querySelector('.hero').append(canvas)
 for(const [x,y] of [[15,81],[31,51],[71,24],[155,15],[199,39],[286,21],[14,154]]){
 const glow=ctx.createRadialGradient(x,y,0,x,y,15)
 glow.addColorStop(0,'#fff6de');glow.addColorStop(.14,'#ffd891db');glow.addColorStop(.4,'#ffb74c46');glow.addColorStop(1,'#ffb34e00')
 ctx.fillStyle=glow;ctx.fillRect(x-15,y-15,30,30)
 ctx.beginPath();ctx.arc(x,y,1.8,0,Math.PI*2);ctx.fillStyle='#fffae5';ctx.fill()
 }
 const clock=document.createElement('div')
 clock.className='until';clock.setAttribute('role','timer');clock.title='До 1 января 2027 года по московскому времени'
 document.querySelector('.base').prepend(clock)
 function update(){
 const s=Math.ceil((midnight-Date.now())/1000)
 if(s<=0){
 clock.hidden=true;label.textContent='С Новым годом!'
 if(Date.now()>=Date.UTC(2027,0,13,21)){
 document.body.classList.remove('december');canvas.remove();clock.remove();label.textContent=originalLabel
 }else setTimeout(update,60000)
 return
 }
 const d=Math.floor(s/86400),fmt=n=>String(n).padStart(2,'0')
 clock.innerHTML='<span>До Нового года</span><strong>'+ (d?d+' дн. ':'')+[Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60].map(fmt).join(':')+'</strong>'
 setTimeout(update,1000-Date.now()%1000)
 }
 update()
})()
