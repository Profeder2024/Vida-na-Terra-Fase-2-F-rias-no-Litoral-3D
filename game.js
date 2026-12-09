// ============================================================================
// LÓGICA PEDAGÓGICA, MULTIPLAYER FIREBASE & CONTROLES — VERSÃO 2.0
// ============================================================================
let db = null;
let auth = null;
let world = null;
let roomRef = null;
let playersRef = null;

const player = {
  id: null,
  name: "",
  room: "SALA-1",
  color: "#2563eb",
  x: 0,
  y: 0.22,
  z: 4,
  rotY: 0,
  state: "idle", // idle | walking | eating | sleeping | ferris | pirate | paragliding | surfing | swimming | bike | scooter
  money: GAME_CONFIG.initialMoney,
  invested: 0,
  health: GAME_CONFIG.initialHealth,
  happy: GAME_CONFIG.initialHappy,
  lodging: "none", // none | camping | pousada | hotel
  transport: "walk", // walk | bike | scooter
  inventory: {
    barraca: false,
    roupaBanho: false,
    guardaSol: false,
    protetor: 0,
    coolerLanches: 0
  },
  sunscreenTimer: 0,
  sunburnMinutes: 0,
  beachKitPlaced: false,
  daily: {
    breakfast: false,
    lunch: false,
    dinner: false,
    exercise: 0, // 0 a 100
    energy: 100, // 0 a 100
    toiletTimer: 0, // >0 quando urgente (120m regressivos)
    toiletUrgent: false
  },
  statement: [],
  busyUntil: 0,
  busyRide: null
};

const clock = {
  day: 1,
  minutes: GAME_CONFIG.startHour * 60,
  isRaining: false,
  finished: false
};

const keys = {};
let nearestLocation = null;
let onlineCount = 1;
let lastSyncTime = 0;

// ============================================================================
// INICIALIZAÇÃO FIREBASE & LOGIN (COM DESBLOQUEIO AUTOMÁTICO EM 2 SEGUNDOS)
// ============================================================================
window.addEventListener("DOMContentLoaded", () => {
  initFirebase();
  bindUIEvents();
});

function initFirebase() {
  const statusEl = document.getElementById("connection-status");
  const enterBtn = document.getElementById("btn-enter");

  const unlock = (msg) => {
    if (!player.id) {
      player.id = "player_" + Math.floor(Math.random() * 100000);
    }
    statusEl.textContent = msg;
    enterBtn.disabled = false;
    enterBtn.textContent = "🚀 Entrar no Litoral 3D";
  };

  // Libera o botão em 2 segundos caso o Firebase demore ou falhe na rede da escola
  const timer = setTimeout(() => {
    if (enterBtn.disabled) {
      unlock("⚠️ Modo Local Ativo (pronto para jogar).");
    }
  }, 2000);

  try {
    if (
      typeof firebase === "undefined" ||
      typeof firebaseConfig === "undefined" ||
      !firebaseConfig.apiKey ||
      firebaseConfig.apiKey.includes("SUA_API_KEY")
    ) {
      clearTimeout(timer);
      unlock("⚠️ Modo Local Ativo (cole sua apiKey real no config.js para multiplayer).");
      return;
    }

    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    auth = firebase.auth();
    db = firebase.database();

    auth.signInAnonymously()
      .then((cred) => {
        clearTimeout(timer);
        player.id = cred.user.uid;
        unlock("✅ Conectado! Pronto para entrar na sala.");
      })
      .catch((err) => {
        clearTimeout(timer);
        console.warn("Firebase Auth fallback:", err);
        unlock("⚠️ Modo Local Ativo (" + (err.code || "sem rede") + ").");
      });
  } catch (e) {
    clearTimeout(timer);
    unlock("⚠️ Modo Local Ativo.");
  }
}

function bindUIEvents() {
  document.getElementById("btn-enter").addEventListener("click", startGame);
  document.getElementById("btn-cam-mode").addEventListener("click", () => {
    const mode = world.cycleCameraMode();
    const labels = { follow: "Seguir", overview: "Geral Aérea", cinematic: "Cinematográfica" };
    document.getElementById("btn-cam-mode").textContent = `📷 Modo: ${labels[mode]}`;
  });
  document.getElementById("btn-zoom-in").addEventListener("click", () => world.adjustZoom(-6));
  document.getElementById("btn-zoom-out").addEventListener("click", () => world.adjustZoom(6));

  document.getElementById("btn-context-action").addEventListener("click", () => {
    if (nearestLocation) openLocationModal(nearestLocation);
  });
  document.getElementById("btn-swim").addEventListener("click", toggleSwimAction);
  document.getElementById("btn-sunscreen").addEventListener("click", useSunscreen);
  document.getElementById("btn-cooler").addEventListener("click", eatFromCooler);
  document.getElementById("btn-beach-kit").addEventListener("click", toggleBeachKit);
  document.getElementById("btn-statement").addEventListener("click", openStatementModal);
  document.getElementById("btn-ranking").addEventListener("click", openRankingModal);
  document.getElementById("btn-sound").addEventListener("click", () => {
    const on = soundFX.toggleMute();
    document.getElementById("btn-sound").textContent = on ? "🔊 Som" : "🔇 Mudo";
  });

  document.getElementById("modal-close").addEventListener("click", closeModal);
  document.getElementById("btn-export-csv").addEventListener("click", exportClassCSV);
  document.getElementById("btn-restart").addEventListener("click", () => location.reload());

  window.addEventListener("keydown", (e) => {
    if (!e.key) return;
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === "c" && world) {
      document.getElementById("btn-cam-mode").click();
    }
    if ((e.key === "e" || e.key === "Enter") && nearestLocation && document.getElementById("game-modal").classList.contains("hidden")) {
      openLocationModal(nearestLocation);
    }
  });
  window.addEventListener("keyup", (e) => {
    if (!e.key) return;
    keys[e.key.toLowerCase()] = false;
  });
}

