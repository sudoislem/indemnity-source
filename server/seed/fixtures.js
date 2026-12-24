import { CATEGORIES } from '../src/schemas.js';
import { wilayaByCode } from '../src/data/wilayas.js';
import { isInsideAlgeria } from '../src/utils/geo.js';

export const DEMO_PASSWORD = 'Citizen#2026';

export const demoAccounts = [
  {
    email: 'admin@indemnity.dz',
    password: 'Admin#2026',
    role: 'super_admin',
    firstName: 'Nadia',
    lastName: 'Belkacem',
    username: 'nadia.admin',
    phone: '0550100001',
    dateOfBirth: '1984-03-19',
    wilayaCode: '16',
    communeCode: '1601'
  },
  {
    email: 'employee@indemnity.dz',
    password: 'Employee#2026',
    role: 'employee',
    firstName: 'Karim',
    lastName: 'Haddad',
    username: 'karim.haddad',
    phone: '0550100002',
    dateOfBirth: '1989-11-02',
    wilayaCode: '16',
    communeCode: '1601'
  },
  {
    email: 'citizen@indemnity.dz',
    password: DEMO_PASSWORD,
    role: 'citizen',
    firstName: 'Amina',
    lastName: 'Bensalem',
    username: 'amina.bensalem',
    phone: '0550100003',
    dateOfBirth: '1992-06-24',
    wilayaCode: '06',
    communeCode: '601'
  },
  {
    email: 'yacine@indemnity.dz',
    password: DEMO_PASSWORD,
    role: 'citizen',
    firstName: 'Yacine',
    lastName: 'Ait Ahmed',
    username: 'yacine.aitahmed',
    phone: '0660100004',
    dateOfBirth: '1987-01-15',
    wilayaCode: '15',
    communeCode: '1501'
  },
  {
    email: 'lila@indemnity.dz',
    password: DEMO_PASSWORD,
    role: 'citizen',
    firstName: 'Lila',
    lastName: 'Mansouri',
    username: 'lila.mansouri',
    phone: '0770100005',
    dateOfBirth: '1995-09-08',
    wilayaCode: '18',
    communeCode: '1801'
  },
  {
    email: 'mourad@indemnity.dz',
    password: DEMO_PASSWORD,
    role: 'citizen',
    firstName: 'Mourad',
    lastName: 'Zerrouki',
    username: 'mourad.zerrouki',
    phone: '0550100006',
    dateOfBirth: '1979-12-01',
    wilayaCode: '10',
    communeCode: '1001'
  },
  {
    email: 'samira@indemnity.dz',
    password: DEMO_PASSWORD,
    role: 'citizen',
    firstName: 'Samira',
    lastName: 'Cherifi',
    username: 'samira.cherifi',
    phone: '0660100007',
    dateOfBirth: '1990-04-30',
    wilayaCode: '02',
    communeCode: '201'
  },
  {
    email: 'walid@indemnity.dz',
    password: DEMO_PASSWORD,
    role: 'citizen',
    firstName: 'Walid',
    lastName: 'Bourenane',
    username: 'walid.bourenane',
    phone: '0770100008',
    dateOfBirth: '1983-07-21',
    wilayaCode: '19',
    communeCode: '1901'
  },
  {
    email: 'naima@indemnity.dz',
    password: DEMO_PASSWORD,
    role: 'citizen',
    firstName: 'Naima',
    lastName: 'Kaci',
    username: 'naima.kaci',
    phone: '0550100009',
    dateOfBirth: '1998-02-11',
    wilayaCode: '13',
    communeCode: '1301'
  }
];

const zones = [
  ['06', 'Bejaia'], ['15', 'Tizi Ouzou'], ['18', 'Jijel'], ['10', 'Bouira'], ['09', 'Blida'],
  ['42', 'Tipaza'], ['44', 'Ain Defla'], ['02', 'Chlef'], ['19', 'Setif'], ['05', 'Batna'],
  ['40', 'Khenchela'], ['24', 'Guelma'], ['23', 'Annaba'], ['36', 'El Tarf'], ['41', 'Souk Ahras'],
  ['35', 'Boumerdes'], ['26', 'Medea'], ['38', 'Tissemsilt']
];

