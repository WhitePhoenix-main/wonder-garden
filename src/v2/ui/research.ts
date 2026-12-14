import { D, P, busy, type GameState, type Plant } from '../domain/model'
import { preview, type LabPreview } from '../domain/genetics'
import { upgrade } from '../application'
import { btn, esc, genome, img, name, plant, price, rarity, regionName, roman, t, time, trait, type View } from './kit'
import { issueText } from './messages'
import './research.css'

type Recipe = typeof D.recipes[number]
type Section = 'atlas' | 'tree' | 'traits' | 'rewards'
type Mode = LabPreview['mode']
const G = D.genetics
const guided = D.recipes.find(r => r.id === D.lab.guidedRecipe)!
const catalog = [...D.prototypeSpecies, ...D.plants.map(p => p.id).filter(id => !D.prototypeSpecies.includes(id))]
const filters = { species: '', family: '', rarity: '', location: '' }
let mode: Mode = 'hybrid'
let ids: number[] = []
let direction: Recipe | undefined
let showFilters = false
let showOdds = false
let section: Section = 'atlas'
let selected = catalog[0]
let shownRank = -1
let turned = false
let formula = 0
let hints = 0

export function resetResearch() {
  setMode('hybrid')
  section = 'atlas'
  selectSpecies(catalog[0], false)
}

function setMode(m: Mode) {
  mode = m
  direction = undefined
  ids = []
  showFilters = showOdds = false
  Object.assign(filters, { species: '', family: '', rarity: '', location: '' })
}

function selectSpecies(species: string, right = true) {
  selected = species
  shownRank = -1
  turned = right
  hints = formula = 0
}

const line = (n: number) => Number(n.toFixed(2)).toString().replace('.', t(',', '.')) + '%'
const title = (id: Mode) => ({
  hybrid: t('Гибриды', 'Hybrids'), cross: t('Генетика', 'Genetics'), clone: t('Клоны', 'Clones')
})[id]
const sources = (s: GameState) => [
  ...s.beds.flatMap(b => b.plant ? [{ p: b.plant, location: b.region, plot: b.index + 1 }] : []),
  ...s.storage.map((p, i) => ({ p, location: 'storage', plot: i + 1 }))
]
const where = (id: string) => id === 'storage' ? t('Питомник', 'Nursery') : regionName(id)
const revealed = (s: GameState, id: string) => s.obtained.includes(id) || s.regions.includes(P[id].sourceRegion ?? '')
const entryTitle = (s: GameState, id: string) => revealed(s, id) ? name(id) : t('Тайна №', 'Mystery #') + P[id].index
const plate = (s: GameState, id: string, size: number) =>
  revealed(s, id) ? plant(id, 'ripe', size) : img('m1-sealed', size)

function follow(s: GameState, recipe: Recipe) {
  setMode('hybrid')
  direction = recipe
  const plants = sources(s).map(row => row.p).filter(p => p.mature && !busy(s, p.id))
  ids = recipe.parents.flatMap(id => {
    const p = plants.find(p => p.species === id)
    return p ? [p.id] : []
  })
}

// A selected annual must survive Leafy's next visit, even while the player
// is finding the other parents or saving up for the experiment.
function reserveAnnuals(v: View) {
  const chosen = sources(v.s).map(row => row.p).filter(p => ids.includes(p.id) &&
    P[p.species].lifecycle === 'single' && !p.protected)
  let marked = false
  for (const p of chosen) {
    if (p.species === 'sunflower' && !v.s.recipes.includes(guided.id)) continue
    if (v.run({ type: 'protect', kind: 'plant', id: p.id })) marked = true
  }
  if (marked) v.toast(t('Родители под защитой. Снять отметку можно при осмотре растения.',
    'Parents protected. Inspect a plant to unmark it.'))
}

function levelButton(s: GameState) {
  const next = upgrade(s, 'lab')
  if (next.issue === 'max') return ''
  return btn('r-up', (s.lab ? t('Улучшить до ', 'Upgrade to ') : t('Восстановить ', 'Restore ')) +
    roman(s.lab + 1) + ' · ' + price(next.cost), '', next.issue ? '' : 'primary')
}

