// ============================================================================
// LÓGICA PRINCIPAL, AUTENTICAÇÃO GOOGLE, ROTINA & FINANÇAS — VERSÃO 2.2
// ============================================================================
let world = null;
let gameStarted = false;
let gameEnded = false;
let nearestLocation = null;
let keys = {};

// Estado completo do jogador
const player = {
  id: "local_" + Math.floor(Math.random() * 100000),
  name: "Aluno",
  email: "",
  room: "SALA-1",
  color: "#2563eb",
  x: 0,
  y: 0.22,
  z: 4,
  rotY: Math.PI,
  state: "walking", // walking | scooter | swimming | surfing | paragliding | boating | playing_ball
  money: GAME_CONFIG.initialMoney,
  invested: 0,
  health: GAME_CONFIG.initialHealth,
  happy: GAME_CONFIG.initialHappy,
  sunburn: 0,
  sunscreenTimer: 0,
  hasScooter: false,
  hasSurfboard: false,
  hasKitPraia: false,
  coolerSnacks: 0,
  transactions: [],
  routine: {
    breakfast: false,
    lunch: false,
    dinner: false,
    exercise: 0, // 0 a 100%
    energy: 100, // 0 a 100%
    toilet: 15   // 0 a 100% (quanto maior, mais urgência)
  }
};

// Tempo e clima da partida (30 minutos reais = 3 dias)
const clockState = {
  day: 1,
  hour: GAME_CONFIG.startHour,
  weather: "Sol Forte (UV Alto)",
  isRaining: false
};

// Atividade imersiva temporária (Barco Pirata, Paraglider, Jogar Bola)
let immersion = {
  active: false,
  timer: 0,
  previousState: "walking",
  onComplete: null
};

// ============================================================================
// INICIALIZAÇÃO, AUTENTICAÇÃO GOOGLE & CONTROLES DE ENTRADA
// ============================================================================
window.addEventListener("DOMContentLoaded", () => {
  // 1. Inicializa o Firebase App com as chaves do config.js
  if (typeof firebase !== "undefined" && typeof firebaseConfig !== "undefined") {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
  }

  // 2. Liga o clique do botão "Entrar com Conta Google (@escola)"
  const btnGoogle = document.getElementById("btn-google-login");
  const statusEl = document.getElementById("login-status");

  if (btnGoogle) {
    btnGoogle.onclick = async () => {
      try {
        if (typeof firebase === "undefined" || !firebase.auth) {
          throw new Error("SDK do Firebase Auth não carregado no index.html.");
        }

        if (statusEl) {
          statusEl.style.color = "#93c5fd";
          statusEl.textContent = "Abrindo janela de autenticação Google...";
        }

        const provider = new firebase.auth.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });

        const result = await firebase.auth().signInWithPopup(provider);
        const user = result.user;

        player.id = user.uid;
        player.name = user.displayName || (user.email ? user.email.split("@")[0] : "Aluno");
        player.email = user.email || "";

        if (statusEl) {
          statusEl.style.color = "#86efac";
          statusEl.textContent = `Autenticado como ${player.name} (${player.email})`;
        }

        startGame();
      } catch (err) {
        console.error("Erro no Login Google:", err);
        if (statusEl) {
          statusEl.style.color = "#fca5a5";
          if (err.code === "auth/unauthorized-domain") {
            statusEl.textContent = "Domínio não autorizado no Firebase: adicione profeder2024.github.io em Authentication > Settings > Domínios autorizados.";
          } else if (err.code === "auth/popup-blocked") {
            statusEl.textContent = "Pop-up bloqueado pelo navegador. Permita pop-ups na barra de endereço e clique novamente.";
          } else if (err.code === "auth/popup-closed-by-user") {
            statusEl.textContent = "Janela de login fechada antes de concluir. Clique no botão para tentar novamente.";
          } else {
            statusEl.textContent = `Erro ao autenticar: ${err.code || err.message}`;
          }
        }
      }
    };
  }

  // 3. Controles de teclado
  window.addEventListener("keydown", (e) => {
    if (!e.key) return;
    const k = e.key.toLowerCase();
    keys[k] = true;

    if (k === "c" && world) {
      const btnCam = document.getElementById("btn-cam-mode");
      if (btnCam) btnCam.click();
    }

    const modal = document.getElementById("game-modal");
    if ((k === "e" || k === "enter") && nearestLocation && modal && modal.classList.contains("hidden")) {
      openLocationModal(nearestLocation);
    }
  });

  window.addEventListener("keyup", (e) => {
    if (!e.key) return;
    keys[e.key.toLowerCase()] = false;
  });

  setupHUDButtons();
});

