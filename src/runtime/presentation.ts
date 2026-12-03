import type { Command, Species, Profile, DecorType, GameState, Result } from '../game/model'

export type Mode = 'garden' | 'plant' | 'build' | 'breed'

export interface WorldView {
  decorPreview: { slot:string; type:DecorType } | null
  bedPicker?:{species:Species;profile:Profile}|null
  sunflower?:boolean
  showIndicators?:boolean
  loading?: {progress:number|null; error:boolean}
  menu:boolean; started:boolean; shovel:boolean
  decorEditing:boolean
  state:GameState; selected:number|null; mode:Mode; moveFrom:number|null
}
export interface World {
  effects(events:string[]):void; render(view:WorldView):void; center():void; zoom(delta:number):void; destroy():void
  focusBridge():void
  plotBounds(index:number):DOMRect|null; structureBounds(id:string):DOMRect|null; focusPlot(index:number):void
  revealPlot(index:number|null,panel?:DOMRect,hud?:number):void
}
export interface UIActions {
  blockWorldInput?(blocked:boolean):void
  enter():void; menu():void
  command(cmd:Command):Result; select(index:number|null):void; center():void; zoom(delta:number):void; reset():void; exportSave():void; decorPreview(editing:boolean, preview:WorldView['decorPreview']):void;
  changeView(view:Partial<Pick<WorldView,'bedPicker'|'sunflower'|'mode'|'moveFrom'|'selected'|'shovel'|'showIndicators'>>):void
  worldTutorialBounds(index:number):DOMRect|null
  worldStructureBounds(id:string):DOMRect|null
  focusBridge():void
  focusTutorialPlot(index:number):void
  revealPlot?(index:number|null,panel?:DOMRect,hud?:number):void
}
export interface UI {
  market():void; bridge():void; helper():void; inspect(index:number):void
  nursery():void; notify(events:string[]):void; render(view:WorldView,storageWarning:string|null):void; pick(index:number):void; pickDecor(slot:string):void
}
