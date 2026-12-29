// VLAMSPOOR — game content. All copy is in Afrikaans (with a little Karoo tongue-in-cheek).

export const SEASON = {
  name: 'Karoo-beker',
  track: 'Karoo Skietbaan',
  distance: '402 meter',
  tagline: 'Stof. Brand. Glorie.',
};

export const PAINTS = [
  { id: 'oranje', name: 'Karoo Oranje', body: '#ef7a26', light: '#ffb05a', dark: '#a84612', stripe: '#f8ecd9', accent: '#171513', rim: '#ead2a2' },
  { id: 'groen', name: 'Protea Groen', body: '#1f7d57', light: '#49b585', dark: '#0d4933', stripe: '#f4e7cf', accent: '#f0b43c', rim: '#e8d2a3' },
  { id: 'blou', name: 'Blou Trein', body: '#24599a', light: '#5b93d6', dark: '#102f5d', stripe: '#f3b23e', accent: '#f6ead7', rim: '#d9d6cd' },
  { id: 'rooi', name: 'Rooi Koppie', body: '#c63d2d', light: '#ef7356', dark: '#721a16', stripe: '#f7e6c9', accent: '#f4b63f', rim: '#e8d2a3' },
  { id: 'swart', name: 'Nagskof', body: '#24252b', light: '#4c4e58', dark: '#0c0c10', stripe: '#f0b43c', accent: '#f0b43c', rim: '#c9a159' },
  { id: 'room', name: 'Ouma se Kar', body: '#e9d6b0', light: '#fff1cf', dark: '#9d8256', stripe: '#1f7d57', accent: '#1f7d57', rim: '#6e6a62' },
];

export const PLAYER_BASE = {
  name: 'Die Kalahari Kou',
  model: '1993 Volkswagen Citi Golf 1.3 L Shuttle',
  photo: 'assets/vehicles/vw-citi-36008.webp',
  stock: '16C915400',
  number: '27',
  shape: 'hatch',
};

export const UPGRADES = [
  {
    id: 'enjin',
    name: 'Enjin',
    icon: 'engine',
    desc: 'Meer perde onder die enjinkap. Elke vlak voeg 25 Nm by.',
    unit: 'Nm',
    costs: [550, 950, 1500, 2300, 3400],
    values: [320, 345, 370, 395, 420, 450],
    valueLabel: (v) => `${v} Nm`,
  },
  {
    id: 'turbo',
    name: 'Turbo',
    icon: 'turbo',
    desc: 'Gedwonge lug, meer druk, meer gebrul. +8% krag per vlak.',
    unit: '%',
    costs: [700, 1300, 2100, 3200],
    values: [1, 1.08, 1.16, 1.25, 1.34],
    valueLabel: (v) => `${Math.round(v * 100)}%`,
  },
  {
    id: 'bande',
    name: 'Sleepbande',
    icon: 'tire',
    desc: 'Sagte bande wat die krag op die teer sit. Meer greep by wegspring.',
    unit: '',
    costs: [450, 900, 1500, 2300],
    values: [0.98, 1.04, 1.1, 1.17, 1.24],
    valueLabel: (v) => `${v.toFixed(2)} greep`,
  },
  {
    id: 'gewig',
    name: 'Gewig',
    icon: 'weight',
    desc: 'Stroop die oortollige kilo’s en die roll cage. Ligter is vinniger.',
    unit: 'kg',
    costs: [400, 800, 1350, 2100],
    values: [1300, 1270, 1240, 1205, 1160],
    valueLabel: (v) => `${v} kg`,
  },
  {
    id: 'stikstof',
    name: 'Stikstof',
    icon: 'nos',
    desc: 'Groter bottel, langer brand. Tik NOS in die ren vir ’n yslike hupstoot.',
    unit: 's',
    costs: [600, 1100, 1800],
    values: [
      { mult: 1.28, cap: 2.0 },
      { mult: 1.34, cap: 2.6 },
      { mult: 1.4, cap: 3.1 },
      { mult: 1.46, cap: 3.6 },
    ],
    valueLabel: (v) => `${v.cap.toFixed(1)} s • ×${v.mult.toFixed(2)}`,
  },
];