function benefit(level: number) {
  return [
    '',
    t('Откроются опыты с двумя родителями и хранилище питомника.', 'Unlock two-parent hybrids and nursery storage.'),
    t('Селекция одного вида и анализ вероятностей.', 'Breed within a species and analyse probabilities.'),
    t('Два стола, клоны и третье поколение.', 'Two benches, clones and third-generation plants.'),
    t('Три стола и рецепты с тремя родителями.', 'Three benches and three-parent recipes.'),
    t('Четыре стола, усиленное наследование и мифические виды.', 'Four benches, stronger inheritance and mythical plants.')
  ][level]
}

function restoration(s: GameState) {
  const next = upgrade(s, 'lab')
  return `<div class="r-restore">
    <div class="r-building">${img('laboratory', 210)}</div>
    <div class="card">
      <h2>${t('Лаборатория под звёздами', 'Starlight laboratory')}</h2>
      <p>${benefit(1)}</p>
      <div class="r-steps">
        <b>${s.stats.sold ? '✓' : '1.'} ${t('Продать урожай', 'Sell a harvest')}</b>
        <b>${s.matured.length >= 2 ? '✓' : '2.'} ${t('Вырастить два вида', 'Grow two species')} · ${Math.min(s.matured.length, 2)}/2</b>
      </div>
      <p class="r-hint">${t('Для первого опыта оставьте на грядках клубнику и подсолнечник.',
        'Keep a strawberry and a sunflower growing for your first experiment.')}</p>
      <div class="r-actions">${levelButton(s)}
        ${next.issue ? btn('r-go', next.issue === 'coins' ? t('На рынок', 'Market') : t('В сад', 'Garden'),
          next.issue === 'coins' ? 'market' : 'garden') : ''}</div>
    </div>
  </div>`
}

function jobStrip(s: GameState) {
  if (!s.jobs.length) return ''
  const jobs = [...s.jobs].sort((a, b) => a.end - b.end)
  return `<div class="r-jobs">${jobs.map(job => {
    const ready = job.end <= s.time
    const known = !job.recipe || s.recipes.includes(job.recipe)
    return `<div class="card r-job">
      ${known ? plant(job.result.species, 'seed', 50) : img('flaskR2', 50)}
      <span><b>${known ? name(job.result.species) : t('Новый гибрид', 'New hybrid')}</b>
        <small>${job.snapshots.map(p => name(p.species)).join(' + ')}</small></span>
      ${ready ? btn('r-claim', t('Получить', 'Claim'), job.id, 'primary') :
        `<strong>${img('time', 21)} ${time(job.end - s.time)}</strong>`}
    </div>`
  }).join('')}</div>`
}

function menu(key: keyof typeof filters, label: string, items: [string, string][]) {
  return `<select data-act="r-filter-${key}" aria-label="${label}">
    <option value="">${label}</option>${items.map(([id, caption]) =>
      `<option value="${esc(id)}" ${filters[key] === id ? 'selected' : ''}>${esc(caption)}</option>`).join('')}
  </select>`
}

function specimenList(s: GameState) {
  const pool = sources(s).filter(({ p }) => p.mature)
  const filtered = pool.filter(({ p, location }) => (!filters.species || p.species === filters.species) &&
    (!filters.family || P[p.species].family === filters.family) &&
    (!filters.rarity || String(p.rarity) === filters.rarity) && (!filters.location || location === filters.location))
  const options = showFilters ? `<div class="r-filters">
    ${menu('species', t('Все виды', 'All species'), s.matured.map(id => [id, name(id)]))}
    ${menu('family', t('Семейство', 'Family'), D.families.map(id => [id, trait(id)]))}
    ${menu('rarity', t('Редкость', 'Rarity'), G.rarities.map((_, i) => [String(i), rarity(i)]))}
    ${menu('location', t('Место', 'Location'), [...s.regions, 'storage'].map(id => [id, where(id)]))}
  </div>` : ''
  const chosen = Object.values(filters).filter(Boolean).length
  const select = btn('r-filters', t('Фильтры', 'Filters') + (chosen ? ' · ' + chosen : ''), '', showFilters ? 'primary' : '')
  const cards = filtered.map(({ p, location, plot }) => {
    const picked = ids.includes(p.id)
    const occupied = busy(s, p.id)
    return `<button type="button" class="r-specimen" data-act="r-pick" data-arg="${p.id}"
      aria-pressed="${picked}" ${occupied ? 'disabled' : ''}>
      ${plant(p.species, 'ripe', 64, p.rarity)}
      <span><b>${picked ? '✓ ' : ''}${name(p.species)}</b>
        <small>${genome(p)}</small><small>${occupied ? t('Занят в опыте', 'In use') : where(location) + ' · ' + plot}</small>
      </span>
    </button>`
  }).join('')
  return `<div class="r-shelf card">
    <div class="r-shelf-head"><h3>${t('Взрослые растения', 'Mature plants')} · ${filtered.length}</h3>${select}</div>
    ${options}
    <div class="r-grid">${cards || (chosen ?
      btn('r-reset-filters', t('Сбросить фильтры', 'Reset filters')) :
      `<p>${t('Дайте растениям созреть на грядках.', 'Let your plants mature in the garden.')}</p>
        ${btn('r-go', t('В сад', 'Garden'), 'garden')}`)}</div>
  </div>`
}

