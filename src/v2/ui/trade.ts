import { decorations, progress, upgrade } from '../application'
import { D, P, busy, common, type GameState, type Plant, type Stack } from '../domain/model'
import { buyPrice, capacity, extractable, ordinaryStock, profile, protectedPlant, quickSale,
  saleNeedsConfirmation, saleValue, seedCount, total, used } from '../domain/economy'
import { canRescue } from '../domain/garden'
import { helperInterval, orderProgress, orderReady, reserved } from '../domain/orders'
import { productionCycle, productionRemaining, productionStatus } from '../domain/nursery'
import { art, btn, esc, genome, img, name, plant, price, rarity, regionName, roman, t, time, trait, type View } from './kit'
import './trade.css'

// No mutable references to plants or stacks survive a command. Keep only
// navigation and stable selection IDs here, including during automatic sales.
let market = 'buy', bag = 'seed', nursery = 'work', selected = 'sunflower'
let amount = 1, chosen = 0, pinned = 0, slot = 0, search = '', rank = ''
let candidate = 0, mode: 'fruit' | 'seed' = 'fruit'
let previous: View['page'] | undefined
const seeds = () => t('Семена', 'Seeds')
const fruit = () => t('Урожай', 'Harvest')
const buy = () => t('Купить', 'Buy')
const sell = () => t('Продать', 'Sell')
const orders = () => t('Заказы', 'Orders')
const home = () => btn('t-home', t('В сад', 'Garden'))
const coins = (n: number) => `<span class="tr-coin">${price(n)}</span>`

const heading = (label: string) => `<h2 class="tr-sign">${label}</h2>`
const choice = (act: string, label: string, id: string, pressed: boolean) =>
  btn(act, label, id, pressed ? 'primary' : '').replace('<button ', `<button aria-pressed="${pressed}" `)
const tab = (current: string, values: [string, string, string][]) =>
  `<div class="tr-tabs">${values.map(([id, label, icon]) => choice('t-tab', img(icon, 31) + label, id, id === current)).join('')}</div>`
const portrait = (i: number) => `<span aria-hidden="true" class="tr-buyer" style="background-image:url(${art('buyers20')});background-position:${50 * (i % 3)}% ${i >= 3 ? 100 : 0}%"></span>`
const empty = (icon: string, title: string, hint: string, action: string) =>
  `<div class="card tr-empty">${img(icon, 94)}<h3>${title}</h3>${hint}${action}</div>`
const meter = (fraction: number) => `<span class="tr-meter"><i style="width:${Math.max(0, Math.min(1, fraction)) * 100}%"></i></span>`
const stars = (level: number) => `<span class="tr-stars" aria-hidden="true">${[1, 2, 3, 4, 5].map(i => `<i class="${level >= i ? 'lit' : ''}"></i>`).join('')}</span>`
const option = (label: string, v: string, checked: boolean) => `<option value="${esc(v)}" ${checked ? 'selected' : ''}>${label}</option>`
const number = (max: number) => Math.min(Math.max(1, max), amount)
function quantity(max: number) {
  const n = number(max)
  // The native picker commits before the next button tap. A text input's
  // blur/change would replace the Buy button while the pointer was down.
  const amounts = new Set([n, max, Math.ceil(max / 2)])
  for (let k = 1; k <= max; k += k < 50 ? 1 : 10 ** (Math.floor(Math.log10(k)) - 1) * 5)
    amounts.add(k)
  const options = [...amounts].sort((a, b) => a - b).map(x => option(String(x), String(x), x === n))
  return `<div class="tr-step">
    ${btn('t-n', '−', n - 1, '', n <= 1)}
    <select data-trade="t-n" aria-label="${t('Количество', 'Quantity')}">${options.join('')}</select>
    ${btn('t-n', '+', n + 1, '', n >= max)}
    ${btn('t-n', t('Все', 'Max'), max, '', n === max)}
  </div>`
}
function improve(s: GameState, building: 'helper' | 'basket' | 'nursery') {
  const { issue, cost } = upgrade(s, building)
  const n = s[building] + 1
  if (issue === 'max') return `<b>${t('Высший уровень', 'Maximum level')}</b>`
  const label = building === 'basket'
    ? `${t('Корзина', 'Basket')} → ${capacity({ ...s, basket: n })}`
    : `${t('Улучшить', 'Upgrade')} ${roman(n)}`
  return btn('t-up', img('up', 23) + label + ' ' + coins(cost), building, 'primary', !!issue)
}
function surplus(s: GameState) {
  const value = quickSale(s)
  return value ? btn('t-quick', t('Продать излишки', 'Sell surplus') + ' ' + coins(value), '', 'primary') : ''
}

