// ============================================================================
// MOTOR PRINCIPAL DO JOGO — FINANÇAS, SAÚDE, SATISFAÇÃO E MULTIPLAYER FIREBASE
// ============================================================================

firebase.initializeApp(FIREBASE_CONFIG);
const auth = firebase.auth();
const db = firebase.database();

const state = {
  uid: null,
  name: "",
  room: "sala-1",
  color: "#2563eb",
  started: false,
  finished: false,

  // Tempo
  day: 1,
  minutesOfDay: GAME_RULES.DAY_START_HOUR * 60, // 07:00 = 420 min

  // Pilares
  money: GAME_RULES.START_MONEY,
  invested: 0,
  health: GAME_RULES.START_HEALTH,
  satisfaction: GAME_RULES.START_SATISFACTION,
  financeScore: GAME_RULES.START_FINANCE_SCORE,

  // Posição & Movimento
  x: 0,
  z: -7.5,
  rotY: 0,
  keys: {},
  busyAction: false,

  // Rotina Diária
  meals: { cafe: false, almoco: false, jantar: false },
  exercisedToday: false,
  sleptToday: false,
  bathroomTimerMin: 0, // Cronômetro de 120 min quando aperta a vontade
  bathroomUrgent: false,

  // Proteção Solar & Praia
  unprotectedSunMin: 0,
  sunscreenRemainingMin: 0,
  beachKitPos: null,
  seaWhistleCooldown: 0,

  // Inventário
  inventory: {
    barraca: false,
    roupaBanho: false,
    guardaSol: false,
    cadeira: false,
    chapeu: false,
    protetor: 0,
    coolerLanches: 0
  },

  // Multiplayer
  roomPlayers: {},
  nearbyLocation: null
};

const world = new LitoralWorld3D("game-container");

// Inicializa Autenticação Anônima
auth.signInAnonymously()
  .then((cred) => {
    state.uid = cred.user.uid;
    document.getElementById("login-status").textContent = "✅ Conectado! Pronto para entrar.";
  })
  .catch((err) => {
    document.getElementById("login-status").textContent = "⚠️ Modo offline local (" + err.message + ")";
  });

// Botão Entrar na Praia
document.getElementById("btn-start").addEventListener("click", () => {
  const nameInput = document.getElementById("player-name").value.trim();
  if (!nameInput) {
    alert("Digite seu nome antes de entrar!");
    return;
  }
  state.name = nameInput;
  state.room = document.getElementById("room-select").value;
  state.color = document.getElementById("avatar-color").value;

  soundEngine.init();
  world.initLocalPlayer(state.color, state.name);

  document.getElementById("login-screen").classList.add("hidden");
  document.getElementById("hud").classList.remove("hidden");
  if ("ontouchstart" in window) {
    document.getElementById("mobile-controls").classList.remove("hidden");
  }

  state.started = true;
  connectRoomFirebase();
  showAlert("🏖️ Bem-vindo! Planeje suas compras na Loja antes de gastar à toa.", "info", 5000);
});

// ============================================================================
// CONEXÃO MULTIPLAYER COM REALTIME DATABASE
// ============================================================================
function connectRoomFirebase() {
  if (!state.uid) return;
  const roomRef = db.ref(`litoral_3d/salas/${state.room}/players`);
  const myRef = roomRef.child(state.uid);

  myRef.onDisconnect().remove();
  syncMyStateToFirebase();

  roomRef.on("value", (snap) => {
    state.roomPlayers = snap.val() || {};
    const count = Object.keys(state.roomPlayers).length;
    document.getElementById("hud-room").textContent = `${state.room.toUpperCase()} • ${count}/12 online`;
    world.syncRemotePlayers(state.roomPlayers, state.uid);
  });
}

function syncMyStateToFirebase() {
  if (!state.uid || !state.started) return;
  const eq = calcEquilibrio();
  db.ref(`litoral_3d/salas/${state.room}/players/${state.uid}`).set({
    name: state.name,
    color: state.color,
    x: Number(state.x.toFixed(2)),
    z: Number(state.z.toFixed(2)),
    rotY: Number(state.rotY.toFixed(2)),
    money: Math.round(state.money),
    invested: Math.round(state.invested),
    financeScore: Math.round(calcFinanceScore()),
    health: Math.round(state.health),
    satisfaction: Math.round(state.satisfaction),
    equilibrio: Math.round(eq),
    finished: state.finished,
    updatedAt: Date.now()
  });
}