function probabilities(offer: LabPreview) {
  const { weights, inheritance, defectChance, guarantee, failures, target } = offer
  return `<div class="r-odds">
    ${weights.map((w, i) => `<span><b>${line(w)}</b> ${rarity(i)}</span>`).join('')}
    ${guarantee ? `<p>${t('Гарантия повышения', 'Guaranteed improvement')} · ${rarity(target)} ·
      ${t('попытка', 'attempt')} ${failures + 1}/${guarantee}</p>` : ''}
    <p>${t('Родительский признак при наличии выбора', 'Inherited trait when both sources are possible')} · ${line(100 * inheritance)}
      <br>${t('Вероятность недостатка', 'Defect chance')} · ${line(100 * defectChance)}</p>
  </div>`
}

function prompt(s: GameState, chosen: Plant[], offer: LabPreview) {
  if (direction) {
    const missing = direction.parents.filter(id => !chosen.some(p => p.species === id))
    if (missing.length) return t('Нужны взрослые растения', 'Mature plants needed') + ' · ' + missing.map(name).join(' + ')
  }
  if (mode === 'hybrid' && chosen.length < 2) return t('Выберите растения разных видов.', 'Choose plants of different species.')
  if (mode === 'cross' && chosen.length < 2) return t('Выберите два растения одного вида.', 'Choose two different plants of one species.')
  if (mode === 'clone' && !chosen.length) return t('Нужна редкость «Редкий» или выше.', 'Choose a rare or better plant.')
  if (offer.mode !== mode && !offer.issue) return t('Смените тип опыта.', 'Choose a different experiment mode.')
  if (offer.issue === 'incompatible') return t('Такой формулы нет. Выберите другую пару.', 'No matching formula. Try another pair.')
  if (offer.issue === 'cloneRare') return t('Клонировать можно редкие и более ценные растения.', 'Only rare or better plants can be cloned.')
  if (offer.issue === 'slots') return t('Все столы заняты. Заберите готовый результат.', 'All benches are full. Claim a finished experiment.')
  if (offer.issue === 'labLevel') return t('Нужна лаборатория ', 'Requires laboratory ') + roman(offer.minLevel)
  if (offer.issue === 'coins') return t('Не хватает монет', 'Coins needed') + ' · ' + (offer.cost - s.coins)
  if (offer.issue) return issueText(offer.issue)
  if (mode === 'clone') return t('Семя точно повторит геном.', 'The seed will have the exact same genome.')
  if (mode === 'cross') return t('Вид сохранится. Редкость и признаки могут измениться.', 'Same species, new chance at rarity and traits.')
  return t('Вид гарантирован. Редкость определит опыт.', 'Species guaranteed. Rarity is random.')
}