function shop(v: View) {
  const s = v.s, ad = progress.ad
  const products = D.plants.filter(p => Number.isFinite(buyPrice(s, p.id)))
  if (!products.some(p => p.id === selected)) selected = products[0].id
  const p = P[selected], unit = buyPrice(s, p.id)
  const max = Math.floor(s.coins / unit), n = number(max)
  const packets = products.map(x => `<button class="tr-item" aria-pressed="${x.id === p.id}" data-act="t-select" data-arg="${x.id}">
    <span class="tr-treasure">${plant(x.id, 'seed', 102)}<b>×${seedCount(s, common(x.id))}</b></span>
    <strong>${name(x.id)}</strong>${coins(buyPrice(s, x.id))}
  </button>`).join('')
  return `<div class="tr-shop tr-desk">
    <div class="tr-wares">
      ${heading(t('Лавка семян', 'Seed shop'))}
      <div class="tr-shelf">${packets}</div>
    </div>
    <aside class="card tr-ticket tr-purchase">
      <div class="tr-specimen">${plant(p.id, 'ripe', 180)}
        <div><small>${seeds()} · ${trait(p.family)}</small>
        <h3>${name(p.id)}</h3></div>
      </div>
      <div class="tr-note tr-stats">
        <div class="tr-line">${img('time', 27)}<span>${t('Первый урожай', 'First harvest')}</span><b>${time(p.firstGrowthSec)}</b></div>
        <div class="tr-line">${plant(p.id, 'fruit', 30)}<span>${p.regrowthSec ? t('Снова через ', 'Regrows in ') + time(p.regrowthSec) : t('Один урожай', 'Single harvest')}</span><b>×${p.fruitCount}</b></div>
      </div>
      <div class="tr-line tr-unit"><b>${t('За одно семя', 'Per seed')}</b>${coins(unit)}</div>
      ${quantity(Math.max(1, max))}
      ${btn('t-buy', buy() + ' ' + coins(unit * n), p.id, 'primary', !max)}
      ${max ? '' : `<small>${t('Не хватает монет', 'Not enough coins')}</small>`}
      ${canRescue(s) ? btn('t-rescue', t('Получить семя редиса', 'Claim a radish seed'), '', 'primary') : ''}
      ${v.reward && s.ads < ad.limit && s.adAt <= s.active ? `<div class="tr-ad">
        <div class="tr-line">${plant(ad.species, 'seed', 40)}<b>${name(ad.species)} · ${seeds()} ×${ad.count}</b></div>
        ${btn('reward', t('Смотреть рекламу', 'Watch an ad'))}</div>` : ''}
    </aside>
  </div>`
}

function letters(s: GameState) {
  const clients = t('Пекарь Орешек|Купец Рыжик|Флористка Лилия|Сова Ива|Садовник Тим',
    'Hazel the baker|Rowan the trader|Lily the florist|Willow the owl|Tim the gardener').split('|')
  const requests = t('Испеку пирог к ужину.|Завтра ярмарка!|Собираю букет для друга.|Готовлю лунный эликсир.|Обустраиваю новый сад.',
    'I’ll bake a pie for dinner.|Tomorrow is market day!|A bouquet for a friend.|For my moonlight elixir.|I’m starting a new garden.').split('|')

  const hint = !s.helper ? t('Выполните первый заказ, и Листик начнёт помогать.', 'Fill your first order to recruit Leafy.') :
    t('Для одного заказа можно отложить плоды. Листик их не продаст.', 'Set fruit aside for one order. Leafy will keep it safe.')
  return `<div class="tr-mail">
    <div class="tr-ribbon">${img('mail', 42)}${hint}</div>
    <div class="tr-letters">${s.orders.map((o, i) => {
      if (!o.lines.length) return empty('mail', t('Новое письмо через ', 'Next letter in ') + time(o.refreshAt - s.active), '', '')
      const held = s.reserved === o.id
      const counts = orderProgress(s, o)
      return `<article class="card tr-letter ${held ? 'tr-held' : ''}">
        <div class="tr-line">${portrait(i)}
          <div><h3>${clients[i]}</h3>${requests[i]}</div></div>
        ${o.lines.map((l, j) => `<div class="tr-note">
          <div class="tr-line">${plant(l.species, 'fruit', 48, l.rarity)}
            <div>${name(l.species)}<small>${[l.rarity !== undefined && rarity(l.rarity), l.trait && trait(l.trait)].filter(Boolean).join(' · ')}</small></div>
            <b>${counts[j]} / ${l.count}</b>
          </div>${meter(counts[j] / l.count)}
        </div>`).join('')}
        ${btn('t-order', t('Отдать', 'Deliver') + ' ' + coins(o.reward), o.id, 'primary', !orderReady(s, o))}
        <div class="tr-actions">
          ${btn('t-reserve', held ? t('Снять резерв', 'Unreserve') : t('Отложить', 'Reserve'), o.id, held ? 'primary' : '')}
          ${btn('t-reject', t('Отказаться', 'Decline'), o.id)}
        </div>
      </article>`
    }).join('')}</div>
  </div>`
}

