export type Lang = 'en' | 'zh' | 'ja' | 'es' | 'fr' | 'ms'

export const supportedLangs: readonly Lang[] = ['en', 'zh', 'ja', 'es', 'fr', 'ms']

const dict: Record<Lang, Record<string, string>> = {
  en: {
    openTour: 'Season',
    tabWdc: '2026 WDC',
    openOnline: 'Online',
    openProfile: 'Profile',
    openShop: 'Showroom',
    pickTrackLabel: 'TRACK ›',
    settingsLabel: 'Settings',
    settingsTitle: 'Settings',
    soundSettingLabel: 'Sound & Volume',
    langSettingLabel: 'Language',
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
    manualLabel: 'Manual gearbox',
    autoBrakeLabel: 'Auto brake',
    lineLabel: 'Racing line',
    filmsLabel: 'Cinematics',
    defaultKeysBtn: 'Restore defaults',
    applyKeysBtn: 'Save changes',
  },
  zh: {
    openTour: '赛季',
    tabWdc: '2026 积分榜',
    openOnline: '联机',
    openProfile: '个人资料',
    openShop: '展厅',
    pickTrackLabel: '赛道 ›',
    settingsLabel: '设置',
    settingsTitle: '设置',
    soundSettingLabel: '声音与音量',
    langSettingLabel: '语言',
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
    manualLabel: '手动换挡',
    autoBrakeLabel: '自动刹车辅助',
    lineLabel: '最佳行车线',
    filmsLabel: '过场动画',
    defaultKeysBtn: '恢复默认',
    applyKeysBtn: '保存设置',
  },
  ja: {
    openTour: 'シーズン',
    tabWdc: '2026 選手権',
    openOnline: 'オンライン',
    openProfile: 'プロフィール',
    openShop: 'ショールーム',
    pickTrackLabel: 'コース ›',
    settingsLabel: '設定',
    settingsTitle: '設定',
    soundSettingLabel: 'サウンド・音量',
    langSettingLabel: '言語',
    controlsLabel: '操作設定',
    qualiLabel: '予選ラップ',
    aiLabel: 'AI マシン',
    startBtn: '出走  →',
    pitSoft: 'ソフト交換',
    pitWet: 'ウェット交換',
    pitCancel: 'ピット取消',
    standard: 'スタンダード',
    soft: 'ソフト',
    wet: 'ウェット',
    drsOpen: 'DRS 作動',
    drsArmed: 'DRS 待機',
    createRoom: '部屋を作成',
    joinRoom: '参加',
    copyCode: 'コードコピー',
    lobbyLeave: '退出',
    lobbyStart: 'レース開始',
    tabSignIn: 'ログイン',
    tabSignUp: '新規登録',
    authSubmitIn: 'ログイン',
    authSubmitUp: 'アカウント作成',
    profSaveName: '名前を変更',
    syncCloud: '今すぐ同期',
    signOutBtn: 'ログアウト',
    onlineTitle: 'オンライン対戦',
    profileTitle: 'ドライバー情報',
    mode0: 'F1 グランプリ',
    mode1: 'フリー走行',
    mode2: 'ホットパースート',
    mode3: 'ネオンリレー',
    hairpinL: '左ヘアピン',
    hairpinR: '右ヘアピン',
    sharpL: '左急カーブ',
    sharpR: '右急カーブ',
    chicane: 'シケイン',
    towerPos: '順位',
    towerDriver: 'ドライバー',
    towerTyre: 'タイヤ',
    towerGap: '差',
    rearView: 'リアビュー',
    pickerTitle: 'サーキット選択',
    pickerEyebrow: '2026 世界選手権 /// 全24サーキット',
    stageConfirm: 'ここでレース →',
    stageLength: '全長',
    stageElevation: '高低差',
    newBest: '自己ベスト',
    raceFinished: 'レース終了',
    restartBtn: 'リスタート',
    homeBtn: 'メインメニュー',
    manualLabel: 'マニュアルギア',
    autoBrakeLabel: 'オートブレーキ',
    lineLabel: 'レーシングライン',
    filmsLabel: 'シネマティック',
    defaultKeysBtn: '初期設定に戻す',
    applyKeysBtn: '保存する',
  },
  es: {
    openTour: 'Temporada',
    tabWdc: 'Mundial 2026',
    openOnline: 'En línea',
    openProfile: 'Perfil',
    openShop: 'Galería',
    pickTrackLabel: 'PISTA ›',
    settingsLabel: 'Ajustes',
    settingsTitle: 'Ajustes',
    soundSettingLabel: 'Sonido y volumen',
    langSettingLabel: 'Idioma',
    controlsLabel: 'Controles',
    qualiLabel: 'Vuelta clasificatoria',
    aiLabel: 'Autos IA',
    startBtn: 'CONDUCIR  →',
    pitSoft: 'BOX BLANDOS',
    pitWet: 'BOX LLUVIA',
    pitCancel: 'CANCELAR',
    standard: 'ESTÁNDAR',
    soft: 'BLANDO',
    wet: 'LLUVIA',
    drsOpen: 'DRS ABIERTO',
    drsArmed: 'DRS LISTO',
    createRoom: 'Crear sala',
    joinRoom: 'Unirse',
    copyCode: 'Copiar código',
    lobbyLeave: 'Salir',
    lobbyStart: 'Iniciar carrera',
    tabSignIn: 'Iniciar sesión',
    tabSignUp: 'Crear cuenta',
    authSubmitIn: 'Iniciar sesión',
    authSubmitUp: 'Crear cuenta',
    profSaveName: 'Actualizar nombre',
    syncCloud: 'Sincronizar',
    signOutBtn: 'Cerrar sesión',
    onlineTitle: 'Carrera en línea',
    profileTitle: 'Perfil de piloto',
    mode0: 'F1 Gran Premio',
    mode1: 'Conducción libre',
    mode2: 'Persecución',
    mode3: 'Relevo neón',
    hairpinL: 'HORQUILLA IZQ.',
    hairpinR: 'HORQUILLA DER.',
    sharpL: 'CURVA CERRADA IZQ.',
    sharpR: 'CURVA CERRADA DER.',
    chicane: 'CHICANE / ESES',
    towerPos: 'POS',
    towerDriver: 'PILOTO',
    towerTyre: 'NEUM.',
    towerGap: 'DIF.',
    rearView: 'RETROVISOR',
    pickerTitle: 'Elegir circuito',
    pickerEyebrow: 'CAMPEONATO MUNDIAL 2026 /// 24 CIRCUITOS',
    stageConfirm: 'CORRER AQUÍ →',
    stageLength: 'LONGITUD',
    stageElevation: 'ELEVACIÓN',
    newBest: 'NUEVO RÉCORD',
    raceFinished: 'CARRERA FINALIZADA',
    restartBtn: 'Reiniciar',
    homeBtn: 'Menú principal',
    manualLabel: 'Cambio manual',
    autoBrakeLabel: 'Freno automático',
    lineLabel: 'Línea de carrera',
    filmsLabel: 'Cinemáticas',
    defaultKeysBtn: 'Restaurar',
    applyKeysBtn: 'Guardar cambios',
  },
  fr: {
    openTour: 'Saison',
    tabWdc: 'Chpt 2026',
    openOnline: 'En ligne',
    openProfile: 'Profil',
    openShop: 'Showroom',
    pickTrackLabel: 'CIRCUIT ›',
    settingsLabel: 'Paramètres',
    settingsTitle: 'Paramètres',
    soundSettingLabel: 'Son et volume',
    langSettingLabel: 'Langue',
    controlsLabel: 'Contrôles',
    qualiLabel: 'Tour de qualif',
    aiLabel: 'Voitures IA',
    startBtn: 'PILOTER  →',
    pitSoft: 'STAND TENDRE',
    pitWet: 'STAND PLUIE',
    pitCancel: 'ANNULER',
    standard: 'STANDARD',
    soft: 'TENDRE',
    wet: 'PLUIE',
    drsOpen: 'DRS OUVERT',
    drsArmed: 'DRS PRÊT',
    createRoom: 'Créer un salon',
    joinRoom: 'Rejoindre',
    copyCode: 'Copier le code',
    lobbyLeave: 'Quitter',
    lobbyStart: 'Lancer la course',
    tabSignIn: 'Connexion',
    tabSignUp: 'Créer un compte',
    authSubmitIn: 'Connexion',
    authSubmitUp: 'Créer un compte',
    profSaveName: 'Modifier le nom',
    syncCloud: 'Synchroniser',
    signOutBtn: 'Déconnexion',
    onlineTitle: 'Course en ligne',
    profileTitle: 'Profil pilote',
    mode0: 'F1 Grand Prix',
    mode1: 'Conduite libre',
    mode2: 'Poursuite',
    mode3: 'Relais néon',
    hairpinL: 'ÉPINGLE GAUCHE',
    hairpinR: 'ÉPINGLE DROITE',
    sharpL: 'VIRAGE SERRÉ G.',
    sharpR: 'VIRAGE SERRÉ D.',
    chicane: 'CHICANE / S',
    towerPos: 'POS',
    towerDriver: 'PILOTE',
    towerTyre: 'PNEU',
    towerGap: 'ÉCART',
    rearView: 'RÉTROVISEUR',
    pickerTitle: 'Choisir un circuit',
    pickerEyebrow: 'CHAMPIONNAT DU MONDE 2026 /// 24 CIRCUITS',
    stageConfirm: 'ROULER ICI →',
    stageLength: 'LONGUEUR',
    stageElevation: 'DÉNIVELÉ',
    newBest: 'NOUVEAU RECORD',
    raceFinished: 'COURSE TERMINÉE',
    restartBtn: 'Recommencer',
    homeBtn: 'Menu principal',
    manualLabel: 'Boîte manuelle',
    autoBrakeLabel: 'Freinage auto',
    lineLabel: 'Trajectoire idéale',
    filmsLabel: 'Cinématiques',
    defaultKeysBtn: 'Réinitialiser',
    applyKeysBtn: 'Enregistrer',
  },
  ms: {
    openTour: 'Musim',
    tabWdc: 'Kejuaraan 2026',
    openOnline: 'Dalam Talian',
    openProfile: 'Profil',
    openShop: 'Bilik Pameran',
    pickTrackLabel: 'LITAR ›',
    settingsLabel: 'Tetapan',
    settingsTitle: 'Tetapan',
    soundSettingLabel: 'Bunyi & Kelantangan',
    langSettingLabel: 'Bahasa',
    controlsLabel: 'Kawalan',
    qualiLabel: 'Pusingan Kelayakan',
    aiLabel: 'Kereta AI',
    startBtn: 'PANDU  →',
    pitSoft: 'PIT LEMBUT',
    pitWet: 'PIT BASAH',
    pitCancel: 'BATAL',
    standard: 'STANDARD',
    soft: 'LEMBUT',
    wet: 'BASAH',
    drsOpen: 'DRS DIBUKA',
    drsArmed: 'DRS SEDIA',
    createRoom: 'Cipta Bilik',
    joinRoom: 'Sertai',
    copyCode: 'Salin kod',
    lobbyLeave: 'Keluar',
    lobbyStart: 'Mula Perlumbaan',
    tabSignIn: 'Log Masuk',
    tabSignUp: 'Daftar Akaun',
    authSubmitIn: 'Log Masuk',
    authSubmitUp: 'Daftar Akaun',
    profSaveName: 'Kemas kini nama',
    syncCloud: 'Segerak Sekarang',
    signOutBtn: 'Log Keluar',
    onlineTitle: 'Perlumbaan Dalam Talian',
    profileTitle: 'Profil Pemandu',
    mode0: 'F1 Grand Prix',
    mode1: 'Pemanduan Bebas',
    mode2: 'Kejar Pantas',
    mode3: 'Geganti Neon',
    hairpinL: 'SELEKOH TAJAM KIRI',
    hairpinR: 'SELEKOH TAJAM KANAN',
    sharpL: 'SELEKOH KIRI',
    sharpR: 'SELEKOH KANAN',
    chicane: 'SIKU-S / CHICANE',
    towerPos: 'KED',
    towerDriver: 'PEMANDU',
    towerTyre: 'TAYAR',
    towerGap: 'JURANG',
    rearView: 'PANDANGAN BELAKANG',
    pickerTitle: 'Pilih Litar',
    pickerEyebrow: 'KEJUARAAN DUNIA 2026 /// 24 LITAR',
    stageConfirm: 'LUMBA DI SINI →',
    stageLength: 'PANJANG',
    stageElevation: 'KETINGGIAN',
    newBest: 'REKOD BAHARU',
    raceFinished: 'PERLUMBAAN TAMAT',
    restartBtn: 'Mula Semula',
    homeBtn: 'Menu Utama',
    manualLabel: 'Gear manual',
    autoBrakeLabel: 'Brek automatik',
    lineLabel: 'Garis perlumbaan',
    filmsLabel: 'Sinematik',
    defaultKeysBtn: 'Pulih lalai',
    applyKeysBtn: 'Simpan tetapan',
  },
}

