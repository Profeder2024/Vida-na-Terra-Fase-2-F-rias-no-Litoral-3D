// ============================================================================
// CONFIGURAÇÃO GERAL, MAPA DE BALNEÁRIO CAMBORIÚ & SUPERCARROS — VERSÃO 3.0
// ============================================================================
const firebaseConfig = {
  apiKey: "AIzaSyBKVruws6awLrDkvYzb1tHZYvg6HNf5Y3M",
  authDomain: "ferias-litoral-3d.firebaseapp.com",
  databaseURL: "https://ferias-litoral-3d-default-rtdb.firebaseio.com",
  projectId: "ferias-litoral-3d",
  storageBucket: "ferias-litoral-3d.appspot.com",
  messagingSenderId: "123456789000",
  appId: "1:123456789000:web:abcdef123456"
};

const GAME_CONFIG = {
  totalDays: 3,
  startHour: 8,
  gameMinutesPerRealSecond: 1.5,
  initialMoney: 3500,
  initialHealth: 85,
  initialHappy: 70,
  dailyInvestmentRate: 0.015,
  overdraftDailyPenalty: 0.04,
  minUniqueFunPerDay: 3,
  speedLimitKmh: 50,
  speedingFine: 195
};

const SUPERCAR_FLEET = [
  {
    id: "fusca",
    name: "🏁 Fusca Conversível Retrô",
    price: 180,
    happyGain: 22,
    maxSpeed: 18,
    color: "#38bdf8",
    stripe: "#f8fafc",
    neon: "#38bdf8",
    desc: "Clássico conversível praiano. Velocidade de cruzeiro segura (não leva multa no radar)."
  },
  {
    id: "mustang",
    name: "🐎 Ford Mustang GT Conversível",
    price: 380,
    happyGain: 30,
    maxSpeed: 25,
    color: "#1d4ed8",
    stripe: "#ffffff",
    neon: "#60a5fa",
    desc: "Muscle car V8 com faixas brancas e ronco grave. Atenção ao radar de 50 km/h!"
  },
  {
    id: "porsche",
    name: "🦎 Porsche 911 Carrera Cabriolet",
    price: 520,
    happyGain: 35,
    maxSpeed: 28,
    color: "#e2e8f0",
    stripe: "#ef4444",
    neon: "#f43f5e",
    desc: "Traseira fastback com barra contínua de LED. Controle o acelerador perto do radar!"
  },
  {
    id: "ferrari",
    name: "🐎 Ferrari F8 Spider",
    price: 720,
    happyGain: 42,
    maxSpeed: 32,
    color: "#dc2626",
    stripe: "#facc15",
    neon: "#ef4444",
    desc: "Vermelho Corsa com duto aerodinâmico e escapamento esportivo."
  },
  {
    id: "lamborghini",
    name: "🐂 Lamborghini Aventador Roadster",
    price: 950,
    happyGain: 50,
    maxSpeed: 36,
    color: "#eab308",
    stripe: "#0f172a",
    neon: "#22d3ee",
    desc: "Design em cunha, aerofólio de carbono e neon ciano. O rei da Avenida Atlântica!"
  }
];

