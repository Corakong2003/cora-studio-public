export function mountCloud(host, notify, roomMotion, initialPhase, firstImage, firstFood, currentScene) {
const view=host.shadowRoot
view.append(host.querySelector('template').content.cloneNode(true))
const $=selector=>view.querySelector(selector)
const house=$('#house')
const asset=path=>new URL(path,import.meta.url).href
let running=false, clockTimer, lastMinute
const reduced={matches:false}

const room=$('#room'), kora=$('#kora'), bowl=$('#bowl')
let foodImage=null
const speech=$('#speech'), items=$('#items'), retry=$('#retry')
// One camera per room, expressed in the original 768 × 512 scene coordinates.
// Keep the same crop for every pose. The desk needs clearance below the front
// legs, while the sofa can be framed closer. Leave the star inside the right edge.
const framing={
  day:{x:56,y:42,zoom:1.115},
  evening:{x:76,y:34,zoom:1.15},
  night:{x:0,y:10,zoom:1.035}
}
const canvas=$('canvas'), motion=roomMotion(canvas,reduced,framing), showPose=motion.show
const scenes={
  day:{head:[391,140,282,175],top:[393,84],mouth:[395,206],bowl:[238,284,120,61],floor:355,food:'eucalyptus'},
  evening:{head:[391,140,282,175],top:[393,84],mouth:[395,206],bowl:[270,330,78,57],floor:368,food:'chip'},
  night:{head:[285,220,258,194]}
}
const words={
  zh:{
    title:'Kora 的云端小屋',
    dayHint:'把桌上的叶子拖到嘴边、头顶或地上，也可以点按钮。',eveningHint:'把碗里的薯片拖到嘴边、头顶或地上，也可以点按钮。',
    pet:'摸摸 Kora',wake:'叫醒 Kora',pick:'拖动或点一下喂给 Kora',retrieve:'取下头顶的零食喂给 Kora',tidy:'捡起来',
    sleepHint:'晚安，Kora。轻轻摸摸他，让他继续做梦吧。',napHint:'工作着工作着就睡着啦，点点 Kora 叫醒他吧。',
    waking:'唔……几点啦？',pat:'嗯～再摸一下嘛！',yum:'嘿嘿，好吃！还有吗～',
    onHead:'好吃的不是放在这里的呀！',chipDown:'啊哦，薯片掉地上啦！',leafDown:'咦，我的叶子怎么跑地上啦？',
    thanks:'谢谢你呀，干干净净啦～',full:'快没地方落脚啦，帮我捡一下嘛～',miss:'往嘴边送一点嘛～',
    retry:'小屋没加载好，点一下重试',ready:'等我一下下～',headHint:'把头顶的零食拖到嘴边，或点一下喂给 Kora。'
  },
  en:{
    title:'Kora’s Cloud House',
    dayHint:'Drag a leaf from the desk to his mouth, head or the floor. Or use the buttons.',eveningHint:'Drag a chip from the bowl to his mouth, head or the floor. Or use the buttons.',
    pet:'Pet Kora',wake:'Wake Kora',pick:'Drag a snack or tap to feed Kora',retrieve:'Take the snack off his head and feed Kora',tidy:'Pick this up',
    sleepHint:'Good night, Kora. Give him a gentle pat while he dreams.',napHint:'Asleep at his desk! Tap Kora to wake him.',
    waking:'Mmm… what time is it?',pat:'Mmm… one more pat?',yum:'Yum! Got another one?',
    onHead:'Hey, that’s not where snacks go!',chipDown:'Uh-oh, my chip hit the floor!',leafDown:'How did my leaf get down there?',
    thanks:'Thank you! All tidy again.',full:'I’m running out of floor! A little help?',miss:'A little closer to my mouth!',
    retry:'Couldn’t load the room. Tap to retry.',ready:'One tiny second…',headHint:'Drag the snack from his head to his mouth, or tap it to feed him.'
  }
}
let language='zh'
let phase='', wanted='', action='', idleVersion=0
let generation=0, actionId=0, bubble='', bubbleTimer, headTimer, sleepTimer, actionTimer, drag
let headItem=null
const t=key=>words[language][key]
const busy=()=>['feed','loading','rub'].includes(action)
const napHead=[410,202,280,205], napMouth=[403,264]
const cache=new Map()
const attempts=new Map()
function load(key,priority='high',warmImage=null) {
  let entry=cache.get(key)
  if(entry){
    if(priority==='high')entry.image.fetchPriority='high'
    return entry.ready
  }
  const image=warmImage||new Image()
  image.fetchPriority=priority
  const count=attempts.get(key)||0
  attempts.set(key,count+1)
  const ext=['chip','eucalyptus'].includes(key)?'.png':'.webp'
  if(!warmImage)image.src=asset((key.includes('-')?'poses/':'assets/')+key+ext+(count?'?retry='+count:''))
  const ready=image.decode().then(()=>image).catch(error=>{
    if(cache.get(key)?.image!==image)throw error
    cache.delete(key)
    if(!count&&image.fetchPriority!=='low')return load(key,'high')
    throw error
  })
  cache.set(key,{image,ready})
  return ready
}
load(initialPhase,'high',firstImage).catch(()=>{})
if(firstFood)load(scenes[initialPhase].food,'high',firstFood).catch(()=>{})

// Only one speculative request at a time. Direct interactions bypass this queue.
let warmVersion=0, foodReady=false
async function preload(scene) {
  const ticket=++warmVersion
  const poses=scene==='night'?[]:[scene+'-feed',scene+'-happy']
  if(scene==='day')poses.push('day-nap','day-rub')
  const others=Object.keys(scenes).filter(key=>key!==scene)
  for(const key of [...poses,...others]){
    if(!running||!foodReady||ticket!==warmVersion||scene!==wanted)return
    await load(key,'low').catch(()=>{})
    await new Promise(resolve=>setTimeout(resolve,150))
  }
}
function position(el,[x,y,width,height]) {
  const camera=framing[phase]
  const u=(x-camera.x)*camera.zoom
  const v=(y-camera.y)*camera.zoom
  el.style.left=u/7.68+'%'
  el.style.top=v/5.12+'%'
  if(width)el.style.width=width*camera.zoom/7.68+'%'
  if(height)el.style.height=height*camera.zoom/5.12+'%'
}
function scenePoint(event) {
  const r=room.getBoundingClientRect(), camera=framing[phase]
  return [camera.x+(event.clientX-r.left)*768/r.width/camera.zoom,
          camera.y+(event.clientY-r.top)*512/r.height/camera.zoom]
}
function label(el,key){el.setAttribute('aria-label',t(key))}
function render() {
  house.lang=language==='zh'?'zh-CN':'en'
  label(room,'title')
  retry.textContent=t('retry')
  speech.hidden=!bubble
  speech.textContent=bubble?t(bubble):''
  if(!phase){notify({phase:'',pose:'',failed:!retry.hidden});return}
  const scene=scenes[phase]
  const night=phase==='night', nap=action==='nap'
  room.dataset.pose=action||(night?'sleep':'idle')
  label(kora,nap?'wake':'pet')
  label(bowl,'pick')
  position(kora,nap?napHead:scene.head)
  bowl.hidden=!scene.bowl
  if(scene.bowl)position(bowl,scene.bowl)
  const canPlace=!night&&foodReady&&phase===wanted&&!busy()
  bowl.disabled=!canPlace
  const hint=t(night?'sleepHint':nap?'napHint':headItem?'headHint':phase+'Hint')
  notify({phase,pose:room.dataset.pose,failed:!retry.hidden,hint,canPlace,
    canClean:canPlace&&!!items.querySelector('[data-place=floor]')})
  items.querySelectorAll('button').forEach(el=>label(el,el===headItem?'retrieve':'tidy'))

}
function say(key) {
  clearTimeout(bubbleTimer)
  bubble=action==='nap'||phase==='night'?'':key
  render()
  if(bubble)bubbleTimer=setTimeout(()=>say(''),5000)
}
function clearHead() {
  clearTimeout(headTimer)
  headItem?.remove()
  headItem=null
}
function expireHead() {
  if(drag?.source===headItem){headTimer=setTimeout(expireHead,500);return}
  clearHead()
  render()
}
// Invalidate any pending nap decode whenever the visitor interacts or changes rooms.
function resetSleep() {
  clearTimeout(sleepTimer)
  const ticket=++idleVersion
  if(!running||phase!=='day'||action==='nap')return
  sleepTimer=setTimeout(async()=>{
    if(drag||busy()){resetSleep();return}
    try{
      const img=await load('day-nap')
      if(ticket!==idleVersion||phase!=='day'||drag||busy())return
      ++actionId
      clearTimeout(actionTimer)
      action='nap'
      showPose(img,phase,action)
      say('')
    }catch(error){if(ticket===idleVersion)failed()}
  },60000)
}
function idle() {
  const id=++actionId
  clearTimeout(actionTimer)
  action=''
  render()
  load(phase).then(img=>{
    if(id===actionId)showPose(img,phase,phase==='night'?'sleep':'idle')
  }).catch(()=>{if(id===actionId)failed()})
}
async function wake(after) {
  if(action!=='nap')return
  const id=++actionId
  action='loading'
  render()
  try{
    const img=await load('day-rub')
    if(id!==actionId)return
    action='rub'
    showPose(img,phase,action)
    say('waking')
    actionTimer=setTimeout(()=>{
      if(id!==actionId)return
      if(after){action='';after()}
      else idle()
      resetSleep()
    },1750)
  }catch(error){if(id===actionId)failed()}
}
async function nuzzle() {
  const id=++actionId
  clearTimeout(actionTimer)
  const img=await load('night')
  if(id!==actionId)return
  action='nuzzle'
  showPose(img,phase,action)
  render()
  actionTimer=setTimeout(idle,1550)
}
function failed() {
  retry.hidden=false
  room.setAttribute('aria-busy','false')
  action=''
  render()
}
function crossfade() {
  room.querySelector('.transition')?.remove()
  if(!phase||reduced.matches)return
  const cover=canvas.cloneNode()
  cover.className='transition'
  cover.getContext('2d').drawImage(canvas,0,0)
  room.append(cover)
  const fade=cover.animate([{opacity:1},{opacity:0}],{duration:320,easing:'ease-out'})
  fade.onfinish=()=>cover.remove()
}
async function change(scene,force=false) {
  if(scene===wanted&&!force)return
  wanted=scene
  const rev=++generation
  retry.hidden=true
  room.setAttribute('aria-busy','true')
  render()
  try{
    const food=scenes[scene].food
    const snackImage=food?load(food).catch(()=>null):null
    const img=await load(scene)
    if(rev!==generation)return
    crossfade()
    cancelDrag()
    clearHead()
    items.replaceChildren()
    clearTimeout(sleepTimer)
    clearTimeout(actionTimer)
    actionId++
    phase=scene
    action=''
    resetSleep()
    house.dataset.phase=phase
    position($('#lamp'),[685,190,146])
    position($('#dream'),[415,174])
    showPose(img,phase,phase==='night'?'sleep':'idle')
    foodReady=!food
    foodImage=null
    say('')
    if(food){
      const image=await snackImage
      if(rev!==generation)return
      if(!image)throw Error('Snack unavailable')
      image.draggable=false
      image.alt=''
      image.hidden=false
      foodImage=image
      foodReady=true
    }
    room.setAttribute('aria-busy','false')
    render()
    preload(phase)
  }catch(error){if(rev===generation)failed()}
}
function syncTime() {
  lastMinute=Math.floor(Date.now()/60000)
  change(currentScene())
  // Keep the shared clock current even when the room does not change.
  render()
}
retry.onclick=()=>change(wanted,true)
async function perform(kind) {
  if(!phase||busy())return
  if(phase==='night'){if(kind==='pet')nuzzle();return}
  if(action==='nap'){wake(kind==='feed'?()=>perform('feed'):null);return}
  resetSleep()
  const id=++actionId
  clearTimeout(actionTimer)
  if(kind==='feed'&&headItem)clearHead()
  action='loading'
  say('')
  const notice=setTimeout(()=>{if(id===actionId&&action==='loading')say('ready')},350)
  try{
    const key=kind==='feed'?phase+'-feed':phase+'-happy'
    const img=await load(key)
    if(id!==actionId)return
    action=kind
    showPose(img,phase,kind)
    if(kind==='pet'){
      say('pat')
      actionTimer=setTimeout(idle,1350)
      return
    }
    say('')
    actionTimer=setTimeout(async()=>{
      try{
        const happy=await load(phase+'-happy')
        if(id!==actionId)return
        action='happy'
        showPose(happy,phase,'happy')
        say('yum')
        actionTimer=setTimeout(idle,1450)
      }catch(error){if(id===actionId)failed()}
    },1450)
  }catch(error){if(id===actionId)failed()}
  finally{clearTimeout(notice)}
}
kora.onclick=()=>perform('pet')
function makeSnack(place,point) {
  const el=document.createElement('button')
  el.className='object'
  el.dataset.place=place
  el.append(foodImage.cloneNode())
  position(el,point)
  items.append(el)
  return el
}
function place(where,point,from) {
  if(!phase||phase==='night'||phase!==wanted||!foodImage)return
  resetSleep()
  if(where==='clean'){
    items.querySelectorAll('[data-place=floor]').forEach(el=>el.remove())
    say('thanks')
    return
  }
  if(busy())return
  if(where==='feed'){perform('feed');return}
  if(action==='nap'&&where==='head'){wake(()=>place(where,point,from));return}
  if(where==='head'){
    clearHead()
    headItem=makeSnack('head',scenes[phase].top)
    headTimer=setTimeout(expireHead,10000)
    say('onHead')
  }else if(where==='floor'){
    const count=items.querySelectorAll('[data-place=floor]').length
    if(count>=6){say('full');return}
    if(from===headItem)clearHead()
    const c=framing[phase], right=c.x+768/c.zoom, bottom=c.y+512/c.zoom
    const [x,y]=point||[525-count*58,bottom-26]
    // The rug in front of the sofa remains visible below the seat. Keep the
    // dropped item inside the cropped frame, including on small touchscreens.
    const inFront=phase==='evening'&&x>126&&x<637
    const edge=inFront?bottom-28:scenes[phase].floor
    makeSnack('floor',[Math.max(c.x+33,Math.min(right-33,x)),Math.max(edge,Math.min(bottom-25,y))])
    say(phase==='evening'?'chipDown':'leafDown')
  }else say('miss')
}
function target([x,y]) {
  const s=scenes[phase], [mx,my]=action==='nap'?napMouth:s.mouth
  if(x< -35||x>803||y< -35||y>590)return ''
  if(Math.abs(x-mx)<82&&Math.abs(y-my)<55)return 'feed'
  if(Math.abs(x-s.top[0])<150&&y<my-20)return 'head'
  if(y>=s.floor-38||((x<120||x>660)&&y>325))return 'floor'
  return ''
}
function cancelDrag() {
  if(!drag)return
  drag.ghost?.remove()
  drag.source.style.visibility=''
  drag=null
  resetSleep()
}
let ignoreClick=false
view.addEventListener('pointerdown',e=>{
  ignoreClick=false
  const source=e.target.closest('.supply,[data-place=head]')
  if(phase==='day'&&e.target.closest('#house'))resetSleep()
  if(!source||!phase||!foodReady||phase==='night'||busy()||drag||e.button!==0)return
  source.setPointerCapture(e.pointerId)
  drag={source,id:e.pointerId,x:e.clientX,y:e.clientY}
})
view.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return
  if(!drag.ghost){
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return
    drag.ghost=foodImage.cloneNode()
    drag.ghost.className='ghost'
    house.append(drag.ghost)
    if(drag.source===headItem)drag.source.style.visibility='hidden'
  }
  const box=host.getBoundingClientRect()
  drag.ghost.style.left=(e.clientX-box.left)*host.clientWidth/box.width+'px'
  drag.ghost.style.top=(e.clientY-box.top)*host.clientHeight/box.height+'px'
})
view.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return
  const {source,ghost}=drag
  cancelDrag()
  if(!ghost)return
  ignoreClick=true
  const point=scenePoint(e)
  place(target(point),point,source)
})
view.addEventListener('pointercancel',cancelDrag)
view.addEventListener('lostpointercapture',cancelDrag)
window.addEventListener('blur',cancelDrag)
view.addEventListener('click',e=>{
  const source=e.target.closest('.supply,.object')
  if(!source||(ignoreClick&&e.detail))return
  if(source.dataset.place==='floor'){resetSleep();source.remove();say('thanks')}
  else place('feed',null,source)
})
return {
  sync(active,lang,quiet) {
    const changed=running!==active
    const redraw=changed||quiet!==reduced.matches
    running=active
    reduced.matches=quiet
    house.classList.toggle('quiet',quiet)
    house.classList.toggle('paused',!active)
    if(language!==lang||changed){language=lang;render()}
    if(redraw)motion.activate(active)
    if(!changed)return
    clearInterval(clockTimer)
    if(!active){
      ++warmVersion
      cancelDrag()
      resetSleep()
      return
    }
    syncTime()
    if(phase===wanted&&foodReady)preload(phase)
    resetSleep()
    clockTimer=setInterval(()=>{if(Math.floor(Date.now()/60000)!==lastMinute)syncTime()},1000)
  },
  care(kind){if(running&&foodImage&&phase===wanted)place(kind)},
  retry(){cache.delete(wanted);change(wanted,true)},
  reset() {
    wanted=''
    if(running)syncTime()
    render()
  },
  dispose(){
    this.sync(false,language,reduced.matches)
    ++generation
    ++actionId
    clearTimeout(actionTimer)
    clearTimeout(bubbleTimer)
    clearHead()
    window.removeEventListener('blur',cancelDrag)
  }
}
}