export const OPPONENTS = [
  {
    id: 'petrol-pete',
    name: 'Petrol Pete',
    car: 'Geelblits',
    model: '1995 Volkswagen Golf 3 GTI 2.0 8V',
    town: 'Beaufort-Wes',
    stars: 1,
    reward: 1800,
    quote: 'My klein geel blitsie gaan jou stof laat sluk, boetie.',
    defeatLine: 'Sjuut... daai ou Kou loop beter as wat hy lyk. Ek koop volgende ronde ’n groter carburateur.',
    winLine: 'Geel is vinniger. Dis wetenskap, my ma het dit gesê.',
    carSpec: {
      shape: 'hatch', number: '07', body: '#f2b632', light: '#ffd978', dark: '#a86a0d', photo: 'assets/vehicles/vw-golf3-gti-1995.webp', stock: 'E38C09654',
      stripe: '#1c1b1a', accent: '#1c1b1a', rim: '#d8d4ca', spoiler: true, stripeStyle: 'side',
    },
    perf: { torque: 278, mass: 1210, grip: 0.9, turboMult: 1, nosMult: 1, nosCapacity: 0 },
    ai: { reaction: [0.34, 0.45], shiftRpm: 7050, shiftJitter: 70, nosAt: 999 },
  },
  {
    id: 'oom-dawie',
    name: 'Oom Dawie',
    car: 'Die Dorsvlegel',
    model: '2013 Toyota Hilux 3.0 D-4d Raider 4x4',
    town: 'Loxton',
    stars: 2,
    reward: 2500,
    quote: 'Hierdie bakkiesleep nie net koring nie, seun. Hy sleep ook tiete.',
    defeatLine: 'Nou kyk, daai ding van jou kan maar. Kom drink ’n koffie by Oom, jy het dit verdien.',
    winLine: 'Moet nooit ’n bakkie onderskat wat al drie oeste oorleef het nie.',
    carSpec: {
      shape: 'bakkie', number: '22', body: '#7f9253', light: '#b1c27c', dark: '#3f4f29', photo: 'assets/vehicles/toyota-hilux-36008.webp', stock: 'DC0713366',
      stripe: '#f1e3c3', accent: '#f1e3c3', rim: '#d8d4ca', rollbar: true, stripeStyle: 'side',
    },
    perf: { torque: 338, mass: 1480, grip: 0.97, turboMult: 1.08, nosMult: 1.25, nosCapacity: 2.0 },
    ai: { reaction: [0.27, 0.38], shiftRpm: 7000, shiftJitter: 70, nosAt: 90 },
  },
  {
    id: 'nandi-nyala',
    name: 'Nandi Nyala',
    car: 'Swart Mamba',
    model: '2005 BMW 3 Series 330i (E90)',
    town: 'Prins Albert',
    stars: 3,
    reward: 3800,
    quote: 'Swart is nie net vir die nag nie. Dit is vir die flits wat jy laas sien.',
    defeatLine: 'Jou reaksie was skerper as myne. Onthou my naam, want ek kom terug.',
    winLine: 'Die mamba byt altyd twee keer. Jy het net een keer gesien.',
    carSpec: {
      shape: 'sedan', number: '13', body: '#20242a', light: '#4d5763', dark: '#08090b', photo: 'assets/vehicles/bmw-330i-2005.webp', stock: '8E4C09421',
      stripe: '#2fae72', accent: '#d9b24c', rim: '#c9a159', stripeStyle: 'dual', spoiler: true, scoop: true,
    },
    perf: { torque: 322, mass: 1270, grip: 1.03, turboMult: 1.09, nosMult: 1.25, nosCapacity: 2.0 },
    ai: { reaction: [0.23, 0.32], shiftRpm: 7150, shiftJitter: 80, nosAt: 80 },
  },
  {
    id: 'vaal-vlam',
    name: 'Vaal Vlam',
    car: 'Rooi Duiwel',
    model: '2019 Volkswagen Golf 7 GTI 2.0 TSI DSG',
    town: 'Parys',
    stars: 4,
    reward: 5500,
    quote: 'Ek het die Vaal se vlamme ingesluk. Jy gaan warm kry op daai teer.',
    defeatLine: 'Vervloek! Daai oranje blits het my asem weggeneem. Gaaf gery, man.',
    winLine: 'Die Duiwel lag laaste. Groet vir die ouens in die stof.',
    carSpec: {
      shape: 'hatch', number: '44', body: '#c83425', light: '#f06d4c', dark: '#6c1511', photo: 'assets/vehicles/vw-golf7-36008.webp', stock: '88AF05272',
      stripe: '#f4b53c', accent: '#f4b53c', rim: '#e6c17d', stripeStyle: 'dual', spoiler: true, scoop: true, flames: true,
    },
    perf: { torque: 380, mass: 1350, grip: 1.08, turboMult: 1.18, nosMult: 1.3, nosCapacity: 2.2 },
    ai: { reaction: [0.18, 0.27], shiftRpm: 7220, shiftJitter: 80, nosAt: 75 },
  },
  {
    id: 'karookoning',
    name: 'Die Karookoning',
    car: 'Goudkoors',
    model: '2026 Chery Tiggo 4 PRO 1.5 Comfort CVT',
    town: 'Die Groot Karoo',
    stars: 5,
    reward: 9000,
    quote: 'Baie het al probeer. Hulle name staan in die stof geskryf. Kom skryf joune.',
    defeatLine: 'Die kroon is swaar, seun. Dis tyd dat iemand anders hom dra. Dra hom mooi.',
    winLine: 'Die Karoo buig net voor die son. Jy is nog nie warm genoeg nie.',
    carSpec: {
      shape: 'sedan', number: '01', body: '#dfa52c', light: '#ffe08a', dark: '#7a5210', photo: 'assets/vehicles/chery-tiggo4pro-36008.webp', stock: '083211337',
      stripe: '#171513', accent: '#171513', rim: '#f1e3bd', stripeStyle: 'dual', spoiler: true, scoop: true, crown: true,
    },
    perf: { torque: 422, mass: 1280, grip: 1.14, turboMult: 1.25, nosMult: 1.36, nosCapacity: 2.4 },
    ai: { reaction: [0.14, 0.22], shiftRpm: 7300, shiftJitter: 60, nosAt: 70 },
  },
];

