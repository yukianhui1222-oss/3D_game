export type Lang = 'en' | 'zh'

const dict: Record<Lang, Record<string, string>> = {
  en: {
    openTour: 'Career',
    openOnline: 'Online',
    openProfile: 'Profile',
    openShop: 'Workshop',
    controlsLabel: 'Controls',
    qualiLabel: 'Qualifying lap',
    aiLabel: 'AI Cars',
    startBtn: 'DRIVE  →',
    pitSoft: 'PIT SOFT',
    pitWet: 'PIT WET',
    pitCancel: 'CANCEL',
    createRoom: 'Create Room',
    joinRoom: 'Join',
    copyCode: 'Copy code',
    lobbyLeave: 'Leave',
    lobbyStart: 'Start Race',
    tabSignIn: 'Sign In',
    tabSignUp: 'Create Account',
    authSubmitIn: 'Sign In',
    authSubmitUp: 'Create Account',
    profSaveName: 'Update name',
    syncCloud: 'Sync Now',
    signOutBtn: 'Sign Out',
    onlineTitle: 'Online Race',
    profileTitle: 'Driver Profile',
    mode0: 'Circuit race',
    mode1: 'Free drive',
    mode2: 'Hot pursuit',
    mode3: 'Neon relay',
    hairpinL: 'HAIRPIN LEFT',
    hairpinR: 'HAIRPIN RIGHT',
    sharpL: 'SHARP LEFT',
    sharpR: 'SHARP RIGHT',
    chicane: 'S-BENDS / CHICANE',
  },
  zh: {
    openTour: '生涯',
    openOnline: '联机',
    openProfile: '个人资料',
    openShop: '改装工坊',
    controlsLabel: '控制',
    qualiLabel: '排位赛单圈',
    aiLabel: 'AI 车辆',
    startBtn: '开始驾驶  →',
    pitSoft: '进站软胎',
    pitWet: '进站雨胎',
    pitCancel: '取消进站',
    createRoom: '创建房间',
    joinRoom: '加入',
    copyCode: '复制房间码',
    lobbyLeave: '离开房间',
    lobbyStart: '开始比赛',
    tabSignIn: '登录',
    tabSignUp: '注册账号',
    authSubmitIn: '登录',
    authSubmitUp: '创建账号',
    profSaveName: '修改昵称',
    syncCloud: '立即同步',
    signOutBtn: '退出登录',
    onlineTitle: '多人联机',
    profileTitle: '车手档案',
    mode0: '赛道竞速',
    mode1: '自由驾驶',
    mode2: '极速追击',
    mode3: '霓虹接力',
    hairpinL: '左发卡大弯',
    hairpinR: '右发卡大弯',
    sharpL: '左急弯',
    sharpR: '右急弯',
    chicane: '连续 S 弯',
  },
}

export function loadLang(): Lang {
  try {
    return localStorage.getItem('neon.lang') === 'zh' ? 'zh' : 'en'
  } catch {
    return 'en'
  }
}

export function saveLang(lang: Lang) {
  try {
    localStorage.setItem('neon.lang', lang)
  } catch {}
}

export function t(lang: Lang, key: string): string {
  return dict[lang][key] ?? dict.en[key] ?? key
}

export function applyLang(lang: Lang) {
  const set = (id: string, key: string) => {
    const el = document.getElementById(id)
    if (el) el.textContent = t(lang, key)
  }
  set('openTour', 'openTour')
  set('openOnline', 'openOnline')
  const shopSpan = document.querySelector('#openShop span')
  if (shopSpan) shopSpan.textContent = t(lang, 'openShop')
  const ctrlSpan = document.querySelector('#editKeys span')
  if (ctrlSpan) ctrlSpan.textContent = t(lang, 'controlsLabel')
  const qualiSpan = document.querySelector('#qualiToggle span')
  if (qualiSpan) qualiSpan.textContent = t(lang, 'qualiLabel')
  set('aiLabel', 'aiLabel')
  set('pitSoft', 'pitSoft')
  set('pitWet', 'pitWet')
  set('pitCancel', 'pitCancel')
  set('createRoom', 'createRoom')
  set('joinRoom', 'joinRoom')
  set('copyCode', 'copyCode')
  set('lobbyLeave', 'lobbyLeave')
  set('lobbyStart', 'lobbyStart')
  set('tabSignIn', 'tabSignIn')
  set('tabSignUp', 'tabSignUp')
  set('profSaveName', 'profSaveName')
  set('syncCloud', 'syncCloud')
  set('signOutBtn', 'signOutBtn')
  set('onlineTitle', 'onlineTitle')
  set('profileTitle', 'profileTitle')
  const langBtn = document.getElementById('langToggle')
  if (langBtn) langBtn.textContent = lang === 'en' ? '中文' : 'EN'
}
