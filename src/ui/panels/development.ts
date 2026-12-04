import { developmentIssue, developmentRewards, developmentUpgrades, isDevelopmentUpgrade, type DevelopmentUpgrade } from '../../game/development'
import type { GameState } from '../../game/model'

export const leafIcon = () => `<img class="ui-icon" src="${import.meta.env.BASE_URL}art/cozy-premium/stage03/golden/leaf.webp" alt="">`

const names:Record<DevelopmentUpgrade,[string,string]> = {
  soil:['Плодородная почва','Fertile Soil'],
  harvest:['Богатый урожай','Bountiful Harvest'],
  seeds:['Семенное наследие','Seed Legacy'],
  breeder:['Талант селекционера','Breeder’s Talent'],
  trade:['Искусство торговли','Art of Trade'],
  nursery:['Развитый питомник','Thriving Nursery'],
  storage:['Большое хранилище','Expanded Storage'],
  landscaping:['Благоустройство','Landscaping'],
  horizons:['Новые горизонты','New Horizons']
}

export function developmentPanel(state:GameState,back:string) {
  const lang=state.lang
  const t=(ru:string,en:string)=>lang==='ru'?ru:en
  const name=(id:DevelopmentUpgrade)=>names[id][lang==='ru'?0:1]
  const effects:Record<DevelopmentUpgrade,[string,string]> = {
    soil:['к скорости роста','growth speed'],
    harvest:['к ожидаемому урожаю','expected harvest'],
    seeds:['к ожидаемому выходу семян','expected seed yield'],
    breeder:['п.п. к шансу гибридизации','pp hybridization chance'],
    trade:['к цене продажи','sale price'],
    nursery:['к пассивному производству','passive production'],
    storage:['мест в корзине','basket spaces'],
    landscaping:['Открывает декоративную зону','Unlocks a decoration area'],
    horizons:['Открывает доступ к ремонту моста','Unlocks access to bridge repairs']
  }
  function card(id:DevelopmentUpgrade) {
    const {cost,effect,requires}=developmentUpgrades[id]
    const issue=developmentIssue(state,id)
    const owned=issue==='developmentPurchased'
    const suffix=effects[id][lang==='ru'?0:1]
    const description=id==='landscaping'||id==='horizons'?suffix:
      `+${effect}${id==='storage'||id==='breeder'?'':'%'} ${suffix}`
    const status=owned?t('Открыто','Unlocked'):issue==='developmentPrerequisite'&&isDevelopmentUpgrade(requires) ?
      t('Нужно: ','Requires: ')+name(requires) :
      issue==='noLeaves'?t(`Ещё ${cost-state.development.leaves} листиков`,`${cost-state.development.leaves} more leaves`):''
    const next=owned && state.activeIsland==='green' && id==='landscaping' ?
      `<button type="button" data-action="decor">${t('К декору','Decorate')}</button>` :
      owned && id==='horizons' ?
        `<button type="button" data-action="island-page" data-page="bridge">${t('К мосту','Bridge')}</button>` : ''
    return `<article class="development-card" tabindex="-1" data-development-card="${id}" data-development-state="${owned?'owned':issue?'locked':'available'}">
      <strong>${name(id)}</strong><p>${description}</p>
      ${owned?`<span class="development-status">${status}</span>${next}`:
        `<button type="button" class="${issue?'':'primary'}" data-action="buy-development" data-id="${id}"
          aria-label="${t('Открыть','Unlock')} ${name(id)} · ${cost} ${t('листиков','leaves')}" ${issue?'disabled':''}>
          <span class="development-purchase-label">${t('Открыть','Unlock')} ·</span> ${leafIcon()} <b>${cost}</b></button>
          ${status?`<small class="development-status">${status}</small>`:''}`}
    </article>`
  }
  const rewards = [
    [t('Первое созревание вида','First maturity of a species'),developmentRewards.grown],
    [t('Первое успешное скрещивание','First successful cross'),developmentRewards.firstCross],
    [t('Открытие гибрида','Hybrid discovery'),developmentRewards.hybrid],
    [t('Открытие тира','Tier unlock'),developmentRewards.tier],
    [t('Первый особый заказ у каждого покупателя','First special order per buyer'),'2–5'],
    [t('Первый успех по каждому рецепту','First success with each recipe'),'5–15'],
    [t('Задача острова','Island task'),'5–20'],
    [t('Новый этап острова','New island milestone'),'25–50']
  ]
  const taskLabels:Record<keyof typeof developmentRewards.task,string> = {
    firstOrder:t('Первый рыночный заказ','First market order'),
    advancedStall:t('Торговая лавка III','Market stall III'),
    advancedGreenhouse:t('Теплица III','Greenhouse III'),
    harmony100:t('100 гармонии','100 harmony'),
    gardenComplete:t('Все виды и грядки Зелёного острова','All Green Island species and beds')
  }
  const stageLabels=[
    t('Изучено 3 вида','3 species studied'),
    t('Изучено 6 видов','6 species studied'),
    t('Изучено 10 видов','10 species studied'),
    t('Изучено 12 видов и открыто 16 грядок','12 species studied and 16 beds open'),
    t('Мост восстановлен','Bridge restored')
  ]
  const rewardRow=(label:string,amount:number,key:string)=>{
    const claimed=state.development.claimed.includes(key)
    return `<div><dt>${label}</dt><dd>+${amount}${claimed?` <span aria-label="${t('Получено','Earned')}">✓</span>`:''}</dd></div>`
  }
  return `<h2>${t('Развитие острова','Island development')}</h2>
    <div class="development-toolbar">
      <span class="development-wallet">${leafIcon()}
        <strong data-counter="leaves">${state.development.leaves.toLocaleString(lang)}</strong> ${t('Листики','Leaves')}</span>
      <span>${t('Постоянные улучшения сада','Permanent garden upgrades')} ·
        ${state.development.purchased.length} / ${Object.keys(developmentUpgrades).length}</span>
    </div>
    <div class="development-tree">
      <section><h3>${t('Выращивание','Cultivation')}</h3>
        ${card('soil')}${card('harvest')}${card('seeds')}${card('breeder')}</section>
      <section><h3>${t('Хозяйство','Operations')}</h3>${card('trade')}
        <div class="development-fork">${card('storage')}${card('nursery')}</div></section>
      <section><h3>${t('Территория','Island grounds')}</h3>${card('landscaping')}${card('horizons')}</section>
    </div>
    <details class="development-rewards" data-stage-details="development-rewards">
      <summary data-focus="development-rewards">${t('Как получить листики','How to earn leaves')}</summary>
      <dl class="island-rows">${rewards.map(([label,amount])=>`<div><dt>${label}</dt><dd>+${amount}</dd></div>`).join('')}</dl>
      <div class="island-columns">
        <section><strong>${t('Задачи острова','Island tasks')}</strong><dl class="island-rows">
          ${Object.entries(developmentRewards.task).map(([id,amount])=>rewardRow(taskLabels[id as keyof typeof taskLabels],amount,'task:'+id)).join('')}
        </dl></section>
        <section><strong>${t('Этапы острова','Island milestones')}</strong><dl class="island-rows">
          ${developmentRewards.stages.map((amount,index)=>rewardRow(stageLabels[index],amount,'stage:'+(index+1))).join('')}
        </dl></section>
      </div>
    </details>
    <div class="island-footer">${back}</div>`
}
