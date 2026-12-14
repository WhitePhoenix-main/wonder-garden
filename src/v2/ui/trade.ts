import { decorations, progress, upgrade } from '../application'
import { D, P, busy, common, type GameState, type Plant, type Stack } from '../domain/model'
import { buyPrice, capacity, extractable, ordinaryStock, profile, protectedPlant, quickSale,
  saleNeedsConfirmation, saleValue, seedCount, total, used } from '../domain/economy'
import { canRescue } from '../domain/garden'
import { helperInterval, orderProgress, orderReady, reserved } from '../domain/orders'
import { productionRemaining, productionStatus } from '../domain/nursery'
import { art, btn, esc, genome, img, name, plant, price, rarity, regionName, roman, t, time, trait, type View } from './kit'
import './trade.css'

// No mutable references to plants or stacks survive a command. Keep only
// navigation and stable selection IDs here, including during automatic sales.
let market = 'buy', bag = 'seed', nursery = 'live', selected = 'sunflower'
let amount = 1, chosen = 0, pinned = 0, slot = 0, search = '', rank = ''
let previous: View['page'] | undefined
const seeds = () => t('Семена', 'Seeds')
const fruit = () => t('Урожай', 'Harvest')
const buy = () => t('Купить', 'Buy')
const sell = () => t('Продать', 'Sell')
const orders = () => t('Заказы', 'Orders')
const home = () => btn('t-home', t('В сад', 'Garden'))
const coins = (n: number) => `<span class="wg-coin">${price(n)}</span>`
const tab = (current: string, values: [string, string][]) =>
  `<div class="tabs wg-tabs">${values.map(([id, label]) => btn('t-tab', label, id, id === current ? 'primary' : '')).join('')}</div>`
