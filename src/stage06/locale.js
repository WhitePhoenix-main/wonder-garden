// Translate display text and accessible names at the view boundary. Keys, input
// values, selectors, action IDs and the canonical save never pass through here.
let shownLang9
function syncLocale9(){
 if(shownLang9===S.lang)return
 shownLang9=S.lang
 document.documentElement.lang=S.lang
 document.title='Wonder Garden · '+text9('Сумеречный сад')
 nav.setAttribute('aria-label',text9('Главные разделы'))
 hud._html=nav._html=main._markup=null
 if($('commands6'))$('commands6')._html=null
 if($('hits6'))$('hits6')._kind=null
 hideMentor9()
 $('message').hidden=true
}
function phrase9(raw){
 const key=raw.replace(/\u00a0/g,' ')
 if(Object.hasOwn(english9,key))return english9[key]
 // Adjacent dynamic labels (e.g. species and rarity) may share a text node.
 const words=key.split(' '),out=[]
 for(let i=0;i<words.length;){
  let j=words.length,label
  while(j>i&&!(label=english9[words.slice(i,j).join(' ')]))j--
  if(label){out.push(label);i=j}
  else out.push(words[i++])
 }
 return out.join(' ')
}
function text9(str){
 if(S?.lang!=='en'||!str)return str
 return str.replace(/(\d+) шт\./gu,'$1').replace(/за шт\./gu,'each').replace(/(\d+) с(?=\s|$)/gu,'$1 s')
  .replace(/[А-Яа-яЁё]+(?:[- \u00a0][А-Яа-яЁё]+)*/gu,phrase9)
  .replace(/\s+([,.!?])/g,'$1')
}
function ui9(html){
 if(S?.lang!=='en')return html
 return html.replace(/<[^>]*>|[^<]+/g,part=>part[0]==='<'?
  part.replace(/(\s(?:alt|title|placeholder|aria-label)=")([^"]*)"/g,(_,name,value)=>name+text9(value)+'"'):
  text9(part))
}