function inventory(v: View, isFruit: boolean) {
  const s = v.s, kind = isFruit ? 'fruit' : 'seed', items = isFruit ? s.fruit : s.seeds
  const basket = isFruit ? `<div class="card tr-crate">
    <div class="tr-line">${img('basket', 56)}
      <div><b>${fruit()} · ${used(s)} / ${capacity(s)}</b>${meter(used(s) / capacity(s))}</div>
    </div>${improve(s, 'basket')}${v.page === 'bag' ? surplus(s) : ''}
  </div>` : ''
  if (!items.length) return (isFruit
    ? empty('basket', t('Корзина пуста', 'Your basket is empty'), t('Соберите спелые растения в саду.', 'Pick ripe crops in your garden.'), home())
    : empty('seed', t('Семян пока нет', 'Out of seeds'), t('Купите семена или получите их из плодов.', 'Buy seeds or extract them from fruit.'), btn('t-market', buy(), 'buy', 'primary'))) + basket
  const matches = items.filter(item => (!rank || item.rarity === Number(rank)) &&
    (name(item.species) + ' ' + genome(item)).toLowerCase().includes(search.toLowerCase()))
  const picker = `<div class="tr-filters">
    <input type="search" aria-label="${t('Поиск', 'Search')}" placeholder="${t('Вид или признак', 'Species or trait')}" maxlength="48" data-trade="t-search" value="${esc(search)}">
    <select aria-label="${t('Редкость', 'Rarity')}" data-trade="t-rank">${option(t('Все редкости', 'All rarities'), '', !rank)}
      ${D.genetics.rarities.map((_, i) => option(rarity(i), String(i), rank === String(i))).join('')}</select>
  </div>`
  const focused = matches.find(item => item.id === chosen) ?? matches[0]

  if (!focused) return picker + empty('seed', t('Совпадений нет', 'No matches'), '', btn('t-clear', t('Сбросить фильтры', 'Clear filters'))) + basket
  const tiles = matches.map(item => `<button class="tr-item" data-act="t-stack" aria-pressed="${item.id === focused.id}" data-arg="${item.id}">
    <span class="tr-treasure">${plant(item.species, kind, 100, item.rarity)}<b>×${item.count}</b>${item.protected ? img('shield', 29) : ''}</span>
    <strong>${name(item.species)}</strong><small>${rarity(item.rarity)}</small>
  </button>`).join('')
  return `<div class="tr-desk tr-bag">
    <div class="tr-wares">${picker}<div class="tr-shelf">${tiles}</div></div>
    ${stackDetails(s, focused, kind, items.find(b => b.id === pinned), items.length)}
    ${basket}
  </div>`
}
function stackDetails(s: GameState, item: Stack, kind: 'seed' | 'fruit', other: Stack | undefined, length: number) {
  const n = number(item.count)
  const hold = reserved(s, item.id)
  const available = extractable(s, item.species)
  const conversion = Math.min(available, Math.floor(n / D.seeds.fruitPerExtraction))

  return `<article class="card tr-ticket">
    <div class="tr-line tr-sample">${plant(item.species, 'ripe', 96, item.rarity)}
      <div><h3>${name(item.species)} ×${item.count}</h3>${genome(item)}
      ${hold ? `<small>${t('В резерве', 'Reserved')} ×${hold}</small>` : ''}</div>
    </div>
    ${other && item.id !== other.id ? `<div class="tr-line tr-note">${plant(other.species, 'ripe', 60, other.rarity)}
      <div><b>${name(other.species)}</b><small>${genome(other)}</small></div></div>` : ''}
    ${kind === 'seed' ? btn('t-sow', img('trowel', 27) + t('Посадить', 'Plant'), item.id, 'primary') : ''}
    <div class="tr-actions">${btn('t-protect', img('shield', 23) + (item.protected ? t('Снять защиту', 'Unprotect') : t('Защитить', 'Protect')), item.id, item.protected ? 'primary' : '')}
      ${length > 1 ? btn('t-pin', other ? t('Убрать сравнение', 'Stop comparing') : t('Сравнить', 'Compare'), other ? 0 : item.id) : ''}</div>
    ${other?.id === item.id ? `<small>${t('Выберите другую партию для сравнения.', 'Choose another stack to compare.')}</small>` : ''}
    <div class="tr-rule"></div>
    ${quantity(item.count)}
    ${btn('t-sell', sell() + ' ' + coins(saleValue(s, item, n)), item.id + ',' + n, kind === 'fruit' ? 'primary' : '')}
    ${kind === 'fruit' ? `<div class="tr-extract">
      <small>${t('Из любых свободных партий вида', 'From any free stacks of this species')} · ${D.seeds.fruitPerExtraction} → 1</small>
      ${btn('t-extract', img('seed', 25) + t('Обычные семена', 'Common seeds') + ' ×' + (conversion || 1), item.species + ',' + (conversion || 1), '', !available)}
      ${available > 1 ? btn('t-extract', t('Извлечь все', 'Extract all') + ' ×' + available, item.species + ',' + available) : ''}
    </div>` : ''}
  </article>`
}

