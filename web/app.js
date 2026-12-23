let models=[]
const modal=document.querySelector('dialog'),nav=document.querySelector('nav')
const saved=new Set(JSON.parse(localStorage.getItem('velar')||'[]'))
let filter=0
document.querySelectorAll('.filters button').forEach((b,i)=>b.onclick=()=>{filter=i;render()})
favorites.onclick=()=>{filter=filter===3?0:3;render();collection.scrollIntoView()}
function contact(name=''){return '<a class="cta" target="_blank" rel="noopener" href="https://t.me/olezha_banhammer?text='+encodeURIComponent(name?'Здравствуйте! Хочу заказать MONEY-TIME '+name+'. Подскажите цену и наличие.':'Здравствуйте! Помогите подобрать часы MONEY-TIME.')+'"><svg><use href="#plane"/></svg>'+(name?'Заказать':'Написать')+' в Telegram</a>'}
function info(order){inside.innerHTML='<div class="copy"><h2>'+(order?'Как заказать':'О бутике')+'</h2><p>'+(order?'Выберите часы и нажмите «Заказать в Telegram». В чате с @olezha_banhammer появится черновик с названием модели. Отправьте его, чтобы уточнить цену, наличие и условия доставки. Оплаты на сайте нет.':'MONEY-TIME — онлайн-бутик часов. В коллекции собраны лаконичные классические модели и спортивные часы с выразительными циферблатами. Напишите нам в Telegram, чтобы подобрать часы под ваш стиль.')+'</p>'+contact()+'</div>';modal.showModal()}
modal.onclick=e=>{if(e.target===modal)modal.close()}
document.addEventListener('click',e=>{if(!e.target.closest('#menu'))nav.classList.remove('show')})
modal.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return
  const photo = e.target.closest('.detail .photo')
  if (!photo) return
  const rect = photo.getBoundingClientRect()
  const x = (e.clientX - rect.left) / rect.width * 100
  const y = (e.clientY - rect.top) / rect.height * 100
  photo.firstElementChild.style.transformOrigin = x + '% ' + y + '%'
  photo.classList.add('zoom')
})
modal.addEventListener('pointerout', e => {
  const photo = e.target.closest('.detail .photo')
  if (photo && e.pointerType === 'mouse' && !photo.contains(e.relatedTarget)) photo.classList.remove('zoom')
})
function tick(){let d=new Date(Date.now()+10800000),h=d.getUTCHours(),m=d.getUTCMinutes(),s=d.getUTCSeconds();document.querySelector('time').textContent=d.toISOString().slice(11,19);[hour,minute,second].forEach((el,i)=>el.setAttribute('transform','rotate('+[h*30+m/2,m*6+s/10,s*6][i]+' 16 16)'))}
tick();setInterval(tick,1000);loadCatalog()