// ============================================================================
// CÁLCULOS DOS 3 PILARES & EQUILÍBRIO
// ============================================================================
function calcFinanceScore() {
  const totalNet = state.money + state.invested;
  if (totalNet < 0) {
    return Math.max(0, 40 + totalNet / 30);
  }
  // Começa em 80 com R$ 3.500; manter reserva saudável e investir mantém nota alta (75..100)
  let score = 60 + (totalNet / GAME_RULES.START_MONEY) * 32;
  if (state.invested > 0) score += 6;
  return Math.min(100, Math.max(0, score));
}

function calcEquilibrio() {
  const f = calcFinanceScore();
  const h = state.health;
  const s = state.satisfaction;
  return (
    f * GAME_RULES.WEIGHTS.FINANCE +
    h * GAME_RULES.WEIGHTS.HEALTH +
    s * GAME_RULES.WEIGHTS.SATISFACTION
  );
}

function clampStats() {
  state.health = Math.max(0, Math.min(100, state.health));
  state.satisfaction = Math.max(0, Math.min(100, state.satisfaction));
  if (state.health <= 0 && !state.finished) {
    // Emergência médica: recupera 40 de saúde mas cobra R$ 450 e tira pontos
    state.health = 40;
    state.money -= 450;
    state.satisfaction -= 15;
    soundEngine.playWarning();
    showAlert("🚑 Colapso de Saúde! Atendimento médico custou R$ 450.", "danger", 5000);
  }
}

// ============================================================================
// CONTROLES DE TECLADO & TOQUE
// ============================================================================
window.addEventListener("keydown", (e) => {
  state.keys[e.key.toLowerCase()] = true;
  if (e.key.toLowerCase() === "e" && state.nearbyLocation && !state.busyAction) {
    openLocationModal(state.nearbyLocation);
  }
});

window.addEventListener("keyup", (e) => {
  state.keys[e.key.toLowerCase()] = false;
});

document.querySelectorAll("#mobile-controls button").forEach((btn) => {
  const dir = btn.dataset.dir;
  btn.addEventListener("touchstart", (e) => { e.preventDefault(); state.keys["mob_" + dir] = true; });
  btn.addEventListener("touchend", (e) => { e.preventDefault(); state.keys["mob_" + dir] = false; });
});

document.getElementById("btn-interact").addEventListener("click", () => {
  if (state.nearbyLocation && !state.busyAction) {
    openLocationModal(state.nearbyLocation);
  }
});

// Atalhos Inferiores
document.getElementById("btn-beach-setup").addEventListener("click", () => {
  if (!state.inventory.guardaSol) {
    showAlert("Compre um Guarda-Sol na Loja primeiro!", "danger", 3000);
    return;
  }
  if (state.z < -6 || state.z > 10) {
    showAlert("Vá até a faixa de areia da praia para montar seu Guarda-Sol!", "danger", 3000);
    return;
  }
  state.beachKitPos = world.deployBeachKit(state.x, state.z);
  state.satisfaction += 5;
  soundEngine.playSuccess();
  showAlert("⛱️ Guarda-Sol montado na areia! Proteção solar total nesta área.", "info", 3500);
});

document.getElementById("btn-sunscreen").addEventListener("click", () => {
  if (state.inventory.protetor <= 0) {
    showAlert("Você não tem Protetor Solar! Compre na Farmácia.", "danger", 3000);
    return;
  }
  state.inventory.protetor -= 1;
  state.sunscreenRemainingMin = GAME_RULES.HAT_OR_SUNSCREEN_MINUTES;
  soundEngine.playSuccess();
  showAlert("🧴 Protetor Solar aplicado! Protegido por 3 horas.", "info", 3000);
});

document.getElementById("btn-cooler-eat").addEventListener("click", () => {
  if (state.inventory.coolerLanches <= 0) {
    showAlert("Sua Caixa Térmica está vazia! Abasteça na Loja.", "danger", 3000);
    return;
  }
  startTimedAction("Comendo lanche saudável da Caixa Térmica...", () => {
    state.inventory.coolerLanches -= 1;
    registerMealConsumed(6, 4);
  });
});

document.getElementById("btn-ranking-toggle").addEventListener("click", () => openRankingModal(false));
document.getElementById("btn-audio-toggle").addEventListener("click", (e) => {
  const on = soundEngine.toggleMute();
  e.target.textContent = on ? "🔊 Som" : "🔇 Mudo";
});

