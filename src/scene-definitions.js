export const sceneDefinitions = {
  city: {
    title: '澳門街區', subtitle: 'Heritage above. Stories below.', eyebrow: 'MACAO / CITY IN SECTION',
    intro: '葡式街屋、大三巴與金色天際線。\n沿著輕軌，走進城市的另一面。',
    note: '地標拼接 · 非真實線網', accent: '#dfb782',
    description: '澳門意象夜間街區：大三巴、葡式街屋、新葡京意象、科學館與地下輕軌藝術剖面。',
    services: ['澳門輕軌', '交叉隧道'], badges: ['L', 'B'], activityLabel: '地面號誌',
    views: {
      overview: { label: '全景剖面', en: 'MACAO MINIATURE', icon: '◎', target: [0, 3.5, 0], eye: [42, 31, 54], caption: '一座澳門，盛著幾個世紀的光。' },
      street: { label: '世遺街區', en: 'HERITAGE & LIGHT', icon: 'G', target: [-2, 11, -3], eye: [24, 24, 32], caption: '葡式碎石路，連起街坊日常與城市地標。' },
      concourse: { label: '車站大堂', en: 'LRT CONCOURSE', icon: 'B1', target: [-2, 2.9, 2], eye: [17, 12, 33], caption: '拍卡、入閘，沿扶手電梯走向月台。' },
      platform: { label: '輕軌月台', en: 'OCEAN CRUISER', icon: 'B2', target: [0, -1.45, 5], eye: [19, 6, 33], caption: '藍白輕軌停靠，下一段旅程即將開始。' },
      deep: { label: '概念隧道', en: 'ARTISTIC SECTION', icon: 'B3', target: [6, -6.8, 5], eye: [24, 1.5, 32], caption: '地層與管線之間，是藝術構想中的交叉隧道。' },
    },
  },
  harbour: {
    title: '氹仔碼頭', subtitle: 'Where the city meets the sea.', eyebrow: 'MACAO / TAIPA FERRY TERMINAL',
    intro: '候船大堂的暖光，映在深藍海面。\n高速客船靠岸，又帶著旅人出發。',
    note: '氹仔客運碼頭意象 · 比例經藝術壓縮', accent: '#8ec8cc',
    description: '氹仔客運碼頭意象：候船大堂、登船廊橋、雙體高速客船與海面航跡的互動微縮場景。',
    services: ['高速客船', '碼頭動態'], badges: ['F', 'P'], activityLabel: '旅客流動',
    views: {
      overview: { label: '碼頭全景', en: 'HARBOUR AT NIGHT', icon: '◎', target: [0, 2, 0], eye: [42, 32, 52], caption: '海風與燈火，把抵達和出發寫成同一幅夜景。' },
      terminal: { label: '候船大堂', en: 'DEPARTURE HALL', icon: 'T', target: [0, 3, -7], eye: [21, 19, 26], caption: '辦理手續、等候登船，旅程在大堂裡交會。' },
      pier: { label: '登船廊橋', en: 'BOARDING PIER', icon: 'P', target: [0, 1, 1], eye: [21, 14, 26], caption: '客船泊穩，旅客沿廊橋走向船艙。' },
      sea: { label: '海上航跡', en: 'FERRIES & WAKE', icon: 'F', target: [0, .5, 8], eye: [25, 12, 36], caption: '一道航跡，慢慢消失在珠江口的夜色裡。' },
      section: { label: '岸線剖面', en: 'QUAY & SEABED', icon: 'S', target: [0, -.5, 2], eye: [29, 7, 35], caption: '海堤、樁基與水線，托起一座往來不息的碼頭。' },
    },
  },
  airport: {
    title: '澳門機場', subtitle: 'A runway beyond the shoreline.', eyebrow: 'MACAO / INTERNATIONAL AIRPORT',
    intro: '海上跑道延伸向遠方，客運大樓仍然明亮。\n從著陸到起飛，看一段旅程重新開始。',
    note: '海上機場意象 · 非實際航班或空管模擬', accent: '#b7c7e4',
    description: '澳門國際機場意象：海上跑道、滑行橋、客運大樓、控制塔與循環降落、滑行及起飛的客機。',
    services: ['航班循環', '停機坪'], badges: ['A', 'G'], activityLabel: '地勤作業',
    views: {
      overview: { label: '機場全景', en: 'AIRPORT BY THE SEA', icon: '◎', target: [0, 2, 0], eye: [45, 34, 54], caption: '跑道在海上，城市在身後，旅程在眼前。' },
      terminal: { label: '客運大樓', en: 'PASSENGER TERMINAL', icon: 'T', target: [0, 3, -8], eye: [22, 20, 28], caption: '玻璃幕牆後的燈火，等候每一位抵達的旅人。' },
      apron: { label: '停機坪', en: 'APRON & GATES', icon: 'G', target: [0, 1.5, -2], eye: [20, 15, 29], caption: '登機、裝卸行李，地勤為下一程做好準備。' },
      runway: { label: '海上跑道', en: 'LANDING & TAKEOFF', icon: 'R', target: [0, 1, 8], eye: [28, 11, 37], caption: '跑道燈延伸入夜色，客機沿海面徐徐下降。' },
      tower: { label: '控制塔岸線', en: 'TOWER & TAXIWAY', icon: 'C', target: [8, 4, -2], eye: [35, 17, 27], caption: '越過滑行橋，從海上跑道回到客運大樓。' },
    },
  },
};