function collection(v: View) {
  const owned = decorations.filter(d => v.s.decor.includes(d.id))
  const action = btn('t-decor', t('Обустроить сад', 'Decorate garden'), '', 'primary')
  if (!owned.length) return empty('hammer', t('Украшения для сада', 'Garden decorations'),
    t('Выберите первое украшение для участка.', 'Pick a first decoration for your garden.'), action)
  return `<div class="tr-collection">
    <div class="tr-shelf">${owned.map(d => `<div class="tr-item"><span class="tr-treasure">${img(d.art, 104)}</span><strong>${d[v.lang]}</strong></div>`).join('')}</div>
    <div class="card tr-crate">${img('hammer', 42)}
      <b>${t('Украшения', 'Decorations')} · ${owned.length} / ${decorations.length}</b>${action}
    </div>
  </div>`
}

const greenhouse = (level: number) => level === 2 ? 'greenhouse' : 'greenhouse_' + Math.max(1, level)
const bedName = (index: number) => t('Грядка ', 'Bed ') + (index + 1)
const storageName = () => t('Хранилище', 'Storage')
const workName = () => t('Выращивание', 'Production')

function chamber(s: GameState) {
  const N = D.nursery, level = s.nursery
  const working = !level || nursery === 'work'
  const tabs = level ? tab(nursery, [['work', workName(), 'leaf'], ['live', storageName(), 'basket']]) : ''
  const f = total(s.bufferFruit), g = total(s.bufferSeeds)
  const next = level + 1
  const preview = !s.slots.length
  const bottom = `<div class="tr-strips">
    <div class="card tr-strip tr-tier">
      ${img(greenhouse(level), 72)}
      <div><b>${t('Уровень', 'Level')}${level ? ' ' + roman(level) : ''}</b>${stars(level)}</div>
      ${level ? improve(s, 'nursery') : img('lock', 30)}
    </div>
    <div class="card tr-strip">
      ${preview || !working
        ? `${img('basket', 52)}<div><b>${storageName()} · ${s.storage.length} / ${N.storagePlants[level || 1]}</b>
            <small>${level ? t('Живые растения', 'Living plants') : t('Откроется на уровне I', 'Unlocks at level I')}</small></div>`
        : `<div><b>${t('Запасы', 'Produce')}</b>
            <div class="tr-stock">${img('fruit', 26)}${f}/${N.fruitCapacity[level]} ${img('seed', 26)}${g}/${N.seedCapacity[level]}</div>
          </div>${btn('t-collect', t('Забрать', 'Collect'), '', 'primary', !(f + g))}`}
    </div>
    <div class="card tr-strip tr-hours">${img('time', 49)}
      <div><b>${t('Офлайн', 'Offline')} · ${time(N.offlineHours[Math.max(level, 2)] * 3600)}</b>
        <small>${preview ? t('С уровня II', 'From level II') : t('Грядки', 'Beds') + ' ×' + s.slots.length}</small></div>
    </div>
  </div>`
  return `<div class="tr-conservatory">
    ${working ? production(s, tabs) : `<div class="tr-library">${tabs}${storage(s)}</div>`}
    ${bottom}
    ${next <= 5 && level >= 2 ? `<div class="tr-ribbon tr-next">${img(greenhouse(next), 38)}
      ${t('Уровень', 'Level')} ${roman(next)} · ${t('Мест', 'Spaces')} ×${N.storagePlants[next]} · ${t('Грядки', 'Beds')} ×${N.productionBeds[next]} · ${time(N.offlineHours[next] * 3600)} ${t('офлайн', 'offline')}
    </div>` : ''}
  </div>`
}

function location(s: GameState, p: Plant) {
  const b = s.beds.find(b => b.plant?.id === p.id)
  return b ? regionName(b.region) + ' №' + (b.index + 1) : storageName() + ' №' + (s.storage.indexOf(p) + 1)
}
function resident(s: GameState, p: Plant) {
  const status = busy(s, p.id) ? t('В опыте', 'In a trial') : protectedPlant(s, p) ? t('Под защитой', 'Protected') :
    p.mature ? t('Взрослое', 'Adult') : Math.floor(100 * p.progress) + '%'
  return `<div class="tr-line">${plant(p.species, p.mature ? 'ripe' : 'young', 80, p.rarity)}
    <div><h3>${name(p.species)}</h3>${genome(p)}<small>${location(s, p)} · ${status}</small></div></div>`
}
function storage(s: GameState) {
  const garden = s.beds.flatMap(b => b.plant ?? [])
  const full = s.storage.length >= D.nursery.storagePlants[s.nursery]
  return `<div class="tr-ribbon">${img('leaf', 32)}${t('Здесь рост останавливается. Взрослые растения доступны для опытов.',
    'Growth pauses here. Adult plants can still take part in experiments.')}</div>
    ${s.storage.length ? `<div class="tr-pots">${s.storage.map(p => `<article class="card tr-letter">${resident(s, p)}
      <div class="tr-actions">${btn('t-place', t('На грядку', 'To garden'), p.id, 'primary')}
      ${btn('t-guard', p.protected ? t('Снять защиту', 'Unprotect') : t('Защитить', 'Protect'), p.id)}</div>
      ${P[p.species].lifecycle === 'single' && p.mature ? btn('t-preserve', t('Вернуть семя', 'Save as seed'), p.id, '', busy(s, p.id)) : ''}
    </article>`).join('')}</div>` : ''}
    ${garden.length ? `${heading(t('Из сада', 'From the garden'))}
      <div class="tr-pots">${garden.map(p => `<article class="card tr-letter">${resident(s, p)}
        ${btn('t-store', full ? t('Нет места', 'Storage full') : t('На хранение', 'Store plant'), p.id, '', full)}
      </article>`).join('')}</div>` : !s.storage.length ? empty('trowel',
        t('Пустые полки', 'Empty shelves'), t('Посадите растение в саду, затем перенесите его сюда.', 'Plant a crop in the garden, then move it here.'), home()) : ''}`
}

