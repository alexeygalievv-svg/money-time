async function decodePhoto(file){
 if(typeof createImageBitmap==='function'){
   try{return await createImageBitmap(file)}catch{}
 }
 const url=URL.createObjectURL(file)
 try{
   const img=new Image()
   await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;img.src=url})
   return img
 }finally{URL.revokeObjectURL(url)}
}
async function preparePhoto(file){
 if(!file.size)throw Error('Файл пуст. Выберите другое фото.')
 if(file.size>40*1024*1024)throw Error('Исходное фото больше 40 МБ. Выберите файл до 40 МБ.')
 if(!/^image\/(jpeg|jpg|webp|png|avif|heic|heif)$/i.test(file.type)&&!(/\.(jpe?g|webp|png|avif|heic|heif)$/i.test(file.name)))throw Error('Выберите фотографию в формате JPG, PNG, WebP или AVIF.')
 let img
 try{img=await decodePhoto(file)}catch{throw Error('Не удалось прочитать фото. Экспортируйте его в JPEG и повторите загрузку.')}
 const canvas=document.createElement('canvas')
 const width=img.naturalWidth||img.width,height=img.naturalHeight||img.height
 try{
 for(const [side,quality] of [[2000,.9],[1600,.85],[1200,.8],[900,.76]]){
 const ratio=Math.min(1,side/Math.max(width,height))
 canvas.width=Math.max(1,Math.round(width*ratio))
 canvas.height=Math.max(1,Math.round(height*ratio))
 const ctx=canvas.getContext('2d')
 if(!ctx)continue
 ctx.drawImage(img,0,0,canvas.width,canvas.height)
 for(const type of (file.type==='image/jpeg'?['image/jpeg']:['image/webp','image/jpeg'])){
 if(type==='image/jpeg'){
 ctx.globalCompositeOperation='destination-over'
 ctx.fillStyle='#0a0b0d';ctx.fillRect(0,0,canvas.width,canvas.height)
 }
 let blob
 try{blob=await new Promise(resolve=>canvas.toBlob(resolve,type,quality))}catch{continue}
 if(blob?.type===type&&blob.size>0&&blob.size<=3950000)return blob
 }
 }
 throw Error('Не удалось сжать снимок. Попробуйте сохранить его в JPEG.')
 }finally{img.close?.();canvas.width=canvas.height=1}
}