function bench(s: GameState) {
  const pool = sources(s).map(row => row.p)
  const chosen = ids.flatMap(id => pool.find(p => p.id === id && p.mature && !busy(s, id)) ?? [])
  ids = chosen.map(p => p.id)
  const offer = preview(s, ids)
  const valid = offer.mode === mode && offer.cost > 0 && (!direction || chosen.length === direction.parents.length)
  const min = mode === 'clone' ? 1 : 2
  const width = Math.max(min, chosen.length, direction?.parents.length ?? 0)
  const slots = Array.from({ length: width }, (_, index) => {
    const p = chosen[index]
    return p ? `<button type="button" class="r-tray" data-act="r-pick" data-arg="${p.id}"
      aria-label="${t('Убрать', 'Remove')} ${name(p.species)}">${plant(p.species, 'ripe', 78, p.rarity)}
      <b>${name(p.species)}</b><small>${rarity(p.rarity)}</small></button>` :
      `<div class="r-tray vacant">${img('genetics', 65)}<b>${t('Родитель', 'Parent')} ${index + 1}</b></div>`
  }).join('<strong>+</strong>')
  const showGuide = mode === 'hybrid' && !s.recipes.includes(guided.id) &&
    !s.jobs.some(j => j.recipe === guided.id) && !direction && !ids.length
  const possible = valid && !offer.issue
  const canFill = direction?.parents.some(id => !chosen.some(p => p.species === id) &&
    pool.some(p => p.species === id && p.mature && !busy(s, p.id)))
  return `<div class="r-bench">
    <div class="r-flasks">${slots}<strong>→</strong>
      <div class="r-tray r-result">${valid && offer.result ? plant(offer.result, 'seed', 78) : img('flaskR2', 80)}
        <b>${valid && offer.result ? name(offer.result) : t('Тайна', 'Mystery')}</b></div>
    </div>
    <div class="card r-plan">
      <b>${prompt(s, chosen, offer)}</b>
      <div class="r-actions">
        ${showGuide ? btn('r-guide', t('Подобрать первую пару', 'Pick the first pair'), '', 'primary') : ''}
        ${canFill ? btn('r-finish', t('Добавить родителей', 'Add available parents'), '', 'primary') : ''}
        ${valid ? btn('r-start', t('Начать', 'Start') + ' · ' + price(offer.cost) + ' · ' + time(offer.seconds), '',
          possible ? 'primary' : '', !possible) : ''}
        ${valid && mode !== 'clone' && s.lab >= 2 ? btn('r-odds', t('Шансы', 'Odds'), '', showOdds ? 'primary' : '') : ''}
        ${chosen.length || direction ? btn('r-clear', t('Сбросить', 'Clear')) : btn('r-tree', t('Формулы', 'Formulas'))}
      </div>
      ${valid && showOdds && s.lab >= 2 && mode !== 'clone' ? probabilities(offer) : ''}
    </div>
  </div>`
}

function laboratory(s: GameState) {
  if (!s.lab) return restoration(s)
  const required = { hybrid: 1, cross: 2, clone: 3 }[mode]
  const tabs = (['hybrid', 'cross', 'clone'] as const).map(m => {
    const level = { hybrid: 1, cross: 2, clone: 3 }[m]
    return btn('r-mode', title(m) + (s.lab < level ? ' · ' + roman(level) : ''), m, mode === m ? 'primary' : '')
  }).join('')
  const next = upgrade(s, 'lab')
  return `<div class="r-lab">
    <div class="r-head"><div class="r-actions">${tabs}</div>${levelButton(s)}</div>
    ${jobStrip(s)}
    ${s.lab < required ? `<div class="r-blocked card">
      ${img('lock', 52)}<h2>${t('Лаборатория', 'Laboratory')} ${roman(required)}</h2>
      <p>${benefit(required)}</p><b>${next.issue ? issueText(next.issue) : benefit(s.lab + 1)}</b>
      <div class="r-actions">${btn('r-mode', t('К гибридам', 'Back to hybrids'), 'hybrid', 'primary')}</div>
    </div>` : `<div class="r-work">${bench(s)}${specimenList(s)}</div>`}
    ${s.lab < 5 ? `<div class="r-next">${t('Уровень', 'Level')} ${roman(s.lab + 1)} · ${benefit(s.lab + 1)}
      ${next.issue ? ' ' + issueText(next.issue) : ''}</div>` : ''}
  </div>`
}