function unlock(s: GameState) {
  if (!s.nursery) return `<h3>${t('Спящая оранжерея', 'A sleeping greenhouse')}</h3>
    ${img(greenhouse(1), 146)}
    <div>${t('Восстановите лабораторию, и питомник откроется бесплатно.', 'Restore the laboratory to unlock the nursery for free.')}</div>
    <div class="tr-note">
      <div class="tr-line">${img('leaf', 28)}<b>I · ${t('Хранение растений', 'Living plant storage')}</b></div>
      <div class="tr-line">${img('time', 28)}<b>II · ${t('Выращивание офлайн', 'Offline growing')}</b></div>
    </div>
    ${btn('t-lab', t('К лаборатории', 'Laboratory'), '', 'primary')}`
  const hybrids = s.matured.filter(id => P[id].generation > 1).length
  const beds = s.beds.filter(b => b.region === 'twilight' && b.level).length
  return `<h3>${t('Выращивание · II', 'Production · II')}</h3>
    ${img(greenhouse(2), 122)}
    ${t('Улучшите питомник, чтобы получать плоды и семена, даже когда вас нет.', 'Upgrade the nursery to grow fruit and seeds while away.')}
    <div class="tr-note">
      <div class="tr-line"><span>${t('Выращено гибридов', 'Hybrids grown')}</span>${Math.min(2, hybrids)}/2</div>
      ${meter(hybrids / 2)}
      <div class="tr-line"><span>${t('Грядки Сумеречного сада', 'Twilight Garden beds')}</span>${Math.min(8, beds)}/8</div>
      ${meter(beds / 8)}
    </div>
    ${btn('t-tab', storageName(), 'live', 'primary')}`
}

function dome(s: GameState, index: number, active: boolean, draft?: Plant) {
  const b = s.slots[index], status = productionStatus(s, index)
  const reasons = {
    idle: t('Свободно', 'Empty'), empty: t('Семена!', 'Seeds!'),
    full: t('Сбор!', 'Full!'), protected: t('Защита', 'Guarded'),
    ready: t('Готово', 'Ready'), growing: time(productionRemaining(s, index))
  }
  // With no unlocked beds the illustrated samples carry a lock, never a fake timer.
  const species = !b ? ['strawberry', 'blueberry', 'moonflower'][index] : b.species ?? draft?.species
  const p = b?.plant ?? draft
  const label = !b ? img('lock', 22) + ' II' : !b.species && draft ? t('Выбор', 'Preview') : reasons[status]
  const picture = species ? plant(species, !b || !p || p.mature || draft || p.progress >= .7 ? 'ripe' :
    p.progress >= .32 ? 'adult' : 'young', 170, p?.rarity) : `<span class="tr-add">+</span>`
  const inside = `<span class="tr-glass">${picture}</span>
    <span class="tr-label">${label}</span>
    ${b?.plant ? meter(b.plant.progress) : ''}
    ${b?.species ? `<span class="tr-token">${img(b.mode, 34)}</span>` : ''}`
  if (!b) return `<div class="tr-jar">${inside}</div>`
  return `<button class="tr-jar" data-act="t-slot" data-arg="${index}" aria-pressed="${active}"
    aria-label="${bedName(index)} · ${species ? name(species) + ' · ' : ''}${reasons[status]}">${inside}</button>`
}

function production(s: GameState, tabs: string) {
  const n = s.slots.length
  const i = Math.max(0, Math.min(slot, n - 1))
  const candidates = [...s.storage, ...s.beds.flatMap(b => b.plant ?? [])]
  const usable = (p: Plant) => !busy(s, p.id) && !protectedPlant(s, p)
  const p = candidates.find(x => x.id === candidate) ?? candidates.find(usable) ?? candidates[0]
  const page = Math.floor(i / 3)
  const indices = n ? s.slots.map((_, j) => j).slice(page * 3, page * 3 + 3) : [0, 1, 2]
  const select = n ? `<div class="tr-control">
    ${btn('t-slide', '‹', (i + n - 1) % n, 'tr-arrow').replace('<button ', `<button aria-label="${t('Предыдущая грядка', 'Previous bed')}" `)}
    <h3>${bedName(i)} / ${n}</h3>
    ${btn('t-slide', '›', (i + 1) % n, 'tr-arrow').replace('<button ', `<button aria-label="${t('Следующая грядка', 'Next bed')}" `)}
  </div>` : ''
  const panel = !n ? unlock(s) : s.slots[i].species ? planted(s, i) : assign(s, i, p, candidates)
  return `<div class="tr-desk tr-studio">
    <div class="tr-workbench">
      ${tabs || heading(workName())}
      <div class="tr-domes">${indices.map(j => dome(s, j, j === i, j === i && !s.slots[i]?.species ? p : undefined)).join('')}</div>
    </div>
    <aside class="card tr-ticket tr-machine ${n ? '' : 'tr-locked'}">${select}${panel}</aside>
  </div>`
}