function startGame() {
  const nameInput = document.getElementById("player-name").value.trim();
  const roomInput = document.getElementById("room-code").value.trim().toUpperCase() || "SALA-1";
  player.name = nameInput || "Aluno " + Math.floor(Math.random() * 99);
  player.room = roomInput;
  player.color = document.getElementById("avatar-color").value;

  addStatement("Saldo Inicial da Temporada", +GAME_CONFIG.initialMoney);

  document.getElementById("login-screen").classList.add("hidden");
  document.getElementById("hud-top").classList.remove("hidden");
  document.getElementById("hud-bottom").classList.remove("hidden");
  document.getElementById("camera-controls").classList.remove("hidden");

  soundFX.init();
  world = new World3D("renderCanvas");
  setupMultiplayerSync();

  world.startRenderLoop((dt) => {
    if (clock.finished) return;
    updateClockAndNeeds(dt);
    updatePlayerMovement(dt);
    updateProximity();
    updateHUD();
    syncToFirebase();
  });
}

// ============================================================================
// MULTIPLAYER EM TEMPO REAL (FIREBASE REALTIME DATABASE)
// ============================================================================
function setupMultiplayerSync() {
  if (!db) return;
  try {
    roomRef = db.ref(`rooms/${player.room}`);
    playersRef = roomRef.child("players");

    const myRef = playersRef.child(player.id);
    myRef.onDisconnect().remove();

    playersRef.on("value", (snap) => {
      const all = snap.val() || {};
      const ids = Object.keys(all);
      onlineCount = Math.max(1, ids.length);

      ids.forEach((uid) => {
        if (uid === player.id) return;
        world.remotePlayers[uid] = all[uid];
        world.createOrUpdateAvatar(uid, all[uid], false);
      });

      Object.keys(world.remotePlayers).forEach((uid) => {
        if (!all[uid]) {
          delete world.remotePlayers[uid];
          world.removeRemoteAvatar(uid);
        }
      });
    });
  } catch (e) {
    console.warn("Sincronização multiplayer indisponível no modo local.");
  }
}

function syncToFirebase() {
  if (!playersRef) return;
  const now = performance.now();
  if (now - lastSyncTime < 150) return;
  lastSyncTime = now;

  try {
    playersRef.child(player.id).set({
      name: player.name,
      color: player.color,
      x: Number(player.x.toFixed(2)),
      y: Number(player.y.toFixed(2)),
      z: Number(player.z.toFixed(2)),
      rotY: Number(player.rotY.toFixed(2)),
      state: player.state,
      money: Math.round(player.money),
      invested: Math.round(player.invested),
      health: Math.round(player.health),
      happy: Math.round(player.happy),
      score: calculateOverallScore(),
      sunburn: Math.round(player.sunburnMinutes)
    });
  } catch (e) {
    // Ignora falhas de rede pontuais
  }
}

// ============================================================================
// RELÓGIO, ROTINA DIÁRIA, SOL, BANHEIRO E VIRADA DE DIA
// ============================================================================
function updateClockAndNeeds(dt) {
  const prevMinutes = clock.minutes;
  clock.minutes += dt * GAME_CONFIG.gameMinutesPerRealSecond;

  // Virada de Meia-Noite (1440 minutos)
  if (clock.minutes >= 1440) {
    clock.minutes -= 1440;
    onNewDay();
    if (clock.finished) return;
  }

  const hour = clock.minutes / 60;
  world.updateAtmosphere(hour, clock.isRaining);

  // Evento climático passageiro no Dia 2 à tarde
  if (clock.day === 2 && hour >= 14 && hour <= 16.5 && !clock.isRaining) {
    clock.isRaining = true;
    showToast("🌦️ Chuva passageira de verão! Paraglider e Surf suspensos temporariamente.", "warn");
  } else if (clock.isRaining && hour > 16.5) {
    clock.isRaining = false;
    showToast("☀️ O sol voltou a brilhar na Avenida Atlântica!", "success");
  }

  // Exposição Solar na Areia / Mar durante o dia (08h às 17h)
  const inBeachOrSea = player.z < -2;
  const isSunnyDay = !clock.isRaining && hour >= 8 && hour <= 17;
  if (player.sunscreenTimer > 0) {
    player.sunscreenTimer = Math.max(0, player.sunscreenTimer - dt * GAME_CONFIG.gameMinutesPerRealSecond);
  }

  if (inBeachOrSea && isSunnyDay && player.sunscreenTimer <= 0 && !player.beachKitPlaced) {
    player.sunburnMinutes += dt * GAME_CONFIG.gameMinutesPerRealSecond;
    if (player.sunburnMinutes > 60) {
      player.health = Math.max(0, player.health - dt * 1.4);
    }
  }

  // Queda gradual de energia ao longo do dia
  player.daily.energy = Math.max(0, player.daily.energy - dt * 0.45);
  if (player.daily.energy < 15) {
    player.health = Math.max(0, player.health - dt * 0.5);
  }

  // Disparo periódico de urgência de banheiro (a cada ~6h simuladas)
  if (Math.floor(prevMinutes / 360) !== Math.floor(clock.minutes / 360) && !player.daily.toiletUrgent) {
    player.daily.toiletUrgent = true;
    player.daily.toiletTimer = 120;
    showToast("🚻 Vontade de ir ao banheiro! Você tem 2h para usar os Sanitários.", "warn");
  }

  if (player.daily.toiletUrgent) {
    player.daily.toiletTimer -= dt * GAME_CONFIG.gameMinutesPerRealSecond;
    if (player.daily.toiletTimer <= 0) {
      player.daily.toiletUrgent = false;
      player.daily.toiletTimer = 0;
      player.health = Math.max(0, player.health - 12);
      player.happy = Math.max(0, player.happy - 15);
      soundFX.playAlert();
      showToast("⚠️ Demorou demais para ir ao banheiro! (-12 Saúde, -15 Satisfação)", "danger");
    }
  }

  // Penalidade ao fechar janelas de refeição sem comer
  if (prevMinutes < 10 * 60 && clock.minutes >= 10 * 60 && !player.daily.breakfast) {
    player.health = Math.max(0, player.health - 8);
    showToast("☕ Você pulou o Café da Manhã! (-8 Saúde)", "danger");
  }
  if (prevMinutes < 14 * 60 && clock.minutes >= 14 * 60 && !player.daily.lunch) {
    player.health = Math.max(0, player.health - 10);
    showToast("🍽️ Você perdeu o horário do Almoço! (-10 Saúde)", "danger");
  }
  if (prevMinutes < 21 * 60 && clock.minutes >= 21 * 60 && !player.daily.dinner) {
    player.health = Math.max(0, player.health - 10);
    showToast("🍲 Você perdeu o horário do Jantar! (-10 Saúde)", "danger");
  }
}

