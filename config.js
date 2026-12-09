// ============================================================================
// CONFIGURAÇÃO DO FIREBASE E REGRAS CALIBRADAS DO JOGO (R$ 3.500 / 3 DIAS)
// ============================================================================

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBKVruws6awLrDkvYzb1tHZYvg6HNf5Y3M",
  authDomain: "ferias-litoral-3d.firebaseapp.com",
  databaseURL: "https://ferias-litoral-3d-default-rtdb.firebaseio.com",
  projectId: "ferias-litoral-3d",
  storageBucket: "ferias-litoral-3d.firebasestorage.app",
  messagingSenderId: "1081930609598",
  appId: "1:1081930609598:web:6df9d65c8ee43d9d57ffef"
};

const GAME_RULES = {
  TOTAL_DAYS: 3,
  START_MONEY: 3500,
  START_HEALTH: 100,
  START_SATISFACTION: 60,
  START_FINANCE_SCORE: 80,

  // Velocidade do tempo: 1 segundo real = 4 minutos no jogo (1 hora no jogo = 15s reais)
  // Cada dia completo (07h às 24h = 17h ativas) dura ~4m15s reais (~13 min para 3 dias)
  GAME_MINUTES_PER_REAL_SECOND: 4,
  DAY_START_HOUR: 7,
  DAY_END_HOUR: 24,

  // Limite máximo por sala
  MAX_PLAYERS_PER_ROOM: 12,

  // Juros bancários diários
  INVEST_DAILY_RATE: 0.015, // +1,5% ao dia no valor investido
  DEBT_DAILY_RATE: 0.05,    // -5,0% ao dia sobre saldo negativo

  // Limites de Sol & Segurança Aquática
  MAX_UNPROTECTED_SUN_MINUTES: 60, // 1h sem proteção
  HAT_OR_SUNSCREEN_MINUTES: 180,   // 3h de proteção
  SEA_SAFE_Z_LIMIT: 18,            // Linha das boias de segurança no mar

  // Duração de ações (segundos reais)
  ACTION_DURATION_SEC: 12,

  // Pesos do Equilíbrio Final
  WEIGHTS: {
    FINANCE: 0.35,
    HEALTH: 0.35,
    SATISFACTION: 0.30
  }
};

// Catálogo de Locais Interativos no Mapa 3D
const MAP_LOCATIONS = [
  {
    id: "loja",
    name: "🏪 Loja & Conveniência PraiaMar",
    desc: "Compre equipamentos duráveis, roupa de banho e abasteça sua caixa térmica.",
    x: -24, z: -14, radius: 4.5, color: 0xf59e0b,
    type: "shop"
  },
  {
    id: "farmacia",
    name: "💊 Farmácia Litoral Saúde",
    desc: "Protetor solar, kit primeiros socorros e hidratação.",
    x: -14, z: -14, radius: 4.0, color: 0xef4444,
    type: "pharmacy"
  },
  {
    id: "banco",
    name: "🏦 Banco Costa Azul",
    desc: "Invista sua reserva com rendimento diário ou quite dívidas.",
    x: -4, z: -14, radius: 4.0, color: 0x0284c7,
    type: "bank"
  },
  {
    id: "cafeteria",
    name: "☕ Cafeteria & Bistrô Beira-Mar",
    desc: "Café da manhã reforçado, almoço saudável e jantar.",
    x: 6, z: -14, radius: 4.5, color: 0x92400e,
    type: "food_cafe"
  },
  {
    id: "restaurante",
    name: "🦞 Restaurante Frutos do Mar",
    desc: "Alta gastronomia litorânea (alto custo, alta satisfação).",
    x: 17, z: -14, radius: 4.5, color: 0xdc2626,
    type: "food_luxury"
  },
  {
    id: "camping",
    name: "⛺ Camping Coqueiral",
    desc: "Hospedagem econômica (exige Barraca comprada na loja). Diária: R$ 80.",
    x: -26, z: -26, radius: 5.0, color: 0x16a34a,
    type: "lodging_camping"
  },
  {
    id: "pousada",
    name: "🏡 Pousada Brisa Mansa",
    desc: "Conforto e bom custo-benefício para dormir. Diária: R$ 420.",
    x: -10, z: -26, radius: 5.0, color: 0x0d9488,
    type: "lodging_inn"
  },
  {
    id: "hotel",
    name: "🏨 Grand Hotel Atlântico",
    desc: "Luxo total, spa e recuperação máxima. Diária: R$ 1.250.",
    x: 10, z: -26, radius: 5.5, color: 0x7c3aed,
    type: "lodging_hotel"
  },
  {
    id: "banheiro",
    name: "🚻 Sanitários & Ducha Pública",
    desc: "Use o banheiro antes que o cronômetro de 2h estoure! (Grátis)",
    x: 26, z: -14, radius: 4.0, color: 0x38bdf8,
    type: "restroom"
  },
  {
    id: "ginasio",
    name: "🤸 Arena Ginástica & Luau",
    desc: "Ginástica gratuita (08h–10h) e Luau Cultural à noite (19h–23h).",
    x: -16, z: 2, radius: 5.0, color: 0xec4899,
    type: "arena"
  },
  {
    id: "beachtennis",
    name: "🎾 Quadras de Beach Tennis",
    desc: "Jogue em dupla com colega próximo (GRÁTIS) ou alugue quadra avulsa.",
    x: 0, z: 2, radius: 5.0, color: 0xeab308,
    type: "sport"
  },
  {
    id: "passeios",
    name: "🎡 Pier: Roda Gigante & Barco Pirata",
    desc: "Atrações turísticas imperdíveis do litoral.",
    x: 22, z: 2, radius: 5.0, color: 0x8b5cf6,
    type: "tourism"
  },
  {
    id: "guardavidas",
    name: "🛟 Posto Guarda-Vidas & Ambulante",
    desc: "Segurança aquática e trabalho de ambulante (emergência financeira).",
    x: 11, z: 4, radius: 4.2, color: 0xf97316,
    type: "lifeguard"
  }
];
