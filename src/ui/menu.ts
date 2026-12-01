import { plotCount } from '../game/config'
import type { WorldView } from '../runtime/presentation'
import { alpha } from './alpha'
import { uiArt, uiIcon } from './art'
import { guideChapters } from './onboarding'
import { gardenWords } from './panels/garden'
import { words } from './strings'
import { version } from '../../package.json'

export const settingsTabs = ['general','sound','interface','game'] as const
export type SettingsTab = typeof settingsTabs[number]

const labels = {
  ru: {resume:'Продолжить', general:'Общие', sound:'Звук', interface:'Интерфейс', game:'Игра',
    language:'Язык', effects:'Звуковые эффекты', indicators:'Обозначения грядок', day:'День',
    tutorial:'Повторить обучение', guide:'Справка по саду', cancel:'Отмена',
    confirmTitle:'Начать новую игру?', confirmBody:'Текущий сад и весь прогресс будут удалены.',
    loading:'Загрузка сада', loadError:'Не удалось загрузить графику сада.', retry:'Перезагрузить'},
  en: {resume:'Continue', general:'General', sound:'Sound', interface:'Interface', game:'Game',
    language:'Language', effects:'Sound effects', indicators:'Bed indicators', day:'Day',
    tutorial:'Restart tutorial', guide:'Garden guide', cancel:'Cancel',
    confirmTitle:'Start a new game?', confirmBody:'Your current garden and all progress will be deleted.',
    loading:'Loading the garden', loadError:'The garden artwork could not be loaded.', retry:'Reload'},
}

const caption = (label:string, attributes='data-ink-group') =>
  `<span data-ink-caption ${attributes}>${label}<span class="caption-baseline" aria-hidden="true"></span></span>`

export function loadingMarkup(lang:WorldView['state']['lang'], progress:number|null, error:boolean): string {
  const l = labels[lang]
  return `<section class="loading-screen">
    <img src="${uiArt}logo.png" alt="${words[lang].title}">
    <div class="wg-panel loading-panel">
      ${error ? `<p role="alert">${l.loadError}</p><button type="button" data-action="retry-load">${l.retry}</button>` :
        `<label for="garden-loading">${l.loading}</label>
        <progress id="garden-loading" max="1" ${progress === null ? '' : `value="${progress}"`}></progress>`}
    </div>
  </section>`
}

export function menuMarkup(view:WorldView, warning:string|null): string {
  const s = view.state, a = alpha[s.lang], w = words[s.lang], l = labels[s.lang]
  const day = 1 + Math.floor(s.playTime / 86_400)
  const progress = `${l.day} ${day} · ${a.beds} ${s.plots.slice(0,plotCount).filter(plot => plot.open).length}/${plotCount}`
  const action = (type:string, face:string, label:string, primary=false, subtitle='') =>
    `<button type="button" data-action="${type}" class="menu-button ${primary ? 'wg-primary' : ''}" data-face="${face}" ${type === 'new-game' && warning === 'otherTab' ? 'disabled' : ''}>
      <span class="menu-caption" data-ink-group>${caption(label,'class="menu-label"')}${subtitle ? caption(subtitle,'class="menu-progress"') : ''}</span></button>`
  return `<section class="menu-screen" data-save="${view.started}" aria-label="${w.title}">
    <div class="menu-card">
      <h1 class="sr-only">${w.title}</h1>
      <div class="menu-actions">
        ${view.started ? action('enter','continue',l.resume,true,progress) : ''}
        ${action(view.started ? 'new-game' : 'enter',view.started ? 'new-save' : 'new-first',a.fresh,!view.started)}
        ${action('settings',view.started ? 'settings-save' : 'settings-first',w.settings)}
        <small class="menu-version">Alpha ${version.split('.')[1]}</small>
      </div>
    </div>
    ${warning ? `<div class="menu-warning wg-panel"><p role="status">${(w as Record<string,string>)[warning]}</p>
      <button type="button" data-action="export-save">${gardenWords[s.lang].export}</button></div>` : ''}
  </section>`
}