function onNewDay() {
  // Rendimento de investimento ou juros de cheque especial
  if (player.invested > 0) {
    const yieldVal = Math.round(player.invested * GAME_CONFIG.dailyInvestmentRate);
    player.invested += yieldVal;
    addStatement("Rendimento Investimento (+1,5%)", +yieldVal);
  }
  if (player.money < 0) {
    const fee = Math.round(Math.abs(player.money) * GAME_CONFIG.overdraftDailyPenalty);
    player.money -= fee;
    addStatement("Juros Saldo Negativo (-8%)", -fee);
  }

  // Devolução automática de bicicleta/patinete na virada do dia
  if (player.transport !== "walk") {
    player.transport = "walk";
    showToast("🛴 Transporte compartilhado devolvido na virada do dia.", "warn");
  }

  if (clock.day >= GAME_CONFIG.totalDays) {
    finishSeason();
    return;
  }

  clock.day += 1;
  player.daily.breakfast = false;
  player.daily.lunch = false;
  player.daily.dinner = false;
  player.daily.exercise = 0;
  soundFX.playSuccess();
  showToast(`🌅 Bom dia! Começou o DIA ${clock.day} de ${GAME_CONFIG.totalDays}!`, "success");
}

// ============================================================================
// MOVIMENTAÇÃO, CÂMERA CINEMATOGRÁFICA & ANIMAÇÕES IMERSIVAS (12s / ATRAÇÕES)
// ============================================================================
function updatePlayerMovement(dt) {
  const now = performance.now();

  // Estados ocupados (12s comendo/dormindo ou passeios animados)
  if (now < player.busyUntil) {
    if (player.busyRide === "ferris") {
      const fw = LOCATIONS.find((l) => l.id === "rodagigante");
      const ang = world.ferrisWheel.rotation.x;
      player.x = fw.x;
      player.y = 14 + Math.sin(ang) * 10.5;
      player.z = fw.z + Math.cos(ang) * 10.5;
    } else if (player.busyRide === "pirate") {
      player.x = world.pirateShip.position.x;
      player.y = 1.4;
      player.z = world.pirateShip.position.z;
    } else if (player.busyRide === "paraglider") {
      const progress = 1 - (player.busyUntil - now) / 14000;
      player.x = -52 + progress * 76;
      player.y = Math.max(0.3, 18 * (1 - progress * 0.96));
      player.z = -6 - Math.sin(progress * Math.PI) * 6;
      player.rotY = Math.PI / 2;
    }
    world.createOrUpdateAvatar(player.id, { ...player, sunburn: player.sunburnMinutes }, true);
    return;
  } else if (player.busyUntil > 0) {
    // Finalizou ação imersiva
    player.busyUntil = 0;
    const endedRide = player.busyRide;
    player.busyRide = null;
    document.getElementById("action-banner").classList.add("hidden");

    if (endedRide === "paraglider") {
      player.y = 0.22;
      player.z = -9;
      showToast("🪂 Pouso perfeito na areia da praia!", "success");
    } else if (endedRide === "ferris" || endedRide === "pirate") {
      player.y = 0.22;
      player.z = 2;
    } else if (player.state === "eating" || player.state === "sleeping") {
      player.y = 0.22;
      player.z += 1.5;
    }
    player.state = "idle";
  }

  // Leitura de teclado (WASD / Setas)
  let dx = 0;
  let dz = 0;
  if (keys["w"] || keys["arrowup"]) dz += 1;
  if (keys["s"] || keys["arrowdown"]) dz -= 1;
  if (keys["a"] || keys["arrowleft"]) dx -= 1;
  if (keys["d"] || keys["arrowright"]) dx += 1;

  if (dx !== 0 || dz !== 0) {
    const len = Math.hypot(dx, dz);
    dx /= len;
    dz /= len;

    // Velocidade baseada no transporte e energia
    let speed = 8.5;
    if (player.transport === "bike") speed = 13.5;
    if (player.transport === "scooter") speed = 17.5;
    if (player.daily.energy < 20) speed *= 0.65;

    const nextX = BABYLON.Scalar.Clamp(player.x + dx * speed * dt, -64, 62);
    const nextZ = BABYLON.Scalar.Clamp(player.z + dz * speed * dt, -30, 32);

    // Bloqueio de Bicicleta e Patinete na areia fofa ou mar (z < -1.5)
    if ((player.transport === "bike" || player.transport === "scooter") && nextZ < -1.5) {
      showToast("🚫 Bicicleta e patinete circulam apenas no calçadão e área urbana!", "warn");
      player.z = -1.4;
    } else {
      player.x = nextX;
      player.z = nextZ;
    }

    player.rotY = Math.atan2(dx, dz);

    // Transição automática ao entrar na água (z < -18.5)
    if (player.z < -18.5) {
      if (player.state !== "surfing" && player.state !== "swimming") {
        if (!player.inventory.roupaBanho) {
          showToast("👙 Compre Roupa de Banho na Loja PraiaMar antes de nadar!", "warn");
          player.z = -18.2;
        } else {
          player.state = "swimming";
          soundFX.playSplash();
        }
      }
      // Alerta do Guarda-Vidas se ultrapassar as boias (z < -25.2)
      if (player.z < -25.2) {
        player.z = -24.5;
        player.health = Math.max(0, player.health - 6);
        soundFX.playWhistle();
        showToast("🛟 APITO DO GUARDA-VIDAS! Área funda além das boias proibida (-6 Saúde).", "danger");
      }
    } else {
      if (player.state === "swimming" || player.state === "surfing") {
        player.state = "idle";
      }
      if (player.transport === "scooter") player.state = "scooter";
      else if (player.transport === "bike") player.state = "bike";
      else player.state = "walking";
    }

    // Exercício físico ao caminhar, pedalar ou nadar
    if (player.state === "walking" || player.state === "bike" || player.state === "swimming") {
      player.daily.exercise = Math.min(100, player.daily.exercise + dt * 4.5);
    }
  } else {
    if (player.state === "walking") player.state = "idle";
  }

  world.createOrUpdateAvatar(player.id, { ...player, sunburn: player.sunburnMinutes }, true);
}

