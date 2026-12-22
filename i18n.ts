export type Lang = 'en' | 'zh'

const dict: Record<Lang, Record<string, string>> = {
  en: {
    openTour: 'Career',
    openOnline: 'Online',
    openProfile: 'Profile',
    openShop: 'Workshop',
    pickTrackLabel: 'TRACK ›',
    controlsLabel: 'Controls',
    qualiLabel: 'Qualifying lap',
    aiLabel: 'AI Cars',
    startBtn: 'DRIVE  →',
    pitSoft: 'PIT SOFT',
    pitWet: 'PIT WET',
    pitCancel: 'CANCEL',
    standard: 'STANDARD',
    soft: 'SOFT',
    wet: 'WET',
    drsOpen: 'DRS OPEN',
    drsArmed: 'DRS ARMED',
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
    mode0: 'F1 Grand Prix',
    mode1: 'Free drive',
    mode2: 'Hot pursuit',
    mode3: 'Neon relay',
    hairpinL: 'HAIRPIN LEFT',
    hairpinR: 'HAIRPIN RIGHT',
    sharpL: 'SHARP LEFT',
    sharpR: 'SHARP RIGHT',
    chicane: 'S-BENDS / CHICANE',
    towerPos: 'POS',
    towerDriver: 'DRIVER',
    towerTyre: 'TYRE',
    towerGap: 'GAP',
    rearView: 'REAR VIEW',
    pickerTitle: 'Choose track',
    pickerEyebrow: '2026 WORLD CHAMPIONSHIP /// 24 CIRCUITS',
    stageConfirm: 'RACE HERE →',
    stageLength: 'LENGTH',
    stageElevation: 'ELEVATION',
    newBest: 'NEW BEST',
    raceFinished: 'RACE FINISHED',
    restartBtn: 'Restart',
    homeBtn: 'Main menu',
    autoBrakeLabel: 'Auto brake',
  },
  zh: {
    openTour: '生涯',
    openOnline: '联机',
    openProfile: '个人资料',
    openShop: '改装工坊',
    pickTrackLabel: '赛道 ›',
    controlsLabel: '控制',
    qualiLabel: '排位赛单圈',
    aiLabel: 'AI 车辆',
    startBtn: '开始驾驶  →',
    pitSoft: '进站软胎',
    pitWet: '进站雨胎',
    pitCancel: '取消进站',
    standard: '标准胎',
    soft: '软胎',
    wet: '雨胎',
    drsOpen: 'DRS 开启',
    drsArmed: 'DRS 就绪',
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
    mode0: 'F1 大奖赛',
    mode1: '自由驾驶',
    mode2: '极速追击',
    mode3: '霓虹接力',
    hairpinL: '左发卡大弯',
    hairpinR: '右发卡大弯',
    sharpL: '左急弯',
    sharpR: '右急弯',
    chicane: '连续 S 弯',
    towerPos: '名次',
    towerDriver: '车手',
    towerTyre: '轮胎',
    towerGap: '差距',
    rearView: '后视镜',
    pickerTitle: '选择赛道',
    pickerEyebrow: '2026 世界锦标赛 /// 24 条 F1 赛道',
    stageConfirm: '选择此赛道 →',
    stageLength: '赛道全长',
    stageElevation: '海拔落差',
    newBest: '刷新纪录',
    raceFinished: '比赛结束',
    restartBtn: '重新开始',
    homeBtn: '返回主菜单',
    autoBrakeLabel: '自动刹车辅助',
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
  set('pickTrackLabel', 'pickTrackLabel')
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
  set('pickerTitle', 'pickerTitle')
  set('stageConfirm', 'stageConfirm')
  set('personalBest', 'newBest')
  set('chequered', 'raceFinished')
  set('reset', 'restartBtn')
  set('home', 'homeBtn')
  set('autoBrakeLabel', 'autoBrakeLabel')
  const eyebrow = document.querySelector('.pickerEyebrow')
  if (eyebrow) eyebrow.textContent = t(lang, 'pickerEyebrow')
  const stageLabels = document.querySelectorAll('.stageStats small')
  if (stageLabels[0]) stageLabels[0].textContent = t(lang, 'stageLength')
  if (stageLabels[1]) stageLabels[1].textContent = t(lang, 'stageElevation')
  const rmTag = document.querySelector('#rearMirror .rmTag')
  if (rmTag) rmTag.textContent = t(lang, 'rearView')
  const twHead = document.querySelectorAll('#f1Tower .twHead span')
  if (twHead[0]) twHead[0].textContent = t(lang, 'towerPos')
  if (twHead[1]) twHead[1].textContent = t(lang, 'towerDriver')
  if (twHead[2]) twHead[2].textContent = t(lang, 'towerGap')
  const fbHead = document.querySelectorAll('#finishBoard .fbHead span')
  if (fbHead[0]) fbHead[0].textContent = t(lang, 'towerPos')
  if (fbHead[1]) fbHead[1].textContent = t(lang, 'towerDriver')
  if (fbHead[2]) fbHead[2].textContent = t(lang, 'towerTyre')
  if (fbHead[3]) fbHead[3].textContent = t(lang, 'towerGap')
  const langBtn = document.getElementById('langToggle')
  if (langBtn) langBtn.textContent = lang === 'en' ? '中文' : 'EN'
}