const artCell = (i: number, who = false) => {
  const cols = who ? 3 : 4
  return `<span aria-hidden="true" class="${who ? 'wg-buyer' : 'wg-wares'}" style="background-image:url(${art(who ? 'buyers20' : 'wares20')});background-position:${100 * (i % cols) / (cols - 1)}% ${i >= cols ? 100 : 0}%"></span>`
}
const empty = (icon: string, title: string, hint: string, action: string) =>
  `<div class="card wg-empty">${img(icon, 110)}<h3>${title}</h3><span>${hint}</span>${action}</div>`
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
  return `<div class="wg-step">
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
    : `${t('Улучшить до', 'Upgrade to')} ${roman(n)}`
  return btn('t-up', label + ' ' + coins(cost), building, '', !!issue)
}
function surplus(s: GameState) {
  const value = quickSale(s)
  return value ? btn('t-quick', t('Продать излишки', 'Sell surplus') + ' ' + coins(value), '', 'primary') : ''
}

function shop(v: View) {
  const s = v.s
  const products = D.plants.filter(p => Number.isFinite(buyPrice(s, p.id)))
  if (!products.some(p => p.id === selected)) selected = products[0].id
  const p = P[selected], unit = buyPrice(s, p.id)
  const max = Math.floor(s.coins / unit), n = number(max)
  const ad = progress.ad
  return `<div class="wg-booth"><div class="wg-counter">
    <div><small>${t('Семена', 'Seeds')} · ${trait(p.family)}</small>
      <h3>${name(p.id)}</h3>
      <span>${img('time', 21)} ${time(p.firstGrowthSec)} · ${img('fruit', 23)} ×${p.fruitCount}</span>
      <div>${p.regrowthSec ? t('Снова через ', 'Regrows in ') + time(p.regrowthSec) : t('Один урожай', 'Single harvest')}</div>
    </div>${plant(p.id, 'ripe', 126)}
  </div>
  <div class="wg-line wg-purchase">${quantity(Math.max(1, max))}
    ${btn('t-buy', buy() + ' ' + coins(unit * n), p.id, 'primary', !max)}
    ${max ? '' : `<span>${t('Не хватает монет', 'Not enough coins')}</span>`}
  </div></div>
  <div class="wg-shelf">${products.map(x => `<button type="button" class="wg-cubby" aria-pressed="${x.id === p.id}" data-act="t-select" data-arg="${x.id}">
    <span>${plant(x.id, 'seed', 78)}<b>×${seedCount(s, common(x.id))}</b></span>
    <strong>${name(x.id)} ${coins(buyPrice(s, x.id))}</strong>
  </button>`).join('')}</div>
  ${canRescue(s) ? btn('t-rescue', t('Получить семя редиса', 'Claim a radish seed'), '', 'primary') : ''}
  ${v.reward && s.ads < ad.limit && s.adAt <= s.active ? `<div class="card wg-line">${artCell(7)}
    <b>${name(ad.species)} · ${seeds()} ×${ad.count}</b>
    ${btn('reward', t('Смотреть рекламу', 'Watch an ad'))} ${home()}</div>` : ''}`
}

function letters(s: GameState) {
  const clients = t('Пекарь Орешек|Купец Рыжик|Флористка Лилия|Сова Ива|Садовник Тим',
    'Hazel the baker|Rowan the trader|Lily the florist|Willow the owl|Tim the gardener').split('|')
  const requests = t('Испеку пирог к ужину.|Завтра ярмарка!|Собираю букет для друга.|Готовлю лунный эликсир.|Обустраиваю новый сад.',
    'I’ll bake a pie for dinner.|Tomorrow is market day!|A bouquet for a friend.|For my moonlight elixir.|I’m starting a new garden.').split('|')
  return `<div class="card wg-line">${artCell(1)}
    <span>${!s.helper ? t('Выполните первый заказ, и Листик начнёт помогать.', 'Fill your first order to recruit Leafy.') :
      t('Для одного заказа можно отложить плоды. Листик их не продаст.', 'Set fruit aside for one order. Leafy will keep it safe.')}</span>
  </div><div class="wg-letters">${s.orders.map((o, i) => {
    if (!o.lines.length) return `<div class="card wg-line">${artCell(1)} ${t('Новое письмо через ', 'Next letter in ')}${time(o.refreshAt - s.active)}</div>`
    const held = s.reserved === o.id
    const counts = orderProgress(s, o)
    return `<article class="card wg-letter ${held ? 'wg-selected' : ''}">
      <div class="wg-line">${artCell(i, true)}
        <div><h3>${clients[i]}</h3>${requests[i]}</div></div>
      ${o.lines.map((l, j) => `<div class="wg-line wg-need">${plant(l.species, 'fruit', 46, l.rarity)}
        <span>${name(l.species)}<small>${[l.rarity !== undefined && rarity(l.rarity), l.trait && trait(l.trait)].filter(Boolean).join(' · ')}</small></span>
        <b>${counts[j]} / ${l.count}</b></div>`).join('')}
      ${btn('t-order', t('Отдать', 'Deliver') + ' ' + coins(o.reward), o.id, 'primary', !orderReady(s, o))}
      <div class="wg-actions">
        ${btn('t-reserve', held ? t('Снять резерв', 'Unreserve') : t('Отложить', 'Reserve'), o.id, held ? 'primary' : '')}
        ${btn('t-reject', t('Отказаться', 'Decline'), o.id)}
      </div>
    </article>`
  }).join('')}</div>`
}

function inventory(v: View, isFruit: boolean) {
  const s = v.s, kind = isFruit ? 'fruit' : 'seed', items = isFruit ? s.fruit : s.seeds
  const basket = `<div class="card wg-line ${isFruit ? '' : 'wg-seed-capacity'}">${img('basket', 44)}<b>${fruit()} · ${used(s)} / ${capacity(s)}</b>
    ${improve(s, 'basket')}${v.page === 'bag' && isFruit ? surplus(s) : ''}</div>`
  if (!items.length) return basket + (isFruit
    ? empty('basket', t('Корзина пуста', 'Your basket is empty'), t('Соберите спелые растения в саду.', 'Pick ripe crops in your garden.'), home())
    : empty('seed', t('Семян пока нет', 'Out of seeds'), t('Купите семена или получите их из плодов.', 'Buy seeds or extract them from fruit.'), btn('t-market', buy(), 'buy')))
  const matches = items.filter(item => (!rank || item.rarity === Number(rank)) &&
    (name(item.species) + ' ' + genome(item)).toLowerCase().includes(search.toLowerCase()))
  const picker = `<div class="wg-filters">
    <input type="search" aria-label="${t('Поиск', 'Search')}" placeholder="${t('Вид или признак', 'Species or trait')}" maxlength="48" data-trade="t-search" value="${esc(search)}">
    <select aria-label="${t('Редкость', 'Rarity')}" data-trade="t-rank">${option(t('Все редкости', 'All rarities'), '', !rank)}
      ${D.genetics.rarities.map((_, i) => option(rarity(i), String(i), rank === String(i))).join('')}</select>
  </div>`
  const focused = matches.find(item => item.id === chosen) ?? matches[0]
  if (!focused) return basket + picker + empty('seed', t('Совпадений нет', 'No matches'), '', btn('t-clear', t('Сбросить фильтры', 'Clear filters')))
  const tiles = matches.map(item => `<button type="button" class="wg-cubby" data-act="t-stack" aria-pressed="${item.id === focused.id}" data-arg="${item.id}">
    <span>${plant(item.species, kind, 78, item.rarity)}<b>×${item.count}</b>${item.protected ? img('shield', 25) : ''}</span>
    <strong>${name(item.species)}<small>${rarity(item.rarity)}</small></strong>
  </button>`).join('')
  return basket + picker + `<div class="wg-desk"><div class="wg-shelf">${tiles}</div>
    ${stackDetails(s, focused, kind, items.find(b => b.id === pinned), items.length)}</div>`
}

function stackDetails(s: GameState, item: Stack, kind: 'seed' | 'fruit', other: Stack | undefined, length: number) {
  const n = number(item.count)
  const hold = reserved(s, item.id)
  const available = extractable(s, item.species)
  const conversion = Math.min(available, Math.floor(n / D.seeds.fruitPerExtraction))
  return `<article class="card wg-ticket">
    <div class="wg-line">${plant(item.species, 'ripe', 88, item.rarity)}
      <div><h3>${name(item.species)} ×${item.count}</h3>${genome(item)}
      ${hold ? `<small>${t('В резерве', 'Reserved')} ×${hold}</small>` : ''}</div></div>
    ${other && item.id !== other.id ? `<div class="wg-line wg-need">${plant(other.species, 'ripe', 52, other.rarity)}
      <div><b>${name(other.species)}</b><small>${genome(other)}</small></div></div>` : ''}
    ${kind === 'seed' ? btn('t-sow', t('Посадить', 'Plant'), item.id, 'primary') : ''}
    <div class="wg-actions">${btn('t-protect', item.protected ? t('Снять защиту', 'Unprotect') : t('Защитить', 'Protect'), item.id, item.protected ? 'primary' : '')}
      ${length > 1 ? btn('t-pin', other ? t('Убрать сравнение', 'Stop comparing') : t('Сравнить', 'Compare'), other ? 0 : item.id) : ''}</div>
    ${other?.id === item.id ? `<small>${t('Выберите другую партию для сравнения.', 'Choose another stack to compare.')}</small>` : ''}
    ${quantity(item.count)}
    ${btn('t-sell', sell() + ' ' + coins(saleValue(s, item, n)), item.id + ',' + n, kind === 'fruit' ? 'primary' : '')}
    ${kind === 'fruit' ? `<div class="wg-extract"><small>${t('Из любых свободных партий вида', 'From any free stacks of this species')} · ${D.seeds.fruitPerExtraction} → 1</small>
      ${btn('t-extract', t('Обычные семена', 'Common seeds') + ' ×' + (conversion || 1), item.species + ',' + (conversion || 1), '', !available)}
      ${available > 1 ? btn('t-extract', t('Извлечь все', 'Extract all') + ' ×' + available, item.species + ',' + available) : ''}
    </div>` : ''}
  </article>`
}

function collection(v: View) {
  const owned = decorations.filter(d => v.s.decor.includes(d.id))
  return `<div class="card wg-line">${img('hammer', 42)}
    <b>${t('Украшения', 'Decorations')} · ${owned.length} / ${decorations.length}</b>${btn('t-decor', t('Обустроить сад', 'Decorate garden'), '', 'primary')}</div>
    <div class="wg-shelf">${owned.map(d => `<div class="wg-cubby"><span>${img(d.art, 79)}</span><strong>${d[v.lang]}</strong></div>`).join('')}</div>`
}

function chamber(s: GameState) {
  const N = D.nursery, level = s.nursery
  if (!level) return empty('greenhouse', t('Спящая оранжерея', 'A sleeping greenhouse'),
    t('Восстановите лабораторию. В подарок откроется хранилище живых растений.', 'Restore the laboratory to unlock live plant storage for free.'),
    btn('t-lab', t('К лаборатории', 'Laboratory'), '', 'primary'))
  const n = level + 1
  const head = `<div class="card wg-line">${img('greenhouse', 72)}
    <div><h3>${t('Питомник', 'Nursery')} ${roman(level)}</h3>
      ${t('Хранение', 'Storage')} · ${s.storage.length} / ${N.storagePlants[level]} · ${t('Грядки', 'Beds')} ×${N.productionBeds[level]}
      ${n <= 5 ? `<small>${roman(n)} · ${t('Мест', 'Spaces')} ×${N.storagePlants[n]} · ${t('Грядки', 'Beds')} ×${N.productionBeds[n]} · ${time(N.offlineHours[n] * 3600)} ${t('офлайн', 'offline')}</small>` : ''}
      ${upgrade(s, 'nursery').issue === 'nursery2' ? `<small>${t('Вырастите 2 гибрида и откройте 8 грядок Сумеречного сада.', 'Grow 2 hybrids and open 8 Twilight Garden beds.')}</small>` : ''}
    </div>${improve(s, 'nursery')}</div>`
  return head + tab(nursery, [['live', t('Хранилище', 'Storage')], ['work', t('Выращивание', 'Production')]]) +
    (nursery === 'live' ? storage(s) : production(s))
}
function resident(s: GameState, p: Plant) {
  const b = s.beds.find(b => b.plant?.id === p.id)
  const location = b ? regionName(b.region) + ' №' + (b.index + 1) : t('Хранилище', 'Storage')
  const status = busy(s, p.id) ? t('В опыте', 'In a trial') : protectedPlant(s, p) ? t('Под защитой', 'Protected') :
    p.mature ? t('Взрослое', 'Adult') : Math.floor(100 * p.progress) + '%'
  return `<div class="wg-line">${plant(p.species, p.mature ? 'ripe' : 'young', 69, p.rarity)}
    <div><h3>${name(p.species)}</h3>${genome(p)}<small>${location} · ${status}</small></div></div>`
}
function storage(s: GameState) {
  const garden = s.beds.flatMap(b => b.plant ?? [])
  const full = s.storage.length >= D.nursery.storagePlants[s.nursery]
  return `<div class="card">${t('Здесь рост останавливается. Взрослые растения можно использовать в лаборатории.',
    'Growth pauses here. Adult plants can still take part in experiments.')}</div>
    <div class="wg-pots">${s.storage.map(p => `<div class="card wg-letter">${resident(s, p)}
      <div class="wg-actions">${btn('t-place', t('На грядку', 'To garden'), p.id, 'primary')}
      ${btn('t-guard', p.protected ? t('Снять защиту', 'Unprotect') : t('Защитить', 'Protect'), p.id)}</div>
      ${P[p.species].lifecycle === 'single' && p.mature ? btn('t-preserve', t('Вернуть семя', 'Save as seed'), p.id, '', busy(s, p.id)) : ''}
    </div>`).join('')}</div>
    ${garden.length ? `<h3 class="wg-heading">${t('Перенести из сада', 'Move from the garden')}</h3>
      <div class="wg-pots">${garden.map(p => `<div class="card wg-letter">${resident(s, p)}
        ${btn('t-store', full ? t('Нет места', 'Storage full') : t('На хранение', 'Store plant'), p.id, '', full)}
      </div>`).join('')}</div>` : !s.storage.length ? home() : ''}`
}
function production(s: GameState) {
  const N = D.nursery, level = s.nursery
  if (!s.slots.length) return empty('greenhouse', t('Выращивание откроется на уровне II', 'Unlock production at level II'),
    t('Растения будут давать плоды или семена, даже когда вас нет.', 'Grow fruit or seeds even when you are away.'), home())
  const f = total(s.bufferFruit), g = total(s.bufferSeeds)
  const i = Math.min(slot, s.slots.length - 1)
  const candidates = [...s.storage, ...s.beds.flatMap(b => b.plant ?? [])]
  const reasons = {
    idle: t('Свободно', 'Empty'), empty: t('Нет обычных семян', 'Out of common seeds'),
    full: t('Заберите продукцию', 'Collect produce'), protected: t('Под защитой', 'Protected'),
    ready: t('Готово', 'Ready'), growing: t('Рост', 'Growing')
  }
  return `<div class="card wg-line">
    <div>${img('fruit', 29)} ${f} / ${N.fruitCapacity[level]} · ${img('seed', 29)} ${g} / ${N.seedCapacity[level]}
      <small>${t('До ', 'Up to ')}${time(N.offlineHours[level] * 3600)} ${t('офлайн', 'offline')} · ${t('Скорость', 'Speed')} 1/${N.cycleMultiplier}</small></div>
      ${btn('t-collect', t('Забрать', 'Collect'), '', 'primary', !(f + g))}</div>
    <div class="wg-pots">${s.slots.map((b, j) => {
      const status = productionStatus(s, j)
      return `<div class="card wg-letter ${i === j ? 'wg-selected' : ''}">
        <h3>${t('Грядка', 'Bed')} ${j + 1} · ${reasons[status]}</h3>
        ${b.species ? `<div class="wg-line">${plant(b.species, b.mode, 54)}
          <div><b>${name(b.species)}</b> · ${b.mode === 'seed' ? seeds() : fruit()}
          ${status === 'growing' ? `<small>${time(productionRemaining(s, j))}</small>` : ''}
          ${P[b.species].lifecycle === 'single' ? `<small>${t('Запас семян', 'Seed supply')} ×${ordinaryStock(s, b.species)}</small>` : ''}
          ${b.remainder ? `<small>${t('Остаток плодов', 'Fruit left over')} ×${b.remainder}</small>` : ''}</div>
        </div>${btn('t-withdraw', t('Освободить', 'Clear bed'), j) }` :
        i === j ? t('Выберите растение ниже', 'Select a plant below') : btn('t-slot', t('Назначить', 'Assign'), j)}
      </div>`
    }).join('')}</div>
    ${s.slots[i].species ? '' : `<div class="card"><h3>${t('Растение для грядки', 'Plant for bed')} ${i + 1}</h3>
      ${t('Одноразовые культуры расходуют семена из сумки. Плодов на одно обычное семя', 'Single-harvest crops use seeds from your bag. Fruit per common seed')} · ${D.seeds.fruitPerExtraction}.</div>
      <div class="wg-pots">${candidates.map(p => {
        const locked = protectedPlant(s, p) || busy(s, p.id)
        return `<div class="card wg-letter">${resident(s, p)}
          <div class="wg-actions">${btn('t-produce', fruit(), [i, p.id, 'fruit'].join(), '', locked)}
          ${btn('t-produce', seeds(), [i, p.id, 'seed'].join(), '', locked)}</div></div>`
      }).join('') || home()}</div>`}`
}

function guardian(s: GameState) {
  const lvl = s.helper, h = D.helper
  if (!lvl) return empty('bear', t('Привет, я Листик!', 'Hi, I’m Leafy!'),
    t('Выполните первый заказ на рынке, и я помогу собирать урожай.', 'Fill your first order at the market and I’ll help with the harvest.'),
    btn('t-market', orders(), 'orders', 'primary'))
  const status: Record<string, string> = {
    working: t('Работаю в саду', 'Tending the garden'), protected: t('Бережно обхожу защищённые растения', 'Skipping protected plants'),
    full: t('Освободите место в корзине', 'Make space in the basket'), seeds: t('Мне нужны обычные семена', 'I need common seeds')
  }
  const opts = [
    ['harvest', 1, t('Собирать урожай', 'Harvest crops')],
    ['replant', h.replantMinLevel, t('Повторять посев из сумки', 'Replant from the bag')],
    ['extract', h.extractMinLevel, t('Извлекать семена для посева', 'Extract missing seeds')],
    ['sell', h.sellMinLevel, t('Продавать излишки', 'Sell surplus')]
  ] as const
  const territory = lvl >= h.allRegionMinLevel ? t('Все территории', 'All regions') :
    [regionName(s.region), lvl >= h.multiRegionMinLevel && s.helperOptions.second !== s.region && regionName(s.helperOptions.second)].filter(Boolean).join(' · ')
  return `<div class="card wg-line wg-guardian">${img('cheer', 116)}
    <div><h3>${t('Листик', 'Leafy')} ${roman(lvl)} · ${status[s.helperStatus] ?? t('Жду урожай', 'Waiting for crops')}</h3>
      ${territory}<small>${t('Грядок за обход', 'Beds per round')} · ${h.bedsPerTick[lvl]} · ${time(helperInterval(s))}</small>
      <small>${t('Следующий обход через ', 'Next round in ')}${time(s.helperAt - s.active)}</small>
    </div>${improve(s, 'helper')}</div>
    <div class="wg-pots">${opts.map(([id, min, label]) => {
      const on = s.helperOptions[id]
      return `<div class="card wg-line"><b>${label}</b>
        ${btn('t-toggle', lvl < min ? img('lock', 22) + ' ' + roman(min) : on ? t('Вкл.', 'On') : t('Выкл.', 'Off'), id, on ? 'primary' : '', lvl < min)}</div>`
    }).join('')}</div>
    <div class="card wg-line"><div><b>${t('Резерв для заказа', 'Order reserve')}</b>
      <small>${s.reserved ? t('Сохраняю нужные плоды', 'Keeping your requested fruit') : t('Выберите письмо на рынке', 'Choose a letter at the market')}</small></div>
      ${s.reserved ? btn('t-reserve', t('Снять резерв', 'Unreserve'), s.reserved) : btn('t-market', orders(), 'orders')}</div>
    <div class="card wg-line"><div>${t('Второй участок', 'Second region')} · ${roman(h.multiRegionMinLevel)} · ${t('Весь сад', 'All regions')} · ${roman(h.allRegionMinLevel)}
      <small>${t('Пока вас нет, я отдыхаю. Семена за монеты не покупаю.', 'I rest while you are away. I never spend your coins.')}</small></div>
      ${lvl === h.multiRegionMinLevel ? `<select data-trade="t-second" aria-label="${t('Вторая территория', 'Second region')}">${s.regions.map(r => option(regionName(r), r, r === s.helperOptions.second)).join('')}</select>` : ''}
      ${btn('t-nursery', t('Питомник', 'Nursery'))}</div>`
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
    body = tab(bag, [['seed', seeds()], ['fruit', fruit()], ['decor', t('Декор', 'Decor')]]) +
      (bag === 'decor' ? collection(v) : inventory(v, bag === 'fruit'))
  } else {
    body = tab(market, [['buy', artCell(0) + buy()], ['sell', artCell(2) + sell()], ['orders', artCell(1) + orders()]]) +
      surplus(s) + (market === 'orders' ? letters(s) : market === 'sell' ? inventory(v, true) : shop(v))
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
  nursery = 'live'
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
    case 't-slot': slot = id; break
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
