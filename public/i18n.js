const TEXT = {
  zh: {
    htmlLang: 'zh-CN',
    title: n => `${n} 枚金币，今天还剩`,
    desc: '每天 86,400 枚金币，一秒一枚。看看你今天还剩多少。',
    heading: '今天还剩',
    unit: () => '枚金币',
    hms: (h, m, s) => `也就是 ${h} 小时 ${m} 分 ${s} 秒`,
    spent: '已扔掉', minute: '这一分钟',
    motto: n => `每个人每天都是 ${n} 枚，好好利用吧。`,
    mottoDst: n => `今天切换夏令时，这里的每个人都有 ${n} 枚，好好利用吧。`,
    newDay: n => `新的一天，${n} 枚金币到账`,
    settings: '设置', done: '完成',
    who: '谁来扔金币',
    language: '语言',
    zone: '时区', auto: '跟随浏览器',
    search: '搜索城市或时区，比如 东京、London', searchLabel: '搜索时区',
    empty: '没有找到，换成英文城市名试试，比如 Oslo。',
    cast: { cat: '猫猫', duck: '鸭子', rabbit: '兔子', panda: '熊猫', shiba: '柴犬', frog: '青蛙' },
  },
  en: {
    htmlLang: 'en',
    title: n => `${n} coins left today`,
    desc: 'You get 86,400 coins a day, one per second. See how many you have left.',
    heading: 'Left today',
    unit: n => n === 1 ? 'coin' : 'coins',
    hms: (h, m, s) => `That’s ${h} h ${m} min ${s} s`,
    spent: 'Thrown away', minute: 'This minute',
    motto: n => `Everyone gets ${n} a day. Spend them well.`,
    mottoDst: n => `The clocks change today, so everyone here gets ${n}. Spend them well.`,
    newDay: n => `A new day! ${n} coins are yours`,
    settings: 'Settings', done: 'Done',
    who: 'Who throws the coins',
    language: 'Language',
    zone: 'Time zone', auto: 'Match browser',
    search: 'Search city or zone, like Tokyo', searchLabel: 'Search time zones',
    empty: 'No match. Try a larger city in the same time zone.',
    cast: { cat: 'Cat', duck: 'Duck', rabbit: 'Rabbit', panda: 'Panda', shiba: 'Shiba', frog: 'Frog' },
  },
};
export const LANGS = Object.keys(TEXT);

// 取浏览器语言列表里第一个支持的；都不支持时用英文
export function browserLang() {
  for (const l of navigator.languages || [navigator.language]) {
    const k = l.toLowerCase().split('-')[0];
    if (k in TEXT) return k;
  }
  return 'en';
}
export const textFor = lang => TEXT[lang || browserLang()];