function updateProximity() {
  let best = null;
  let bestDist = 6.2;

  LOCATIONS.forEach((loc) => {
    const targetZ = loc.type === "building" ? loc.z - loc.depth / 2 - 1.5 : loc.z;
    const d = Math.hypot(player.x - loc.x, player.z - targetZ);
    if (d < bestDist) {
      bestDist = d;
      best = loc;
    }
  });

  nearestLocation = best;
  const btn = document.getElementById("btn-context-action");
  if (best) {
    btn.classList.remove("hidden");
    btn.textContent = `✨ Entrar: ${best.name} (E)`;
  } else {
    btn.classList.add("hidden");
  }
}

// ============================================================================
// INTERAÇÕES NOS LOCAIS (MESAS EXTERNAS 12S, ATRAÇÕES, LOJAS, BANCO)
// ============================================================================
function openLocationModal(loc) {
  const title = document.getElementById("modal-title");
  const body = document.getElementById("modal-body");
  title.textContent = loc.label;
  body.innerHTML = "";

  const addOption = (name, desc, price, cb, disabled = false) => {
    const card = document.createElement("div");
    card.className = "option-card";
    card.innerHTML = `
      <div class="option-info">
        <h4>${name}</h4>
        <p>${desc}</p>
      </div>
      <button class="option-btn" ${disabled ? "disabled" : ""}>${price > 0 ? "R$ " + price : "Grátis"}</button>
    `;
    card.querySelector("button").addEventListener("click", () => {
      closeModal();
      cb();
    });
    body.appendChild(card);
  };

  if (loc.id === "cafeteria") {
    addOption("☕ Café da Manhã Completo (Mesa Externa)", "Senta na mesa externa por 12s • +8 Saúde, +6 Satisfação", 35, () => {
      sitAndEat("cafeteria", 35, "Café da Manhã", "breakfast", 8, 6);
    });
    addOption("🥐 Lanche Rápido & Suco Natural", "Senta na mesa externa por 12s • +4 Saúde, +5 Satisfação", 24, () => {
      sitAndEat("cafeteria", 24, "Lanche Cafeteria", null, 4, 5);
    });
  } else if (loc.id === "restaurante") {
    addOption("🍽️ Almoço Executivo Frutos do Mar", "Senta na mesa externa por 12s • +12 Saúde, +10 Satisfação", 68, () => {
      sitAndEat("restaurante", 68, "Almoço Frutos do Mar", "lunch", 12, 10);
    });
    addOption("🍲 Jantar Grelhado & Salada", "Senta na mesa externa por 12s • +12 Saúde, +10 Satisfação", 72, () => {
      sitAndEat("restaurante", 72, "Jantar Restaurante", "dinner", 12, 10);
    });
  } else if (loc.id === "milho") {
    addOption("🌽 Milho Verde + Água de Coco Gelada", "Saudável, hidratante e econômico • +6 Saúde, +7 Satisfação", 22, () => {
      spendMoney(22, "Milho Verde & Água de Coco");
      player.health = Math.min(100, player.health + 6);
      player.happy = Math.min(100, player.happy + 7);
      showToast("🌽 Delícia natural na praia! (+6 Saúde, +7 Satisfação)", "success");
    });
  } else if (loc.id === "quiosque") {
    addOption("🍹 Açaí Completo + Água Mineral", "Energia na orla • +5 Saúde, +10 Satisfação", 38, () => {
      spendMoney(38, "Quiosque Sol & Mar");
      player.health = Math.min(100, player.health + 5);
      player.happy = Math.min(100, player.happy + 10);
      showToast("🍹 Açaí refrescante no quiosque! (+5 Saúde, +10 Satisfação)", "success");
    });
  } else if (loc.id === "churros") {
    addOption("🥨 Churros Gourmet Doce de Leite", "Muito saboroso, mas calórico • +12 Satisfação, -3 Saúde", 18, () => {
      spendMoney(18, "Churros do Calçadão");
      player.happy = Math.min(100, player.happy + 12);
      player.health = Math.max(0, player.health - 3);
      showToast("🥨 Churros delicioso! (+12 Satisfação, -3 Saúde pelo excesso de açúcar)", "warn");
    });
  } else if (loc.id === "hotel") {
    addOption("🏨 Check-in Grand Hotel Atlântico (Beira-Mar)", "Conforto máximo + piscina • Recupera 100% Energia e +15 Satisfação", 480, () => {
      spendMoney(480, "Diária Grand Hotel Atlântico");
      player.lodging = "hotel";
      startRestSequence("Descansando na suíte do Grand Hotel Atlântico...", 15);
    });
  } else if (loc.id === "pousada") {
    addOption("🏡 Diária Pousada Brisa Mansa", "Ótimo custo-benefício • Recupera 100% Energia e +8 Satisfação", 240, () => {
      spendMoney(240, "Diária Pousada Brisa Mansa");
      player.lodging = "pousada";
      startRestSequence("Descansando na Pousada Brisa Mansa...", 8);
    });
  } else if (loc.id === "camping") {
    addOption("⛺ Dormir na Barraca (Camping Coqueiral)", "Exige Barraca comprada na loja • Recupera Energia com economia", 45, () => {
      if (!player.inventory.barraca) {
        showToast("⛺ Compre uma Barraca na Loja PraiaMar primeiro!", "warn");
        return;
      }
      spendMoney(45, "Taxa Camping Coqueiral");
      const spot = world.campingSpots[0];
      if (spot) { player.x = spot.x; player.z = spot.z; }
      startRestSequence("Dormindo na barraca no Camping Coqueiral...", 5);
    });
  } else if (loc.id === "loja") {
    addOption("👙 Roupa de Banho", "Obrigatória para entrar no mar e surfar", 95, () => {
      spendMoney(95, "Roupa de Banho");
      player.inventory.roupaBanho = true;
      showToast("👙 Roupa de banho adicionada à mochila!", "success");
    }, player.inventory.roupaBanho);

    addOption("⛱️ Guarda-Sol + Cadeira", "Protege contra insolação na areia", 140, () => {
      spendMoney(140, "Kit Guarda-Sol");
      player.inventory.guardaSol = true;
      showToast("⛱️ Guarda-sol guardado na mochila!", "success");
    }, player.inventory.guardaSol);

    addOption("⛺ Barraca de Camping", "Permite hospedagem econômica no Camping", 220, () => {
      spendMoney(220, "Barraca de Camping");
      player.inventory.barraca = true;
      showToast("⛺ Barraca pronta para acampar!", "success");
    }, player.inventory.barraca);

    addOption("🧊 Abastecer Caixa Térmica (3 Lanches)", "Economia inteligente para comer na praia", 45, () => {
      spendMoney(45, "Lanches para Cooler");
      player.inventory.coolerLanches += 3;
      showToast("🧊 +3 lanches saudáveis na caixa térmica!", "success");
    });
  } else if (loc.id === "farmacia") {
    addOption("🧴 Protetor Solar FPS 60 (3 doses)", "Protege contra queimadura de sol por 2h/dose", 55, () => {
      spendMoney(55, "Protetor Solar FPS 60");
      player.inventory.protetor += 3;
      showToast("🧴 +3 doses de protetor solar na mochila!", "success");
    });
    addOption("💊 Pomada Pós-Sol & Hidratante", "Alivia insolação e recupera +15 Saúde", 48, () => {
      spendMoney(48, "Kit Pós-Sol Farmácia");
      player.sunburnMinutes = 0;
      player.health = Math.min(100, player.health + 15);
      showToast("💊 Pele recuperada e +15 Saúde!", "success");
    });
  } else if (loc.id === "banco") {
    addOption("📈 Investir R$ 300 (Rende +1,5% ao dia)", "Faz seu dinheiro trabalhar durante as férias", 300, () => {
      if (player.money < 300) {
        showToast("💰 Saldo insuficiente para investir R$ 300.", "warn");
        return;
      }
      spendMoney(300, "Aplicação Financeira");
      player.invested += 300;
      showToast("📈 R$ 300 aplicados com sucesso!", "success");
    });
    addOption("💵 Resgatar Todo Investimento", `Resgatar R$ ${Math.round(player.invested)} para a conta corrente`, 0, () => {
      if (player.invested <= 0) return;
      const val = Math.round(player.invested);
      player.invested = 0;
      player.money += val;
      addStatement("Resgate de Investimento", +val);
      soundFX.playCoin();
      showToast(`💵 R$ ${val} resgatados para sua conta!`, "success");
    }, player.invested <= 0);
  } else if (loc.id === "sanitario") {
    addOption("🚻 Usar Sanitários & Ducha Limpa", "Resolve urgência e renova higiene (+4 Satisfação)", 5, () => {
      spendMoney(5, "Taxa Sanitário Orla");
      player.daily.toiletUrgent = false;
      player.daily.toiletTimer = 0;
      player.happy = Math.min(100, player.happy + 4);
      soundFX.playSuccess();
      showToast("🚻 Banheiro utilizado! Urgência resolvida.", "success");
    });
  } else if (loc.id === "mobilidade") {
    addOption("🚲 Alugar Bicicleta Compartilhada", "Rápida no calçadão e conta como exercício físico!", 25, () => {
      spendMoney(25, "Aluguel Bicicleta");
      player.transport = "bike";
      player.happy = Math.min(100, player.happy + 6);
      showToast("🚲 Bicicleta desbloqueada! Pedale pelo calçadão.", "success");
    });
    addOption("🛴 Alugar Patinete Elétrico", "Velocidade máxima no calçadão (+8 Satisfação)", 45, () => {
      spendMoney(45, "Aluguel Patinete Elétrico");
      player.transport = "scooter";
      player.happy = Math.min(100, player.happy + 8);
      showToast("🛴 Patinete elétrico ativado! Velocidade máxima no calçadão.", "success");
    });
  } else if (loc.id === "surf") {
    addOption("🏄 Alugar Prancha de Surf", "Surfe em pé nas ondas (+100% Exercício, +12 Saúde, +18 Satisfação)", 55, () => {
      if (!player.inventory.roupaBanho) {
        showToast("👙 Compre Roupa de Banho na Loja antes de surfar!", "warn");
        return;
      }
      if (clock.isRaining) {
        showToast("⛈️ Surf suspenso durante a chuva/ressaca por segurança!", "warn");
        return;
      }
      spendMoney(55, "Aluguel Prancha Surf");
      player.x = -16;
      player.z = -21;
      player.state = "surfing";
      player.daily.exercise = 100;
      player.health = Math.min(100, player.health + 12);
      player.happy = Math.min(100, player.happy + 18);
      soundFX.playSplash();
      showToast("🏄 Você pegou onda na prancha de surf!", "success");
    });
  } else if (loc.id === "rodagigante") {
    addOption("🎡 Passeio na Big Wheel Roda Gigante", "Embarque na cabine panorâmica lá no alto (+20 Satisfação)", 90, () => {
      spendMoney(90, "Ingresso Roda Gigante");
      player.happy = Math.min(100, player.happy + 20);
      startRide("ferris", 10000, "🎡 Curtindo a vista panorâmica na Roda Gigante!");
    });
  } else if (loc.id === "barcopirata") {
    addOption("🏴‍☠️ Passeio de Barco Pirata em Alto-Mar", "Navegue no convés além das boias (+22 Satisfação)", 120, () => {
      spendMoney(120, "Passeio Barco Pirata");
      player.happy = Math.min(100, player.happy + 22);
      startRide("pirate", 11000, "🏴‍☠️ Navegando no Barco Pirata além das boias!");
    });
  } else if (loc.id === "paraglider") {
    addOption("🪂 Voo Duplo de Paraglider (Morro do Careca)", "Decole do morro, sobrevoe os arranha-céus e pouse na areia (+32 Satisfação)", 280, () => {
      if (clock.isRaining) {
        showToast("🌬️ Vento forte e chuva! Voo de paraglider interditado.", "warn");
        return;
      }
      spendMoney(280, "Voo de Paraglider");
      player.happy = Math.min(100, player.happy + 32);
      player.health = Math.min(100, player.health + 5);
      startRide("paraglider", 14000, "🪂 Sobrevoando Balneário Camboriú de Paraglider!");
    });
  } else if (loc.id === "beachtennis") {
    addOption("🎾 Jogar Beach Tennis em Dupla", "Lazer gratuito na areia (+100% Exercício, +10 Saúde, +14 Satisfação)", 0, () => {
      player.daily.exercise = 100;
      player.health = Math.min(100, player.health + 10);
      player.happy = Math.min(100, player.happy + 14);
      soundFX.playSuccess();
      showToast("🎾 Partida animada de Beach Tennis! (+10 Saúde, +14 Satisfação)", "success");
    });
    addOption("🔥 Participar do Luau & Roda de Violão", "Convivência com a turma na praia (+16 Satisfação)", 0, () => {
      player.happy = Math.min(100, player.happy + 16);
      soundFX.playSuccess();
      showToast("🔥 Luau na praia com os colegas! (+16 Satisfação)", "success");
    });
  } else if (loc.id === "guardavidas") {
    addOption("🛟 Consultar Boletim do Mar & Sol", "Dicas gratuitas de segurança na praia", 0, () => {
      showToast("🛟 Respeite a linha das boias e reaplique protetor solar a cada 2h!", "success");
    });
  }

  document.getElementById("game-modal").classList.remove("hidden");
}

