/* P02B state only: scroll owns reveal; this controller owns pose offsets, light and visor. */
(function (host) {
  'use strict';
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const damp=(value,target,rate,dt)=>target+(value-target)*Math.exp(-rate*dt);
  class HelmetInteraction {
    constructor(){this.reset();}
    reset(){
      this.yaw=0;this.pitch=0;this.targetYaw=0;this.targetPitch=0;
      this.vy=0;this.vp=0;this.active=false;this.pointerId=null;this.dragging=false;
      this.downX=0;this.downY=0;this.lastX=0;this.lastY=0;this.lastMove=0;this.distance=0;this.downVisor=false;
      this.lightX=0;this.lightY=0;this.lightTargetX=0;this.lightTargetY=0;
      this.visorOpen=false;this.visor=0;this.visorVelocity=0;
    }
    begin(id,x,y,time,visor){
      if(!this.active || this.pointerId!==null)return false;
      this.pointerId=id;this.downX=this.lastX=x;this.downY=this.lastY=y;this.lastMove=time;
      this.distance=0;this.downVisor=visor;this.vy=this.vp=0;return true;
    }
    move(id,x,y,time,width,height,reduced){
      if(id!==this.pointerId)return;
      this.distance=Math.max(this.distance,Math.hypot(x-this.downX,y-this.downY));
      if(this.distance>6)this.dragging=true;
      if(this.dragging){
        const elapsed=Math.max(8,time-this.lastMove);
        const yaw=clamp(this.targetYaw+(x-this.lastX)*1.25/Math.max(320,width),-.58,.58);
        const pitch=clamp(this.targetPitch+(y-this.lastY)*.42/Math.max(320,height),-.18,.16);
        this.vy=clamp((yaw-this.targetYaw)/elapsed,-.003,.003);
        this.vp=clamp((pitch-this.targetPitch)/elapsed,-.001,.001);
        this.targetYaw=yaw;this.targetPitch=pitch;
        if(reduced){this.yaw=yaw;this.pitch=pitch;}
      }
      this.lastX=x;this.lastY=y;this.lastMove=time;
    }
    end(id,time,cancelled,reduced,x=this.lastX,y=this.lastY){
      if(id!==this.pointerId)return false;
      // Pointer-up may carry the final travel even when a move packet was skipped.
      this.distance=Math.max(this.distance,Math.hypot(x-this.downX,y-this.downY));
      if(this.distance>6)this.dragging=true;
      if(!cancelled && !this.dragging && this.downVisor)this.toggleVisor(reduced);
      if(cancelled || reduced || time-this.lastMove>90 || !this.dragging)this.vy=this.vp=0;
      this.pointerId=null;this.dragging=false;return true;
    }
    toggleVisor(reduced){this.visorOpen=!this.visorOpen;if(reduced){this.visor=this.visorOpen?1:0;this.visorVelocity=0;}}
    update(dt,active,reduced){
      // Reset below the interaction handoff, while offsets are already visually blended out.
      if(!active && this.active){this.reset();return;}
      this.active=active;if(!active)return;
      if(reduced){this.yaw=this.targetYaw;this.pitch=this.targetPitch;this.vy=this.vp=0;this.visor=this.visorOpen?1:0;this.visorVelocity=0;this.lightX=this.lightTargetX;this.lightY=this.lightTargetY;return;}
      // Fixed small integration steps keep weight and visor damping consistent across refresh rates.
      let remaining=Math.min(64,Math.max(0,dt));
      while(remaining>0){
        const step=Math.min(8,remaining),seconds=step/1000;remaining-=step;
        if(!this.dragging && this.pointerId===null){
          this.targetYaw=clamp(this.targetYaw+this.vy*step,-.58,.58);
          this.targetPitch=clamp(this.targetPitch+this.vp*step,-.18,.16);
          if(Math.abs(this.targetYaw)>=.58)this.vy=0;
          if(this.targetPitch<=-.18 || this.targetPitch>=.16)this.vp=0;
          this.vy*=Math.exp(-.009*step);this.vp*=Math.exp(-.012*step);
          // One hero rest. Release keeps inertia; the bias is slow and never
          // applies while held. Reduced motion retains the user-selected pose.
          this.targetYaw=damp(this.targetYaw,0,.0011,step);
          this.targetPitch=damp(this.targetPitch,0,.0018,step);
        }
        this.yaw=damp(this.yaw,this.targetYaw,.018,step);
        this.pitch=damp(this.pitch,this.targetPitch,.018,step);
        this.lightX=damp(this.lightX,this.lightTargetX,.009,step);
        this.lightY=damp(this.lightY,this.lightTargetY,.009,step);
        const target=this.visorOpen?1:0;
        // Exact critically damped step (omega 12/s): rigid acceleration and
        // deceleration, without overshoot. Seat the final <0.034 degrees.
        const error=this.visor-target,impulse=this.visorVelocity+12*error;
        const decay=Math.exp(-12*seconds);
        this.visor=clamp(target+(error+impulse*seconds)*decay,0,1);
        this.visorVelocity=(this.visorVelocity-12*impulse*seconds)*decay;
        if(Math.abs(target-this.visor)<.0006 && Math.abs(this.visorVelocity)<.008){this.visor=target;this.visorVelocity=0;}
        if((this.visor===0 && this.visorVelocity<0)||(this.visor===1 && this.visorVelocity>0))this.visorVelocity=0;
      }
    }
  }
  if(typeof module==='object' && module.exports)module.exports=HelmetInteraction;
  else host.HelmetInteraction=HelmetInteraction;
})(typeof globalThis==='object'?globalThis:this);