const LOCATIONS = [
  // -------------------- BARRA NORTE (ESQUERDA) --------------------
  { id: "morro_careca", name: "Morro do Careca (Paraglider)", label: "🪂 PARAGLIDER MORRO DO CARECA", zone: "Barra Norte", type: "morro_norte", x: -74, z: -6, width: 18, depth: 18, height: 18, color: "#15803d", accent: "#f97316", solid: false },
  { id: "rodagigante", name: "Big Wheel Roda Gigante", label: "🎡 BIG WHEEL RODA GIGANTE", zone: "Barra Norte", type: "ferris", x: -53, z: 3.5, width: 9, depth: 7, height: 30, color: "#4f46e5", accent: "#38bdf8", solid: true },

  // -------------------- CENTRO — QUADRA DOS PRÉDIOS --------------------
  { id: "pousada", name: "Pousada Brisa do Mar", label: "🏡 POUSADA BRISA DO MAR", zone: "Centro", type: "building", x: -40, z: 16.5, width: 9, depth: 8, height: 15, color: "#0369a1", accent: "#7dd3fc", solid: true },
  { id: "hotel", name: "Grand Hotel Atlântico", label: "🏨 GRAND HOTEL ATLÂNTICO", zone: "Centro", type: "building", x: -24, z: 16.5, width: 11, depth: 9, height: 36, color: "#1e3a8a", accent: "#38bdf8", solid: true, hasPool: true },
  { id: "supercarros", name: "Supercarros BC", label: "🏎️ SUPERCARROS BC", zone: "Centro", type: "showroom", x: -7, z: 16.0, width: 13, depth: 8, height: 7, color: "#0f172a", accent: "#ef4444", solid: true },
  { id: "restaurante", name: "Restaurante Maré Alta", label: "🍽️ RESTAURANTE MARÉ ALTA", zone: "Centro", type: "building", x: 9, z: 16.5, width: 9, depth: 8, height: 11, color: "#9a3412", accent: "#fdba74", solid: true },
  { id: "banco", name: "Banco Costa Azul", label: "🏦 BANCO COSTA AZUL", zone: "Centro", type: "building", x: 22, z: 16.5, width: 8, depth: 8, height: 16, color: "#065f46", accent: "#34d399", solid: true },
  { id: "farmacia", name: "Farmácia Solar", label: "💊 FARMÁCIA SOLAR", zone: "Centro", type: "building", x: 34, z: 16.5, width: 7, depth: 7, height: 9, color: "#be123c", accent: "#fda4af", solid: true },
  { id: "loja", name: "Loja PraiaMar", label: "⛱️ LOJA PRAIAMAR", zone: "Centro", type: "building", x: 45, z: 16.5, width: 7, depth: 7, height: 9, color: "#7e22ce", accent: "#d8b4fe", solid: true },

  // -------------------- CENTRO — CALÇADÃO & QUIOSQUES COM TELHAS --------------------
  { id: "leitura", name: "Bancos de Leitura", label: "📚 LEITURA SOB AS ÁRVORES", zone: "Centro", type: "reading_park", x: -28, z: 4.5, width: 8, depth: 3.5, height: 3.2, color: "#15803d", accent: "#86efac", solid: false },
  { id: "cafeteria", name: "Quiosque Açaí & Café", label: "🥤 QUIOSQUE AÇAÍ & CAFÉ", zone: "Centro", type: "kiosk_tiled", x: -13, z: 4.5, width: 4.6, depth: 3.6, height: 3.6, color: "#fef3c7", accent: "#b45309", solid: true },
  { id: "mobilidade", name: "Patinetes Elétricos", label: "🛴 PATINETES ORLA", zone: "Centro", type: "kiosk_tiled", x: 2, z: 4.5, width: 4.4, depth: 3.4, height: 3.5, color: "#e0f2fe", accent: "#0284c7", solid: true },
  { id: "sanitario", name: "Sanitário & Duchas", label: "🚻 SANITÁRIO & DUCHAS", zone: "Centro", type: "kiosk_tiled", x: 17, z: 4.5, width: 5.0, depth: 3.6, height: 3.6, color: "#f1f5f9", accent: "#475569", solid: true },
  { id: "quiosque", name: "Quiosque Água de Coco", label: "🥥 QUIOSQUE DO COCO", zone: "Centro", type: "kiosk_tiled", x: 32, z: 4.5, width: 4.6, depth: 3.6, height: 3.6, color: "#fef9c3", accent: "#ca8a04", solid: true },

  // -------------------- CENTRO — FAIXA DE AREIA --------------------
  { id: "surf", name: "Escola de Surf", label: "🏄 ESCOLA DE SURF", zone: "Centro", type: "kiosk_tiled", x: -34, z: -9.5, width: 4.5, depth: 3.5, height: 3.5, color: "#ccfbf1", accent: "#0d9488", solid: true },
  { id: "futebol", name: "Arena Futebol de Areia", label: "⚽ FUTEBOL DE AREIA", zone: "Centro", type: "soccer_field", x: -12, z: -11, width: 14, depth: 8, height: 2.5, color: "#eab308", accent: "#ffffff", solid: false },
  { id: "yoga", name: "Deck Yoga & Alongamento", label: "🧘 YOGA AO AR LIVRE", zone: "Centro", type: "yoga_deck", x: 10, z: -9.5, width: 8, depth: 5.5, height: 0.4, color: "#d97706", accent: "#fde68a", solid: false },
  { id: "guardavidas", name: "Posto Guarda-Vidas", label: "🛟 GUARDA-VIDAS", zone: "Centro", type: "kiosk_tiled", x: 28, z: -10, width: 3.8, depth: 3.8, height: 4.2, color: "#fee2e2", accent: "#dc2626", solid: true },

  // -------------------- BARRA SUL (DIREITA) --------------------
  { id: "unipraias", name: "Parque Unipraias (Bondinho)", label: "🚡 PARQUE UNIPRAIAS", zone: "Barra Sul", type: "unipraias", x: 54, z: 5.5, width: 8, depth: 6, height: 6, color: "#0f766e", accent: "#2dd4bf", solid: true },
  { id: "heliponto", name: "Heliponto Barra Sul", label: "🚁 HELIPONTO BARRA SUL", zone: "Barra Sul", type: "helipad", x: 66, z: -3.5, width: 9, depth: 9, height: 1.2, color: "#1e293b", accent: "#facc15", solid: false },
  { id: "barcopirata", name: "Cais Barco Pirata", label: "🏴‍☠️ BARCO PIRATA (MOLHE)", zone: "Barra Sul", type: "totem", x: 54, z: -15, width: 4.5, depth: 4, height: 3.2, color: "#78350f", accent: "#fbbf24", solid: false },
  { id: "pesca", name: "Molhe da Barra Sul (Pesca)", label: "🎣 PESCA NO MOLHE", zone: "Barra Sul", type: "pier", x: 62, z: -21, width: 4.8, depth: 18, height: 1.3, color: "#57534e", accent: "#f59e0b", solid: false }
];
