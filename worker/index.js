const initial=[
  {
    "id": "0",
    "name": "Obsidian",
    "color": "Чёрный циферблат",
    "description": "Гранёный корпус и стальной браслет подчёркивают рельефный узор циферблата.",
    "type": 1,
    "price": "",
    "visible": true,
    "photos": [
      "/0.webp"
    ],
    "featured": true
  },
  {
    "id": "1",
    "name": "Aurum",
    "color": "Светлый циферблат",
    "description": "Тонкие стрелки оттенка розового золота, тёплый цвет слоновой кости и коричневый ремешок.",
    "type": 2,
    "price": "",
    "visible": true,
    "photos": [
      "/1.webp"
    ],
    "featured": false
  },
  {
    "id": "2",
    "name": "Atlantic",
    "color": "Синий циферблат",
    "description": "Глубокий синий фон, три малых циферблата и полированные грани браслета.",
    "type": 1,
    "price": "",
    "visible": true,
    "photos": [
      "/2.webp"
    ],
    "featured": false
  },
  {
    "id": "3",
    "name": "Forest",
    "color": "Зелёный циферблат",
    "description": "Изумрудный циферблат в окружении чёрного безеля с контрастной разметкой.",
    "type": 1,
    "price": "",
    "visible": true,
    "photos": [
      "/3.webp"
    ],
    "featured": false
  }
];
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
const error=(msg,status=400)=>json({error:msg},status)
const picture=/^\/(?:[0-3]|photos\/[a-f0-9-]{36})\.webp$/
function valid(m){
 const text=(s,n)=>typeof s==='string'&&s.length<=n
 return m&&typeof m.id==='string'&&/^(?:[0-3]|[a-f0-9-]{36})$/.test(m.id)&&
 text(m.name,70)&&m.name.trim()&&text(m.color,120)&&text(m.description,1800)&&text(m.price,45)&&
 [1,2].includes(m.type)&&typeof m.visible==='boolean'&&typeof m.featured==='boolean'&&
 Array.isArray(m.photos)&&m.photos.length>=1&&m.photos.length<=8&&m.photos.every(p=>typeof p==='string'&&picture.test(p))
}
async function handle(request,env){
 const url=new URL(request.url),path=url.pathname,h=request.headers,method=request.method
 const owner=!!(env.CATALOG_OWNER&&h.get('oai-authenticated-user-id')&&h.get('oai-authenticated-user-email')?.toLowerCase()===env.CATALOG_OWNER.toLowerCase())
 if(path==='/admin'&&!owner){
 if(!h.get('oai-authenticated-user-id'))return Response.redirect(url.origin+'/signin-with-chatgpt?return_to=%2Fadmin',302)
 return new Response('Управление доступно только владельцу сайта.',{status:403})
 }
 if(path.startsWith('/api/')){
 if(path!='/api/catalog'||method!=='GET'){
 if(!owner)return error('Доступ только для владельца',403)
 if(method!=='GET'&&(h.get('x-catalog')!=='1'||(h.get('origin')&&h.get('origin')!==url.origin)))return error('Запрос отклонён',403)
 }
 if(path==='/api/photo'&&method==='POST'){
 if(h.get('content-type')!=='image/webp'||Number(h.get('content-length'))>5000000)return error('Загрузите WebP до 5 МБ')
 const bytes=new Uint8Array(await request.arrayBuffer())
 if(bytes.length>5000000||String.fromCharCode(...bytes.slice(0,4))!=='RIFF'||String.fromCharCode(...bytes.slice(8,12))!=='WEBP')return error('Некорректное изображение')
 const key='photos/'+crypto.randomUUID()+'.webp'
 await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:'image/webp'}})
 return json({path:'/'+key})
 }
 if(path!=='/api/catalog'&&path!=='/api/admin')return error('Не найдено',404)
 const db=env.DB
 const row=await db.prepare('SELECT version,data FROM catalog WHERE id=1').first()
 const version=row?.version??0,items=row?JSON.parse(row.data):initial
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
 const result=await db.prepare('INSERT INTO catalog(id,version,data) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET version=excluded.version,data=excluded.data WHERE catalog.version=?').bind(version+1,data,version).run()
 if(!result.meta.changes)return conflict()
 return json({version:version+1,items:next})
 }
 if(method!=='GET'&&method!=='HEAD')return error('Метод недоступен',405)
 if(path.startsWith('/photos/')&&picture.test(path)){
 const obj=await env.BUCKET.get(path.slice(1))
 if(!obj)return error('Фото недоступно',404)
 return new Response(obj.body,{headers:{'Content-Type':'image/webp','Cache-Control':'private, max-age=86400','X-Content-Type-Options':'nosniff'}})
 }
 const name=path==='/'?'/index.html':path==='/admin'?'/admin.html':path
 if(name==='/admin.html'&&!owner)return error('Доступ закрыт',403)
 if(!Object.hasOwn(files,name))return error('Страница не найдена',404)
 const type={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',webp:'image/webp'}[name.split('.').pop()]
 return new Response(Uint8Array.from(atob(files[name]),c=>c.charCodeAt(0)),{headers:{'Content-Type':type,'Cache-Control':type==='image/webp'?'private, max-age=86400':'private, no-store','X-Content-Type-Options':'nosniff'}})
}
export default {async fetch(request,env){try{return await handle(request,env)}catch{return error('Не удалось выполнить запрос. Повторите попытку.',500)}}}
