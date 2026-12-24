import {timingSafeEqual,randomBytes} from 'node:crypto'
import initial from '../initial.json' with {type:'json'}
const matches=(token,secret)=>/^[a-f0-9]{64}$/.test(token)&&/^[a-f0-9]{64}$/.test(secret)&&timingSafeEqual(Buffer.from(token),Buffer.from(secret))
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
const error=(msg,status=400)=>json({error:msg},status)
const picture=/^\/(?:[0-3]\.webp|photos\/[a-f0-9-]{36}\.(?:webp|jpg))$/
function valid(m){
 const text=(s,n)=>typeof s==='string'&&s.length<=n
 return m&&typeof m.id==='string'&&/^(?:[0-3]|[a-f0-9-]{36})$/.test(m.id)&&
 text(m.name,70)&&m.name.trim()&&text(m.color,120)&&text(m.description,1800)&&text(m.price,45)&&
 [1,2].includes(m.type)&&typeof m.visible==='boolean'&&typeof m.featured==='boolean'&&
 Array.isArray(m.photos)&&m.photos.length>=1&&m.photos.length<=8&&m.photos.every(p=>typeof p==='string'&&picture.test(p))
}
export async function handle(request,store,env){
 const url=new URL(request.url),path=url.pathname,h=request.headers,method=request.method
 if(path.startsWith('/photos/')&&picture.test(path)){
  if(!['GET','HEAD'].includes(method))return error('Метод недоступен',405)
  const data=await store.get(path.slice(1),{type:'arrayBuffer'})
  if(!data)return error('Фото недоступно',404)
  return new Response(method==='HEAD'?null:data,{headers:{'Content-Type':path.endsWith('.jpg')?'image/jpeg':'image/webp','Cache-Control':'public,max-age=86400'}})
 }
 const owner=matches(h.get('x-owner-key'),env.MT_OWNER)
 const editor=async()=> (await store.get('editor',{type:'json'}))?.key??env.MT_EDITOR
 if(path!=='/api/catalog'||method!=='GET'){
  if(!owner&&(!['/api/admin','/api/photo'].includes(path)||!h.has('x-editor-key')||!matches(h.get('x-editor-key'),await editor())))return error('Доступ закрыт. Откройте полную ссылку администратора.',403)
  if(method!=='GET'&&(h.get('x-catalog')!=='1'||(h.get('origin')&&h.get('origin')!==url.origin)))return error('Запрос отклонён',403)
 }
 if(path==='/api/editor-link'){
  if(method==='DELETE'){
   await store.setJSON('editor',{key:''})
   return json({ok:true})
  }
  if(method!=='POST')return error('Метод недоступен',405)
  let key=await editor()
  if(!key){
   key=randomBytes(32).toString('hex')
   await store.setJSON('editor',{key})
  }
  return json({key})
 }
 if(path==='/api/photo'&&method==='POST'){
 const mime=h.get('content-type')?.split(';')[0].trim().toLowerCase()
 if(!['image/webp','image/jpeg'].includes(mime))return error('Нужен JPEG или WebP')
 if(Number(h.get('content-length'))>4000000)return error('Фото после сжатия больше 4 МБ',413)
 const bytes=new Uint8Array(await request.arrayBuffer())
 if(bytes.length>4000000)return error('Фото после сжатия больше 4 МБ',413)
 const jpeg=mime==='image/jpeg'
 const validBytes=jpeg?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:
 String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP'
 if(!validBytes)return error('Некорректное изображение')
 const key='photos/'+crypto.randomUUID()+(jpeg?'.jpg':'.webp')
 await store.set(key,bytes.buffer)
 return json({path:'/'+key})
 }
 if(path!=='/api/catalog'&&path!=='/api/admin')return error('Не найдено',404)
 const current=await store.getWithMetadata('catalog',{type:'json'})
 const {version,items}=current?.data??initial
 if(method==='GET')return json({version,owner,items:path==='/api/admin'?items:items.filter(i=>i.visible)})
 if(method!=='PUT'||path!=='/api/admin')return error('Метод недоступен',405)
 let input
 try{input=await request.json()}catch{return error('Некорректный запрос')}
 const conflict=()=>error('Каталог изменён в другой вкладке. Обновите страницу.',409)
 if(version!==input?.version)return conflict()
 const next=input.items
 if(!Array.isArray(next)||next.length>300||!next.every(valid)||new Set(next.map(m=>m.id)).size!==next.length||next.filter(m=>m.featured).length>1)return error('Проверьте поля и фотографии')
 const data=JSON.stringify(next)
 if(new TextEncoder().encode(data).length>1500000)return error('Каталог слишком большой')
 const result=await store.setJSON('catalog',{version:version+1,items:next},current?{onlyIfMatch:current.etag}:{onlyIfNew:true})
 if(!result.modified)return conflict()
 return json({version:version+1,items:next})
}