function supply(s: GameState, species: string) {
  return P[species].lifecycle === 'single'
    ? `<div class="tr-line">${img('seed', 28)}<span>${t('Семена для посева', 'Seeds for replanting')}</span>×${ordinaryStock(s, species)}</div>`
    : `<div class="tr-line">${img('leaf', 28)}<span>${t('Повторный урожай без семян', 'Regrows without seeds')}</span></div>`
}

function planted(s: GameState, i: number) {
  const b = s.slots[i], species = b.species!
  const reasons = {
    idle: '', empty: t('Кончились обычные семена', 'Out of common seeds'),
    full: t('Заберите продукцию', 'Collect produce'), protected: t('Под защитой', 'Protected'),
    ready: t('Готово', 'Ready'), growing: t('Следующий сбор через ', 'Next harvest in ') + time(productionRemaining(s, i))
  }
  return `<div class="tr-line tr-sample">${plant(species, b.mode, 69, b.plant?.rarity)}
    <div><b>${name(species)}</b><small>${b.mode === 'seed' ? seeds() : fruit()}</small></div></div>
    <div class="tr-note">
      <b>${reasons[productionStatus(s, i)]}</b>
      ${b.plant ? meter(b.plant.progress) : ''}
      ${supply(s, species)}
      ${b.remainder ? `<small>${t('Остаток плодов', 'Fruit left over')} ×${b.remainder}</small>` : ''}
    </div>
    ${b.plant ? `<small>${genome(b.plant)}</small>` : ''}
    ${btn('t-withdraw', t('Освободить грядку', 'Clear bed'), i)}`
}

function assign(s: GameState, i: number, p: Plant | undefined, candidates: Plant[]) {
  if (!p) return `${img('trowel', 69)}<b>${t('Нет живых растений', 'No live plants')}</b>
    <span>${t('Сначала посадите растение на грядку в саду.', 'Plant a crop in your garden first.')}</span>${home()}`
  const pick = candidates.map(x => option(name(x.species) + ' · ' + location(s, x), String(x.id), x.id === p.id)).join('')
  const reason = busy(s, p.id) ? t('В опыте', 'In a trial') : protectedPlant(s, p) ? t('Под защитой', 'Protected') : ''
  return `<label class="tr-line tr-choice">${plant(p.species, 'ripe', 53, p.rarity)}
    <span>${name(p.species)}</span>
    <select aria-label="${t('Выбор растения', 'Choose plant')}" data-trade="t-candidate">${pick}</select>
  </label><small>${location(s, p)} · ${genome(p)}</small>
    <div class="tr-rule"></div>
    <b>${t('Режим производства', 'Production mode')}</b>
    <div class="tr-actions" role="group" aria-label="${t('Режим производства', 'Production mode')}">
      ${choice('t-mode', img('fruit', 27) + fruit(), 'fruit', mode === 'fruit')}
      ${choice('t-mode', img('seed', 27) + seeds(), 'seed', mode === 'seed')}
    </div>
    <div class="tr-note">
      <div class="tr-line">${img('time', 28)}<span>${t('До сбора', 'Until harvest')}</span>${time((1 - p.progress) * productionCycle(s, p))}</div>
      ${supply(s, p.species)}
      ${mode === 'seed' ? `<div class="tr-line">${img('fruit', 27)} ×${D.seeds.fruitPerExtraction} → ${img('seed', 25)} ×1</div>` : ''}
    </div>
    ${btn('t-produce', reason || t('Запустить', 'Start'), [i, p.id, mode].join(), 'primary', !!reason)}`
}