function startGame() {
  if (gameStarted) return;

  const roomInput = document.getElementById("room-code");
  const colorInput = document.getElementById("avatar-color");

  if (roomInput && roomInput.value.trim()) player.room = roomInput.value.trim().toUpperCase();
  if (colorInput && colorInput.value) player.color = colorInput.value;

  gameStarted = true;

  // Inicia áudio ambiente contínuo das ondas do mar
  if (typeof soundFX !== "undefined") {
    soundFX.init();
    soundFX.playSuccess();
  }

  const loginScreen = document.getElementById("login-screen");
  if (loginScreen) loginScreen.classList.add("hidden");

  // Inicia motor 3D Babylon.js
  world = new World3D("renderCanvas");
  world.createOrUpdateAvatar("local", player, true);

  addTransaction("Saldo inicial para 3 dias de férias", GAME_CONFIG.initialMoney, "credito");
  showToast(`Bem-vindo(a) a Balneário Camboriú, ${player.name}!`, "success");

  updateHUD();
  world.startRenderLoop(updateGameLoop);
}

// ============================================================================
// LOOP PRINCIPAL DO JOGO (MOVIMENTO, RELÓGIO, ROTINA & SOM DO MAR)
// ============================================================================
function updateGameLoop(dt) {
  if (!gameStarted || gameEnded) return;

  updateClockAndRoutine(dt);
  updateImmersion(dt);
  updatePlayerMovement(dt);
  checkProximity();

  // Atualiza volume das ondas conforme distância da praia
  if (typeof soundFX !== "undefined" && soundFX.updateOceanProximity) {
    soundFX.updateOceanProximity(player.z);
  }

  world.createOrUpdateAvatar("local", player, true);
  updateHUD();
}

function updatePlayerMovement(dt) {
  // Bloqueia caminhada manual durante passeio de barco, voo de paraglider ou jogo de bola
  if (player.state === "boating" || player.state === "paragliding" || player.state === "playing_ball") {
    return;
  }

  const modal = document.getElementById("game-modal");
  if (modal && !modal.classList.contains("hidden")) return;

  let moveX = 0;
  let moveZ = 0;

  if (keys["w"] || keys["arrowup"]) moveZ += 1;
  if (keys["s"] || keys["arrowdown"]) moveZ -= 1;
  if (keys["a"] || keys["arrowleft"]) moveX -= 1;
  if (keys["d"] || keys["arrowright"]) moveX += 1;

  if (moveX !== 0 || moveZ !== 0) {
    const len = Math.hypot(moveX, moveZ);
    moveX /= len;
    moveZ /= len;

    // Velocidade maior se estiver de patinete
    let speed = 8.5;
    if (player.state === "scooter") speed = 14.5;
    else if (player.state === "swimming" || player.state === "surfing") speed = 6.5;

    player.x += moveX * speed * dt;
    player.z += moveZ * speed * dt;
    player.rotY = Math.atan2(moveX, moveZ);

    if (player.state === "scooter") {
      player.routine.exercise = Math.min(100, player.routine.exercise + dt * 1.2);
    }
  }

  // Limites do mapa e boias de segurança no mar
  player.x = Math.max(-62, Math.min(62, player.x));
  if (player.z < -25.0) {
    player.z = -25.0;
    if (typeof soundFX !== "undefined") soundFX.playWhistle();
    showToast("🛟 Guarda-Vidas: Limite das boias de segurança!", "warn");
  }
  player.z = Math.min(30, player.z);

  // Transição automática terra <-> água
  if (player.z < -18.5) {
    if (player.state === "scooter") {
      player.state = "swimming";
      showToast("Você estacionou o patinete na areia e entrou no mar!", "info");
    } else if (player.state === "walking") {
      player.state = player.hasSurfboard ? "surfing" : "swimming";
      if (typeof soundFX !== "undefined") soundFX.playSplash();
    }
    player.routine.exercise = Math.min(100, player.routine.exercise + dt * 2.5);
  } else if (player.z >= -18.5 && (player.state === "swimming" || player.state === "surfing")) {
    player.state = player.hasScooter ? "scooter" : "walking";
  }
}