const descriptions = {
  orchards_crops: [
    'An olive orchard of about 140 trees burned completely when the fire crossed the ridge above the village. The harvest for this season and the next three years is lost, and the irrigation pipes melted in the heat.',
    'The wildfire reached our family orchard and destroyed 80 fig and pomegranate trees plus the stored harvest in the stone shed. The flames moved fast with the wind and left nothing standing.',
    'A citrus grove of two hectares was lost to the forest fire. Around 300 trees are dead, the drip irrigation network is unusable, and the farm shed with this year harvest burned down.',
    'Our apricot and almond trees caught fire when embers landed on dry grass during the night. Roughly 110 mature trees burned, along with the beehives kept at the edge of the plot.'
  ],
  livestock: [
    'The fire surrounded the barn and we lost 12 sheep and two cows before we could open the fence. The fodder store and the water tank next to the barn also burned.',
    'Smoke and flames reached the livestock shelter at the edge of the forest. Nine goats and one mule died, and the winter hay reserve was completely destroyed.',
    'When the wind changed, the fire took the small barn. We lost six sheep, the milking equipment, and 40 bales of hay stored beside the building.',
    'The wildfire destroyed our poultry house and the feed stock. About 200 chickens and the small dairy room next to it were lost in less than an hour.'
  ],
  structures: [
    'The fire reached the farmhouse and the storage building attached to it. The roof collapsed, three rooms are uninhabitable, and the outside kitchen and well pump were destroyed.',
    'Flames burned the upper floor and the wooden terrace of our family home. Doors, windows, electrical wiring, and the water heater must all be replaced before anyone can live there again.',
    'The fire destroyed the agricultural shed and the stone wall around the yard. The workshop inside, the tools, and the solar water heater on the roof were lost.',
    'A secondary house at the edge of our land burned down completely. The structure is unsafe, and the septic tank, fencing, and outdoor lighting were also damaged by the fire.'
  ],
  equipment: [
    'Our tractor was parked near the field when the fire passed through. The engine, cab, and hydraulic hoses are burned, and the water pump and irrigation generator are also destroyed.',
    'The fire destroyed the tools and machines kept in the farm workshop: a generator, two chainsaws, welding equipment, and the olive harvesting gear.',
    'The water pump station burned when flames reached the riverbank. The pump, electric panel, and pipes feeding the orchard were lost, leaving the farm without irrigation.',
    'The wildfire took the beekeeping equipment, the small stone mill, and the solar panels that power the irrigation system. Most of the gear is beyond repair.'
  ],
  vehicles: [
    'My pickup truck was parked on the dirt road beside the forest when the fire crossed. The cabin and engine are destroyed, and the vehicle is a total loss.',
    'The fire reached the garage and burned my small utility van and the trailer used for the harvest. The building frame survived, but the vehicles are unusable.',
    'I left my car at the edge of the village when we evacuated. The fire burned the tires, the paint, and the electrical system, and the insurance does not cover forest fires.',
    'The family car and a motorcycle parked beside the farm were destroyed when the flames moved through the yard. Both are a total loss.'
  ],
  other: [
    'The fire destroyed the boundary fences, the water reservoir, and the stored seeds and fertilizer in the open shed. We also lost the feed for the animals kept behind the house.',
    'Flames burned the apiary at the edge of the forest and the small shop beside the road. The honey stock, freezer, and shelves were completely lost.',
    'The wildfire destroyed the irrigation canal lining, the wooden bridge to our field, and the stored harvest. The plot is cut off and cannot be worked this season.',
    'The fire took the greenhouse, the water tank, and the fencing around the nursery. Young trees intended for replanting were also lost.'
  ]
};

const refusalReasons = [
  'The photos do not clearly show the damage or link it to the reported location. Add wider photos that show the burned area and the landmark at the site, then appeal.',
  'The ownership proof is missing. Add a document or photo that connects you to the land or property, and describe how the fire reached it.',
  'The requested amount is not supported by the details in the description. List the main losses and a simple value for each item, then appeal.'
];

const appealMessages = [
  'I added new photos of the burned orchard showing the stone boundary wall and the road. The damage is larger than it appears in the first pictures, please review again.'
];

const internalNotes = [
  'Field address matches the commune boundary. Check the number of trees on the wider photos before approval.',
  'Call the citizen to confirm the bank details before the payment order is prepared.',
  'Damage type is consistent with the fire perimeter report for this area.',
  'Cluster warning reviewed: same family group submitted several claims for different plots.'
];

const citizenNotes = [
  'Your file is complete. The local committee will visit the site this week.',
  'We received the additional photos. The review continues.',
  'The payment order has been prepared and sent to the treasury.'
];

function createRandom(seedValue) {
  let state = seedValue >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeCodeChunk(rand) {
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length)];
  }
  return code;
}

function amountRange(category) {
  return {
    orchards_crops: [90000, 950000],
    livestock: [70000, 750000],
    structures: [280000, 3600000],
    equipment: [60000, 680000],
    vehicles: [180000, 2400000],
    other: [45000, 420000]
  }[category];
}

