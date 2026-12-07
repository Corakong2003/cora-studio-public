/* Page-memory conversation and bounded streaming transport. No storage or model key. */
(function(host){
 'use strict';
 class ChatError extends Error {constructor(code){super(code);this.code=code;}}
 async function streamReply(payload,{signal,onDelta,fetchImpl=globalThis.fetch}={}){
  const response=await fetchImpl('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal});
  if(!response.ok){let error;try{error=(await response.json()).error;}catch{}throw new ChatError(error||'upstream_unavailable');}
  if(!response.body||!response.headers.get('content-type')?.includes('text/event-stream'))throw new ChatError('stream_interrupted');
  const reader=response.body.getReader(),decoder=new TextDecoder();let pending='',finished=false,truncated=false,total=0;
  try{
   while(!finished){const {value,done}=await reader.read();if(done)break;pending+=decoder.decode(value,{stream:true});pending=pending.replace(/\r\n/g,'\n');if(pending.length>65536)throw new ChatError('stream_interrupted');let boundary;
    while((boundary=pending.indexOf('\n\n'))!==-1){const frame=pending.slice(0,boundary);pending=pending.slice(boundary+2);const lines=frame.split('\n'),type=lines.find(l=>l.startsWith('event:'))?.slice(6).trim();let data;try{data=JSON.parse(lines.filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n'));}catch{throw new ChatError('stream_interrupted');}
     if(type==='error')throw new ChatError(data.code||'upstream_unavailable');
     if(type==='delta'){if(typeof data.text!=='string'||(total+=data.text.length)>4000)throw new ChatError('stream_interrupted');onDelta?.(data.text);}
     if(type==='done'){finished=true;truncated=!!data.truncated;break;}
    }
   }
   if(!finished||!total)throw new ChatError('stream_interrupted');return {truncated};
  }finally{try{await reader.cancel();}catch{}}
 }
 function createConversation({fetchImpl=globalThis.fetch,onChange=()=>{}}={}){
  let messages=[],active=null,error=null,serial=0;
  const snapshot=()=>({messages:messages.map(m=>({...m})),busy:!!active,error,canRetry:!active&&messages.at(-1)?.status==='interrupted'});
  const emit=()=>onChange(snapshot());
  function context(current){const pairs=[];for(let i=0;i<messages.length-2;i+=2){const u=messages[i],a=messages[i+1];if(u?.role==='user'&&a?.role==='assistant'&&a.status==='complete')pairs.push([{role:'user',content:u.text},{role:'assistant',content:a.text}]);}
   let history=pairs.slice(-6).flat();while(history.length&&(history.reduce((n,m)=>n+m.content.length,0)+current.length>8000||history.length>12))history=history.slice(2);return [...history,{role:'user',content:current}];}
  async function send(text,language='zh',{retry=false}={}){
   if(active)return false;text=String(text).trim();if(!text)return false;if(text.length>500){error='input_limit';emit();return false;}
   if(retry){if(messages.at(-1)?.status!=='interrupted')return false;messages=messages.slice(0,-2);}else if(messages.length>=80){error='session_limit';emit();return false;}
   const user={role:'user',text},answer={role:'assistant',text:'',status:'streaming',truncated:false};messages.push(user,answer);
   const controller=new AbortController(),token=++serial;active={controller,token,answer};error=null;emit();
   try{const result=await streamReply({language,messages:context(text)},{signal:controller.signal,fetchImpl,onDelta:chunk=>{if(active?.token!==token)return;answer.text+=chunk;emit();}});if(active?.token!==token)return false;answer.status='complete';answer.truncated=result.truncated;
   }catch(e){if(active?.token!==token)return false;answer.status='interrupted';error=e.name==='AbortError'?'stopped':e.code||'network';
   }finally{if(active?.token===token){active=null;emit();}}
   return true;
  }
  function stop(){if(!active)return;const request=active;active=null;serial++;request.answer.status='interrupted';error='stopped';request.controller.abort();emit();}
  function clear(){const request=active;active=null;serial++;messages=[];error=null;request?.controller.abort();emit();}
  function retry(language){return send(messages.at(-2)?.text||'',language,{retry:true});}
  return {send,stop,clear,retry,snapshot};
 }
 const api={streamReply,createConversation,ChatError};host.CoraTwinClient=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