function updateClockAndRoutine(dt) {
  const gameMinutesPassed = dt * GAME_CONFIG.gameMinutesPerRealSecond;
  const prevHour = clockState.hour;
  clockState.hour += gameMinutesPassed / 60;

  // Exposição solar e protetor solar
  if (player.sunscreenTimer > 0) {
    player.sunscreenTimer = Math.max(0, player.sunscreenTimer - gameMinutesPassed);
  } else if (!clockState.isRaining && clockState.hour >= 9 && clockState.hour <= 16 && player.z < -2) {
    player.sunburn = Math.min(100, player.sunburn + gameMinutesPassed * 0.65);
    if (player.sunburn > 60) {
      player.health = Math.max(0, player.health - dt * 0.4);
    }
  }

  // Necessidades fisiológicas contínuas
  player.routine.energy = Math.max(0, player.routine.energy - gameMinutesPassed * 0.065);
  player.routine.toilet = Math.min(100, player.routine.toilet + gameMinutesPassed * 0.09);

  if (player.routine.toilet >= 90) {
    player.happy = Math.max(0, player.happy - dt * 0.35);
  }
  if (player.routine.energy <= 15) {
    player.health = Math.max(0, player.health - dt * 0.3);
  }

  // Mudança de clima e iluminação do céu
  if (Math.floor(prevHour) !== Math.floor(clockState.hour)) {
    const h = Math.floor(clockState.hour);
    if (h === 15 && clockState.day === 2) {
      clockState.isRaining = true;
      clockState.weather = "Chuva Passageira";
      showToast("🌦️ Pancada de chuva na orla! Procure abrigo ou o hotel.", "info");
    } else if (h === 17 && clockState.isRaining) {
      clockState.isRaining = false;
      clockState.weather = "Entardecer Limpo";
    } else if (h >= 19) {
      clockState.weather = "Noite na Orla";
    } else if (!clockState.isRaining) {
      clockState.weather = "Sol Forte (UV Alto)";
    }

    if (world) world.updateAtmosphere(clockState.hour, clockState.isRaining);
  }

  // Encerramento do dia às 23:00
  if (clockState.hour >= 23) {
    endOfDaySummary();
  }
}

function endOfDaySummary() {
  if (!player.routine.breakfast) player.health = Math.max(0, player.health - 5);
  if (!player.routine.lunch) player.health = Math.max(0, player.health - 6);
  if (!player.routine.dinner) player.health = Math.max(0, player.health - 5);
  if (player.routine.exercise < 40) player.happy = Math.max(0, player.happy - 5);

  if (player.invested > 0) {
    const yieldVal = Math.round(player.invested * GAME_CONFIG.dailyInvestmentRate);
    player.invested += yieldVal;
    addTransaction(`Rendimento diário investimento (Dia ${clockState.day})`, yieldVal, "credito");
  }
  if (player.money < 0) {
    const penalty = Math.round(Math.abs(player.money) * GAME_CONFIG.overdraftDailyPenalty);
    player.money -= penalty;
    addTransaction(`Juros cheque especial (Dia ${clockState.day})`, -penalty, "debito");
  }

  if (clockState.day >= GAME_CONFIG.totalDays) {
    finishGame();
    return;
  }

  clockState.day += 1;
  clockState.hour = GAME_CONFIG.startHour;
  clockState.isRaining = false;
  clockState.weather = "Sol Forte (UV Alto)";

  player.routine.breakfast = false;
  player.routine.lunch = false;
  player.routine.dinner = false;
  player.routine.exercise = 0;
  player.routine.energy = Math.min(100, player.routine.energy + 65);
  player.sunburn = Math.max(0, player.sunburn - 35);

  if (world) world.updateAtmosphere(clockState.hour, false);
  showToast(`🌅 Início do Dia ${clockState.day} de ${GAME_CONFIG.totalDays}!`, "success");
}

// ============================================================================
// ATIVIDADES IMERSIVAS (BARCO PIRATA, PARAGLIDER, JOGAR BOLA)
// ============================================================================
function startImmersion(newState, labelText, durationSec, rewardCallback) {
  immersion.active = true;
  immersion.timer = durationSec;
  immersion.previousState = player.hasScooter ? "scooter" : "walking";
  immersion.onComplete = rewardCallback;
  player.state = newState;

  const banner = document.getElementById("action-banner");
  if (banner) {
    banner.textContent = `${labelText} (${Math.ceil(durationSec)}s)`;
    banner.classList.remove("hidden");
  }
  closeModal();
}

