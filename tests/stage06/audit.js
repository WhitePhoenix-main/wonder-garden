let count=0,errs=[];
for(const mode of ['start','first','mid','late']){
 reset(mode);stopGuide();
 for(const r of Object.keys(names)){try{go(r);let v=$('page')||main;count++;
 if(v.scrollWidth>v.clientWidth+3)errs.push(mode+' '+r+' width '+v.scrollWidth+'/'+v.clientWidth);
 if(hud.scrollWidth>hud.clientWidth+3)errs.push('hud '+r+' '+hud.scrollWidth+'/'+hud.clientWidth);
 if(!v.innerText.trim().length)errs.push(r+' EMPTY');if(v.innerText.includes('undefined')||v.innerText.includes('NaN'))errs.push(r+' invalid data');
 if(r==='market'||r==='nursery'){for(const t of (r==='market'?['harvest','orders','seeds','upgrade','buy']:['storage','beds','upgrade',...(S.revealed.length?['offline']:[])])){tradeTab(r,t);render(true);count++;if($('page').scrollWidth>$('page').clientWidth+3)errs.push(mode+r+t+' wide '+$('page').scrollWidth)}}
 if(r==='book'){for(const tab of ['matrix','log','traits','plants']){book.tab=tab;render(true);count++;if($('page').scrollWidth>$('page').clientWidth+3)errs.push(mode+' book '+tab+' wide')}}
 }catch(e){errs.push(mode+' '+r+': '+String(e))}}
}
console.info('AUDIT '+count+' @ '+innerWidth+' '+JSON.stringify([...new Set(errs)]));reset('mid')

if(errs.length)throw Error(errs.join(' · '))