// ============================================================================
// AÇÃO CRONOMETRADA (12s PARA REFEIÇÕES, SONO E TRABALHO AMBULANTE)
// ============================================================================
function startTimedAction(label, onComplete) {
  if (state.busyAction) return;
  state.busyAction = true;
  closeLocationModal();

  const box = document.getElementById("action-progress");
  const fill = document.getElementById("action-progress-fill");
  document.getElementById("action-progress-label").textContent = label;
  box.classList.remove("hidden");

  const start = performance.now();
  const durationMs = GAME_RULES.ACTION_DURATION_SEC * 1000;

  function step(now) {
    const pct = Math.min(100, ((now - start) / durationMs) * 100);
    fill.style.width = pct + "%";
    if (pct < 100) {
      requestAnimationFrame(step);
    } else {
      box.classList.add("hidden");
      fill.style.width = "0%";
      state.busyAction = false;
      onComplete();
      clampStats();
      syncMyStateToFirebase();
    }
  }
  requestAnimationFrame(step);
}

function registerMealConsumed(healthGain, satGain) {
  const h = state.minutesOfDay / 60;
  let mealLabel = "Lanche fora de hora";
  if (!state.meals.cafe && h <= 11.5) {
    state.meals.cafe = true;
    mealLabel = "Café da Manhã";
  } else if (!state.meals.almoco && h >= 11 && h <= 16) {
    state.meals.almoco = true;
    mealLabel = "Almoço";
  } else if (!state.meals.jantar && h >= 17.5) {
    state.meals.jantar = true;
    mealLabel = "Jantar";
  }
  state.health += healthGain;
  state.satisfaction += satGain;
  // Comer dispara necessidade de banheiro após um tempo
  if (!state.bathroomUrgent && Math.random() < 0.65) {
    state.bathroomUrgent = true;
    state.bathroomTimerMin = 0;
  }
  soundEngine.playSuccess();
  showAlert(`✅ ${mealLabel} concluído! Saúde e energia restauradas.`, "info", 3000);
}