function updateImmersion(dt) {
  if (!immersion.active) return;

  immersion.timer -= dt;
  const banner = document.getElementById("action-banner");
  if (banner) {
    const baseText = banner.textContent.split("(")[0].trim();
    banner.textContent = `${baseText} (${Math.max(1, Math.ceil(immersion.timer))}s)`;
  }

  if (player.state === "playing_ball") {
    player.routine.exercise = Math.min(100, player.routine.exercise + dt * 5);
  }

  if (immersion.timer <= 0) {
    immersion.active = false;
    if (banner) banner.classList.add("hidden");

    if (player.state === "boating") {
      player.x = 38;
      player.z = -14;
    } else if (player.state === "paragliding") {
      player.x = -32;
      player.z = -10;
    }
    player.y = 0.22;
    player.state = immersion.previousState;

    if (immersion.onComplete) immersion.onComplete();
    if (typeof soundFX !== "undefined") soundFX.playSuccess();
  }
}

// ============================================================================
// PROXIMIDADE COM OS LOCAIS & MENUS INTERATIVOS
// ============================================================================
function checkProximity() {
  let found = null;
  let minDist = 7.5;

  LOCATIONS.forEach((loc) => {
    const d = Math.hypot(player.x - loc.x, player.z - loc.z);
    if (d < minDist) {
      minDist = d;
      found = loc;
    }
  });

  nearestLocation = found;
  const btn = document.getElementById("btn-context-action");
  if (btn) {
    if (found && !immersion.active) {
      btn.textContent = `✨ Entrar: ${found.name} (E)`;
      btn.classList.remove("hidden");
      btn.onclick = () => openLocationModal(found);
    } else {
      btn.classList.add("hidden");
    }
  }
}

