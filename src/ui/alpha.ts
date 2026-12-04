export const alpha = {
  ru: {
    start:'Начать сад', resume:'Продолжить сад', fresh:'Новая игра', menu:'В меню',
    music:'Музыка', effects:'Эффекты', shovel:'Лопата', compost:'В компост',
    select:'Выберите растение на острове.', lost:'Несобранный урожай исчезнет.',
    confirm:(name:string,level:string)=>`Отправить «${name}» в компост? Растение исчезнет. Уровень грядки ${level} сохранится.`,
    lastHybrid:'Последний экземпляр этого вида. Перенесите его в питомник или дождитесь запасного семени.',
    later:'Позже', plant:'Посадить', skip:'Пропустить', collect:'К сбору',
    experiment:'Новый опыт', corner:'Уголок сада',
    cornerHint:'Освободите лопатой или расчистите грядку, посадите любимое растение и примерьте декор возле теплицы.',
    empty:'Откройте «Посадку» и выберите пустую грядку для аварийного редиса.',
    stock:'Откройте свободную грядку и выберите семя из запаса.', nursery:'Откройте свободную грядку, чтобы вернуть растение из питомника.',
    buy:'Посадите редис из каталога.', sell:'Продайте корзину, чтобы купить редис.',
    occupied:'Здесь уже растёт растение. Выберите свободную грядку или освободите эту лопатой.',
    closed:'Расчистите эту грядку в «Стройке».', restored:'Теплица восстановлена', beds:'Грядки'
  },
  en: {
    start:'Start garden', resume:'Continue garden', fresh:'New game', menu:'Main menu',
    music:'Music', effects:'Effects', shovel:'Shovel', compost:'Compost',
    select:'Choose a plant on the island.', lost:'Its uncollected fruit will be lost.',
    confirm:(name:string,level:string)=>`Compost ${name}? The plant will disappear. Bed level ${level} will be kept.`,
    lastHybrid:'Last plant of this species. Store it in the nursery or wait for a spare seed.',
    later:'Later', plant:'Plant', skip:'Skip', collect:'Go harvest',
    experiment:'New experiment', corner:'Garden corner',
    cornerHint:'Free or clear a bed, plant a favorite and preview a decoration beside the greenhouse.',
    empty:'Open Plant and choose an empty bed for an emergency radish.',
    stock:'Open an empty bed and choose a seed from your stock.', nursery:'Open an empty bed to return a plant from the nursery.',
    buy:'Buy a radish from the catalog.', sell:'Sell your basket to afford a radish.',
    occupied:'A plant is growing here. Choose an empty bed or free this one with the shovel.',
    closed:'Clear this bed in Build.', restored:'Greenhouse restored', beds:'Beds'
  }
}