function sitAndEat(locId, price, desc, mealKey, healthGain, happyGain) {
  spendMoney(price, desc);
  player.health = Math.min(100, player.health + healthGain);
  player.happy = Math.min(100, player.happy + happyGain);
  if (mealKey) player.daily[mealKey] = true;

  // Posiciona avatar sentado na cadeira externa por 12 segundos
  const seats = world.outdoorSeats[locId];
  if (seats && seats.length > 0) {
    const s = seats[Math.floor(Math.random() * seats.length)];
    player.x = s.x;
    player.y = s.y;
    player.z = s.z;
    player.rotY = Math.PI / 2;
  }

  player.state = "eating";
  player.busyUntil = performance.now() + GAME_CONFIG.immersionSeconds * 1000;
  const banner = document.getElementById("action-banner");
  banner.textContent = `🍽️ Sentado na mesa externa saboreando ${desc} (12s)...`;
  banner.classList.remove("hidden");
}

function startRestSequence(label, happyGain) {
  player.daily.energy = 100;
  player.health = Math.min(100, player.health + 12);
  player.happy = Math.min(100, player.happy + happyGain);
  player.state = "sleeping";
  player.busyUntil = performance.now() + GAME_CONFIG.immersionSeconds * 1000;
  const banner = document.getElementById("action-banner");
  banner.textContent = `🛏️ ${label} (12s)`;
  banner.classList.remove("hidden");
}