function openLocationModal(loc) {
  const options = [];

  if (loc.id === "hotel" || loc.id === "pousada" || loc.id === "camping") {
    const price = loc.id === "hotel" ? 420 : loc.id === "pousada" ? 210 : 85;
    options.push({
      title: `🛏️ Descansar & Recuperar Energia`,
      desc: `Recupera +55% Energia, +15% Saúde e reduz insolação.`,
      price,
      action: () => {
        if (!chargePlayer(price, `Hospedagem/Descanso - ${loc.name}`)) return;
        player.routine.energy = Math.min(100, player.routine.energy + 55);
        player.health = Math.min(100, player.health + 15);
        player.sunburn = Math.max(0, player.sunburn - 30);
        showToast("Energia e saúde restauradas com sucesso!", "success");
      }
    });
  } else if (loc.id === "restaurante" || loc.id === "cafeteria" || loc.id === "milho" || loc.id === "quiosque" || loc.id === "churros") {
    const price = loc.id === "restaurante" ? 95 : loc.id === "cafeteria" ? 42 : 24;
    options.push({
      title: `🍽️ Fazer Refeição Completa`,
      desc: `Marca a refeição do horário atual na Rotina, +20% Energia e +10% Saúde.`,
      price,
      action: () => {
        if (!chargePlayer(price, `Alimentação - ${loc.name}`)) return;
        markMealByHour();
        player.routine.energy = Math.min(100, player.routine.energy + 20);
        player.health = Math.min(100, player.health + 10);
        player.happy = Math.min(100, player.happy + 8);
        showToast("Refeição registrada na Rotina de Hoje!", "success");
      }
    });
    options.push({
      title: `🧊 Comprar Lanche para o Cooler`,
      desc: `Adiciona +1 lanche saudável na mochila para comer na praia.`,
      price: 20,
      action: () => {
        if (!chargePlayer(20, `Lanche Cooler - ${loc.name}`)) return;
        player.coolerSnacks += 1;
        showToast("Lanche adicionado ao Cooler!", "success");
      }
    });
  } else if (loc.id === "mobilidade") {
    options.push({
      title: `🛴 Alugar Patinete Elétrico (Dia inteiro)`,
      desc: `Aumenta velocidade de deslocamento no calçadão e soma exercício.`,
      price: 45,
      action: () => {
        if (!chargePlayer(45, "Aluguel de Patinete Elétrico")) return;
        player.hasScooter = true;
        player.state = "scooter";
        player.happy = Math.min(100, player.happy + 12);
        showToast("🛴 Você subiu no Patinete! Use WASD/Setas para andar rápido.", "success");
      }
    });
  } else if (loc.id === "beachtennis") {
    options.push({
      title: `⚽ Jogar Bola / Altinha na Areia (Grátis)`,
      desc: `Atividade física divertida: +45% Exercício e +18% Satisfação.`,
      price: 0,
      action: () => {
        startImmersion("playing_ball", "⚽ Jogando bola na areia...", 10, () => {
          player.routine.exercise = Math.min(100, player.routine.exercise + 45);
          player.happy = Math.min(100, player.happy + 18);
          player.routine.energy = Math.max(0, player.routine.energy - 12);
          showToast("Partida concluída! +45% Exercício e +18% Satisfação!", "success");
        });
      }
    });
  } else if (loc.id === "barcopirata") {
    options.push({
      title: `🏴‍☠️ Passeio de Barco Pirata (Vista da Praia)`,
      desc: `Navegue além das boias com visão panorâmica de toda a orla!`,
      price: 110,
      action: () => {
        if (!chargePlayer(110, "Ingresso Barco Pirata")) return;
        startImmersion("boating", "🏴‍☠️ Navegando no Barco Pirata (olhando a praia)...", 12, () => {
          player.happy = Math.min(100, player.happy + 25);
          showToast("Passeio incrível pelo mar de Balneário Camboriú!", "success");
        });
      }
    });
  } else if (loc.id === "paraglider") {
    options.push({
      title: `🪂 Voo Duplo de Paraglider (Morro do Careca)`,
      desc: `Decole a 26m de altura sobrevoando toda a praia e os arranha-céus!`,
      price: 260,
      action: () => {
        if (!chargePlayer(260, "Voo de Paraglider")) return;
        startImmersion("paragliding", "🪂 Voando de Paraglider sobre a orla...", 12, () => {
          player.happy = Math.min(100, player.happy + 35);
          player.routine.exercise = Math.min(100, player.routine.exercise + 25);
          showToast("Voo panorâmico concluído com pouso seguro na areia!", "success");
        });
      }
    });
  } else if (loc.id === "rodagigante") {
    options.push({
      title: `🎡 Ingresso Big Wheel Roda Gigante`,
      desc: `Vista panorâmica do litoral: +20% Satisfação.`,
      price: 75,
      action: () => {
        if (!chargePlayer(75, "Ingresso Roda Gigante")) return;
        player.happy = Math.min(100, player.happy + 20);
        showToast("Vista espetacular da Roda Gigante!", "success");
      }
    });
  } else if (loc.id === "surf") {
    options.push({
      title: `🏄 Alugar Prancha de Surf`,
      desc: `Permite surfar nas ondas e aumenta o ganho de exercício no mar.`,
      price: 60,
      action: () => {
        if (!chargePlayer(60, "Aluguel Prancha Surf")) return;
        player.hasSurfboard = true;
        showToast("Prancha equipada! Vá até o mar para surfar.", "success");
      }
    });
  } else if (loc.id === "sanitario") {
    options.push({
      title: `🚻 Usar Sanitário & Ducha de Água Doce`,
      desc: `Alivia 100% da necessidade e refresca o calor.`,
      price: 5,
      action: () => {
        if (!chargePlayer(5, "Sanitário & Ducha Orla")) return;
        player.routine.toilet = 0;
        player.happy = Math.min(100, player.happy + 8);
        showToast("Necessidades atendidas e banho de ducha tomado!", "success");
      }
    });
  } else if (loc.id === "farmacia") {
    options.push({
      title: `🧴 Protetor Solar FPS 70 + Pós-Sol`,
      desc: `Protege do sol por 120 min e alivia queimaduras.`,
      price: 55,
      action: () => {
        if (!chargePlayer(55, "Protetor Solar FPS 70")) return;
        player.sunscreenTimer = 120;
        player.sunburn = Math.max(0, player.sunburn - 40);
        player.health = Math.min(100, player.health + 10);
        showToast("Protetor solar aplicado por 2 horas!", "success");
      }
    });
  } else if (loc.id === "loja") {
    options.push({
      title: `⛱️ Kit Praia Completo (Cadeira + Guarda-Sol)`,
      desc: `Aumenta conforto na areia e reduz exposição solar.`,
      price: 120,
      action: () => {
        if (!chargePlayer(120, "Kit Praia Completo")) return;
        player.hasKitPraia = true;
        player.happy = Math.min(100, player.happy + 15);
        showToast("Kit Praia guardado na mochila!", "success");
      }
    });
  } else if (loc.id === "banco") {
    options.push({
      title: `📈 Aplicar R$ 500 em Renda Fixa Diária (+1,5%/dia)`,
      desc: `Faz seu dinheiro render ao final de cada dia de viagem.`,
      price: 500,
      action: () => {
        if (!chargePlayer(500, "Aplicação Financeira Banco Costa Azul")) return;
        player.invested += 500;
        showToast("R$ 500 investidos com rendimento diário!", "success");
      }
    });
    options.push({
      title: `💵 Resgatar Todo o Investimento`,
      desc: `Transfere o valor investido de volta para o saldo disponível.`,
      price: 0,
      action: () => {
        if (player.invested <= 0) {
          showToast("Você não possui saldo investido para resgatar.", "warn");
          return;
        }
        const total = player.invested;
        player.invested = 0;
        player.money += total;
        addTransaction("Resgate de Investimento", total, "credito");
        if (typeof soundFX !== "undefined") soundFX.playCoin();
        showToast(`Resgatado R$ ${total} para sua conta!`, "success");
      }
    });
  } else if (loc.id === "guardavidas") {
    options.push({
      title: `🛟 Consultar Condições do Mar & Bandeira UV`,
      desc: `Recebe orientação de segurança aquática e ganha +5% Saúde.`,
      price: 0,
      action: () => {
        player.health = Math.min(100, player.health + 5);
        showToast("Guarda-Vidas: Nade sempre entre as boias e reaplique protetor!", "info");
      }
    });
  }

  renderModal(loc.label, options);
}

