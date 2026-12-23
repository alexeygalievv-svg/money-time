const $=id=>document.getElementById(id)
const f=$('form').elements, dialog=$('editor')
let items=[],version=0,editing,pictures=[],busy=false
const escapeHTML=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
async function api(url,method='GET',body){
 const res=await fetch(url,{method,headers:{'X-Catalog':'1','Content-Type':body instanceof Blob?'image/webp':'application/json'},body,cache:'no-store'})
 if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Обновите страницу и войдите в аккаунт владельца.')
 const result=await res.json()
 if(!res.ok)throw Error(result.error||'Не удалось сохранить')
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
 if(file.size>20*1024*1024||!/^image\/(jpeg|webp|png|avif)$/.test(file.type))throw Error('Выберите JPG, PNG, AVIF или WebP до 20 МБ.')
 const image=await createImageBitmap(file).catch(()=>{throw Error('Не удалось открыть фото. Попробуйте JPEG.')})
 const ratio=Math.min(1,2000/Math.max(image.width,image.height))
 const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*ratio));canvas.height=Math.max(1,Math.round(image.height*ratio))
 canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);image.close()
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.9))
 if(!blob||blob.type!=='image/webp'||blob.size>5000000)throw Error('Попробуйте фото меньшего размера или другой браузер.')
 pictures.push({blob,src:URL.createObjectURL(blob)});preview()
 }
 })
}
async function commit(next,message){
 const data=await api('/api/admin','PUT',JSON.stringify({version,items:next}))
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
api('/api/admin').then(data=>{items=data.items;version=data.version;$('notice').textContent='';$('add').disabled=false;draw()}).catch(e=>$('notice').textContent=e.message)
