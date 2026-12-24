const $=id=>document.getElementById(id)
const f=$('form').elements, dialog=$('editor')
let items=[],version=0,editing,pictures=[],busy=false
const escapeHTML=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const guest=location.pathname==='/editor'
let key=''
{
 const fragment=location.hash.slice(1)
 if(fragment)history.replaceState(null,'',location.pathname)
 key=fragment||sessionStorage.getItem(guest?'mt-editor':'mt-owner')||''
 if(/^[a-f0-9]{64}$/.test(key))sessionStorage.setItem(guest?'mt-editor':'mt-owner',key)
 else key=''
}
async function api(url,method='GET',body){
 const res=await fetch(url,{method,headers:{...(key?{[guest?'X-Editor-Key':'X-Owner-Key']:key}:{}),'X-Catalog':'1','Content-Type':body instanceof Blob?body.type:'application/json'},body,cache:'no-store'})
 if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Не удалось загрузить каталог. Откройте ссылку ещё раз.')
 const result=await res.json()
 if(!res.ok)throw Object.assign(Error(result.error||'Не удалось сохранить'),{status:res.status})
 return result
}
function draw(){
 const list=$('list')
 list.replaceChildren()
 $('count').textContent='На витрине '+items.filter(m=>m.visible).length+' из '+items.length
 for(const m of items.filter(m=>m.name.toLowerCase().includes($('search').value.toLowerCase().trim()))){
 const row=document.createElement('div')
 row.className='entry'
 row.innerHTML=`<img alt="" src="${m.photos[0]}"><div class="name"><span class="tag ${m.visible?'':'off'}">${m.visible?'На витрине':'Скрыто'}${m.featured?' · Баннер':''}</span><h3>${escapeHTML(m.name)}</h3><small>${m.type===1?'Спортивные':'Классические'} · Фото ${m.photos.length}</small></div><div class="price">${escapeHTML(m.price||'По запросу')}</div><div class="buttons"><button class="edit">Изменить</button></div>`
 row.querySelector('button').onclick=()=>edit(m)
 list.append(row)
 }
 if(!list.children.length)list.textContent=items.length?'Ничего не найдено':'Добавьте первую модель'
}
function preview(){
 $('photos').replaceChildren()
 $('photoCount').textContent=pictures.length+' / 8'
 pictures.forEach((p,i)=>{
 const el=document.createElement('div');el.className='pic'
 el.innerHTML='<button type="button" aria-label="Сделать обложкой фото '+(i+1)+'"><img alt="" src="'+p.src+'"></button><button type="button" aria-label="Убрать фото '+(i+1)+'">×</button>'
 el.firstChild.onclick=()=>{pictures.unshift(...pictures.splice(i,1));preview()}
 el.lastChild.onclick=()=>{if(p.blob)URL.revokeObjectURL(p.src);pictures.splice(i,1);preview()}
 $('photos').append(el)
 })
}
function edit(m){
 editing=m
 $('form').reset();$('problem').textContent=''
 $('heading').textContent=m?'Изменить часы':'Новые часы'
 $('remove').hidden=!m
 for(const key of ['price','description','color'])f[key].value=m?.[key]||''
 f.model.value=m?.name||'';f.category.value=m?.type||1
 f.visible.checked=m?.visible??true;f.featured.checked=m?.featured??false
 pictures=(m?.photos||[]).map(src=>({src}))
 preview();dialog.showModal();dialog.scrollTop=0
}
dialog.onclose=()=>pictures.forEach(p=>{if(p.blob)URL.revokeObjectURL(p.src)})
dialog.oncancel=e=>{if(busy)e.preventDefault()}
$('closeEdit').onclick=()=>dialog.close()
$('add').onclick=()=>edit()
$('search').oninput=draw
async function task(label,run){
 if(busy)return
 busy=true;$('fields').disabled=$('closeEdit').disabled=true;$('save').textContent=label;$('problem').textContent=''
 try{await run()}catch(e){$('problem').textContent=e.message}
 finally{busy=false;$('fields').disabled=$('closeEdit').disabled=false;$('save').textContent='Сохранить'}
}
$('upload').onchange=()=>{
 const files=[...$('upload').files];$('upload').value=''
 task('Подготовка…',async()=>{
 if(files.length+pictures.length>8)throw Error('Можно добавить до восьми фотографий.')
 for(const file of files){
 const blob=await preparePhoto(file)
 pictures.push({blob,src:URL.createObjectURL(blob)});preview()
 }
 })
}
async function commit(next,message){
 const save=(v,rows)=>api('/api/admin','PUT',JSON.stringify({version:v,items:rows}))
 let data
 try{data=await save(version,next)}
 catch(e){
   if(e.status!==409)throw e
   const latest=await api('/api/admin')
   const changed=editing?next.find(m=>m.id===editing.id):next[0]
   const current=latest.items.find(m=>m.id===editing?.id)
   if(editing&&JSON.stringify(current)!==JSON.stringify(editing))throw Error('Эту модель уже изменили. Откройте актуальную версию в другой вкладке и сверьте изменения.')
   const banner=rows=>rows.find(m=>m.featured)?.id
   if(changed?.featured&&banner(latest.items)!==banner(items))throw Error('В другой вкладке изменили баннер. Обновите страницу для проверки.')
   let merged=latest.items.filter(m=>m.id!==editing?.id||changed).map(m=>m.id===editing?.id?changed:changed?.featured?{...m,featured:false}:m)
   if(!editing)merged.unshift(changed)
   data=await save(latest.version,merged)
 }
 items=data.items;version=data.version
 dialog.close();$('search').value='';$('notice').textContent=message;draw()
}
$('remove').onclick=()=>{
 if(confirm('Удалить «'+editing.name+'» из каталога?'))task('Удаление…',()=>commit(items.filter(m=>m.id!==editing.id),'Модель удалена'))
}
$('form').onsubmit=e=>{
 e.preventDefault()
 task('Сохранение…',async()=>{
 if(!pictures.length)throw Error('Добавьте хотя бы одно фото.')
 if(!f.model.value.trim())throw Error('Укажите название модели.')
 const photos=[]
 for(const p of pictures){
 if(p.blob&&!p.path)p.path=(await api('/api/photo','POST',p.blob)).path
 photos.push(p.path||p.src)
 }
 const model={id:editing?.id||crypto.randomUUID(),name:f.model.value.trim(),price:f.price.value.trim(),description:f.description.value.trim(),type:Number(f.category.value),color:f.color.value.trim(),visible:f.visible.checked,featured:f.visible.checked&&f.featured.checked,photos}
 const next=items.map(m=>m.id===model.id?model:model.featured?{...m,featured:false}:m)
 if(!editing)next.unshift(model)
 await commit(next,'Изменения сохранены')
 })
}
api('/api/admin').then(data=>{$('access').hidden=guest||!data.owner;items=data.items;version=data.version;$('notice').textContent='';$('add').disabled=false;draw()}).catch(e=>$('notice').textContent=e.message)
async function changeAccess(revoke){
 if(revoke&&!confirm('Отключить текущую ссылку? У друга пропадёт доступ, даже если он уже открыл каталог.'))return
 $('generate').disabled=$('revoke').disabled=true
 $('linkStatus').textContent=''
 try{
 const result=await api('/api/editor-link',revoke?'DELETE':'POST')
 $('shareBox').hidden=revoke
 $('shareUrl').value=revoke?'':location.origin+'/editor#'+result.key
 if(revoke)$('linkStatus').textContent='Доступ отозван. При следующем запросе будет создана новая ссылка.'
 }catch(e){$('linkStatus').textContent=e.message}
 finally{$('generate').disabled=$('revoke').disabled=false}
}
$('generate').onclick=()=>changeAccess(false)
$('revoke').onclick=()=>changeAccess(true)
$('copyLink').onclick=async()=>{
 try{await navigator.clipboard.writeText($('shareUrl').value);$('linkStatus').textContent='Ссылка скопирована'}
 catch{$('shareUrl').select();$('linkStatus').textContent='Скопируйте выделенную ссылку вручную.'}
}