function renderModal(title, options) {
  const modal = document.getElementById("game-modal");
  const titleEl = document.getElementById("modal-title");
  const bodyEl = document.getElementById("modal-body");
  if (!modal || !titleEl || !bodyEl) return;

  titleEl.textContent = title;
  bodyEl.innerHTML = "";

  options.forEach((opt) => {
    const card = document.createElement("div");
    card.className = "option-card";
    card.innerHTML = `
      <div class="option-info">
        <h4>${opt.title}</h4>
        <p>${opt.desc}</p>
      </div>
      <button class="option-btn">${opt.price > 0 ? "R$ " + opt.price : "Confirmar"}</button>
    `;
    card.querySelector("button").onclick = () => {
      opt.action();
      closeModal();
      updateHUD();
    };
    bodyEl.appendChild(card);
  });

  modal.classList.remove("hidden");
}

function closeModal() {
  const modal = document.getElementById("game-modal");
  if (modal) modal.classList.add("hidden");
}

// ============================================================================
// BOTÕES DA BARRA INFERIOR & CONTROLES DE CÂMERA
// ============================================================================
function setupHUDButtons() {
  const bind = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.onclick = fn;
  };

  bind("modal-close", closeModal);

  bind("btn-cam-mode", () => {
    if (!world) return;
    const mode = world.cycleCameraMode();
    const names = { follow: "Seguir", overview: "Panorâmica", cinematic: "Orbital" };
    document.getElementById("btn-cam-mode").textContent = `🎥 Modo: ${names[mode] || mode}`;
  });

  bind("btn-zoom-in", () => world && world.adjustZoom(-4));
  bind("btn-zoom-out", () => world && world.adjustZoom(4));

  bind("btn-swim", () => {
    player.x = 0;
    player.z = -21;
    player.state = player.hasSurfboard ? "surfing" : "swimming";
    if (typeof soundFX !== "undefined") soundFX.playSplash();
    showToast("🏊 Você entrou no mar! Use WASD/Setas para nadar.", "info");
  });

  bind("btn-sunscreen", () => {
    player.sunscreenTimer = 90;
    player.sunburn = Math.max(0, player.sunburn - 15);
    showToast("🧴 Protetor solar aplicado (+90 min de proteção).", "success");
  });

  bind("btn-cooler", () => {
    if (player.coolerSnacks <= 0) {
      showToast("Cooler vazio! Compre lanches nos quiosques ou cafeteria.", "warn");
      return;
    }
    player.coolerSnacks -= 1;
    player.routine.energy = Math.min(100, player.routine.energy + 18);
    player.health = Math.min(100, player.health + 8);
    markMealByHour();
    showToast("🧊 Você comeu um lanche do Cooler!", "success");
  });

  bind("btn-beach-kit", () => {
    if (!player.hasKitPraia) {
      showToast("Visite a Loja PraiaMar para comprar seu Kit Praia!", "info");
      return;
    }
    player.happy = Math.min(100, player.happy + 10);
    showToast("⛱️ Kit Praia montado na areia!", "success");
  });

  bind("btn-statement", () => {
    const rows = player.transactions.slice().reverse().map((t) => ({
      title: `${t.desc} (${t.time})`,
      desc: t.val >= 0 ? `Entrada: +R$ ${t.val}` : `Saída: -R$ ${Math.abs(t.val)}`,
      price: 0,
      action: () => {}
    }));
    renderModal("📊 Extrato Financeiro da Viagem", rows.length ? rows : [{ title: "Sem movimentações", desc: "", price: 0, action: () => {} }]);
  });

  bind("btn-ranking", () => {
    const score = calculateBalancedScore();
    renderModal("🏆 Ranking da Sala (" + player.room + ")", [
      {
        title: `1º ${player.name} — ${score} pts`,
        desc: `Saldo: R$ ${player.money} | Saúde: ${Math.round(player.health)}% | Satisfação: ${Math.round(player.happy)}%`,
        price: 0,
        action: () => {}
      }
    ]);
  });

  bind("btn-mute", () => {
    if (typeof soundFX === "undefined") return;
    const isOn = soundFX.toggleMute();
    document.getElementById("btn-mute").textContent = isOn ? "🔊 Som" : "🔇 Mudo";
  });

  bind("btn-export-csv", exportCSVReport);
  bind("btn-play-again", () => location.reload());
}

