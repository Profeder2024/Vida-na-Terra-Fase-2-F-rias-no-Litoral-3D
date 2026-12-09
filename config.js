// ============================================================================
// CONFIGURAÇÃO DO FIREBASE & PARÂMETROS PEDAGÓGICOS — VERSÃO 2.0
// ============================================================================
const firebaseConfig = {
  apiKey: "AIzaSyBKVruws6awLrDkvYzb1tHZYvg6HNf5Y3M",
  authDomain: "ferias-litoral-3d.firebaseapp.com",
  databaseURL: "https://ferias-litoral-3d-default-rtdb.firebaseio.com",
  projectId: "ferias-litoral-3d",
  storageBucket: "ferias-litoral-3d.appspot.com",
  messagingSenderId: "1081930609598",
  appId: "1:1081930609598:web:6df9d65c8ee43d9d57ffef"
};

const GAME_CONFIG = {
  totalDays: 3,
  startHour: 7,
  gameMinutesPerRealSecond: 12,
  initialMoney: 3500,
  initialHealth: 85,
  initialHappy: 80,
  dailyInvestmentRate: 0.015,
  overdraftDailyPenalty: 0.08,
  immersionSeconds: 12
};

const LOCATIONS = [
  {
    id: "hotel",
    name: "Grand Hotel Atlântico",
    label: "🏨 GRAND HOTEL ATLÂNTICO",
    type: "building",
    x: -22, z: 4,
    width: 11, depth: 9, height: 34,
    color: "#1e3a8a",
    accent: "#38bdf8",
    beiraMar: true,
    hasPool: true
  },
  {
    id: "pousada",
    name: "Pousada Brisa Mansa",
    label: "🏡 POUSADA BRISA MANSA",
    type: "building",
    x: -36, z: 18,
    width: 9, depth: 8, height: 22,
    color: "#0f766e",
    accent: "#2dd4bf"
  },
  {
    id: "restaurante",
    name: "Restaurante Frutos do Mar",
    label: "🍽️ RESTAURANTE FRUTOS DO MAR",
    type: "building",
    x: -6, z: 16,
    width: 10, depth: 8, height: 26,
    color: "#9a3412",
    accent: "#fb923c",
    hasOutdoorTables: true
  },
  {
    id: "cafeteria",
    name: "Cafeteria & Bistrô Orla",
    label: "☕ CAFETERIA & BISTRÔ",
    type: "building",
    x: 8, z: 16,
    width: 9, depth: 8, height: 24,
    color: "#78350f",
    accent: "#fbbf24",
    hasOutdoorTables: true
  },
  {
    id: "banco",
    name: "Banco Costa Azul",
    label: "🏦 BANCO COSTA AZUL",
    type: "building",
    x: 22, z: 18,
    width: 9, depth: 8, height: 30,
    color: "#1d4ed8",
    accent: "#93c5fd"
  },
  {
    id: "loja",
    name: "Loja PraiaMar & Surf",
    label: "🛍️ LOJA PRAIAMAR",
    type: "building",
    x: 35, z: 18,
    width: 9, depth: 8, height: 25,
    color: "#6d28d9",
    accent: "#c4b5fd"
  },
  {
    id: "farmacia",
    name: "Farmácia Litoral Saúde",
    label: "💊 FARMÁCIA LITORAL",
    type: "building",
    x: 47, z: 18,
    width: 8, depth: 8, height: 20,
    color: "#be123c",
    accent: "#fda4af"
  },
  {
    id: "camping",
    name: "Camping Coqueiral",
    label: "⛺ CAMPING COQUEIRAL",
    type: "camping",
    x: -48, z: 24,
    width: 12, depth: 10, height: 3,
    color: "#15803d",
    accent: "#86efac"
  },
  {
    id: "sanitario",
    name: "Sanitários & Ducha Orla",
    label: "🚻 SANITÁRIOS ORLA",
    type: "kiosk",
    x: 0, z: 6,
    width: 5, depth: 4, height: 3.5,
    color: "#0284c7",
    accent: "#bae6fd"
  },
  {
    id: "mobilidade",
    name: "Estação Bike & Patinete",
    label: "🛴 BIKE & PATINETE",
    type: "mobility",
    x: -12, z: 5,
    width: 6, depth: 3, height: 2.5,
    color: "#059669",
    accent: "#6ee7b7"
  },
  {
    id: "milho",
    name: "Barraca Milho & Coco",
    label: "🌽 MILHO & ÁGUA DE COCO",
    type: "stall",
    x: 15, z: -4,
    width: 4, depth: 3.5, height: 3,
    color: "#eab308",
    accent: "#16a34a"
  },
  {
    id: "quiosque",
    name: "Quiosque Sol & Mar",
    label: "🍹 QUIOSQUE SOL & MAR",
    type: "stall",
    x: -4, z: -6,
    width: 5.5, depth: 5.5, height: 3.5,
    color: "#d97706",
    accent: "#fef08a"
  },
  {
    id: "churros",
    name: "Carrinho Churros Gourmet",
    label: "🥨 CHURROS DO CALÇADÃO",
    type: "stall",
    x: 29, z: 4,
    width: 3.5, depth: 2.5, height: 2.8,
    color: "#dc2626",
    accent: "#ffffff"
  },
  {
    id: "surf",
    name: "Aluguel Prancha Surf",
    label: "🏄 SURF & ONDAS",
    type: "surf",
    x: -16, z: -8,
    width: 4.5, depth: 3, height: 2.5,
    color: "#0ea5e9",
    accent: "#fde047"
  },
  {
    id: "guardavidas",
    name: "Posto Guarda-Vidas",
    label: "🛟 GUARDA-VIDAS",
    type: "lifeguard",
    x: 5, z: -11,
    width: 3.5, depth: 3.5, height: 5.5,
    color: "#ef4444",
    accent: "#facc15"
  },
  {
    id: "beachtennis",
    name: "Arena Beach Tennis & Luau",
    label: "🎾 ARENA PRAIA & LUAU",
    type: "arena",
    x: 27, z: -10,
    width: 11, depth: 7, height: 1.5,
    color: "#f97316",
    accent: "#fed7aa"
  },
  {
    id: "rodagigante",
    name: "Big Wheel Roda Gigante",
    label: "🎡 RODA GIGANTE ORLA",
    type: "ferris",
    x: 46, z: 2,
    width: 10, depth: 10, height: 26,
    color: "#ec4899",
    accent: "#f472b6"
  },
  {
    id: "paraglider",
    name: "Morro Rampa Paraglider",
    label: "🪂 VOO PARAGLIDER",
    type: "hill",
    x: -54, z: -6,
    width: 14, depth: 14, height: 18,
    color: "#166534",
    accent: "#4ade80"
  },
  {
    id: "barcopirata",
    name: "Pier Barco Pirata",
    label: "🏴‍☠️ BARCO PIRATA",
    type: "pier",
    x: 38, z: -16,
    width: 5, depth: 10, height: 2,
    color: "#78350f",
    accent: "#fbbf24"
  }
];
