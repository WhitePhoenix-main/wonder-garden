import Phaser from 'phaser'

export class GardenBadge extends Phaser.GameObjects.Container {
  private readonly plate: Phaser.GameObjects.Graphics
  private readonly caption: Phaser.GameObjects.Text

  constructor(scene: Phaser.Scene,x:number,y:number,ink:string,private fill:string,fontSize = 14,
    private tail = false,private clock = false) {
    const plate = scene.make.graphics({})
    const grade = fill==='#ffe6b6' || fill==='#ffd486'
    const caption = scene.make.text({style:{
      fontFamily:grade?'Georgia, Times New Roman, serif':'Wonder Garden UI, Nunito, Arial',
      fontSize:`${fontSize}px`,fontStyle:grade?'bold':tail?'820':'780',color:ink,
      align:'center',stroke:ink,strokeThickness:grade ? .38 : .16,
    }}).setOrigin(.5).setResolution(2)
    if (clock) caption.setX(10)
    super(scene,x,y,[plate,caption])
    this.plate = plate
    this.caption = caption
    scene.add.existing(this)
    this.setDepth(910)
  }

  get text() { return this.caption.text }

  setText(value:string) {
    if (value!==this.text) {
      this.caption.setText(value)
      this.drawPlate()
    }
    return this
  }

  setBackgroundColor(fill:string) {
    if (this.fill!==fill) {
      this.fill=fill
      this.drawPlate()
    }
    return this
  }

  setLineSpacing(spacing:number) {
    this.caption.setLineSpacing(spacing)
    this.drawPlate()
    return this
  }

  private drawPlate() {
    const level = this.fill==='#ffe6b6' || this.fill==='#ffd486'
    const width = Math.max(level?33:21,this.caption.width+(this.clock?31:14))
    const height = this.caption.height+5
    const x = -width/2, y = -height/2, radius = Math.min(level?7:13,height/2)
    const light = this.fill==='#fff2da' || this.fill==='#ffe6b6' || this.fill==='#ffd486'
    const violet = this.fill==='#f3e3ff'
    const edge = this.clock ? 0xf2d9be : light ? 0xb56d29 : violet ? 0x9a78b8 : 0x4d3823
    const color = Phaser.Display.Color.HexStringToColor(this.fill).color
    this.setSize(width,height)
    this.plate.clear()
      .fillStyle(0x57320e,.24).fillRoundedRect(x,y+2,width,height,radius)
      .fillStyle(color).fillRoundedRect(x,y,width,height,radius)
      .lineStyle(1.5,edge,.95).strokeRoundedRect(x,y,width,height,radius)
    if (!this.clock && (light || violet)) {
      this.plate.lineStyle(1.25,0xfffbeb,.84)
        .strokeRoundedRect(x+2,y+2,width-4,height-4,radius-2)
    }
    if (this.tail) {
      const bottom=height/2-1
      this.plate.fillStyle(color).fillTriangle(-6,bottom,6,bottom,0,bottom+6)
      this.plate.lineStyle(1.4,edge,.95).lineBetween(-6,bottom,0,bottom+6).lineBetween(0,bottom+6,6,bottom)
    }
    if (this.clock) {
      const dial=x+14
      this.plate.lineStyle(2.1,0x542305).strokeCircle(dial,0,6.8)
      this.plate.lineBetween(dial,0,dial,-3).lineBetween(dial,0,dial+3,0)
    }
  }
}