// ============================================================================
// MODAIS DE INTERAÇÃO POR LOCAL
// ============================================================================
function openLocationModal(loc) {
  const modal = document.getElementById("location-modal");
  document.getElementById("modal-title").textContent = loc.name;
  document.getElementById("modal-subtitle").textContent = loc.desc;
  const body = document.getElementById("modal-body");
  body.innerHTML = "";

  const list = document.createElement("div");
  list.className = "option-list";

  const addOption = (title, desc, btnLabel, disabled, onClick) => {
    const item = document.createElement("div");
    item.className = "option-item";
    item.innerHTML = `<div class="option-info"><h4>${title}</h4><p>${desc}</p></div>`;
    const btn = document.createElement("button");
    btn.className = "option-btn";
    btn.textContent = btnLabel;
    btn.disabled = disabled;
    btn.addEventListener("click", onClick);
    item.appendChild(btn);
    list.appendChild(item);
  };

  if (loc.type === "shop") {
    addOption("⛺ Barraca de Camping (R$ 600)", "Permite hospedagem econômica no Camping por R$ 80/noite.",
      state.inventory.barraca ? "Comprado" : "Comprar R$ 600", state.inventory.barraca, () => {
        state.money -= 600; state.inventory.barraca = true; soundEngine.playCoin(); openLocationModal(loc);
      });
    addOption("🩳 Roupa de Banho (R$ 160)", "Obrigatória para entrar no mar sem penalidade social.",
      state.inventory.roupaBanho ? "Comprado" : "Comprar R$ 160", state.inventory.roupaBanho, () => {
        state.money -= 160; state.inventory.roupaBanho = true; soundEngine.playCoin(); openLocationModal(loc);
      });
    addOption("⛱️ Guarda-Sol + Cadeira (R$ 340)", "Proteção solar total na praia + conforto (+Satisfação).",
      state.inventory.guardaSol ? "Comprado" : "Comprar R$ 340", state.inventory.guardaSol, () => {
        state.money -= 340; state.inventory.guardaSol = true; state.inventory.cadeira = true; soundEngine.playCoin(); openLocationModal(loc);
      });
    addOption("🧢 Chapéu de Praia (R$ 90)", "Garante 3h de proteção solar contínua ao caminhar.",
      state.inventory.chapeu ? "Comprado" : "Comprar R$ 90", state.inventory.chapeu, () => {
        state.money -= 90; state.inventory.chapeu = true; soundEngine.playCoin(); openLocationModal(loc);
      });
    addOption("🧊 Kit 3 Lanches Caixa Térmica (R$ 75)", "Refeições econômicas e saudáveis (R$ 25 cada).",
      `Comprar (+3) | Atual: ${state.inventory.coolerLanches}`, false, () => {
        state.money -= 75; state.inventory.coolerLanches += 3; soundEngine.playCoin(); openLocationModal(loc);
      });
  }

  if (loc.type === "pharmacy") {
    addOption("🧴 Protetor Solar FPS 60 (R$ 80)", "Protege contra insolação por 3 horas na praia.",
      `Comprar | Em posse: ${state.inventory.protetor}`, false, () => {
        state.money -= 80; state.inventory.protetor += 1; soundEngine.playCoin(); openLocationModal(loc);
      });
    addOption("💊 Vitamina & Hidratação (R$ 65)", "Recupera +15 pontos de Saúde imediatamente.",
      "Tomar Agora R$ 65", false, () => {
        state.money -= 65; state.health += 15; clampStats(); soundEngine.playCoin(); closeLocationModal();
      });
  }

  if (loc.type === "bank") {
    addOption("📈 Aplicar R$ 500 em Renda Fixa", "Rende +1,5% ao dia no fechamento diário.",
      "Investir R$ 500", state.money < 500, () => {
        state.money -= 500; state.invested += 500; soundEngine.playCoin(); openLocationModal(loc);
      });
    addOption("💵 Resgatar R$ 500 do Investimento", "Transfere de volta para a conta corrente.",
      "Resgatar R$ 500", state.invested < 500, () => {
        state.invested -= 500; state.money += 500; soundEngine.playCoin(); openLocationModal(loc);
      });
  }

  if (loc.type === "food_cafe") {
    addOption("☕ Combo Café / Refeição Saudável (R$ 45)", "12s de refeição • +8 Saúde, +6 Satisfação.",
      "Comer (12s)", false, () => {
        state.money -= 45; soundEngine.playCoin();
        startTimedAction("Saboreando refeição saudável na Cafeteria...", () => registerMealConsumed(8, 6));
      });
  }

  if (loc.type === "food_luxury") {
    addOption("🦞 Banquete Frutos do Mar (R$ 165)", "12s de refeição • +10 Saúde, +16 Satisfação.",
      "Pedir Banquete (12s)", false, () => {
        state.money -= 165; soundEngine.playCoin();
        startTimedAction("Degustando frutos do mar frente ao mar...", () => registerMealConsumed(10, 16));
      });
  }

  if (loc.type.startsWith("lodging_")) {
    const mapLodging = {
      lodging_camping: { title: "⛺ Dormir na Barraca (R$ 80/noite)", cost: 80, h: 10, s: 4, reqTent: true },
      lodging_inn: { title: "🏡 Dormir na Pousada (R$ 420/noite)", cost: 420, h: 14, s: 10, reqTent: false },
      lodging_hotel: { title: "🏨 Dormir no Hotel Luxo (R$ 1.250/noite)", cost: 1250, h: 20, s: 18, reqTent: false }
    };
    const cfg = mapLodging[loc.type];
    const blocked = (cfg.reqTent && !state.inventory.barraca) || state.sleptToday;
    const label = state.sleptToday ? "Já dormiu hoje" : (cfg.reqTent && !state.inventory.barraca ? "Exige Barraca" : `Dormir (12s) • R$ ${cfg.cost}`);
    addOption(cfg.title, "Encerra a noite de descanso e recupera Saúde.", label, blocked, () => {
      state.money -= cfg.cost;
      soundEngine.playCoin();
      startTimedAction("Descansando e recarregando energias...", () => {
        state.sleptToday = true;
        state.health += cfg.h;
        state.satisfaction += cfg.s;
        showAlert("😴 Noite bem dormida! Saúde restaurada.", "info", 3000);
      });
    });
  }

  if (loc.type === "restroom") {
    addOption("🚻 Usar Sanitário Público (Grátis)", "Zera a urgência higiênica e evita multas.",
      "Usar Agora", false, () => {
        state.bathroomUrgent = false;
        state.bathroomTimerMin = 0;
        soundEngine.playSuccess();
        closeLocationModal();
        showAlert("✨ Higiene em dia!", "info", 2500);
      });
  }

  if (loc.type === "arena") {
    const h = state.minutesOfDay / 60;
    const isGymTime = h >= 7 && h <= 10.5;
    const isLuauTime = h >= 18.5;
    addOption("🤸 Aula de Ginástica na Orla (Grátis • 07h–10h30)", "Cumpre atividade física diária (+10 Saúde, +8 Satisfação).",
      isGymTime ? "Participar Grátis" : "Fora do horário", !isGymTime, () => {
        state.exercisedToday = true;
        state.health += 10;
        state.satisfaction += 8;
        clampStats();
        soundEngine.playSuccess();
        closeLocationModal();
        showAlert("💪 Ginástica concluída! Meta de exercício do dia cumprida.", "info", 3000);
      });
    addOption("🎶 Luau Cultural à Beira-Mar (Grátis • após 18h30)", "Música ao vivo e socialização (+14 Satisfação).",
      isLuauTime ? "Curtir Luau Grátis" : "Só à noite (18h30)", !isLuauTime, () => {
        state.satisfaction += 14;
        clampStats();
        soundEngine.playSuccess();
        closeLocationModal();
        showAlert("🔥 Você aproveitou o Luau gratuito na praia!", "info", 3000);
      });
  }

  if (loc.type === "sport") {
    // Verifica se há outro colega próximo da quadra para jogar em dupla GRÁTIS
    const hasPartnerNearby = Object.entries(state.roomPlayers).some(([uid, p]) => {
      if (uid === state.uid || !p) return false;
      return Math.hypot((p.x || 0) - loc.x, (p.z || 0) - loc.z) < 9;
    });
    addOption(
      hasPartnerNearby ? "🎾 Beach Tennis em Dupla com Colega (GRÁTIS!)" : "🎾 Beach Tennis Individual / Aluguel (R$ 70)",
      hasPartnerNearby ? "Colega detectado na quadra! Partida gratuita (+10 Saúde, +14 Satisfação)." : "Chame um colega para jogar de graça ou pague R$ 70 avulso.",
      hasPartnerNearby ? "Jogar Grátis em Dupla!" : "Alugar Quadra R$ 70",
      false,
      () => {
        if (!hasPartnerNearby) state.money -= 70;
        state.exercisedToday = true;
        state.health += 10;
        state.satisfaction += 14;
        clampStats();
        soundEngine.playSuccess();
        closeLocationModal();
        showAlert(hasPartnerNearby ? "🏆 Partida em dupla grátis concluída!" : "🎾 Partida de Beach Tennis concluída!", "info", 3000);
      }
    );
  }

  if (loc.type === "tourism") {
    addOption("🎡 Passeio na Roda Gigante Panorâmica (R$ 95)", "Vista incrível do litoral (+15 Satisfação).",
      "Comprar Ingresso R$ 95", false, () => {
        state.money -= 95; state.satisfaction += 15; clampStats(); soundEngine.playCoin(); closeLocationModal();
        showAlert("🎡 Passeio inesquecível na Roda Gigante!", "info", 3000);
      });
    addOption("🏴‍☠️ Passeio de Barco Pirata (R$ 180)", "Aventura no mar com música (+24 Satisfação).",
      "Embarcar R$ 180", false, () => {
        state.money -= 180; state.satisfaction += 24; clampStats(); soundEngine.playCoin(); closeLocationModal();
        showAlert("⛵ Passeio de Barco Pirata concluído!", "info", 3000);
      });
  }

  if (loc.type === "lifeguard") {
    const canWork = state.money < 250;
    addOption("🌽 Trabalhar como Ambulante na Areia (+R$ 260)",
      "Modo de recuperação financeira (disponível apenas se saldo < R$ 250). Cansa (-6 Saúde, -6 Satisfação).",
      canWork ? "Trabalhar (12s) +R$ 260" : "Disponível só com saldo < R$ 250",
      !canWork,
      () => {
        startTimedAction("Vendendo milho verde e água gelada na areia...", () => {
          state.money += 260;
          state.health -= 6;
          state.satisfaction -= 6;
          soundEngine.playCoin();
          showAlert("💰 Você ganhou R$ 260 como ambulante!", "info", 3000);
        });
      }
    );
  }

  body.appendChild(list);
  modal.classList.remove("hidden");
}

