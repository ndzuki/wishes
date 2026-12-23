/**
 * 长卷文案与节奏数据。
 * 年代采用通行历史分期，画面为写意再创作。
 */
export const BRAND = {
  title: '鹈鹕骑行五千年',
  en: 'PELICAN THROUGH FIVE MILLENNIA',
  footer: '五千年的车辙，仍在向前。',
};

export const HOLD_SECONDS = 12;

export const ERAS = [
  {
    id: 'dawn',
    numeral: '壹',
    count: '第一程',
    date: '约公元前3000年',
    period: '新石器时代晚期',
    en: 'DAWN OF CIVILIZATION',
    title: '文明曙光',
    body:
      '五千年前，良渚玉琮、仰韶彩陶与红山玉龙，在黄河、长江与辽河之间次第亮起。文明不是一条孤流，而是满天星斗汇成的长河。',
    tags: ['良渚玉琮', '仰韶彩陶', '稻粟农耕'],
    accent: '#f2b45c',
    accentRgb: '242, 180, 92',
    scarf: '#f2b45c',
    canvasLabel: '晨光里的大河、稻田与村落，一只鹈鹕骑着单车经过彩陶罐与芦苇。',
  },
  {
    id: 'bronze',
    numeral: '贰',
    count: '第二程',
    date: '约公元前1600—前256年',
    period: '商周',
    en: 'RITUAL & BRONZE',
    title: '青铜礼乐',
    body:
      '甲骨上刻下问天与记事的笔画，青铜里铸出鼎与钟的分量。文字、礼制与城邑，让早期的文明有了可传续的秩序。',
    tags: ['甲骨文', '青铜礼器', '编钟礼乐'],
    accent: '#e8a45c',
    accentRgb: '232, 164, 92',
    scarf: '#e8a45c',
    canvasLabel: '炉火映照的青铜作坊，大鼎与编钟之间漂浮着甲骨文字，一只鹈鹕骑车经过。',
  },
  {
    id: 'unified',
    numeral: '叁',
    count: '第三程',
    date: '公元前221—公元220年',
    period: '秦 · 汉',
    en: 'ONE REALM, ONE SCRIPT',
    title: '山河一统',
    body:
      '秦一统华夏，书同文、车同轨、度同制；汉通西域，丝路上的驼铃把长安与远方相连。大一统的格局，自此成为文明的底盘。',
    tags: ['书同文', '秦长城', '西域驼铃'],
    accent: '#f08a5c',
    accentRgb: '240, 138, 92',
    scarf: '#e65c45',
    canvasLabel: '落日下的长城与烽燧蜿蜒山脊，通向远方的驰道旁，驼队与红旗在风里行进；一只鹈鹕骑车经过。',
  },
  {
    id: 'tang',
    numeral: '肆',
    count: '第四程',
    date: '618—907年',
    period: '隋唐',
    en: 'THE TANG COSMOS',
    title: '唐风万里',
    body:
      '长安的坊市灯火通明，大雁塔下走过僧侣、商旅与举子。诗歌、音乐与远来的人群在此相遇，盛唐气象因开放而辽阔。',
    tags: ['长安城', '大雁塔', '唐诗与乐舞'],
    accent: '#ffc35f',
    accentRgb: '255, 195, 95',
    scarf: '#ffb84d',
    canvasLabel: '满月下的大唐长安，城楼、大雁塔与成串灯笼倒映在青石路上；一只鹈鹕骑车穿过花瓣雨。',
  },
  {
    id: 'songyuan',
    numeral: '伍',
    count: '第五程',
    date: '960—1368年',
    period: '宋 · 元',
    en: 'INVENTION IN EVERYDAY LIFE',
    title: '宋元智造',
    body:
      '活字排印让文字流布，指南针为远洋指路；交子在市井间流转，青瓷在窑火中泛出天青。市井烟火与格物巧思，一起改写日常。',
    tags: ['活字排印', '指南针', '青瓷与交子'],
    accent: '#8bd2c1',
    accentRgb: '139, 210, 193',
    scarf: '#2c7c76',
    canvasLabel: '青绿山水环抱的江南水乡，拱桥下乌篷船轻摇，罗盘悬在天空，细雨落在石板与活字上；一只鹈鹕骑车经过。',
  },
  {
    id: 'voyage',
    numeral: '陆',
    count: '第六程',
    date: '1368—1949年',
    period: '明 · 清 · 近代',
    en: 'VOYAGE & AWAKENING',
    title: '远航与觉醒',
    body:
      '郑和的宝船七下西洋，紫禁城的琉璃瓦映着日影。近代的震荡中，办新学、兴实业、求独立，百年求索把古老中国推向现代的门槛。',
    tags: ['郑和下西洋', '紫禁城', '百年求索'],
    accent: '#f0a35c',
    accentRgb: '240, 163, 92',
    scarf: '#e65c45',
    canvasLabel: '暮色里的海港，红墙金瓦的宫殿立于岸边，宝船扬帆远航，灯塔的光扫过海面；一只鹈鹕骑车经过。',
  },
  {
    id: 'today',
    numeral: '柒',
    count: '第七程',
    date: '1949—今天',
    period: '当代',
    en: 'A LIVING CIVILIZATION',
    title: '今日中国',
    body:
      '高铁在群山与城市间穿行，空间站掠过晨昏；扫码支付、清洁能源、绿色乡村与非遗新生走进日常。五千年不是身后的尘埃，而是脚下仍在延伸的路。',
    tags: ['高铁', '航天', '绿色转型', '文化传承'],
    accent: '#67dccb',
    accentRgb: '103, 220, 203',
    scarf: '#ffb24a',
    canvasLabel: '朝阳下的现代中国：高铁驶过城市天际线，空间站掠过天空，风机与草地在绿道上铺展，一只鹈鹕继续向前骑行。',
  },
];