function startRide(rideType, durationMs, label) {
  player.busyRide = rideType;
  player.state = rideType === "paraglider" ? "paragliding" : "idle";
  player.busyUntil = performance.now() + durationMs;
  const banner = document.getElementById("action-banner");
  banner.textContent = label;
  banner.classList.remove("hidden");
}

// ============================================================================
// AÇÕES RÁPIDAS DO HUD INFERIOR
// ============================================================================
function toggleSwimAction() {
  if (player.state === "swimming" || player.state === "surfing") {
    player.z = -12;
    player.state = "idle";
    showToast("🏖️ Você voltou para a faixa de areia.", "success");
    return;
  }
  if (!player.inventory.roupaBanho) {
    showToast("👙 Compre Roupa de Banho na Loja PraiaMar antes de nadar!", "warn");
    return;
  }
  player.z = -21;
  player.state = "swimming";
  player.health = Math.min(100, player.health + 8);
  player.happy = Math.min(100, player.happy + 10);
  soundFX.playSplash();
  showToast("🏊 Nadando no mar! (+8 Saúde, +10 Satisfação e Exercício)", "success");
}

function useSunscreen() {
  if (player.inventory.protetor <= 0) {
    showToast("🧴 Sem protetor! Compre na Farmácia Litoral.", "warn");
    return;
  }
  player.inventory.protetor -= 1;
  player.sunscreenTimer = 120;
  soundFX.playSuccess();
  showToast("🧴 Protetor solar aplicado! Protegido por 2 horas.", "success");
}