document.querySelector('#consultLink').innerHTML = contact()
const hero = document.querySelector('.hero')
const service = document.querySelector('.service')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const narrow = matchMedia('(max-width: 650px)')
const clamp = n => Math.min(1, Math.max(0, n))
const offset = (node,key,n) => node.style.setProperty(key,n.toFixed(2)+'px')
let pending = false
function drawScroll(){
  pending = false
  if (reduced.matches) return
  const top = hero.getBoundingClientRect()
  const cards = grid.getBoundingClientRect()
  const bottom = service.getBoundingClientRect()
  const vh = window.innerHeight
  const p = clamp(-top.top / top.height)
  const mobile = narrow.matches
  offset(hero,'--depth',top.height * p * (mobile ? .32 : .54))
  offset(hero,'--drift',mobile ? 0 : top.height * p * .18)
  offset(hero,'--glide',p * (mobile ? 26 : 84))
  offset(hero,'--ticks',-220 * p)
  hero.style.setProperty('--light',String(1 - .63 * p * p))
  const enter = clamp((vh - cards.top) / Math.min(460, vh * .6))
  offset(grid,'--lift',(1-enter)**2 * (mobile ? 32 : 60))
  const end = clamp((vh - bottom.top) / (vh + bottom.height))
  offset(service,'--gear',bottom.height * .4 * (end - .5))
  offset(service,'--rise',Math.max(0,.52-end) * 120)
}
function requestScrollFrame(){
  if(!pending){
    pending = true
    requestAnimationFrame(drawScroll)
  }
}
window.addEventListener('scroll',requestScrollFrame,{passive:true})
window.addEventListener('resize',requestScrollFrame)
reduced.addEventListener('change',requestScrollFrame)
const sizes = new ResizeObserver(requestScrollFrame)
for(const element of [hero,grid,service]) sizes.observe(element)
drawScroll()
function esc(s){return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')}
async function loadCatalog(){
 try{
 const res=await fetch('/api/catalog',{cache:'no-store'})
 if(!res.ok)throw Error()
 const data=await res.json()
 models=data.items
 document.querySelector('#manage').hidden=!data.owner
 const featured=document.querySelector('.featured')
 const index=models.findIndex(m=>m.featured)
 featured.hidden=index<0
 if(index>=0){
 const m=models[index]
 featured.innerHTML=esc(m.name)+' <span class="plus">＋</span>'
 featured.onclick=()=>product(index)
 water.src=m.id==='0'&&m.photos[0]==='/0.webp'?'water.webp':m.photos[0]
 water.classList.toggle('custom',water.src.indexOf('water.webp')<0)
 water.alt='MONEY-TIME '+m.name
 }else{water.src='water.webp';water.alt='MONEY-TIME';water.classList.remove('custom')}
 render()
 }catch{grid.innerHTML='<button onclick="loadCatalog()">Повторить загрузку коллекции</button>'}
}
window.addEventListener('pageshow',e=>{if(e.persisted)loadCatalog()})
function render(){
 document.querySelector('#collection h2').textContent=filter===3?'Избранное':'Коллекция'
 const selected=i=>saved.has(models[i].id)||saved.has(Number(models[i].id))
 grid.innerHTML=models.map((m,i)=>{
 if(filter===3?!selected(i):filter&&m.type!==filter)return ''
 return `<article><button class="photo" aria-label="Открыть ${esc(m.name)}" onclick="product(${i})"><img src="${m.photos[0]}" alt="${esc(m.name)}"></button>
 <button class="fav ${selected(i)?'saved':''}" aria-label="Избранное ${esc(m.name)}" aria-pressed="${selected(i)}" onclick="toggle(${i})"><svg><use href="#heart"/></svg></button>
 <button class="title" onclick="product(${i})">${esc(m.name)}<span>＋</span></button><small>${esc(m.color)}</small>${m.price?'<p class="price">'+esc(m.price)+'</p>':''}</article>`
 }).join('')||'<p class="empty">'+(filter===3?'Вы пока не добавили часы в избранное.':'В этой подборке пока нет часов.')+'</p>'
 document.querySelectorAll('.filters button').forEach((b,i)=>b.classList.toggle('active',filter===i))
 favorites.classList.toggle('saved',models.some((_,i)=>selected(i)))
}
function toggle(i){
 const id=models[i].id
 const had=saved.delete(id)||saved.delete(Number(id))
 if(!had)saved.add(id)
 localStorage.setItem('velar',JSON.stringify([...saved]));render()
}
function product(i){
 const m=models[i]
 inside.innerHTML=`<div class="detail"><div class="gallery"><button class="photo" aria-label="Увеличить фото" onclick="this.classList.toggle('zoom')"><img src="${m.photos[0]}" alt="${esc(m.name)}"></button>
 ${m.photos.length>1?'<div class="thumbs">'+m.photos.map((p,j)=>'<button aria-label="Фото '+(j+1)+'" aria-pressed="'+(j===0)+'"><img alt="" src="'+p+'"></button>').join('')+'</div>':''}</div>
 <div class="copy"><small>MONEY-TIME</small><h2>${esc(m.name)}</h2><p>${esc(m.color)}</p><p class="desc">${esc(m.description)}</p><p>${esc(m.price||'Цена и наличие по запросу')}</p>${contact(m.name)}</div></div>`
 const buttons=inside.querySelectorAll('.thumbs button')
 buttons.forEach((b,j)=>b.onclick=()=>{
 const pic=inside.querySelector('.photo')
 pic.classList.remove('zoom');pic.firstChild.src=m.photos[j]
 buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)))
 })
 modal.showModal();modal.scrollTop=0
}