// The first clue is a short field note. Only explicit requests disclose
// lineages or names. A claimed recipe stays in the player's permanent index.
const riddles: Record<string, [string, string]> = {
  solar_strawberry: ['Кто прячет полуденное солнце под шапочкой из зелёных листьев?', 'Who hides the noon sun under a little green cap?'],
  honey_clover: ['Над тремя листками жужжит золотой рой.', 'A golden swarm hums above three leaves.'],
  amber_root: ['В лучах рассвета круглый корешок становится прозрачным.', 'At dawn a round little root turns translucent.'],
  velvet_lavender: ['Три зелёных ладошки держат душистую сиреневую свечу.', 'Three green palms cradle a fragrant lilac candle.'],
  dewberry: ['На широком листе у воды осталась синяя капля.', 'A blue drop rests on a broad leaf by the pond.'],
  golden_flower: ['Огонь встретился с полуднем, и лепестки зазвенели, как монеты.', 'Fire met noon, and the petals rang like coins.'],
  mirror_lily: ['В пруду отразились лиловые колосья. Вдруг отражение распустилось.', 'Lilac spires reflected in a pond. Then their reflection bloomed.'],
  moonberry: ['Капля ночного света созрела на ягодной грядке.', 'A drop of moonlight ripened in the berry patch.'],
  twilight_bell: ['Где лунный луч касается тени, звенит маленький колокол.', 'Where moonlight touches shadow, a tiny bell rings.'],
  solar_vine: ['Две солнечные ветви сплелись и потянулись к окну.', 'Two sunlit shoots entwined and climbed to the window.'],
  rainbow_lily: ['В росинке отразилась гладь пруда и рассыпалась на семь цветов.', 'A dewdrop caught the pond’s reflection and split into seven colours.'],
  crystal_flower: ['Ночной свет и золото застыли в одном хрупком бутоне.', 'Moonlight and gold froze in a single fragile bud.'],
  ghost_lily: ['Тихий звон над зеркалом воды оставил на нём белый след.', 'A faint chime left a white trace on the mirror of water.'],
  moon_fern: ['Под резным листом в чаще светится ночная ягода.', 'A night berry glows beneath a lacy woodland frond.'],
  glowing_moss: ['На холодные кристаллы просыпалась золотая пыльца.', 'Golden pollen settled on cold crystals.'],
  star_orchid: ['Звезде нужны три опоры. Одна всегда прозрачна, как лёд.', 'A star needs three supports. One is always clear as ice.'],
  eclipse_flower: ['Призрачный лепесток заслонил солнце на верхушке лозы.', 'A ghostly petal hid the sun at the tip of a vine.'],
  heart_of_forest: ['На светящейся поляне встретились лунный лист и бархатный аромат.', 'A moonlit frond and a velvet scent met in a glowing glade.']
}

const catalogIds = () => section === 'tree' ? catalog.filter(id => P[id].generation > 1) : catalog
function pageSize() {
  if (typeof matchMedia === 'undefined') return 6
  if (matchMedia('(max-height: 520px) and (min-width: 716px)').matches) return 3
  if (matchMedia('(max-width: 390px) and (max-height: 780px)').matches) return 4
  return 6
}
function entryGrid(s: GameState) {
  const list = catalogIds()
  const size = pageSize()
  const page = Math.floor(list.indexOf(selected) / size)
  const pages = Math.ceil(list.length / size)
  const entries = list.slice(page * size, (page + 1) * size).map(id => {
    const n = section === 'atlas' ? s.records.filter(key => key.startsWith(id + ':')).length :
      D.recipes.filter(r => r.result === id && s.recipes.includes(r.id)).length
    const total = section === 'atlas' ? G.rarities.length : D.recipes.filter(r => r.result === id).length
    return `<button class="r-entry" type="button" aria-pressed="${selected === id}"
        data-act="r-entry" data-arg="${id}">
      ${plate(s, id, 79)}
      <b>${entryTitle(s, id)}</b><small>${roman(P[id].generation)} · ${revealed(s, id) ? n + '/' + total : trait(P[id].family)}</small>
    </button>`
  }).join('')
  return `<h2>${section === 'tree' ? t('Дерево гибридов', 'Hybrid tree') : t('Гербарий', 'Herbarium')}</h2>
    <div class="r-entries">${entries}</div>
    <div class="r-actions r-pager">
      ${btn('r-turn', t('Назад', 'Previous'), -1, '', page === 0)}
      <b>${page + 1} / ${pages}</b>
      ${btn('r-turn', t('Далее', 'Next'), 1, '', page === pages - 1)}
    </div>`
}

function riddle(id: string) {
  const words = riddles[id]
  return words ? t(...words) : t('Ищите на карте', 'Find this on the map') + ' · ' + regionName(P[id].sourceRegion!)
}