// ============================================================================
// FUNÇÕES AUXILIARES: FINANÇAS, ROTINA, HUD & RELATÓRIO CSV
// ============================================================================
function chargePlayer(amount, desc) {
  player.money -= amount;
  addTransaction(desc, -amount, "debito");
  if (typeof soundFX !== "undefined") soundFX.playCoin();
  return true;
}

function addTransaction(desc, val, type) {
  const hh = String(Math.floor(clockState.hour)).padStart(2, "0");
  const mm = String(Math.floor((clockState.hour % 1) * 60)).padStart(2, "0");
  player.transactions.push({
    day: clockState.day,
    time: `Dia ${clockState.day} ${hh}:${mm}`,
    desc,
    val,
    type
  });
}

function markMealByHour() {
  const h = clockState.hour;
  if (h >= 7 && h < 11) player.routine.breakfast = true;
  else if (h >= 11 && h < 16) player.routine.lunch = true;
  else if (h >= 17) player.routine.dinner = true;
}

function calculateBalancedScore() {
  const finPct = Math.max(0, Math.min(100, Math.round(((player.money + player.invested) / GAME_CONFIG.initialMoney) * 85)));
  return Math.round(finPct * 0.35 + player.health * 0.35 + player.happy * 0.3);
}

function updateHUD() {
  const setText = (id, txt) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  };
  const setBar = (id, pct) => {
    const el = document.getElementById(id);
    if (el) el.style.width = `${Math.max(0, Math.min(100, pct))}%`;
  };

  const hh = String(Math.floor(clockState.hour)).padStart(2, "0");
  const mm = String(Math.floor((clockState.hour % 1) * 60)).padStart(2, "0");

  setText("hud-day", `DIA ${clockState.day} / ${GAME_CONFIG.totalDays}`);
  setText("hud-clock", `${hh}:${mm}`);
  setText("hud-weather", `☀️ ${clockState.weather}`);
  setText("hud-room", `${player.room} • ${player.name}`);

  const finScore = Math.max(0, Math.min(100, Math.round(((player.money + player.invested) / GAME_CONFIG.initialMoney) * 85)));
  setText("hud-money", `R$ ${player.money.toLocaleString("pt-BR")}`);
  setText("hud-invested", `Investido: R$ ${player.invested} | Nota: ${finScore}%`);
  setBar("bar-money", finScore);

  setText("hud-health", `${Math.round(player.health)}%`);
  setText("hud-sunburn", `Sol s/ prot: ${Math.round(player.sunburn)}/60m | Protetor: ${Math.round(player.sunscreenTimer)}m`);
  setBar("bar-health", player.health);

  setText("hud-happy", `${Math.round(player.happy)}%`);
  setText("hud-score", `Equilíbrio Geral: ${calculateBalancedScore()} pts`);
  setBar("bar-happy", player.happy);

  // Rotina de Hoje
  const h = clockState.hour;
  updateRoutineSlot("rt-breakfast", player.routine.breakfast ? "Feito" : h > 10 ? "Atrasado" : "Aberto", player.routine.breakfast ? 100 : 40, player.routine.breakfast ? "ok" : h > 10 ? "danger" : "warn");
  updateRoutineSlot("rt-lunch", player.routine.lunch ? "Feito" : h < 11 ? "Aguardando" : h > 14 ? "Atrasado" : "Aberto", player.routine.lunch ? 100 : 35, player.routine.lunch ? "ok" : h < 11 ? "wait" : "warn");
  updateRoutineSlot("rt-dinner", player.routine.dinner ? "Feito" : h < 18 ? "18h" : "Aberto", player.routine.dinner ? 100 : 30, player.routine.dinner ? "ok" : h < 18 ? "wait" : "warn");
  updateRoutineSlot("rt-exercise", `${Math.round(player.routine.exercise)}%`, player.routine.exercise, player.routine.exercise >= 60 ? "ok" : "info");
  updateRoutineSlot("rt-sleep", `${Math.round(player.routine.energy)}%`, player.routine.energy, player.routine.energy >= 40 ? "ok" : "danger");
  updateRoutineSlot("rt-toilet", player.routine.toilet >= 75 ? "Urgente!" : "Normal", 100 - player.routine.toilet, player.routine.toilet >= 75 ? "danger" : "ok");

  // Mochila e Transporte
  const bpList = document.getElementById("backpack-list");
  if (bpList) {
    const tags = [];
    if (player.hasScooter) tags.push("🛴 Patinete Elétrico");
    if (player.hasSurfboard) tags.push("🏄 Prancha Surf");
    if (player.hasKitPraia) tags.push("⛱️ Kit Praia");
    if (player.coolerSnacks > 0) tags.push(`🧊 Lanches (${player.coolerSnacks})`);
    if (player.sunscreenTimer > 0) tags.push(`🧴 Protetor (${Math.round(player.sunscreenTimer)}m)`);

    bpList.innerHTML = tags.length
      ? tags.map((t) => `<span class="bp-tag">${t}</span>`).join("")
      : `<span class="bp-empty">Nenhum item</span>`;
  }
}