function eatFromCooler() {
  if (player.inventory.coolerLanches <= 0) {
    showToast("🧊 Cooler vazio! Abasteça na Loja PraiaMar.", "warn");
    return;
  }
  player.inventory.coolerLanches -= 1;
  player.health = Math.min(100, player.health + 6);
  player.happy = Math.min(100, player.happy + 4);
  const h = clock.minutes / 60;
  if (h >= 7 && h <= 10) player.daily.breakfast = true;
  else if (h >= 11 && h <= 14) player.daily.lunch = true;
  else if (h >= 18 && h <= 21) player.daily.dinner = true;
  soundFX.playSuccess();
  showToast("🧊 Lanche saudável do cooler consumido! Economia na prática.", "success");
}

function toggleBeachKit() {
  if (!player.inventory.guardaSol) {
    showToast("⛱️ Compre o Kit Guarda-Sol na Loja PraiaMar primeiro!", "warn");
    return;
  }
  player.beachKitPlaced = !player.beachKitPlaced;
  showToast(player.beachKitPlaced ? "⛱️ Guarda-sol armado na praia! Proteção contra o sol." : "⛱️ Guarda-sol recolhido.", "success");
}

function spendMoney(amount, description) {
  player.money -= amount;
  addStatement(description, -amount);
  soundFX.playCoin();
  if (player.money < 0) {
    showToast("⚠️ Atenção: Você entrou no cheque especial (juros de 8% ao dia)!", "danger");
  }
}

function addStatement(desc, value) {
  const hh = String(Math.floor(clock.minutes / 60)).padStart(2, "0");
  const mm = String(Math.floor(clock.minutes % 60)).padStart(2, "0");
  player.statement.unshift({ time: `Dia ${clock.day} ${hh}:${mm}`, desc, value });
}

// ============================================================================
// EXTRATO, RANKING DA SALA, HUD & EXPORTAÇÃO CSV
// ============================================================================
function openStatementModal() {
  document.getElementById("modal-title").textContent = "📊 Extrato Financeiro Detalhado";
  const body = document.getElementById("modal-body");
  body.innerHTML = `<p style="font-size:13px;color:#94a3b8;">Conta Corrente: <strong>R$ ${Math.round(player.money)}</strong> | Investido: <strong>R$ ${Math.round(player.invested)}</strong></p>`;

  player.statement.slice(0, 25).forEach((item) => {
    const row = document.createElement("div");
    row.className = "option-card";
    const color = item.value >= 0 ? "#22c55e" : "#ef4444";
    row.innerHTML = `
      <div class="option-info">
        <h4>${item.desc}</h4>
        <p>${item.time}</p>
      </div>
      <strong style="color:${color}">${item.value >= 0 ? "+" : ""}R$ ${item.value}</strong>
    `;
    body.appendChild(row);
  });
  document.getElementById("game-modal").classList.remove("hidden");
}

function openRankingModal() {
  document.getElementById("modal-title").textContent = `🏆 Ranking ao Vivo — ${player.room}`;
  const body = document.getElementById("modal-body");
  body.innerHTML = "";

  const list = getAllRoomPlayers().sort((a, b) => b.score - a.score);
  list.forEach((p, idx) => {
    const row = document.createElement("div");
    row.className = "option-card";
    row.innerHTML = `
      <div class="option-info">
        <h4>#${idx + 1} ${p.name}</h4>
        <p>Saldo: R$ ${p.money} | Inv: R$ ${p.invested} | Saúde: ${p.health}% | Satisfação: ${p.happy}%</p>
      </div>
      <strong style="color:#38bdf8">${p.score} pts</strong>
    `;
    body.appendChild(row);
  });
  document.getElementById("game-modal").classList.remove("hidden");
}

function closeModal() {
  document.getElementById("game-modal").classList.add("hidden");
}

function getAllRoomPlayers() {
  const arr = [{
    name: player.name + " (Você)",
    money: Math.round(player.money),
    invested: Math.round(player.invested),
    financeScore: calculateFinanceScore(),
    health: Math.round(player.health),
    happy: Math.round(player.happy),
    score: calculateOverallScore()
  }];

  Object.values(world ? world.remotePlayers : {}).forEach((rp) => {
    arr.push({
      name: rp.name || "Colega",
      money: rp.money || 0,
      invested: rp.invested || 0,
      financeScore: Math.min(100, Math.max(0, Math.round(((rp.money || 0) + (rp.invested || 0) * 1.2) / 35))),
      health: rp.health || 0,
      happy: rp.happy || 0,
      score: rp.score || 0
    });
  });
  return arr;
}

function calculateFinanceScore() {
  const totalWealth = player.money + player.invested * 1.15;
  return Math.round(BABYLON.Scalar.Clamp((totalWealth / GAME_CONFIG.initialMoney) * 85, 0, 100));
}

function calculateOverallScore() {
  const fin = calculateFinanceScore();
  return Math.round(fin * 0.35 + player.health * 0.35 + player.happy * 0.30);
}