function entry(s: GameState, id: string) {
  const p = P[id]
  const seen = revealed(s, id)
  const record = (rank: number) => s.records.includes(id + ':' + rank)
  const stage = s.matured.includes(id) ? t('Изучено', 'Studied') : '+' + D.knowledge.firstSpecies[p.generation - 1] + img('leaf', 23)
  const rank = record(shownRank) ? shownRank : G.rarities.reduce((best, _, i) => record(i) ? i : best, 0)
  const ranks = G.rarities.map((_, i) => record(i)
    ? btn('r-rank', rarity(i), i, rank === i ? 'primary' : '')
    : `<span>${rarity(i)}${i ? ' +' + D.knowledge.firstRarity[i] + img('leaf', 16) : ''}</span>`).join('')
  const artStages = seen ? `<div class="r-stages">${plant(id, 'seed', 46)} ${plant(id, 'sprout', 54)}
    ${plant(id, 'young', 64)} ${plant(id, 'ripe', 112, rank)} ${plant(id, 'fruit', 58)}</div>` : img('m1-sealed', 112)
  return `<h2>${entryTitle(s, id)}</h2>
    <div class="r-line">${roman(p.generation)} · ${trait(p.family)} · ${stage}</div>
    ${artStages}
    ${seen ? `<div class="r-stats">
      <span>${img('time', 20)} ${time(p.firstGrowthSec)} · ${p.regrowthSec ?
        t('затем каждые ', 'then every ') + time(p.regrowthSec) : t('один сбор', 'one harvest')}</span>
      <span>${t('Плоды', 'Fruit')} · ${p.fruitCount} × ${price(p.fruitPrice)}</span>
      ${p.aura ? `<span>${t('Аура', 'Aura')} · ${trait(p.aura.kind)} +${p.aura.percent}%</span>` : ''}
    </div>` : `<p class="r-verse">${riddle(id)}</p>`}
    <div class="r-ranks">${ranks}</div>
    <div class="r-actions">${p.generation > 1 ?
      btn('r-family', t('Дерево гибридов', 'Hybrid tree'), id, 'primary') :
      btn('r-go', seen ? t('На рынок', 'Market') : t('Карта', 'Map'), seen ? 'market' : 'map', 'primary')}
      ${s.seeds.some(b => b.species === id) ? btn('r-go', t('В сумку', 'Bag'), 'bag') : ''}
    </div>`
}

function graphNode(s: GameState, id: string, level: number) {
  if (level < 2) return `<span class="r-node">${img('m1-sealed', 56)}
      <b>${level === 1 ? trait(P[id].family) : '?'}</b></span>`
  return `<button class="r-node" type="button" data-act="r-node" data-arg="${id}">
    ${plate(s, id, 58)}
    <b>${name(id)}</b></button>`
}

function tree(s: GameState) {
  const recipes = D.recipes.filter(r => r.result === selected)
  const recipe = recipes[formula] ?? recipes[0]
  if (!recipe) return entry(s, selected)
  const known = s.recipes.includes(recipe.id)
  const step = known ? 2 : hints
  const children = D.recipes.filter(r => s.recipes.includes(r.id) && r.parents.includes(selected))
  const tabs = recipes.length > 1 ? `<div class="r-actions">${recipes.map((r, i) =>
    btn('r-formula', (s.recipes.includes(r.id) ? '✓ ' : '') + t('Формула ', 'Formula ') + (i + 1), i,
      i === formula ? 'primary' : '')).join('')}</div>` : ''
  const missing = recipe.parents.filter(id => !sources(s).some(({ p }) => p.species === id && p.mature && !busy(s, p.id)))
  const leaves = recipe.parents.map(id => graphNode(s, id, step)).join('')
  return `<h2>${entryTitle(s, selected)}</h2>${tabs}
    <div class="r-stemma" style="--n:${recipe.parents.length}">${leaves}</div>
    <button class="r-node r-root" type="button" data-act="r-node" data-arg="${selected}">
      ${plate(s, selected, 62)} <b>${roman(P[selected].generation)} · ${trait(P[selected].family)}</b>
    </button>
    ${!known && step < 2 ? `<p class="r-verse">${riddle(selected)}</p>` : ''}
    ${children.length ? `<div class="r-children">${children.map(r =>
      btn('r-family', name(r.result), r.result)).join('')}</div>` : ''}
    <div class="r-line">${t('Лаборатория', 'Laboratory')} ${roman(recipe.minLabLevel)}
      ${step === 2 && missing.length ? ' · ' + t('Вырастите', 'Grow') + ' ' + missing.map(name).join(' + ') : ''}</div>
    <div class="r-actions">${step < 2 ? btn('r-hint', step ? t('Показать виды', 'Reveal species') :
      t('Узнать семейства', 'Reveal families')) : ''}
      ${btn(step < 2 ? 'r-free' : 'r-follow', step < 2 ? t('Попробовать самому', 'Try my own') :
      t('Подобрать родителей', 'Select parents'), '', 'primary')}</div>`
}