function closeLocationModal() {
  document.getElementById("location-modal").classList.add("hidden");
}
document.getElementById("modal-close").addEventListener("click", closeLocationModal);

// ============================================================================
// RANKING DA SALA & FECHAMENTO FINAL DOS 3 DIAS
// ============================================================================
function openRankingModal(isFinal) {
  const modal = document.getElementById("ranking-modal");
  const tbody = document.getElementById("ranking-tbody");
  tbody.innerHTML = "";

  if (isFinal) {
    document.getElementById("ranking-title").textContent = "🏆 PÓDIO FINAL — FÉRIAS NO LITORAL (3 DIAS)";
    document.getElementById("final-actions").classList.remove("hidden");
  } else {
    document.getElementById("ranking-title").textContent = "🏆 Classificação ao Vivo da Sala";
    document.getElementById("final-actions").classList.add("hidden");
  }

  const list = Object.values(state.roomPlayers);
  if (list.length === 0) {
    list.push({
      name: state.name,
      money: Math.round(state.money),
      invested: Math.round(state.invested),
      financeScore: Math.round(calcFinanceScore()),
      health: Math.round(state.health),
      satisfaction: Math.round(state.satisfaction),
      equilibrio: Math.round(calcEquilibrio())
    });
  }

  list.sort((a, b) => (b.equilibrio || 0) - (a.equilibrio || 0));

  list.forEach((p, idx) => {
    const net = (p.money || 0) + (p.invested || 0);
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : idx + 1}</strong></td>
      <td><strong>${p.name}</strong></td>
      <td><strong>${p.equilibrio} pts</strong></td>
      <td>R$ ${net.toLocaleString("pt-BR")}</td>
      <td>${p.financeScore}%</td>
      <td>${p.health}%</td>
      <td>${p.satisfaction}%</td>
      <td><span class="status-pill ${net >= 0 ? "azul" : "divida"}">${net >= 0 ? "No Azul" : "Endividado"}</span></td>
    `;
    tbody.appendChild(tr);
  });

  modal.classList.remove("hidden");
}

document.getElementById("ranking-close").addEventListener("click", () => {
  document.getElementById("ranking-modal").classList.add("hidden");
});

document.getElementById("btn-play-again").addEventListener("click", () => {
  window.location.reload();
});

// ============================================================================
// ALERTAS NA TELA
// ============================================================================
let alertTimeout = null;
function showAlert(msg, type = "danger", durationMs = 3000) {
  const el = document.getElementById("alert-banner");
  el.textContent = msg;
  el.className = `alert-banner ${type === "info" ? "info" : ""}`;
  el.classList.remove("hidden");
  clearTimeout(alertTimeout);
  alertTimeout = setTimeout(() => el.classList.add("hidden"), durationMs);
}

// ============================================================================
// LOOP PRINCIPAL (TEMPO, MOVIMENTO, SOL, MAR E REGRAS DE SAÚDE)
// ============================================================================
let lastFrameTime = performance.now();
let lastFirebaseSync = 0;

function gameLoop(now) {
  const dt = Math.min(0.1, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  const timeSec = now / 1000;

  if (state.started && !state.finished) {
    // 1. Avanço do Relógio
    const prevHour = state.minutesOfDay / 60;
    const deltaGameMin = dt * GAME_RULES.GAME_MINUTES_PER_REAL_SECOND;
    state.minutesOfDay += deltaGameMin;
    const curHour = state.minutesOfDay / 60;

    world.updateLightingByHour(curHour);

    // 2. Penalidades por perder janela de refeição
    const missedBreakfast = curHour > 10 && !state.meals.cafe;
    const missedLunch = curHour > 14 && !state.meals.almoco;
    const missedDinner = curHour > 21 && !state.meals.jantar;
    const isDragging = missedBreakfast || missedLunch || missedDinner;

    if (isDragging) {
      state.health -= 0.045 * deltaGameMin;
    }

    // 3. Cronômetro do Banheiro (2h = 120 min)
    if (state.bathroomUrgent) {
      state.bathroomTimerMin += deltaGameMin;
      if (state.bathroomTimerMin >= 120) {
        state.bathroomUrgent = false;
        state.bathroomTimerMin = 0;
        state.money -= 150;
        state.health -= 15;
        state.satisfaction -= 20;
        soundEngine.playWarning();
        showAlert("🚨 Tempo do banheiro estourou (2h)! Multa ambiental R$ 150 + perda de Saúde.", "danger", 5000);
      }
    }

    // 4. Exposição Solar na Areia (z entre -6 e +10)
    const onSand = state.z >= -6 && state.z <= 10;
    const underUmbrella = state.beachKitPos && Math.hypot(state.x - state.beachKitPos.x, state.z - state.beachKitPos.z) < 2.8;

    if (state.sunscreenRemainingMin > 0) {
      state.sunscreenRemainingMin = Math.max(0, state.sunscreenRemainingMin - deltaGameMin);
    }

    if (onSand && curHour >= 8 && curHour <= 17) {
      const protectedNow = underUmbrella || state.inventory.chapeu || state.sunscreenRemainingMin > 0;
      if (!protectedNow) {
        state.unprotectedSunMin += deltaGameMin;
        if (state.unprotectedSunMin > GAME_RULES.MAX_UNPROTECTED_SUN_MINUTES) {
          state.health -= 0.08 * deltaGameMin;
          if (Math.floor(prevHour * 2) !== Math.floor(curHour * 2)) {
            soundEngine.playWarning();
            showAlert("☀️ Insolação! Use Protetor Solar, Chapéu ou monte o Guarda-Sol!", "danger", 3500);
          }
        }
      }
    }

    // 5. Banho de Mar & Limite de Segurança do Guarda-Vidas
    const inSea = state.z > 10;
    if (inSea) {
      if (!state.inventory.roupaBanho && Math.floor(prevHour) !== Math.floor(curHour)) {
        state.satisfaction -= 5;
        showAlert("🩳 Você entrou no mar sem roupa de banho adequada (-Satisfação).", "danger", 3000);
      }
      if (state.z > GAME_RULES.SEA_SAFE_Z_LIMIT) {
        state.health -= 4.5 * dt;
        state.satisfaction -= 3.0 * dt;
        state.seaWhistleCooldown -= dt;
        if (state.seaWhistleCooldown <= 0) {
          soundEngine.playLifeguardWhistle();
          showAlert("🛟 APITO DO GUARDA-VIDAS! Volte para dentro da linha das boias!", "danger", 2500);
          state.seaWhistleCooldown = 2.4;
        }
      }
    }

    // 6. Fechamento do Dia (24:00)
    if (curHour >= GAME_RULES.DAY_END_HOUR) {
      endOfDayRoutine();
    }

    // 7. Movimento do Avatar (WASD ou Setas)
    let dx = 0, dz = 0;
    if (!state.busyAction) {
      if (state.keys["w"] || state.keys["arrowup"] || state.keys["mob_up"]) dz -= 1;
      if (state.keys["s"] || state.keys["arrowdown"] || state.keys["mob_down"]) dz += 1;
      if (state.keys["a"] || state.keys["arrowleft"] || state.keys["mob_left"]) dx -= 1;
      if (state.keys["d"] || state.keys["arrowright"] || state.keys["mob_right"]) dx += 1;
    }

    const isMoving = dx !== 0 || dz !== 0;
    if (isMoving) {
      const len = Math.hypot(dx, dz);
      dx /= len; dz /= len;
      const baseSpeed = state.z > 10 ? 5.2 : 9.5;
      const speed = isDragging ? baseSpeed * 0.5 : baseSpeed;

      state.x = Math.max(-36, Math.min(36, state.x + dx * speed * dt));
      state.z = Math.max(-32, Math.min(26, state.z + dz * speed * dt));
      state.rotY = Math.atan2(dx, dz);
    }

    world.updateLocalPlayer(state.x, state.z, state.rotY, isMoving, isDragging, timeSec);
    checkNearbyLocations();
    clampStats();
    updateHUD(curHour);

    if (now - lastFirebaseSync > 450) {
      syncMyStateToFirebase();
      lastFirebaseSync = now;
    }
  }

  world.animateScene(timeSec);
  requestAnimationFrame(gameLoop);
}

function endOfDayRoutine() {
  // Juros diários (rendimento ou dívida)
  if (state.invested > 0) {
    state.invested += state.invested * GAME_RULES.INVEST_DAILY_RATE;
  }
  if (state.money < 0) {
    state.money += state.money * GAME_RULES.DEBT_DAILY_RATE; // Aumenta dívida
  }

  // Penalidades se não dormiu ou não fez exercício
  if (!state.exercisedToday) state.health -= 8;
  if (!state.sleptToday) {
    state.health -= 15;
    state.satisfaction -= 10;
  }
  clampStats();

  if (state.day >= GAME_RULES.TOTAL_DAYS) {
    state.finished = true;
    syncMyStateToFirebase();
    soundEngine.playSuccess();
    openRankingModal(true);
    return;
  }

  // Avança para o próximo dia
  state.day += 1;
  state.minutesOfDay = GAME_RULES.DAY_START_HOUR * 60;
  state.meals = { cafe: false, almoco: false, jantar: false };
  state.exercisedToday = false;
  state.sleptToday = false;
  state.unprotectedSunMin = 0;

  showAlert(`🌅 Amanheceu o Dia ${state.day} de ${GAME_RULES.TOTAL_DAYS}! Juros diários aplicados.`, "info", 4500);
}

function checkNearbyLocations() {
  let found = null;
  for (const loc of MAP_LOCATIONS) {
    if (Math.hypot(state.x - loc.x, state.z - loc.z) <= loc.radius) {
      found = loc;
      break;
    }
  }
  state.nearbyLocation = found;
  const prompt = document.getElementById("interaction-prompt");
  if (found && !state.busyAction) {
    document.getElementById("prompt-title").textContent = found.name;
    document.getElementById("prompt-desc").textContent = found.desc;
    prompt.classList.remove("hidden");
  } else {
    prompt.classList.add("hidden");
  }
}

function updateHUD(curHour) {
  const hh = String(Math.floor(curHour)).padStart(2, "0");
  const mm = String(Math.floor(state.minutesOfDay % 60)).padStart(2, "0");
  document.getElementById("hud-day").textContent = `DIA ${state.day} / ${GAME_RULES.TOTAL_DAYS}`;
  document.getElementById("hud-time").textContent = `${hh}:${mm}`;

  const finScore = Math.round(calcFinanceScore());
  const eqScore = Math.round(calcEquilibrio());

  document.getElementById("hud-money").textContent = `R$ ${Math.round(state.money).toLocaleString("pt-BR")}`;
  document.getElementById("bar-finance").style.width = `${finScore}%`;
  document.getElementById("hud-invest").textContent = `Investido: R$ ${Math.round(state.invested)} | Finanças: ${finScore}%`;

  document.getElementById("hud-health-val").textContent = `${Math.round(state.health)}%`;
  document.getElementById("bar-health").style.width = `${state.health}%`;
  document.getElementById("hud-health-status").textContent =
    `Sol s/ prot.: ${Math.round(state.unprotectedSunMin)}/60m | Protetor: ${Math.round(state.sunscreenRemainingMin)}m`;

  document.getElementById("hud-sat-val").textContent = `${Math.round(state.satisfaction)}%`;
  document.getElementById("bar-sat").style.width = `${state.satisfaction}%`;
  document.getElementById("hud-balance-score").textContent = `Equilíbrio Geral: ${eqScore} pts`;

  // Checklist
  const setChk = (id, done, late) => {
    const el = document.getElementById(id);
    el.className = `chk-item ${done ? "done" : late ? "late" : "pending"}`;
  };
  setChk("chk-cafe", state.meals.cafe, curHour > 10);
  setChk("chk-almoco", state.meals.almoco, curHour > 14);
  setChk("chk-jantar", state.meals.jantar, curHour > 21);
  setChk("chk-exercicio", state.exercisedToday, false);
  setChk("chk-sono", state.sleptToday, curHour > 23);

  const bathEl = document.getElementById("chk-banheiro");
  if (state.bathroomUrgent) {
    const left = Math.max(0, Math.round(120 - state.bathroomTimerMin));
    bathEl.textContent = `🚻 Urgente (${left}m)`;
    bathEl.className = "chk-item late";
  } else {
    bathEl.textContent = "🚻 Banheiro OK";
    bathEl.className = "chk-item ok";
  }

  // Inventário
  const badges = [];
  if (state.inventory.barraca) badges.push("⛺ Barraca");
  if (state.inventory.roupaBanho) badges.push("🩳 Roupa Banho");
  if (state.inventory.guardaSol) badges.push("⛱️ Guarda-Sol");
  if (state.inventory.chapeu) badges.push("🧢 Chapéu");
  if (state.inventory.protetor > 0) badges.push(`🧴 Protetor (${state.inventory.protetor})`);
  if (state.inventory.coolerLanches > 0) badges.push(`🧊 Lanches (${state.inventory.coolerLanches})`);

  document.getElementById("inventory-list").innerHTML =
    badges.length > 0
      ? badges.map((b) => `<span class="inv-badge">${b}</span>`).join("")
      : "Nenhum item comprado ainda";
}

requestAnimationFrame(gameLoop);
