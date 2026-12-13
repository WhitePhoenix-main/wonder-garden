/* Wonder Garden • Stage 06. Phaser 3.90.0 Canvas scene.
   The application owns world geometry + accessible DOM actions. All layout coordinates
   are CSS px; source crop rectangles use native atlas pixels. Only one scene and one
   canvas are kept as the DOM is updated, including on orientation changes. */
;(() => {
  'use strict'
  const clamp = n => Math.max(0, Math.min(1, n))
  const dim = n => Math.max(1, Math.round(n))
  let active = null

  class GardenRenderer {
    constructor() {
      this.items = []
      this.textures = new Map()
      this.gradients = new Map()
      this.filtered = new Map()
      this.revision = 0
      this.pool = []
      this.motion = []
      this.staging = document.createElement('div')
      this.counter = 0
      this.frames = 0
      this.areas=[]
      this.patches=[]
      this.bounds=[]
      this.surface = document.createElement("canvas")
      this.canvas = document.createElement('canvas')
      this.canvas.className = 'wg6-canvas'
      this.canvas.setAttribute('aria-hidden', 'true')
      this.canvas.style.cssText = 'position:absolute;inset:0;display:block;width:100%!important;height:100%!important;pointer-events:none'
    }
    boot() {
      const self = this
      class Garden extends Phaser.Scene {
        constructor() { super('WonderGarden06') }
        create() {
          if (self.disposed) return
          self.scene = this
          self.dirty = true
          self.game = this.game
          // Cull only the private Phaser back buffer. The display canvas
          // retains all pixels outside the patches copied in present().
          this.game.events.on(Phaser.Core.Events.PRE_RENDER, () => self.prepare())
          this.game.events.on(Phaser.Core.Events.POST_RENDER, () => {
            self.frames++
            if (!self.disposed && self.canvas.isConnected) self.present()
            if (self.disposed) return
            if (!self.canvas.isConnected || (!self.motion.length && !self.dirty)) this.game.loop.sleep()
          })
        }
        update(time) {
          if (self.disposed || !self.canvas.isConnected) return
          self.areas.length = 0
          if (self.dirty && !self.items.some(item=>{
            const ref=self.textures.get(item.src)
            return ref && !ref.ready && !ref.failed
          })) self.commit()
          for (const m of self.motion) {
            if (m.stem) {
              // Pivot at soil level. Only redraw when the crown has moved visibly.
              if (!self.full && self.frames % 2 !== m.bucket) continue
              const t=time*.001+m.phase
              const angle=.024*Math.sin(t*1.52)+.013*Math.sin(t*2.83+m.phase)
              if (Math.abs(m.last-angle)*m.h < .24) continue
              m.last=angle
              const sin=Math.sin(angle), cos=Math.cos(angle)
              m.node.setPosition(m.x+m.w*(1-cos)/2+m.h*sin,m.y+m.h*(1-cos)-m.w*sin/2).setRotation(angle)
              self.areas.push(m.stem)
            } else if (m.glow) {
              // Lantern luminance changes slowly. Stagger patches across presentation frames.
              // Use the projected opacity delta to skip subpixel luminance changes.
              if(!self.full && self.frames%3!==m.bucket) continue
              const t = time * .001
              const a = clamp(m.alpha * (.89 + .075 * Math.sin(3.5*t + m.phase) + .035 * Math.sin(9.3*t + m.phase*3)))
              if (!self.full && Math.abs(m.node.alpha-a)<1/255) continue
              self.areas.push(m.node)
              m.node.setAlpha(a)
            } else {
              const progress = ((time + m.offset) % m.total + m.total) % m.total
              const frame = m.sequence.find(f => f.until > progress) || m.sequence[0]
              if (m.last !== frame.name) {
                m.node.setFrame(frame.name).setDisplaySize(m.w, m.h)
                m.last = frame.name
                self.areas.push(m.node)
              }
            }
          }
        }
      }
      this.game = new Phaser.Game({
        type: Phaser.CANVAS, canvas: this.surface, parent: this.staging,
        width: this.pw, height: this.ph, transparent: true,
        autoFocus: false, banner: false, scale: { mode: Phaser.Scale.NONE, expandParent: false },
        input: { keyboard: false, mouse: false, touch: false, gamepad: false, windowEvents: false },
        audio: { noAudio: true }, scene: Garden,
        render: { clearBeforeRender: false, transparent: true, antialias: true, pixelArt: false, roundPixels: false },
        fps: { target: 60, smoothStep: false }
      })
      // During normal startup Phaser inserts the canvas into staging at DOMContentLoaded.
      this.game.events.once(Phaser.Core.Events.BOOT, () => { if (!this.disposed) this.attach() })
    }
    attach() {
      if (this.canvas.parentNode !== this.host) this.host.prepend(this.canvas)
    }
    wake() {
      this.dirty = true
      if (this.scene && this.canvas.isConnected && !this.game.loop.running) this.game.loop.wake()
    }
    set(host, items, options) {
      this.host = host
      this.items = items
      this.width = +options.width || host.clientWidth || 1
      this.height = +options.height || host.clientHeight || 1
      // Keep a two-megapixel laptop canvas native; phones and high-DPI displays get
      // up to 2x, avoiding excessive backing-store allocation on very large screens.
      const ratio = Math.min(Math.max(.5, +options.dpr || window.devicePixelRatio || 1),
        2, Math.sqrt(6000000 / (this.width * this.height)), 4096 / Math.max(this.width, this.height))
      this.pw = dim(this.width * ratio)
      this.ph = dim(this.height * ratio)
      this.rx = this.pw / this.width
      this.ry = this.ph / this.height
      this.reduced = !!options.reduced
      this.cacheTerrain(host)
      if (!this.game) this.boot()
      this.attach()
      for (const item of items) {
        const src = item.src
        if (!src || this.textures.has(src)) continue
        const raw = typeof src !== 'string'
        const img = raw ? src : new Image()
        const ref = {img, id: 'wg6-' + (++this.counter), ready:false}
        this.textures.set(src, ref)
        const loaded = () => {
          if (this.disposed) return
          ref.ready = true
          this.wake()
        }
        if (raw && (img.naturalWidth || img.getContext)) loaded()
        else {
          img.addEventListener('load', loaded, {once:true})
          img.addEventListener('error', () => {
            ref.failed = true
            console.warn('WG06: не удалось загрузить текстуру', ref.id)
          }, {once:true})
          if (!raw) img.src = src
        }
      }
      this.wake()
      return this.canvas
    }
    // Prepare a single static layer for the current garden layout at the
    // actual backing resolution. Keep SVG + CSS visible as a fallback.
    cacheTerrain(host) {
      const vector = host.parentElement?.querySelector('#under13 img')
      if (!vector?.wgBackdrop) { this.terrain = null; return }
      const w=this.pw,h=this.ph, old=this.terrain
      if (old && old.vector===vector && old.w===w && old.h===h) return
      // A fast orientation change can supersede a pending decode. A stale
      // completion must neither replace the new picture nor wake the scene.
      const job=this.terrain={vector,w,h,pixels:null}
      if(!vector.decode)return
      const meadow=new Image()
      meadow.src=vector.wgBackdrop
      const verge=vector.wgScenery?new Image():null
      if(verge)verge.src=A6.verge
      Promise.all([meadow.decode(),vector.decode(),verge?.decode()]).then(()=>{
        if(this.disposed || this.terrain!==job)return
        const c=document.createElement('canvas')
        c.width=w;c.height=h
        // The full-bleed meadow and grove source plates are opaque.
        const ctx=c.getContext('2d',{alpha:false})
        if(!ctx)return
        ctx.drawImage(meadow,0,0,w,h)
        const tint=ctx.createLinearGradient(0,0,0,h)
        tint.addColorStop(0,'#38224b16'); tint.addColorStop(.23,'#38224b00')
        tint.addColorStop(.75,'#32132700'); tint.addColorStop(1,'#32132744')
        ctx.fillStyle=tint;ctx.fillRect(0,0,w,h)
        ctx.drawImage(vector,0,0,w,h)
        paintVerge16(ctx,verge,vector)
        job.pixels=c
        if(this.canvas.isConnected)this.wake()
      }).catch(()=>{/* External SVG decode or allocation unavailable: keep DOM painting. */})
    }
    gradient(glow, color) {
      const tag = (glow ? 'light:' : 'shadow:') + color
      if (this.gradients.has(tag)) return this.gradients.get(tag)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 256
      const ctx = canvas.getContext('2d')
      const g = ctx.createRadialGradient(128,128,0,128,128,128)
      const stops = glow ? [[0,1],[.1,.86],[.25,.56],[.5,.25],[.75,.07],[1,0]]
                         : [[0,1],[.33,.94],[.57,.71],[.77,.31],[.93,.047],[1,0]]
      for (const [pos,level] of stops) g.addColorStop(pos, 'rgba(255,255,255,'+level+')')
      ctx.fillStyle = g
      ctx.fillRect(0,0,256,256)
      ctx.globalCompositeOperation = 'source-in'
      ctx.fillStyle = color
      ctx.fillRect(0,0,256,256)
      const texture = this.scene.textures.addCanvas('wg6-grad-'+(++this.counter),canvas)
      this.gradients.set(tag,texture)
      return texture
    }
    add(texture, frame, x,y,w,h,alpha,light=false) {
      const k = this.used++
      let node = this.pool[k]
      if (!node) {
        node = this.pool[k] = this.scene.add.image(0,0,texture,frame).setOrigin(0)
      } else node.setTexture(texture,frame)
      node.setRotation(0)
      node.windArea=null
      node.setPosition(x*this.rx,y*this.ry)
          .setDisplaySize(w*this.rx,h*this.ry)
          .setVisible(true).setAlpha(clamp(alpha))
          .setBlendMode(light ? Phaser.BlendModes.SCREEN : Phaser.BlendModes.NORMAL)
      return node
    }
    region(texture, crop) {
      if (!crop) return '__BASE'
      const x = Math.max(0,Math.round(crop.x || 0))
      const y = Math.max(0,Math.round(crop.y || 0))
      const w = Math.min(texture.source[0].width-x,dim(crop.w))
      const h = Math.min(texture.source[0].height-y,dim(crop.h))
      if (!(w>0 && h>0)) return '__BASE'
      const name = [x,y,w,h].join('_')
      if (!texture.has(name)) texture.add(name,0,x,y,w,h)
      return name
    }
    // Resample static art once, then let Phaser reuse the small, high-quality
    // mip for each sprite. Size-dependent caches expire on the next layout.
    scaled(ref, source, w, h) {
      const sw = dim(w*this.rx), sh = dim(h*this.ry)
      const key = ref.id + ':' + source + ':' + sw + 'x' + sh
      const previous = this.filtered.get(key)
      if (previous) { previous.rev = this.revision; return previous.texture }
      const frame = ref.texture.get(source)
      if (sw*sh>1200000 || (sw===frame.cutWidth && sh===frame.cutHeight)) return null
      const surface = document.createElement('canvas')
      surface.width = sw
      surface.height = sh
      const c = surface.getContext('2d')
      c.imageSmoothingEnabled = true
      c.imageSmoothingQuality = 'high'
      c.drawImage(ref.img,frame.cutX,frame.cutY,frame.cutWidth,frame.cutHeight,0,0,sw,sh)
      const texture = this.scene.textures.addImage('wg6-filter-'+(++this.counter),surface)
      this.filtered.set(key,{texture,rev:this.revision})
      return texture
    }
    extent(node) {
      const {x,y,displayWidth,displayHeight}=node
      const area=node.windArea||{x,y,displayWidth,displayHeight}
      return {...area,stamp:[node.texture.key,node.frame.name,node.alpha,node.blendMode,x,y,displayWidth,displayHeight,node.rotation].join(':')}
    }
    prepare() {
      // Plant bounds include the full oscillation around their soil anchors.
      // A changed object can uncover a static object in front of or behind it.
      // Reapply *every* intersecting layer in the original display-list order.
      const camera=this.scene.cameras.main
      if (this.disposed || !this.canvas.isConnected) {
        camera.visible=false
        return
      }
      const patches=this.patches
      patches.length=0
      if (this.previous) {
        const old=this.previous
        this.previous=null
        this.areas.length=0
        for(let i=0;i<this.used;i++){
          const next=this.extent(this.pool[i])
          if(next.stamp!==old[i].stamp) this.areas.push(old[i],next)
        }
        this.full=this.areas.length>32
      }
      // A background swap invalidates every patch. Wait for the complete
      // sprite batch, keeping the old layer paired with the old layout.
      if (!this.dirty && this.canvasLayer !== this.terrain?.pixels) this.full=true
      // Phaser 3.90 has already reset the context transform in preRender.
      // Only pixels copied in present() matter on the private surface.
      // Clear those rectangles before drawing, including transparent edges.
      const ctx=this.game.context
      if (this.full) {
        ctx.clearRect(0,0,this.pw,this.ph)
        camera.visible=true
        return
      }
      for (const node of this.areas) {
        const x=Math.max(0,Math.floor(node.x)-1),y=Math.max(0,Math.floor(node.y)-1)
        const right=Math.min(this.pw,x+Math.ceil(node.displayWidth)+3)
        const bottom=Math.min(this.ph,y+Math.ceil(node.displayHeight)+3)
        if (right<=x || bottom<=y) continue
        // A simulation tick often changes opacity without moving the sprite.
        // The old and new rectangles are identical in this case.
        if (patches.some(p=>p.x<=x && p.y<=y && p.right>=right && p.bottom>=bottom)) continue
        patches.push({x,y,right,bottom,w:right-x,h:bottom-y})
      }
      camera.visible=patches.length>0
      if (!camera.visible) return
      for (const p of patches) ctx.clearRect(p.x,p.y,p.w,p.h)
      for (let i=0;i<this.used;i++) {
        const b=this.bounds[i],node=this.pool[i]
        let touched=false
        for (const p of patches) {
          if (b.x<p.right && b.y<p.bottom && b.right>p.x && b.bottom>p.y) {
            touched=true
            break
          }
        }
        if(node.visible!==touched)node.setVisible(touched)
      }
    }
    present() {
      const ctx=this.canvas.getContext('2d')
      // Restore directly from the offscreen cache at 1:1 before drawing
      // the transparent Phaser surface, preserving sprite blend order.
      const terrain=this.dirty?this.canvasLayer:this.terrain?.pixels
      if (this.full) {
        this.full=false
        this.canvasLayer=terrain
        this.canvas.classList.toggle('wg6-baked',!!terrain)
        if(terrain)ctx.drawImage(terrain,0,0)
        else ctx.clearRect(0,0,this.pw,this.ph)
        ctx.drawImage(this.surface,0,0)
      } else {
        for (const {x,y,w,h} of this.patches) {
          if(terrain)ctx.drawImage(terrain,x,y,w,h,x,y,w,h)
          else ctx.clearRect(x,y,w,h)
          ctx.drawImage(this.surface,x,y,w,h,x,y,w,h)
        }
      }
    }
    commit() {
      this.full=true
      this.previous=this.used && this.canvas.width===this.pw && this.canvas.height===this.ph
        ? this.pool.slice(0,this.used).map(node=>this.extent(node)) : null
      this.revision++
      this.dirty = false
      if (this.canvas.width !== this.pw || this.canvas.height !== this.ph || this.surface.width !== this.pw || this.surface.height !== this.ph) {
        this.canvas.width=this.pw
        this.canvas.height=this.ph
        if (this.surface.width!==this.pw || this.surface.height!==this.ph) this.game.scale.resize(this.pw,this.ph)
        this.scene.cameras.main.setSize(this.pw,this.ph)
      }
      const ctx = this.game.context
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'medium'
      this.motion.length = this.used = 0
      for (const item of this.items) {
        const {x=0,y=0,w=0,h=0,shadow,alpha=1,frames,durations} = item
        if (alpha<=0) continue
        const ref = this.textures.get(item.src)
        if (ref?.ready && w>0 && h>0) {
          if (shadow) {
            const sw = shadow.w ?? w * 1.07
            const sh = shadow.h ?? Math.min(h * .34,w * .43)
            const top = (shadow.y ?? (y+h*.87)) - sh/2
            const left = (shadow.x ?? (x+w*.5)) - sw/2
            const strength = typeof shadow === 'number' ? shadow : (shadow.alpha ?? .46)
            this.add(this.gradient(false,shadow.color || '#30182b'),'__BASE',left,top,sw,sh,strength*alpha)
          }
          if (!ref.texture) ref.texture = ref.img.getContext
            ? this.scene.textures.addCanvas(ref.id,ref.img)
            : this.scene.textures.addImage(ref.id,ref.img)
          const first = this.region(ref.texture,frames?.[0] || item.crop)
          const moving = frames && frames.length>1 && !this.reduced
          const cached = moving ? null : this.scaled(ref,first,w,h)
          const node = cached ? this.add(cached,'__BASE',Math.round(x*this.rx)/this.rx,Math.round(y*this.ry)/this.ry,
            dim(w*this.rx)/this.rx,dim(h*this.ry)/this.ry,alpha) : this.add(ref.texture,first,x,y,w,h,alpha)
          if (item.wind!=null && !this.reduced) {
            const w=node.displayWidth,h=node.displayHeight
            const margin=Math.ceil(Math.max(w,h)*.049)+2
            node.windArea={x:node.x-margin,y:node.y-margin,displayWidth:w+2*margin,displayHeight:h+2*margin}
            this.motion.push({node,stem:node.windArea,x:node.x,y:node.y,w,h,phase:item.wind,bucket:this.used%2,last:0})
          }
          if (moving) {
            let total=0
            const sequence = frames.map((f,i)=>{
              total += Math.max(1, Number(durations?.[i] || f.ms) || 160)
              return {until:total, name:this.region(ref.texture,f)}
            })
            this.motion.push({node,sequence,total,w:w*this.rx,h:h*this.ry,offset:+item.offset||0,last:first})
          }
        }
        if (item.glow && (!ref || ref.ready)) {
          for (const glow of Array.isArray(item.glow) ? item.glow : [item.glow]) {
            const r = glow.r ?? Math.max(8,w*.15)
            const power = (glow.power ?? (typeof glow==='number'?glow:.58)) * alpha
            const lamp = this.add(this.gradient(true,glow.color || '#ffae3e'),'__BASE',
              (glow.x ?? (x+w*.5))-r,(glow.y ?? (y+h*.53))-r,r*2,r*2,power,true)
            if (!this.reduced) this.motion.push({glow:true,node:lamp,bucket:this.motion.length%3,phase:this.used*2.7,alpha:power})
          }
        }
      }
      // Animation frames share a common display size throughout a layout.
      for(let i=0;i<this.used;i++) {
        const n=this.pool[i].windArea||this.pool[i]
        this.bounds[i]={x:n.x-1,y:n.y-1,right:n.x+n.displayWidth+1,bottom:n.y+n.displayHeight+1}
      }
      if(this.previous?.length!==this.used) this.previous=null
      for (let i=this.used;i<this.pool.length;i++) this.pool[i].setVisible(false).setTexture('__DEFAULT')
      for (const [k,entry] of this.filtered) if (entry.rev!==this.revision) {
        this.scene.textures.remove(entry.texture.key)
        this.filtered.delete(k)
      }
    }
    destroy() {
      this.disposed = true
      this.canvas.remove()
      this.game.destroy(true)
      if (!this.game.loop.running && this.scene) this.game.loop.wake()
    }
  }

  function render6(host, items, options={}) {
    if (!active) active = new GardenRenderer()
    return active.set(host,items,options)
  }
  render6.destroy = () => { active?.destroy(); active=null }
  render6.stats = () => ({
    engine:'Phaser '+Phaser.VERSION, frames:active?.frames||0,
    fps:active?.game?.loop.actualFps||0, objects:active?.used||0,
    textures:active?.textures.size||0,
    failed:active?[...active.textures.values()].filter(t=>t.failed).length:0,
    painted:!!active?.terrain?.pixels && active.canvasLayer===active.terrain.pixels,
    ready:!!active?.scene&&!active.dirty&&active.items.every(i=>!i.src||active.textures.get(i.src)?.ready)
  })
  window.render6 = render6
})()
