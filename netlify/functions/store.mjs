import {getStore} from '@netlify/blobs'
import {handle} from '../lib/store.mjs'
export const config = {path:['/api/*','/photos/*'], preferStatic:true}
export default async request=>{
 try{
  return await handle(request,getStore({name:'money-time',consistency:'strong'}),process.env)
 }catch{
  return Response.json({error:'Не удалось выполнить запрос. Повторите попытку.'},{status:500})
 }
}
