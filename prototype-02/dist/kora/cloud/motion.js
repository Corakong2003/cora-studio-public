// Each room uses its own landmarks in a 768 × 512 design space.
// Repaint only soft, local layers over the exact pose. Furniture stays still.
export function roomMotion(canvas, reduced, framing) {
  const ctx = canvas.getContext('2d', {alpha:false})
  let active=false
  const tau = Math.PI * 2
  let frame, phase, pose, layers, raf, last = 0, began = 0

  function buffer(w,h) {
    const tile = document.createElement('canvas')
    tile.width = Math.round(w*2)
    tile.height = Math.round(h*2)
    return tile.getContext('2d')
  }

  // Cache masks and source pixels at image resolution, outside the frame loop.
  function patch(x,y,rx,ry,solid=.58) {
    const w=rx*2, h=ry*2, layer=buffer(w,h)
    layer.drawImage(frame,(x-rx)*2,(y-ry)*2,w*2,h*2,0,0,w*2,h*2)
    layer.save()
    layer.scale(w,h)
    const fade=layer.createRadialGradient(1,1,solid,1,1,1)
    fade.addColorStop(0,'#000')
    fade.addColorStop(1,'transparent')
    layer.globalCompositeOperation='destination-in'
    layer.fillStyle=fade
    layer.fillRect(0,0,2,2)
    layer.restore()
    return (dx=0,dy=0,turn=0,scale=1)=>{
      ctx.save()
      ctx.translate(x+dx,y+dy)
      ctx.rotate(turn)
      ctx.scale(scale,scale)
      ctx.drawImage(layer.canvas,-rx,-ry,w,h)
      ctx.restore()
    }
  }

  // The blind sits over one eye only. Skin on either side follows the lids.
  function eye(x,y,half,angle=0) {
    const src=buffer(44,34), mid=34, tmp=buffer(44,34)
    src.translate(44,34)
    src.rotate(-angle)
    src.drawImage(frame,-2*x,-2*y)
    const mask=tmp.createRadialGradient(44,34,20,44,34,34)
    mask.addColorStop(0,'#000')
    mask.addColorStop(1,'transparent')
    return amount=>{
      if(amount<.01)return
      const h=half*2, squint=Math.max(1,h*(1-.92*amount))
      tmp.clearRect(0,0,88,68)
      tmp.drawImage(src.canvas,0,0,88,mid-h,0,0,88,mid-squint)
      tmp.drawImage(src.canvas,0,mid-h,88,h*2,0,mid-squint,88,squint*2)
      tmp.drawImage(src.canvas,0,mid+h,88,mid-h,0,mid+squint,88,mid-squint)
      tmp.save()
      tmp.globalCompositeOperation='destination-in'
      tmp.fillStyle=mask
      tmp.fillRect(0,0,88,68)
      tmp.restore()
      ctx.save()
      ctx.translate(x,y)
      ctx.rotate(angle)
      ctx.drawImage(tmp.canvas,-22,-17,44,34)
      ctx.restore()
    }
  }

  function build() {
    const night=phase==='night', day=phase==='day'
    const face=night?patch(287,214,129,113,.52):patch(392,160,150,116,.58)
    const eyes=night?[eye(282,278,10,-.5),eye(340,244,10,-.5)]:
      day?[eye(359,175,6),eye(429,175,6)]:[eye(359,172,10),eye(428,171,10)]
    const paws=day?[patch(342,268,39,22,.46),patch(444,268,39,22,.46)]:
      [patch(393,285,100,46,.71)]
    const chest=night?patch(464,319,160,82,.22):patch(392,237,89,47,.3)
    const bite=night?patch(327,295,50,35):patch(393,222,65,47)
    const clouds=[patch(149,193,24,33,.3),patch(211,190,20,30,.35),
      patch(149,127,23,19,.24),patch(252,188,11,25,.35)]
    const napFace=day&&pose==='nap'?patch(410,210,144,77,.58):null
    const rubPaw=day&&pose==='rub'?patch(445,189,36,40,.62):null
    return {face,eyes,paws,chest,bite,clouds,napFace,rubPaw}
  }

  function draw(now) {
    if(!frame)return
    const t=now/1000, elapsed=(now-began)/1000
    // Apply the camera once to the room and every animated patch together.
    const {x,y,zoom}=framing[phase], scale=2*zoom
    ctx.setTransform(scale,0,0,scale,-x*scale,-y*scale)
    ctx.drawImage(frame,0,0,768,512)
    if(reduced.matches)return
    const night=phase==='night', sleeping=night||pose==='nap'
    const breath=Math.sin(t*tau/(sleeping?4.6:3.5))
    layers.clouds.forEach((draw,i)=>draw(Math.sin(t*.17+i*.19)*(i===3?2:6),0))
    if(night) {
      const t=Math.min(1,elapsed/1.5)
      const nestle=pose==='nuzzle'?Math.sin(t*Math.PI)**2:0
      layers.chest(0,-breath*2.1,0,1+.008*breath)
      layers.face(-4.7*nestle,3.2*nestle-breath*1.35,-.025*nestle)
      return
    }
    if(pose==='nap') {
      layers.napFace(0,-breath*1.2,0,1+.003*breath)
      return
    }
    if(pose==='rub') {
      const t=Math.min(1,elapsed/1.7)
      const strength=Math.sin(Math.PI*t)**.65
      const cycle=t*tau*2.35
      layers.rubPaw(strength*Math.cos(cycle)*3.3,strength*Math.sin(cycle)*4.3,strength*Math.sin(cycle)*.044)
      return
    }
    layers.chest(0,-breath*1.1,0,1+.008*breath)
    const pat=pose==='pet'?Math.sin(Math.min(1,elapsed/1.25)*Math.PI):0
    const tilt=pat*.044, lift=-breath*1.35-pat*6
    layers.face(0,lift,tilt)
    if(pose==='feed') {
      const chew=Math.sin(elapsed*14)
      layers.bite(0,chew*1.45+lift*.4,chew*.004)
      return
    }
    if(!sleeping && pose!=='happy' && !(pose==='pet'&&!night)) {
      const blink=Math.max(0,1-Math.abs((t%4.3)-2.2)/.135)
      ctx.save()
      const [x,y]=night?[287,214]:[392,160]
      ctx.translate(x,y+lift)
      ctx.rotate(tilt)
      ctx.translate(-x,-y)
      layers.eyes.forEach(draw=>draw(blink))
      ctx.restore()
    }
    if(phase==='day') {
      const burst=(t%4.8)<3.6?1:0
      layers.paws.forEach((draw,i)=>draw(0,-burst*(1.55+1.55*Math.sin(t*14+i*Math.PI)),0))
    } else if(!night) {
      layers.paws[0](Math.sin(t*2)*.6,Math.sin(t*3)*1.55,Math.sin(t*3.5)*.034)
    }
  }

  function loop(now) {
    if(now-last>=31){draw(now);last=now}
    raf=requestAnimationFrame(loop)
  }
  function resume() {
    cancelAnimationFrame(raf)
    if(!active || !frame || document.hidden)return
    draw(performance.now())
    if(!reduced.matches)raf=requestAnimationFrame(loop)
  }
  return {
    activate(value) {active=value;resume()},
    show(img,scene,action) {
      pose=action
      if(frame!==img){frame=img;phase=scene;layers=build()}
      began=performance.now()
      resume()
    }
  }
}