const traitDescriptions: Record<string, [string, string]> = {
  early: ['Время первого роста', 'First growth time'], rebloom: ['Время до повторного сбора', 'Regrowth time'],
  fruitful: ['Количество плодов', 'Expected fruit yield'], seedy: ['Шанс семени', 'Seed drop chance'],
  quality: ['Цена плодов', 'Fruit value'], stable: ['Передача признака', 'Trait inheritance chance'],
  aura: ['Сила ауры', 'Aura strength'], slow: ['Время первого роста', 'First growth time'],
  weak_bloom: ['Срок повторного роста', 'Regrowth time'], unfruitful: ['Количество плодов', 'Expected fruit yield'],
  small: ['Цена плодов', 'Fruit value'], sparse: ['Шанс семени', 'Seed drop chance']
}
function traitPage(positive: boolean) {
  const values = positive ? G.traitStrength : G.defectEffect
  const rows = Object.entries(values).map(([id, value]: [string, number | number[]]) =>
    `<div class="r-trait"><b>${trait(id)}</b><span>${(Array.isArray(value) ? value : [value]).map(number =>
      (number > 0 && id !== 'stable' ? '+' : '') + line(number * 100)).join(' / ')}</span>
      <small>${t(...traitDescriptions[id])}</small></div>`).join('')
  return `<h2>${positive ? t('Признаки', 'Traits') : t('Недостатки', 'Defects')}</h2>
    <p>${positive ? t('Первое число для необычных растений, второе для редких и выше.',
    'The first value applies to uncommon plants, the second to rare and better ones.') :
    t('У растения может быть один недостаток. Он не противоречит положительным признакам.',
      'A plant may have one defect. It can’t conflict with its positive traits.')}</p>${rows}`
}

function rewards(s: GameState, second: boolean) {
  const rows = second ? D.knowledge.firstRarity.map((bonus, i) => {
    const n = s.records.filter(k => k.endsWith(':' + i)).length
    return [rarity(i), n, D.plants.length, n * bonus]
  }) : D.knowledge.firstSpecies.map((bonus, i) => {
    const plants = D.plants.filter(p => p.generation === i + 1)
    const n = plants.filter(p => s.matured.includes(p.id)).length
    return [t('Поколение ', 'Generation ') + roman(i + 1), n, plants.length, n * bonus]
  })
  return `<h2>${second ? t('За редкости', 'Rarities') : t('За новые виды', 'New species')}</h2>
    ${img(second ? 'genetics' : 'leaf', 76)}
    ${rows.map(([text, n, max, amount]) => `<div class="r-trait"><b>${text} · ${n}/${max}</b>
      <span>+${amount} ${img('leaf', 22)}</span></div>`).join('')}
    <p>${second ? t('Каждая редкость одного вида учитывается один раз.', 'Each rarity counts once per species.') :
      t('Награда приходит при первом созревании вида.', 'Earned the first time a species matures.')}</p>
    ${btn('r-go', t('Дерево знаний', 'Knowledge tree') + ' · ' + s.leaves, 'knowledge', 'primary')}`
}

function almanac(s: GameState) {
  const tabs: [Section, string][] = [
    ['atlas', t('Виды', 'Species') + ' ' + s.matured.length + '/' + D.plants.length],
    ['tree', t('Формулы', 'Formulas') + ' ' + s.recipes.length + '/' + D.recipes.length],
    ['traits', t('Генетика', 'Genetics')],
    ['rewards', t('Награды', 'Rewards')]
  ]
  const pages = section === 'traits' ? [traitPage(true), traitPage(false)] :
    section === 'rewards' ? [rewards(s, false), rewards(s, true)] :
    [entryGrid(s), section === 'tree' ? tree(s) : entry(s, selected)]
  const flip = turned ? t('Назад', 'Back') : section === 'traits' ?
    t('Недостатки', 'Defects') : section === 'rewards' ? t('За редкости', 'Rarities') : ''
  return `<div class="r-book">
    <div class="r-head">
      <div class="r-actions">${tabs.map(([id, text]) => btn('r-section', text, id, id === section ? 'primary' : '')).join('')}</div>
      <b class="r-total">${t('Записи', 'Records')} · ${s.records.length}/${D.plants.length * G.rarities.length}</b>
      ${flip ? '<div class="r-single">' + btn('r-flip', flip) + '</div>' : ''}
    </div>
    <div class="r-spread ${turned ? 'r-turned' : ''}">
      ${pages.map((body, i) => `<section class="r-page r-page-${i}">${body}</section>`).join('')}
    </div>
  </div>`
}