function updateRoutineSlot(id, statusText, fillPct, colorClass) {
  const el = document.getElementById(id);
  if (!el) return;
  const spans = el.querySelectorAll(".rt-label span");
  if (spans.length >= 2) spans[1].textContent = statusText;
  const fill = el.querySelector(".rt-fill");
  if (fill) {
    fill.style.width = `${fillPct}%`;
    fill.className = `rt-fill ${colorClass}`;
  }
}

function showToast(msg, type = "info") {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const div = document.createElement("div");
  div.className = `toast ${type}`;
  div.textContent = msg;
  container.appendChild(div);
  setTimeout(() => div.remove(), 4200);
}

function finishGame() {
  gameEnded = true;
  const endScreen = document.getElementById("endgame-screen");
  if (endScreen) endScreen.classList.remove("hidden");

  const tbody = document.getElementById("final-tbody");
  if (tbody) {
    tbody.innerHTML = `
      <tr>
        <td>1º</td>
        <td>${player.name} ${player.email ? "(" + player.email + ")" : ""}</td>
        <td>R$ ${player.money}</td>
        <td>R$ ${player.invested}</td>
        <td>${Math.round(player.health)}%</td>
        <td>${Math.round(player.happy)}%</td>
        <td><strong>${calculateBalancedScore()} pts</strong></td>
      </tr>
    `;
  }
}

function exportCSVReport() {
  const lines = [
    "Aluno,Email Google,Sala,Saldo Final,Investido,Saude (%),Satisfacao (%),Equilibrio Geral (pts)",
    `"${player.name}","${player.email}","${player.room}",${player.money},${player.invested},${Math.round(player.health)},${Math.round(player.happy)},${calculateBalancedScore()}`
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `relatorio_ferias_litoral_${player.room}_${player.name}.csv`;
  link.click();
}