function guardian(s: GameState) {
  const lvl = s.helper, h = D.helper
  if (!lvl) return `<div class="tr-helper tr-invite"><div class="card tr-ticket">
    ${img('heart', 54)}
    <h3>${t('Привет, я Листик!', 'Hi, I’m Leafy!')}</h3>
    <p>${t('Выполните первый заказ на рынке, и я помогу собирать урожай.', 'Fill your first order at the market and I’ll help with the harvest.')}</p>
    ${btn('t-market', img('mail', 33) + orders(), 'orders', 'primary')}
  </div></div>`
  const status: Record<string, string> = {
    working: t('Работаю в саду', 'Tending the garden'), protected: t('Бережно обхожу защищённые растения', 'Skipping protected plants'),
    full: t('Освободите место в корзине', 'Make space in the basket'), seeds: t('Мне нужны обычные семена', 'I need common seeds')
  }
  const opts = [
    ['harvest', 1, t('Собирать урожай', 'Harvest crops')],
    ['replant', h.replantMinLevel, t('Повторный посев', 'Replant from the bag')],
    ['extract', h.extractMinLevel, t('Извлекать семена', 'Extract missing seeds')],
    ['sell', h.sellMinLevel, t('Продавать излишки', 'Sell surplus')]
  ] as const
  const territory = lvl >= h.allRegionMinLevel ? t('Все территории', 'All regions') :
    [regionName(s.region), lvl >= h.multiRegionMinLevel && s.helperOptions.second !== s.region && regionName(s.helperOptions.second)].filter(Boolean).join(' · ')

  const left = s.helperAt - s.active
  const visit = helperInterval(s)
  return `<div class="tr-helper">
    <div class="card tr-visit">
      <div class="tr-line">${img('time', 48)}
        <div><b>${status[s.helperStatus] ?? t('Жду урожай', 'Waiting for crops')}</b>
          <small>${territory} · ${t('Грядки', 'Beds')} ×${h.bedsPerTick[lvl]} · ${time(visit)}</small>
        </div>
      </div>
      ${meter(1 - left / visit)}
      <small>${t('Следующий обход через ', 'Next round in ')}${time(left)}</small>
    </div>
    <div class="card tr-ticket tr-tasks">
      <div class="tr-line">
        <h3>${t('Листик', 'Leafy')} ${roman(lvl)}</h3>${stars(lvl)}
      </div>
      ${improve(s, 'helper')}
      <div class="tr-rule"></div>
      ${opts.map(([id, min, label], i) => {
        const on = s.helperOptions[id]
        return `<button class="tr-toggle" data-act="t-toggle" data-arg="${id}" aria-pressed="${on}" ${lvl < min ? 'disabled' : ''}>
          ${img(['basket', 'trowel', 'seed', 'coin'][i], 35)}
          <span>${label}</span>
          <b>${lvl < min ? img('lock', 22) + ' ' + roman(min) : on ? t('Вкл.', 'On') : t('Выкл.', 'Off')}</b>
        </button>`
      }).join('')}
      <div class="tr-note">
        <div class="tr-line"><div><b>${t('Резерв для заказа', 'Order reserve')}</b>
          <small>${s.reserved ? t('Плоды отложены', 'Fruit set aside') : t('Выберите письмо', 'Pick a letter')}</small></div>
          ${s.reserved ? btn('t-reserve', t('Снять резерв', 'Unreserve'), s.reserved) : btn('t-market', orders(), 'orders')}</div>
      </div>
      ${lvl === h.multiRegionMinLevel ? `<label class="tr-line"><span>${t('Второй участок', 'Second region')}</span><select data-trade="t-second">${s.regions.map(r => option(regionName(r), r, r === s.helperOptions.second)).join('')}</select></label>`
        : `<small>${t('Второй участок', 'Second region')} · ${roman(h.multiRegionMinLevel)} · ${t('Весь сад', 'All regions')} · ${roman(h.allRegionMinLevel)}</small>`}
      <small>${t('Пока вас нет, я отдыхаю. Семена за монеты не покупаю.', 'I rest while you are away. I never spend your coins.')}</small>
      ${btn('t-nursery', img(greenhouse(s.nursery), 31) + t('Питомник', 'Nursery'))}
    </div>
  </div>`
}

export function trade(v: View, arg?: string): string {
  const s = v.s
  let body: string
  if (previous !== v.page) resetSelection()
  previous = v.page
  if (arg) switchTab(v, arg)
  if (v.page === 'bag' && arg === 'seed') {
    chosen = s.seeds.find(item => P[item.species].generation > 1 && !s.matured.includes(item.species) &&
      !s.beds.some(b => b.plant?.species === item.species))?.id ?? 0
  }
  if (v.page === 'helper') body = guardian(s)
  else if (v.page === 'nursery') body = chamber(s)
  else if (v.page === 'bag') {
    body = tab(bag, [['seed', seeds(), 'seed'], ['fruit', fruit(), 'fruit'], ['decor', t('Декор', 'Decor'), 'hammer']]) +
      (bag === 'decor' ? collection(v) : inventory(v, bag === 'fruit'))
  } else {
    body = `<div class="tr-head">${tab(market, [['buy', buy(), 'shop'], ['sell', sell(), 'basket'], ['orders', orders(), 'mail']])}
      ${surplus(s)}</div>` + (market === 'orders' ? letters(s) : market === 'sell' ? inventory(v, true) : shop(v))
  }
  return `<div class="wg-trade">${body}</div>`
}