export function research(v: View, arg = ''): string {
  if (v.page === 'book') return almanac(v.s)
  if (arg === 'guided') follow(v.s, guided)
  return laboratory(v.s)
}

function choose(v: View, id: number) {
  const s = v.s
  const chosen = sources(s).map(r => r.p)
  const specimen = chosen.find(p => p.id === id)
  if (!specimen?.mature || busy(s, id)) return v.toast(issueText('busy'))
  direction = undefined
  if (ids.includes(id)) {
    ids = ids.filter(value => value !== id)
    return
  }
  const first = chosen.find(p => p.id === ids[0])
  if (mode === 'cross' && first && first.species !== specimen.species)
    return v.toast(t('Выберите второй экземпляр того же вида.', 'Choose another plant of the same species.'))
  if (mode === 'hybrid' && chosen.some(p => ids.includes(p.id) && p.species === specimen.species))
    return v.toast(t('Для гибрида нужны разные виды.', 'Hybrids require different species.'))
  const max = mode === 'clone' ? 1 : mode === 'cross' || s.lab < 4 ? 2 : 3
  if (ids.length >= max) ids.pop()
  ids.push(id)
}

export function researchAction(v: View, act: string, arg: string): boolean {
  const s = v.s
  if (act.startsWith('r-filter-')) {
    const field = act.slice('r-filter-'.length)
    if (Object.hasOwn(filters, field)) filters[field as keyof typeof filters] = arg
    return true
  }
  switch (act) {
    case 'r-mode': setMode(arg as Mode); break
    case 'r-clear': setMode(mode); break
    case 'r-filters': showFilters = !showFilters; break
    case 'r-reset-filters': Object.assign(filters, { species: '', family: '', rarity: '', location: '' }); break
    case 'r-odds': showOdds = !showOdds; break
    case 'r-pick': choose(v, Number(arg)); reserveAnnuals(v); break
    case 'r-guide': follow(s, guided); reserveAnnuals(v); break
    case 'r-finish': if (direction) { follow(s, direction); reserveAnnuals(v) } break
    case 'r-up':
      if (v.run({ type: 'upgrade', building: 'lab' }) && !s.lab) {
        follow(v.s, direction ?? guided)
        reserveAnnuals(v)
      }
      break
    case 'r-start':
      if (v.run({ type: 'experiment', ids: [...ids] }, t('Опыт начался', 'Experiment started'))) setMode(mode)
      break
    case 'r-claim': v.run({ type: 'claim', id: Number(arg) }); break
    case 'r-go': v.go(arg as View['page']); break
    case 'r-tree':
      section = 'tree'
      selectSpecies(guided.result, false)
      v.go('book')
      break
    case 'r-section':
      section = arg as Section
      selectSpecies(catalogIds().includes(selected) ? selected : catalogIds()[0], false)
      break
    case 'r-entry': selectSpecies(arg); break
    case 'r-rank':
      if (s.records.includes(selected + ':' + arg)) shownRank = Number(arg)
      break
    case 'r-turn': {
      const list = catalogIds()
      const size = pageSize()
      const page = Math.floor(list.indexOf(selected) / size) + Number(arg)
      if (list[page * size]) selectSpecies(list[page * size], false)
      break
    }
    case 'r-flip': turned = !turned; break
    case 'r-node': section = 'atlas'; selectSpecies(arg); break
    case 'r-family': section = 'tree'; selectSpecies(arg); break
    case 'r-formula': formula = Number(arg); hints = 0; break
    case 'r-hint': hints = Math.min(2, hints + 1); break
    case 'r-free': setMode('hybrid'); v.go('lab'); break
    case 'r-follow': {
      const recipe = D.recipes.filter(r => r.result === selected)[formula]
      if (recipe) { follow(s, recipe); reserveAnnuals(v) }
      v.go('lab')
      break
    }
    default: return false
  }
  return true
}