export function buildClaimFixtures(citizens, now = new Date()) {
  const rand = createRandom(20261223);
  const usedCodes = new Set();
  const claims = [];
  const total = 64;

  for (let index = 0; index < total; index += 1) {
    const citizen = citizens[index % citizens.length];
    const rollZone = rand();
    let zone = zones[Math.floor(rollZone * zones.length)];
    if (index === 2 || index === 3) {
      zone = ['06', 'Bejaia'];
    }
    const wilayaCode = zone[0];
    const pool = wilayaSamples[wilayaCode] || [];
    const clusterPool = wilayaSamples['06'] || [];
    const clusterCommune = clusterPool.find((item) => /bejaia/i.test(item.commune.name.en)) || clusterPool[0];
    const communeEntry = index === 2 || index === 3
      ? clusterCommune
      : pool[Math.floor(rand() * pool.length)];
    const category = index === 2 || index === 3
      ? 'orchards_crops'
      : CATEGORIES[Math.floor(rand() * CATEGORIES.length)];
    const list = descriptions[category];
    const localIndex = Math.floor(rand() * list.length);
    const description = index === 3 && claims[2]
      ? `${claims[2].description} The neighboring plot reported the same fire, and the damage continues across the stone wall.`
      : list[localIndex];
    const daysAgo = index === 2 ? 9 : index === 3 ? 8 : Math.floor(rand() * 215) + 1;
    const createdAt = new Date(now.getTime() - daysAgo * 86400000 - Math.floor(rand() * 8) * 3600000);
    const [min, max] = amountRange(category);
    const rawAmount = min + rand() * (max - min);
    const requestedAmount = Math.round(rawAmount / 1000) * 1000;
    let latitude = communeEntry.commune.lat + (rand() - 0.5) * 0.05;
    let longitude = communeEntry.commune.lng + (rand() - 0.5) * 0.05;
    if (!isInsideAlgeria(latitude, longitude)) {
      latitude = communeEntry.commune.lat;
      longitude = communeEntry.commune.lng;
    }
    if (index === 3) {
      const base = claims[2];
      latitude = base.latitude + 0.006;
      longitude = base.longitude - 0.004;
      if (!isInsideAlgeria(latitude, longitude)) {
        latitude = base.latitude;
        longitude = base.longitude;
      }
    }
    let status;
    if (index === 2 || index === 3) {
      status = 'queued';
    } else if (index === 5) {
      status = 'queued';
    } else if (daysAgo < 21) {
      status = rand() < 0.55 ? 'queued' : rand() < 0.8 ? 'resolved' : 'refused';
    } else {
      status = rand() < 0.58 ? 'resolved' : rand() < 0.82 ? 'refused' : 'queued';
    }
    const year = createdAt.getUTCFullYear();
    let claimCode;
    do {
      claimCode = `IND-${year}-${makeCodeChunk(rand)}`;
    } while (usedCodes.has(claimCode));
    usedCodes.add(claimCode);
    const decidedDays = Math.max(1, Math.floor(rand() * Math.min(daysAgo, 18)));
    const decidedAt = new Date(Math.min(now.getTime() - 3600000, createdAt.getTime() + decidedDays * 86400000));
    const hasAppeal = index === 5;
    const refusalReason = status === 'refused' || hasAppeal
      ? refusalReasons[Math.floor(rand() * refusalReasons.length)]
      : '';
    claims.push({
      index,
      claimCode,
      citizen,
      category,
      description,
      wilayaCode,
      wilaya: communeEntry.wilaya.name,
      commune: communeEntry.commune.name,
      communeCode: communeEntry.commune.code,
      latitude,
      longitude,
      requestedAmount,
      status,
      approvedAmount: status === 'resolved' ? requestedAmount : null,
      refusalReason: hasAppeal ? '' : refusalReason,
      originalRefusalReason: refusalReason,
      appealMessage: hasAppeal ? appealMessages[0] : '',
      appealCount: hasAppeal ? 1 : 0,
      createdAt,
      decidedAt: status === 'resolved' || status === 'refused' ? decidedAt : null,
      resolvedAt: status === 'resolved' ? decidedAt : null,
      internalNote: internalNotes[Math.floor(rand() * internalNotes.length)],
      citizenNote: rand() < 0.45 ? citizenNotes[Math.floor(rand() * citizenNotes.length)] : '',
      resolvedByIndex: rand() < 0.65 ? 1 : 0,
      hasAppeal
    });
  }
  return claims;
}

const wilayaSamples = {};

function hydrateSamples() {
  const codes = ['06', '15', '18', '10', '09', '42', '44', '02', '19', '05', '40', '24', '23', '36', '41', '35', '26', '38', '16', '13'];
  for (const code of codes) {
    const wilaya = wilayaByCode.get(code);
    wilayaSamples[code] = wilaya
      ? wilaya.communes.map((commune) => ({ wilaya, commune }))
      : [];
  }
}

hydrateSamples();

export function getWilayaCommune(wilayaCode, communeIndex = 0) {
  const pool = wilayaSamples[wilayaCode] || [];
  if (pool.length === 0) {
    return null;
  }
  return pool[communeIndex % pool.length];
}
