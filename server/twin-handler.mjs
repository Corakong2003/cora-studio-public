// AP-067: Vercel adapter of approved V8; no static serving or local listen.
import { MODEL, systemPrompt } from './prompt.mjs';
export const LIMITS=Object.freeze({bodyBytes:32768,messageChars:1000,assistantChars:4000,contextChars:8000,messages:13,outputChars:4000,outputTokens:1200,timeoutMs:35000,perMinute:10,perHour:100});
class PublicError extends Error {constructor(code,status=400){super(code);this.code=code;this.status=status;}}
function upstreamError(status){return status===402?'free_unavailable':status===429?'rate_limited':status===401||status===403?'configuration':status===404?'model_unavailable':'upstream_unavailable';}
export function validateBody(data){
 if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(k=>!['messages','language'].includes(k))||!['zh','en'].includes(data.language)||!Array.isArray(data.messages)||!data.messages.length||data.messages.length>LIMITS.messages||data.messages.length%2!==1)throw new PublicError('invalid_request');
 let total=0;const messages=data.messages.map((m,i)=>{
  const role=i%2?'assistant':'user';
  if(!m||typeof m!=='object'||Array.isArray(m)||Object.keys(m).some(k=>!['role','content'].includes(k))||m.role!==role||typeof m.content!=='string'||!m.content.trim()||m.content.length>(role==='user'?LIMITS.messageChars:LIMITS.assistantChars))throw new PublicError('invalid_request');
  total+=m.content.length;return {role,content:m.content};
 });
 if(total>LIMITS.contextChars)throw new PublicError('context_limit');
 return {language:data.language,messages};
}
export async function readBody(req){
 // Vercel supplies a lazy parsed-body getter. Never wait for an already-consumed stream.
 let parsed;try{parsed=req.body;}catch{throw new PublicError('invalid_request');}
 if(parsed!==undefined){
  try{
   const encoded=Buffer.isBuffer(parsed)?parsed:Buffer.from(typeof parsed==='string'?parsed:JSON.stringify(parsed));
   if(encoded.length>LIMITS.bodyBytes)throw new PublicError('body_too_large',413);
   return JSON.parse(encoded.toString('utf8'));
  }catch(e){if(e instanceof PublicError)throw e;throw new PublicError('invalid_request');}
 }
 if(req.readableEnded||req.destroyed)throw new PublicError('invalid_request');
 return new Promise((resolveBody,reject)=>{
 let chunks=[],size=0,ended=false;
 const finish=(err,value)=>{if(ended)return;ended=true;clearTimeout(timer);req.off('data',onData);req.off('end',onEnd);req.off('error',onError);req.off('aborted',onAbort);err?reject(err):resolveBody(value);};
 const onData=chunk=>{size+=chunk.length;if(size>LIMITS.bodyBytes){finish(new PublicError('body_too_large',413));req.resume();}else chunks.push(chunk);};
 const onEnd=()=>{try{finish(null,JSON.parse(Buffer.concat(chunks).toString('utf8')));}catch{finish(new PublicError('invalid_request'));}};
 const onError=()=>finish(new PublicError('invalid_request'));
 const onAbort=()=>finish(new PublicError('request_aborted'));
 const timer=setTimeout(()=>{finish(new PublicError('request_timeout',408));req.resume();},5000);
 req.on('data',onData);req.on('end',onEnd);req.on('error',onError);req.on('aborted',onAbort);
});}
function json(res,status,value){if(res.destroyed||res.writableEnded)return;res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));}
export function trustedHosts(env={}){
 const hosts=new Set(['corakong-studio.vercel.app']);
 for(const key of ['VERCEL_URL','VERCEL_BRANCH_URL']){
  const host=env[key];
  // Only exact platform-assigned host values; no suffix wildcard or request-derived authority.
  if(typeof host==='string'&&/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.vercel\.app$/.test(host))hosts.add(host);
 }
 return hosts;
}
export function createApiHandler({apiKey=process.env.OPENROUTER_API_KEY||'',fetchImpl=globalThis.fetch,timeoutMs=LIMITS.timeoutMs,now=Date.now,env=process.env}={}){
 const hosts=trustedHosts(env);let active=0,attempts=[];
 return async function handler(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','SAMEORIGIN');
  if(!hosts.has(req.headers.host)){json(res,403,{error:'forbidden'});return;}
  let pathname;try{pathname=decodeURIComponent((req.url||'/').split('?')[0]);}catch{json(res,400,{error:'invalid_request'});return;}
  if(pathname==='/api/status'&&req.method==='GET'){json(res,200,{provider:'OpenRouter',model:MODEL,configured:!!apiKey,mode:'live',limits:{inputChars:500,contextMessages:13,contextChars:8000}});return;}
  if(pathname==='/api/chat'){
   if(req.method!=='POST'){json(res,405,{error:'method_not_allowed'});return;}
   if(req.headers.origin!==`https://${req.headers.host}`||req.headers['sec-fetch-site']==='cross-site'){json(res,403,{error:'forbidden'});return;}
   if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||'')){json(res,415,{error:'invalid_request'});return;}
   if(Number(req.headers['content-length']||0)>LIMITS.bodyBytes){json(res,413,{error:'body_too_large'});req.resume();return;}
   let input;try{input=validateBody(await readBody(req));}catch(e){json(res,e.status||400,{error:e.code||'invalid_request'});return;}
   if(res.destroyed||req.aborted)return;
   if(!apiKey){json(res,503,{error:'not_configured'});return;}
   const time=now();attempts=attempts.filter(t=>time-t<3600000);
   if(attempts.length>=LIMITS.perHour||attempts.filter(t=>time-t<60000).length>=LIMITS.perMinute){res.setHeader('Retry-After','60');json(res,429,{error:'rate_limited'});return;}
   if(active){json(res,429,{error:'busy'});return;}
   attempts.push(time);active++;
   const controller=new AbortController();let timedOut=false,upstream,reader,ended=false;
   controller.signal.addEventListener('abort',()=>{reader?.cancel().catch(()=>{});},{once:true});
   const timer=setTimeout(()=>{timedOut=true;controller.abort();},timeoutMs);
   const disconnect=()=>controller.abort();res.on('close',disconnect);req.on('aborted',disconnect);req.on('error',disconnect);
   const event=(type,value)=>{if(!res.destroyed&&!res.writableEnded)res.write(`event: ${type}\ndata: ${JSON.stringify(value)}\n\n`);};
   try{
    upstream=await fetchImpl('https://openrouter.ai/api/v1/chat/completions',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',Authorization:`Bearer ${apiKey}`},signal:controller.signal,body:JSON.stringify({model:MODEL,messages:[{role:'system',content:systemPrompt(input.language)},...input.messages],stream:true,temperature:.7,max_tokens:LIMITS.outputTokens,reasoning:{enabled:false,exclude:true},provider:{max_price:{prompt:0,completion:0,request:0},allow_fallbacks:false}})});
    if(!upstream.ok)throw new PublicError(upstreamError(upstream.status),upstream.status===429?429:upstream.status===402?402:502);
    if(!upstream.body||!upstream.headers.get('content-type')?.includes('text/event-stream'))throw new PublicError('upstream_unavailable',502);
    res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','X-Accel-Buffering':'no'});res.flushHeaders();
    reader=upstream.body.getReader();const decoder=new TextDecoder();let pending='',count=0,bytes=0,finish=null;
    const consume=frame=>{
     const raw=frame.split('\n').filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n');if(!raw)return;
     if(raw==='[DONE]'){if(!count)throw new PublicError('empty_response',502);if(!['stop','length'].includes(finish))throw new PublicError('stream_interrupted',502);event('done',{truncated:finish==='length'});ended=true;return;}
     let chunk;try{chunk=JSON.parse(raw);}catch{throw new PublicError('stream_interrupted',502);}
     if(chunk.error)throw new PublicError(upstreamError(Number(chunk.error.code)),502);
     const choice=chunk.choices?.[0];if(choice?.finish_reason)finish=choice.finish_reason;
     if(choice?.delta?.tool_calls)throw new PublicError('upstream_unavailable',502);
     const text=choice?.delta?.content;if(typeof text==='string'&&text){const bounded=text.slice(0,LIMITS.outputChars-count);if(bounded){count+=bounded.length;event('delta',{text:bounded});}if(count>=LIMITS.outputChars){event('done',{truncated:true});ended=true;controller.abort();}}
    };
    while(!ended){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>1024*1024)throw new PublicError('stream_interrupted',502);pending+=decoder.decode(value,{stream:true});pending=pending.replace(/\r\n/g,'\n');let boundary;while((boundary=pending.indexOf('\n\n'))!==-1&&!ended){const frame=pending.slice(0,boundary);pending=pending.slice(boundary+2);consume(frame);}if(pending.length>65536)throw new PublicError('stream_interrupted',502);}
    if(!ended)throw new PublicError('stream_interrupted',502);
   }catch(e){
    if(!res.destroyed){const code=timedOut?'timeout':e instanceof PublicError?e.code:'upstream_unavailable';if(res.headersSent)event('error',{code});else json(res,timedOut?504:e.status||502,{error:code});}
   }finally{
    clearTimeout(timer);controller.abort();res.off('close',disconnect);req.off('aborted',disconnect);req.off('error',disconnect);try{await reader?.cancel();if(!reader)await upstream?.body?.cancel();}catch{}active--;if(!res.destroyed&&!res.writableEnded)res.end();
   }
   return;
  }
  json(res,404,{error:'not_found'});
 };
}