function updateHUD() {
  const hh = String(Math.floor(clock.minutes / 60)).padStart(2, "0");
  const mm = String(Math.floor(clock.minutes % 60)).padStart(2, "0");
  document.getElementById("hud-day").textContent = `DIA ${clock.day} / ${GAME_CONFIG.totalDays}`;
  document.getElementById("hud-clock").textContent = `${hh}:${mm}`;
  document.getElementById("hud-weather").textContent = clock.isRaining ? "🌦️ Chuva Passageira" : "☀️ Sol Forte (UV Alto)";
  document.getElementById("hud-room").textContent = `${player.room} • ${onlineCount}/30 online`;

  const finScore = calculateFinanceScore();
  const totalScore = calculateOverallScore();

  document.getElementById("hud-money").textContent = `R$ ${Math.round(player.money)}`;
  document.getElementById("bar-finance").style.width = `${finScore}%`;
  document.getElementById("hud-finance-sub").textContent = `Investido: R$ ${Math.round(player.invested)} | Finanças: ${finScore}%`;

  document.getElementById("hud-health").textContent = `${Math.round(player.health)}%`;
  document.getElementById("bar-health").style.width = `${Math.round(player.health)}%`;
  document.getElementById("hud-health-sub").textContent = `Sol s/ prot: ${Math.round(player.sunburnMinutes)}/60m | Protetor: ${Math.round(player.sunscreenTimer)}m`;

  document.getElementById("hud-happy").textContent = `${Math.round(player.happy)}%`;
  document.getElementById("bar-happy").style.width = `${Math.round(player.happy)}%`;
  document.getElementById("hud-score-sub").textContent = `Equilíbrio Geral: ${totalScore} pts`;

  // Atualização das Barras Dinâmicas do Painel Rotina de Hoje
  const hour = clock.minutes / 60;
  updateMealBar("breakfast", 7, 10, hour, player.daily.breakfast);
  updateMealBar("lunch", 11, 14, hour, player.daily.lunch);
  updateMealBar("dinner", 18, 21, hour, player.daily.dinner);

  setRoutineBar("exercise", player.daily.exercise, `${Math.round(player.daily.exercise)}%`, player.daily.exercise >= 100 ? "ok" : "info");
  setRoutineBar("sleep", player.daily.energy, `${Math.round(player.daily.energy)}%`, player.daily.energy > 35 ? "ok" : "danger");

  if (player.daily.toiletUrgent) {
    const pct = Math.max(0, (player.daily.toiletTimer / 120) * 100);
    setRoutineBar("toilet", pct, `${Math.ceil(player.daily.toiletTimer)}m`, pct < 30 ? "danger" : "warn");
  } else {
    setRoutineBar("toilet", 100, "Normal", "ok");
  }

  // Mochila e Status
  const tags = [];
  if (player.transport === "bike") tags.push("🚲 Bicicleta");
  if (player.transport === "scooter") tags.push("🛴 Patinete Elétrico");
  if (player.inventory.barraca) tags.push("⛺ Barraca");
  if (player.inventory.roupaBanho) tags.push("👙 Roupa Banho");
  if (player.inventory.guardaSol) tags.push("⛱️ Guarda-Sol");
  if (player.inventory.protetor > 0) tags.push(`🧴 Protetor (${player.inventory.protetor})`);
  if (player.inventory.coolerLanches > 0) tags.push(`🧊 Cooler (${player.inventory.coolerLanches})`);

  document.getElementById("backpack-list").innerHTML = tags.length
    ? tags.map((t) => `<span class="bp-tag">${t}</span>`).join("")
    : `<span class="bp-tag">Mochila vazia — visite a Loja e Farmácia</span>`;
}

function updateMealBar(key, startH, endH, curH, done) {
  if (done) {
    setRoutineBar(key, 100, "Concluído", "ok");
  } else if (curH < startH) {
    setRoutineBar(key, 0, `${startH}h`, "wait");
  } else if (curH <= endH) {
    const remPct = ((endH - curH) / (endH - startH)) * 100;
    setRoutineBar(key, remPct, "Aberto!", remPct < 35 ? "danger" : "warn");
  } else {
    setRoutineBar(key, 100, "Atrasado", "danger");
  }
}

function setRoutineBar(key, pct, text, statusClass) {
  document.getElementById(`rt-${key}-txt`).textContent = text;
  const bar = document.getElementById(`rt-${key}-bar`);
  bar.style.width = `${Math.round(pct)}%`;
  bar.className = `rt-fill ${statusClass}`;
}

function showToast(msg, type = "info") {
  const container = document.getElementById("toast-container");
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 4500);
}

// ============================================================================
// TELA FINAL & EXPORTAÇÃO CSV PARA O PROFESSOR
// ============================================================================
function finishSeason() {
  clock.finished = true;
  document.getElementById("endgame-screen").classList.remove("hidden");

  const ranking = getAllRoomPlayers().sort((a, b) => b.score - a.score);
  const podium = document.getElementById("podium-container");
  const tbody = document.getElementById("final-tbody");
  podium.innerHTML = "";
  tbody.innerHTML = "";

  const medals = ["🥇 1º Lugar", "🥈 2º Lugar", "🥉 3º Lugar"];
  ranking.slice(0, 3).forEach((p, idx) => {
    const div = document.createElement("div");
    div.className = "podium-item";
    div.innerHTML = `
      <div style="font-size:18px;margin-bottom:4px;">${medals[idx]}</div>
      <strong>${p.name}</strong>
      <div style="color:#38bdf8;font-size:20px;font-weight:800;margin-top:4px;">${p.score} pts</div>
    `;
    podium.appendChild(div);
  });

  ranking.forEach((p, idx) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>#${idx + 1}</td>
      <td><strong>${p.name}</strong></td>
      <td>R$ ${p.money}</td>
      <td>R$ ${p.invested}</td>
      <td>${p.financeScore}%</td>
      <td>${p.health}%</td>
      <td>${p.happy}%</td>
      <td><strong>${p.score} pts</strong></td>
    `;
    tbody.appendChild(tr);
  });
}

function exportClassCSV() {
  const ranking = getAllRoomPlayers().sort((a, b) => b.score - a.score);
  let csv = "Posicao;Aluno;Saldo_Conta;Investido;Financas_Pct;Saude_Pct;Satisfacao_Pct;Equilibrio_Geral\n";
  ranking.forEach((p, idx) => {
    csv += `${idx + 1};"${p.name}";${p.money};${p.invested};${p.financeScore};${p.health};${p.happy};${p.score}\n`;
  });

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Relatorio_Litoral3D_${player.room}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