// Fictional driver personas race real South African-market cars from WeBuyCars listings.
// No manufacturer sponsorship is implied.
export const ERA_CARS = [
  { era: '1990–1999', label: 'Die negentigs', inspiration: 'Citi Golf · Golf 3 GTI', color: '#ef7a26' },
  { era: '2000–2009', label: 'Die tweeduisends', inspiration: 'BMW 330i · 3-reeks', color: '#1f7d57' },
  { era: '2010–2019', label: 'Die 2010’s', inspiration: 'Hilux · Golf 7 GTI', color: '#24599a' },
  { era: '2020–2026', label: 'Nou', inspiration: '2026 Tiggo 4 PRO', color: '#c63d2d' },
];

export const VEHICLE_SOURCE = 'https://www.webuycars.co.za/cars-for-sale';

export const HOWTO_STEPS = [
  {
    key: '01',
    title: 'Wag vir GROEN',
    text: 'Kyk na die ligte. Druk en HOU die gaspedaal ingedruk sodra die groen lig flits. Spring jy te vroeg, dan is dit rooilig en verloor jy dadelik.',
    keys: ['SPASIE', 'GAS-knop'],
  },
  {
    key: '02',
    title: 'Skakel in die groen strook',
    text: 'Die ratsnaald klim tot 7 800 rpm. Tik skakel wanneer die naald in die groen strook (6 600–7 750 rpm) is. ’n Perfekte skakel gee jou ’n hupstoot; te vroeg of te laat kos jou tyd.',
    keys: ['↑ of SHIFT', 'SKAKEL-knop'],
  },
  {
    key: '03',
    title: 'Los die stikstof',
    text: 'Van die tweede rat af kan jy een keer per ren die stikstofbottel oopdraai vir ’n yslike hupstoot. Bewaar dit vir wanneer jy die meeste spoed het.',
    keys: ['N', 'NOS-knop'],
  },
];

export const RIVAL_TIPS = {
  intro: 'Hou die gas plat. Die wenner vat die beker, die verloorder vat die stof.',
};