function resetSelection() {
  amount = 1
  chosen = pinned = 0
  search = rank = ''
}
export function resetTrade() {
  market = 'buy'
  bag = 'seed'
  nursery = 'work'
  candidate = 0
  mode = 'fruit'
  selected = 'sunflower'
  slot = 0
  previous = undefined
  resetSelection()
}
function switchTab(v: View, id: string) {
  resetSelection()
  if (v.page === 'market') market = id
  if (v.page === 'bag') bag = id
  if (v.page === 'nursery') nursery = id
}
export function tradeAction(v: View, act: string, arg = ''): boolean {
  const s = v.s
  const kind = v.page === 'bag' && bag === 'seed' ? 'seed' : 'fruit'
  const [a, b, c] = arg.split(',')
  const id = Number(a)
  const item = (kind === 'seed' ? s.seeds : s.fruit).find(x => x.id === id)
  switch (act) {
    case 't-tab': switchTab(v, arg); break
    case 't-n': amount = Number.isSafeInteger(id) && id > 0 ? id : 1; break
    case 't-search': search = arg.trim().slice(0, 48); amount = 1; break
    case 't-rank': rank = arg; amount = 1; break
    case 't-clear': resetSelection(); break
    case 't-select': selected = arg; amount = 1; break
    case 't-stack': chosen = id; amount = 1; break
    case 't-pin': pinned = id; break
    case 't-market': v.go('market', arg); break
    case 't-nursery': v.go('nursery'); break
    case 't-lab': v.go('lab'); break
    case 't-decor': v.go('decor'); break
    case 't-home': v.go('garden'); break
    case 't-up':
      if (arg === 'basket' || arg === 'helper' || arg === 'nursery')
        v.run({ type: 'upgrade', building: arg }, t('Уровень повышен!', 'Upgraded!'))
      break
    case 't-buy': {
      const count = number(Math.floor(s.coins / buyPrice(s, arg)))
      if (v.run({ type: 'buy', species: arg, count }, name(arg) + ' ×' + count + t(' в сумке', ' in your bag'))) amount = 1
      break
    }
    case 't-quick': v.run({ type: 'sellAll' }, '+' + quickSale(s) + t(' монет', ' coins')); break
    case 't-rescue': v.run({ type: 'rescue' }, t('Редис в сумке', 'Radish seed in your bag')); break
    case 't-protect': v.run({ type: 'protect', kind, id }); break
    case 't-guard': v.run({ type: 'protect', kind: 'plant', id }); break
    case 't-sow': if (item) v.sow(profile(item)); break
    case 't-sell': {
      if (!item) break
      const count = Number(b)
      const sale = (confirm: boolean) => {
        if (v.run({ type: 'sell', kind, id, count, confirm }, '+' + saleValue(s, item, count) + t(' монет', ' coins'))) amount = 1
      }
      if (saleNeedsConfirmation(s, kind, item, count)) {
        const why = item.protected ? t('Партия защищена.', 'This stack is protected.') :
          reserved(s, id) > 0 ? t('Эти плоды отложены для заказа.', 'This fruit is reserved for an order.') :
          t('Можно потерять последний источник этого растения.', 'You may lose the last source of this plant.')
        v.confirm(why + ' ' + sell() + ' ' + name(item.species) + ' ×' + count + '?', () => sale(true))
      } else sale(false)
      break
    }
    case 't-extract':
      if (v.run({ type: 'extract', species: a, count: Number(b) }, seeds() + ' ×' + b)) amount = 1
      break
    case 't-order': v.run({ type: 'order', id }, s.helper ? t('Заказ доставлен!', 'Delivered!') : t('Теперь Листик помогает в саду!', 'Leafy is now helping in your garden!')); break
    case 't-reserve': v.run({ type: 'reserve', id }); break
    case 't-reject': v.confirm(t('Отклонить заказ? Новое письмо через ', 'Decline this order? Next letter in ') + time(D.orders.refreshSec) + '.', () => v.run({ type: 'reject', id })); break
    case 't-second': v.run({ type: 'secondRegion', region: arg }); break
    case 't-toggle':
      if (arg === 'harvest' || arg === 'replant' || arg === 'sell' || arg === 'extract')
        v.run({ type: 'helperOption', option: arg, enabled: !s.helperOptions[arg] })
      break
    case 't-store': v.confirm(t('Перенести растение в хранилище? Рост остановится.', 'Store this plant? Growth will pause.'), () => v.run({ type: 'store', id })); break
    case 't-place': v.place(id); break
    case 't-preserve': v.confirm(t('Заменить растение его точным семенем без сбора плодов?', 'Turn this plant into an identical seed instead of harvesting fruit?'), () => v.run({ type: 'preserve', id })); break
    case 't-slide':
    case 't-slot': if (s.slots[id]) slot = id; break
    case 't-mode': if (arg === 'fruit' || arg === 'seed') mode = arg; break
    case 't-candidate': candidate = id; break
    case 't-produce':
      if (c === 'fruit' || c === 'seed') {
        const question = t('Перенести растение на грядку питомника? Одноразовые культуры будут расходовать обычные семена.',
          'Move this plant into production? Single-harvest crops use common seeds to replant.')
        v.confirm(question, () => {
          if (v.run({ type: 'produce', slot: id, id: Number(b), mode: c })) {
            const free = s.slots.findIndex((x, i) => i !== id && !x.species)
            if (free >= 0) slot = free
          }
        })
      }
      break
    case 't-collect': v.run({ type: 'collect' }, t('Продукция в сумке', 'Produce collected')); break
    case 't-withdraw': if (v.run({ type: 'withdraw', slot: id })) slot = id; break
    default: return false
  }
  return true
}