export function loadLang(): Lang {
  try {
    const raw = localStorage.getItem('neon.lang')
    if (raw && (supportedLangs as readonly string[]).includes(raw)) return raw as Lang
    return 'en'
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
  return dict[lang]?.[key] ?? dict.en[key] ?? key
}

export function applyLang(lang: Lang) {
  const set = (id: string, key: string) => {
    const el = document.getElementById(id)
    if (el) el.textContent = t(lang, key)
  }
  set('openTour', 'openTour')
  set('tabWdc', 'tabWdc')
  set('openOnline', 'openOnline')
  set('openProfile', 'openProfile')
  set('pickTrackLabel', 'pickTrackLabel')
  const shopSpan = document.querySelector('#openShop span')
  if (shopSpan) shopSpan.textContent = t(lang, 'openShop')
  const ctrlSpan = document.querySelector('#editKeys span')
  if (ctrlSpan) ctrlSpan.textContent = t(lang, 'settingsLabel')
  set('keysTitle', 'settingsTitle')
  set('soundSettingLabel', 'soundSettingLabel')
  set('langSettingLabel', 'langSettingLabel')
  set('manualLabel', 'manualLabel')
  set('autoBrakeLabel', 'autoBrakeLabel')
  set('lineLabel', 'lineLabel')
  set('filmsLabel', 'filmsLabel')
  set('defaultKeys', 'defaultKeysBtn')
  set('applyKeys', 'applyKeysBtn')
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
  const langSelect = document.getElementById('langSelect') as HTMLSelectElement | null
  if (langSelect) langSelect.value = lang
}