export function resetMarkup(lang:WorldView['state']['lang'], disabled:boolean): string {
  const l = labels[lang]
  return `<div class="modal-screen reset-screen">
    <section class="wg-panel reset-panel" role="alertdialog" aria-modal="true" aria-labelledby="reset-title" aria-describedby="reset-body">
      <img class="modal-flower" src="${uiArt}modal_flower.png" alt="">
      <h2 id="reset-title">${l.confirmTitle}</h2>
      <p id="reset-body">${l.confirmBody}</p>
      <div class="reset-actions">
        <button type="button" data-action="cancel-reset">${caption(l.cancel)}</button>
        <button type="button" data-action="confirm-reset" class="wg-danger" ${disabled ? 'disabled' : ''}>${caption(words[lang].reset)}</button>
      </div>
    </section>
  </div>`
}

const tabIcons: Record<SettingsTab,string> = {general:'settings',sound:'music',interface:'interface',game:'menu_sprout'}

export function settingsMarkup(view:WorldView, tab:SettingsTab, warning:string|null, covered=false): string {
  const s = view.state, w = words[s.lang], a = alpha[s.lang], l = labels[s.lang]
  const row = (action:string, glyph:string, label:string) =>
    `<button type="button" data-action="${action}" class="setting-row ${action==='reset' ? 'setting-danger' : ''}">${uiIcon(glyph)}${caption(label)}</button>`
  const toggle = (action:string, glyph:string, label:string, enabled:boolean) =>
    `<button type="button" data-action="${action}" class="setting-row" role="switch" aria-checked="${enabled}">${uiIcon(glyph)}
      ${caption(label)}<span class="setting-toggle" aria-hidden="true"></span></button>`
  const language = `<label class="setting-row">${uiIcon('language')}${caption(l.language)}
    <span class="setting-language-face"><select class="setting-language" data-setting-language>
      <option value="ru" ${s.lang==='ru' ? 'selected' : ''}>Русский</option>
      <option value="en" ${s.lang==='en' ? 'selected' : ''}>English</option>
    </select>${caption(s.lang === 'ru' ? 'Русский' : 'English','class="setting-language-label" data-ink-group aria-hidden="true"')}</span></label>`
  const music = toggle('music','music',a.music,!s.musicMuted)
  const sound = toggle('sound','sound',l.effects,!s.muted)
  const indicators = toggle('toggle-indicators','menu_sprout',l.indicators,view.showIndicators !== false)
  const recovery = warning === 'future' || warning === 'damaged'
  const guide = `<details class="guide-chapters"><summary data-focus="guide">${l.guide}</summary>${guideChapters[s.lang]
    .map(([title,body], index) => `<details><summary data-focus="guide-${index}">${title}</summary><p>${body}</p></details>`).join('')}</details>`
  const content = {
    general: language + music + sound + indicators,
    sound: music + sound,
    interface: indicators + (view.started && !view.menu ? row('center','center',w.center) : ''),
    game: guide + (view.started ? row('restart-tutorial','guide',l.tutorial) : '') +
      (view.started || recovery || warning === 'recovered' ? row('export-save','export',gardenWords[s.lang].export) : '') +
      ((view.started || recovery) && warning !== 'otherTab' ? row('reset','reset',w.reset) : '') +
      (!view.menu ? row('menu','home',a.menu) : ''),
  }
  return `<div class="modal-screen settings-screen" data-origin="${view.menu ? 'menu' : 'garden'}" ${covered ? 'inert' : ''}><section class="wg-panel settings-panel" role="dialog" ${covered ? '' : 'aria-modal="true"'} aria-labelledby="settings-title">
    <header class="settings-heading">
      <h2 id="settings-title"><span>${w.settings}<img class="modal-flower" src="${uiArt}modal_flower.png" alt=""></span></h2>
      <button type="button" data-action="close-settings" class="settings-close" aria-label="${w.close}"></button>
    </header>
    <div class="settings-layout">
      <div class="settings-tabs" role="tablist" aria-label="${w.settings}">${settingsTabs.map(id =>
        `<button type="button" data-action="settings-tab" data-tab="${id}" role="tab" id="settings-tab-${id}" aria-selected="${tab===id}" tabindex="${tab===id ? 0 : -1}" aria-controls="settings-content-${id}">${uiIcon(tabIcons[id])}${caption(l[id])}</button>`).join('')}</div>
      ${settingsTabs.map(id => `<div class="settings-scroll" id="settings-content-${id}" role="tabpanel" aria-labelledby="settings-tab-${id}" ${id===tab ? '' : 'hidden'}>${id===tab ? content[id] : ''}</div>`).join('')}
    </div>
  </section></div>`
}
