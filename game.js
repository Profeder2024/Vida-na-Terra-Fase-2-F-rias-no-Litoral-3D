// ============================================================================
// LÓGICA PRINCIPAL DO SIMULADOR MULTIPLAYER 3D — VERSÃO 3.0
// ============================================================================
class LifeSimGame {
  constructor() {
    this.canvas = document.getElementById("renderCanvas");
    this.world = new World3D(this.canvas);

    this.db = null;
    this.auth = null;
    this.roomRef = null;
    this.playerRef = null;
    this.lastNetSync = 0;

    this.keys = {};
    this.gameEnded = false;
    this.lastFrameTime = performance.now();
    this.elapsedSec = 0;

    // Estado do Jogador Local
    this.player = {
      uid: "local",
      name: "Aluno",
      email: "",
      room: "SALA-1",
      color: "#2563eb",
      x: 0,
      y: 0,
      z: 4.5,
      rotY: Math.PI,
      state: "idle", // idle, walking, running, ferris_wheel, pirate_boat, helicopter, driving_supercar, playing_ball, reading, yoga, fishing, swimming, paraglider
      carModel: null,
      carSpeed: 0,
      radarCooldown: 0,

      // Tempo & Rotina
      day: 1,
      hourFloat: GAME_CONFIG.startHour,
      money: GAME_CONFIG.initialMoney,
      invested: 0,
      health: GAME_CONFIG.initialHealth,
      happy: GAME_CONFIG.initialHappy,
      energy: 100,
      exercise: 0,
      sunscreenMin: 0,
      hasCooler: false,
      meals: { breakfast: false, lunch: false, dinner: false },
      bathroomUrgency: 0,

      // Regra pedagógica: 3 diversões ÚNICAS por dia
      dailyFunSet: new Set(),
      totalUniqueFuns: 0,
      items: [],
      transactions: []
    };

    this.remotePlayersData = {};
    this.nearbyLocation = null;

    this.initFirebase();
    this.bindUIEvents();
    this.startLoop();
  }

  initFirebase() {
    try {
      if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
      }
      this.auth = firebase.auth();
      this.db = firebase.database();
    } catch (e) {
      console.warn("Erro ao iniciar Firebase:", e);
    }
  }

  bindUIEvents() {
    // Login Google (@escola)
    document.getElementById("btn-google-login").addEventListener("click", () => this.loginWithGoogle());

    // Teclado WASD / Setas / Shift / E / B
    window.addEventListener("keydown", e => {
      this.keys[e.code] = true;
      if (e.code === "KeyE" && this.nearbyLocation && this.player.state === "idle") {
        this.openLocationModal(this.nearbyLocation);
      }
      if (e.code === "KeyB") {
        this.triggerEmote();
      }
    });
    window.addEventListener("keyup", e => {
      this.keys[e.code] = false;
    });

    // Resize
    window.addEventListener("resize", () => this.world.engine.resize());

    // Gaveta Retrátil de Rotina & Metas
    document.getElementById("btn-toggle-routine").addEventListener("click", () => {
      document.getElementById("routine-drawer").classList.toggle("hidden");
    });

    // Botão Contextual Flutuante
    document.getElementById("btn-context-action").addEventListener("click", () => {
      if (this.nearbyLocation) this.openLocationModal(this.nearbyLocation);
    });

    // Dock Inferior
    document.getElementById("btn-cam-mode").addEventListener("click", () => {
      const m = this.world.toggleCameraMode();
      const labels = { follow: "Seguir", panoramic: "Panorâmica", first_person: "1ª Pessoa" };
      document.getElementById("btn-cam-mode").textContent = "🎥 Câmera: " + labels[m];
    });
    document.getElementById("btn-zoom-in").addEventListener("click", () => this.world.zoom(-3));
    document.getElementById("btn-zoom-out").addEventListener("click", () => this.world.zoom(3));
    document.getElementById("btn-swim").addEventListener("click", () => this.startTimedActivity("swimming", "🏊 Nadando no Mar", 5, 0, { happy: 15, exercise: 25, health: 5 }));
    document.getElementById("btn-sunscreen").addEventListener("click", () => this.useSunscreen());
    document.getElementById("btn-cooler").addEventListener("click", () => this.useCooler());
    document.getElementById("btn-statement").addEventListener("click", () => this.openStatementModal());
    document.getElementById("btn-ranking").addEventListener("click", () => this.openLiveRankingModal());
    document.getElementById("btn-emote").addEventListener("click", () => this.triggerEmote());
    document.getElementById("btn-mute").addEventListener("click", () => {
      const on = soundFX.toggleMute();
      document.getElementById("btn-mute").textContent = on ? "🔊 Som" : "🔇 Mudo";
    });

    // Fechar Modal
    document.getElementById("modal-close").addEventListener("click", () => this.closeModal());
    document.getElementById("btn-export-csv").addEventListener("click", () => this.exportCSV());
    document.getElementById("btn-play-again").addEventListener("click", () => location.reload());
  }

  async loginWithGoogle() {
    const statusEl = document.getElementById("login-status");
    const roomInput = document.getElementById("room-code").value.trim().toUpperCase() || "SALA-1";
    const colorInput = document.getElementById("avatar-color").value || "#2563eb";

    soundFX.init();
    statusEl.textContent = "Conectando com sua conta Google...";

    try {
      const provider = new firebase.auth.GoogleAuthProvider();
      const result = await this.auth.signInWithPopup(provider);
      const user = result.user;

      this.player.uid = user.uid;
      this.player.name = (user.displayName || user.email.split("@")[0]).split(" ").slice(0, 2).join(" ");
      this.player.email = user.email || "";
      this.player.room = roomInput;
      this.player.color = colorInput;

      document.getElementById("login-screen").classList.add("hidden");
      this.world.ensureAvatar("local", this.player.name, this.player.color, true);
      this.addTransaction("Saldo inicial da viagem (3 dias)", GAME_CONFIG.initialMoney);
      this.connectMultiplayerRoom();
      this.showToast(`Bem-vindo(a), ${this.player.name}! Sala ${roomInput} conectada.`, "success");
    } catch (err) {
      console.error(err);
      statusEl.textContent = "Erro no login Google: " + (err.message || "Tente novamente.");
    }
  }

  // ==========================================================================
  // MULTIPLAYER EM TEMPO REAL (FIREBASE REALTIME DATABASE)
  // ==========================================================================
  connectMultiplayerRoom() {
    if (!this.db || !this.player.uid) return;

    this.roomRef = this.db.ref(`rooms/${this.player.room}/players`);
    this.playerRef = this.roomRef.child(this.player.uid);

    // Remove automaticamente o avatar quando o aluno fechar a aba
    this.playerRef.onDisconnect().remove();

    // Escuta todos os colegas da mesma sala em tempo real!
    this.roomRef.on("value", snapshot => {
      const all = snapshot.val() || {};
      this.remotePlayersData = all;

      // Atualiza ou cria avatares dos colegas
      Object.entries(all).forEach(([uid, data]) => {
        if (uid === this.player.uid) return;
        const av = this.world.ensureAvatar(uid, data.name || "Colega", data.color || "#0ea5e9", false);
        av.targetPos.set(data.x || 0, data.y || 0, data.z || 4.5);
        av.targetRotY = data.rotY || 0;
        av.state = data.state || "idle";
        av.carModel = data.carModel || null;

        if (data.emoteTs && (!av.lastEmoteTs || data.emoteTs > av.lastEmoteTs)) {
          av.lastEmoteTs = data.emoteTs;
          this.world.showAvatarEmote(uid, data.emoteText || "👋 Oi!");
        }
      });

      // Remove colegas que saíram
      Object.keys(this.world.avatars).forEach(id => {
        if (id !== "local" && !all[id]) {
          this.world.removeAvatar(id);
        }
      });
    });

    this.pushPlayerState(true);
  }

  pushPlayerState(force = false, extra = {}) {
    if (!this.playerRef) return;
    const now = performance.now();
    if (!force && now - this.lastNetSync < 110) return;
    this.lastNetSync = now;

    this.playerRef.update({
      name: this.player.name,
      email: this.player.email,
      color: this.player.color,
      x: Number(this.player.x.toFixed(2)),
      y: Number(this.player.y.toFixed(2)),
      z: Number(this.player.z.toFixed(2)),
      rotY: Number(this.player.rotY.toFixed(2)),
      state: this.player.state,
      carModel: this.player.carModel,
      money: Math.round(this.player.money),
      invested: Math.round(this.player.invested),
      health: Math.round(this.player.health),
      happy: Math.round(this.player.happy),
      totalUniqueFuns: this.player.totalUniqueFuns,
      score: this.calculateScore(),
      updatedAt: firebase.database.ServerValue.TIMESTAMP,
      ...extra
    });
  }

  triggerEmote() {
    const isCar = this.player.state === "driving_supercar";
    const msg = isCar ? "📯 Bii-Bii! Olha o carro!" : "👋 E aí, galera!";
    if (isCar) soundFX.playEngineRev();
    else soundFX.playCoin();

    this.world.showAvatarEmote("local", msg);
    this.pushPlayerState(true, { emoteText: msg, emoteTs: Date.now() });
  }

  // ==========================================================================
  // MOVIMENTO, COLISÃO FÍSICA & ATRAÇÕES EMBARCADAS
  // ==========================================================================
  updateMovement(dt) {
    if (this.gameEnded) return;

    // 1. Atrações embarcadas sincronizadas (todos os colegas veem onde você está!)
    if (this.player.state === "pirate_boat" && this.world.pirateBoat) {
      this.player.x = this.world.pirateBoat.position.x;
      this.player.y = 2.0;
      this.player.z = this.world.pirateBoat.position.z;
      this.player.rotY = this.world.pirateBoat.rotation.y;
      return;
    }

    if (this.player.state === "ferris_wheel" && this.world.ferrisCabins.length > 0) {
      const cabPos = this.world.ferrisCabins[0].getAbsolutePosition();
      this.player.x = cabPos.x;
      this.player.y = cabPos.y - 1.2;
      this.player.z = cabPos.z;
      return;
    }

    if (this.player.state === "helicopter" && this.world.helicopterMesh) {
      const h = this.world.helicopterMesh;
      const t = this.elapsedSec * 0.45;
      h.position.x = -10 + Math.cos(t) * 36;
      h.position.y = 34 + Math.sin(t * 2) * 3;
      h.position.z = -6 + Math.sin(t) * 18;
      this.player.x = h.position.x;
      this.player.y = h.position.y + 0.6;
      this.player.z = h.position.z;
      return;
    }

    // 2. Direção de Supercarro na Avenida Atlântica (com Radar de 50 km/h!)
    if (this.player.state === "driving_supercar") {
      const spec = SUPERCAR_FLEET.find(c => c.id === this.player.carModel) || SUPERCAR_FLEET[0];
      let moveX = 0;
      let moveZ = 0;
      if (this.keys["ArrowUp"] || this.keys["KeyW"]) moveX += 1;
      if (this.keys["ArrowDown"] || this.keys["KeyS"]) moveX -= 1;
      if (this.keys["ArrowLeft"] || this.keys["KeyA"]) moveZ += 1;
      if (this.keys["ArrowRight"] || this.keys["KeyD"]) moveZ -= 1;

      const turbo = (this.keys["ShiftLeft"] || this.keys["ShiftRight"]) ? 1.0 : 0.62;
      const speedUnits = moveX !== 0 || moveZ !== 0 ? spec.maxSpeed * turbo : 0;
      const kmh = Math.round(speedUnits * 2.75);

      const speedoEl = document.getElementById("speedometer-hud");
      speedoEl.classList.remove("hidden");
      document.getElementById("speedo-car-name").textContent = spec.name;
      document.getElementById("speedo-value").textContent = `${kmh} km/h`;
      speedoEl.classList.toggle("over-limit", kmh > GAME_CONFIG.speedLimitKmh);

      if (speedUnits > 0) {
        const len = Math.hypot(moveX, moveZ);
        const nx = (moveX / len) * speedUnits * dt;
        const nz = (moveZ / len) * speedUnits * dt;
        this.player.x = Math.max(-68, Math.min(68, this.player.x + nx));
        // Mantém o carro na faixa da Avenida Atlântica (z: 8.6 a 13.0)
        this.player.z = Math.max(8.6, Math.min(13.0, this.player.z + nz));
        this.player.rotY = Math.atan2(nx, nz);
      }

      // Verifica Radar em x = 14
      if (this.player.radarCooldown > 0) this.player.radarCooldown -= dt;
      if (Math.abs(this.player.x - 14) < 2.2 && kmh > GAME_CONFIG.speedLimitKmh && this.player.radarCooldown <= 0) {
        this.player.radarCooldown = 8;
        this.player.money -= GAME_CONFIG.speedingFine;
        this.addTransaction(`📸 Multa Radar (${kmh} km/h > 50 km/h)`, -GAME_CONFIG.speedingFine);
        soundFX.playRadarFlash();
        this.showToast(`📸 FLASH DO RADAR! Você passou a ${kmh} km/h e levou multa de R$ ${GAME_CONFIG.speedingFine}!`, "danger");
      }
      return;
    } else {
      document.getElementById("speedometer-hud").classList.add("hidden");
    }

    // Bloqueia caminhada durante atividades paradas
    if (["reading", "yoga", "fishing", "playing_ball", "swimming"].includes(this.player.state)) {
      return;
    }

    // 3. Caminhada / Corrida Livre com Colisão Física AABB + Deslizamento Lateral
    let dx = 0;
    let dz = 0;
    if (this.keys["ArrowUp"] || this.keys["KeyW"]) dz += 1;
    if (this.keys["ArrowDown"] || this.keys["KeyS"]) dz -= 1;
    if (this.keys["ArrowLeft"] || this.keys["KeyA"]) dx -= 1;
    if (this.keys["ArrowRight"] || this.keys["KeyD"]) dx += 1;

    if (dx !== 0 || dz !== 0) {
      const isRunning = this.keys["ShiftLeft"] || this.keys["ShiftRight"];
      const speed = isRunning ? 12.5 : 8.2;
      const len = Math.hypot(dx, dz);
      const stepX = (dx / len) * speed * dt;
      const stepZ = (dz / len) * speed * dt;

      const nextX = Math.max(-68, Math.min(68, this.player.x + stepX));
      const nextZ = Math.max(-24, Math.min(22, this.player.z + stepZ));

      // Testa eixo X e Z separadamente para deslizar suavemente na parede sem prender!
      if (!this.checkCollision(nextX, this.player.z)) {
        this.player.x = nextX;
      }
      if (!this.checkCollision(this.player.x, nextZ)) {
        this.player.z = nextZ;
      }

      this.player.rotY = Math.atan2(stepX, stepZ);
      this.player.state = isRunning ? "running" : "walking";
      soundFX.updateOceanProximity(this.player.z);
    } else if (this.player.state === "walking" || this.player.state === "running") {
      this.player.state = "idle";
    }
  }

  checkCollision(px, pz) {
    for (const loc of LOCATIONS) {
      if (!loc.solid) continue;
      const halfW = loc.width / 2 + 0.55;
      const halfD = loc.depth / 2 + 0.55;
      if (Math.abs(px - loc.x) < halfW && Math.abs(pz - loc.z) < halfD) {
        return true;
      }
    }
    return false;
  }

  checkNearbyLocations() {
    if (this.player.state !== "idle" && this.player.state !== "walking" && this.player.state !== "running") {
      document.getElementById("btn-context-action").classList.add("hidden");
      return;
    }

    let closest = null;
    let minDist = 7.2;

    for (const loc of LOCATIONS) {
      // Distância até a borda frontal do local
      const frontZ = loc.z - loc.depth / 2;
      const d = Math.hypot(this.player.x - loc.x, this.player.z - frontZ);
      const dCenter = Math.hypot(this.player.x - loc.x, this.player.z - loc.z);
      const best = Math.min(d, dCenter);
      if (best < minDist) {
        minDist = best;
        closest = loc;
      }
    }

    this.nearbyLocation = closest;
    const btn = document.getElementById("btn-context-action");
    if (closest) {
      btn.textContent = `✨ ${closest.name} (E)`;
      btn.classList.remove("hidden");
    } else {
      btn.classList.add("hidden");
    }
  }

  // ==========================================================================
  // REGRA PEDAGÓGICA: MÍNIMO DE 3 DIVERSÕES ÚNICAS POR DIA (SEM REPETIR)
  // ==========================================================================
  registerUniqueFun(funId, funLabel) {
    if (this.player.dailyFunSet.has(funId)) {
      this.showToast(`⚠️ Você já fez "${funLabel}" hoje! Escolha outra atração diferente na orla.`, "warn");
      return false;
    }
    this.player.dailyFunSet.add(funId);
    this.player.totalUniqueFuns += 1;
    const count = this.player.dailyFunSet.size;
    if (count === GAME_CONFIG.minUniqueFunPerDay) {
      this.showToast(`🎉 Meta diária batida! Você cumpriu 3/3 diversões diferentes hoje!`, "success");
    } else {
      this.showToast(`🎡 Diversão registrada (${count}/3 hoje): ${funLabel}`, "success");
    }
    return true;
  }

  // ==========================================================================
  // INTERAÇÃO COM OS LOCAIS DA ORLA
  // ==========================================================================
  openLocationModal(loc) {
    const titleEl = document.getElementById("modal-title");
    const bodyEl = document.getElementById("modal-body");
    titleEl.textContent = loc.label;
    bodyEl.innerHTML = "";

    const addOption = (title, desc, btnText, onClick, disabled = false) => {
      const card = document.createElement("div");
      card.className = "option-card";
      card.innerHTML = `<div class="option-info"><h4>${title}</h4><p>${desc}</p></div>`;
      const btn = document.createElement("button");
      btn.className = "option-btn";
      btn.textContent = btnText;
      btn.disabled = disabled;
      btn.onclick = () => {
        this.closeModal();
        onClick();
      };
      card.appendChild(btn);
      bodyEl.appendChild(card);
    };

    if (loc.id === "supercarros") {
      const alreadyDrove = this.player.dailyFunSet.has("supercarros");
      SUPERCAR_FLEET.forEach(car => {
        addOption(
          `${car.name} — R$ ${car.price}`,
          `${car.desc} (+${car.happyGain}% Satisfação)`,
          alreadyDrove ? "Já dirigiu hoje" : "Alugar e Dirigir",
          () => this.rentSupercar(car),
          alreadyDrove
        );
      });
    } else if (loc.id === "rodagigante") {
      const done = this.player.dailyFunSet.has("rodagigante");
      addOption(
        "🎡 Ingresso Big Wheel (Volta Completa)",
        "Suba a 28m de altura na cabine panorâmica. Todos na praia veem você lá em cima! (+30% Satisfação)",
        done ? "Já andou hoje" : "Embarcar (R$ 75)",
        () => {
          if (!this.registerUniqueFun("rodagigante", "Roda Gigante Big Wheel")) return;
          this.chargeMoney(75, "Ingresso Big Wheel Roda Gigante");
          this.startTimedActivity("ferris_wheel", "🎡 Passeio na Big Wheel Roda Gigante", 12, 0, { happy: 30 }, () => {
            this.player.x = loc.x;
            this.player.y = 0;
            this.player.z = loc.z - 4.5;
          });
        },
        done
      );
    } else if (loc.id === "heliponto") {
      const done = this.player.dailyFunSet.has("heliponto");
      addOption(
        "🚁 Voo Panorâmico de Helicóptero",
        "Sobrevoe os arranha-céus e o mar de Balneário Camboriú a 35m de altitude! (+45% Satisfação)",
        done ? "Já voou hoje" : "Decolar (R$ 580)",
        () => {
          if (!this.registerUniqueFun("heliponto", "Voo de Helicóptero")) return;
          this.chargeMoney(580, "Voo Panorâmico de Helicóptero");
          this.startTimedActivity("helicopter", "🚁 Sobrevoando Balneário Camboriú", 12, 0, { happy: 45 }, () => {
            this.world.helicopterMesh.position.set(loc.x, 0.4, loc.z);
            this.player.x = loc.x;
            this.player.y = 0;
            this.player.z = loc.z - 5;
          });
        },
        done
      );
    } else if (loc.id === "barcopirata") {
      const done = this.player.dailyFunSet.has("barcopirata");
      addOption(
        "🏴‍☠️ Passeio de Barco Pirata",
        "Navegue pela orla a bordo do navio pirata. Seus colegas na praia enxergam você no convés! (+28% Satisfação)",
        done ? "Já navegou hoje" : "Embarcar (R$ 110)",
        () => {
          if (!this.registerUniqueFun("barcopirata", "Barco Pirata")) return;
          this.chargeMoney(110, "Passeio de Barco Pirata");
          this.startTimedActivity("pirate_boat", "🏴‍☠️ Navegando no Barco Pirata", 12, 0, { happy: 28 }, () => {
            this.player.x = loc.x;
            this.player.y = 0;
            this.player.z = loc.z + 2;
          });
        },
        done
      );
    } else if (loc.id === "futebol") {
      const done = this.player.dailyFunSet.has("futebol");
      addOption(
        "⚽ Partida de Futebol de Areia",
        "Jogue bola na arena demarcada com traves e goleiro! (+30% Satisfação, +40% Exercício)",
        done ? "Já jogou hoje" : "Entrar em Campo (Grátis)",
        () => {
          if (!this.registerUniqueFun("futebol", "Futebol de Areia")) return;
          this.player.x = loc.x - 1.5;
          this.player.z = loc.z;
          this.startTimedActivity("playing_ball", "⚽ Jogando Futebol de Areia!", 8, 0, { happy: 30, exercise: 40, health: 8 });
        },
        done
      );
    } else if (loc.id === "leitura") {
      const done = this.player.dailyFunSet.has("leitura");
      addOption(
        "📚 Momento Leitura sob as Árvores",
        "Sente-se no banco à sombra das árvores para ler e relaxar. (+20% Satisfação, +20% Energia, +10% Saúde)",
        done ? "Já leu hoje" : "Sentar e Ler (Grátis)",
        () => {
          if (!this.registerUniqueFun("leitura", "Momento Leitura")) return;
          this.player.x = loc.x;
          this.player.z = loc.z - 0.3;
          this.startTimedActivity("reading", "📚 Lendo à sombra das árvores...", 7, 0, { happy: 20, energy: 20, health: 10 });
        },
        done
      );
    } else if (loc.id === "yoga") {
      const done = this.player.dailyFunSet.has("yoga");
      const isMorning = this.player.hourFloat < 10;
      const price = isMorning ? 0 : 25;
      addOption(
        `🧘 Aula de Yoga & Alongamento (${price === 0 ? "Grátis até 10h!" : "R$ 25"})`,
        "Alongue-se no deck de frente para o mar. (+20% Satisfação, +25% Energia, +15% Saúde)",
        done ? "Já praticou hoje" : "Iniciar Aula",
        () => {
          if (!this.registerUniqueFun("yoga", "Yoga ao Ar Livre")) return;
          if (price > 0) this.chargeMoney(price, "Aula de Yoga no Deck");
          this.player.x = loc.x;
          this.player.z = loc.z;
          this.startTimedActivity("yoga", "🧘 Praticando Yoga no Deck...", 7, 0, { happy: 20, energy: 25, health: 15 });
        },
        done
      );
    } else if (loc.id === "pesca") {
      const done = this.player.dailyFunSet.has("pesca");
      addOption(
        "🎣 Pesca no Molhe / Píer da Barra",
        "Alugue vara e isca na ponta do molhe de pedras sobre o mar! (+25% Satisfação)",
        done ? "Já pescou hoje" : "Pescar (R$ 35)",
        () => {
          if (!this.registerUniqueFun("pesca", "Pesca no Molhe")) return;
          this.chargeMoney(35, "Aluguel de Vara e Isca no Molhe");
          this.player.x = loc.x;
          this.player.z = loc.z - 5.2;
          this.player.rotY = Math.PI;
          this.startTimedActivity("fishing", "🎣 Pescando na ponta do Molhe...", 8, 0, { happy: 25, health: 5 });
        },
        done
      );
    } else if (loc.id === "surf") {
      const done = this.player.dailyFunSet.has("surf");
      addOption(
        "🏄 Aula & Prancha de Surf",
        "Pegue ondas no mar com prancha profissional. (+26% Satisfação, +35% Exercício)",
        done ? "Já surfou hoje" : "Surfar (R$ 60)",
        () => {
          if (!this.registerUniqueFun("surf", "Surf nas Ondas")) return;
          this.chargeMoney(60, "Aluguel de Prancha de Surf");
          this.player.x = loc.x;
          this.player.z = -21;
          this.startTimedActivity("swimming", "🏄 Surfando nas ondas!", 8, 0, { happy: 26, exercise: 35, health: 8 }, () => {
            this.player.z = -12;
          });
        },
        done
      );
    } else if (loc.id === "mobilidade") {
      const done = this.player.dailyFunSet.has("mobilidade");
      addOption(
        "🛴 Passeio de Patinete Elétrico",
        "Explore a ciclovia da orla de ponta a ponta. (+20% Satisfação)",
        done ? "Já andou hoje" : "Alugar (R$ 45)",
        () => {
          if (!this.registerUniqueFun("mobilidade", "Patinete Elétrico")) return;
          this.chargeMoney(45, "Aluguel de Patinete Elétrico");
          this.startTimedActivity("running", "🛴 Passeando de Patinete na Orla", 6, 0, { happy: 20, exercise: 15 });
        },
        done
      );
    } else if (loc.id === "hotel" || loc.id === "pousada") {
      const rate = loc.id === "hotel" ? 320 : 160;
      addOption(
        `🛏️ Diária / Descanso (${loc.name})`,
        `Recupera 100% da Energia e +12% Saúde. Custo: R$ ${rate}.`,
        `Descansar (R$ ${rate})`,
        () => {
          this.chargeMoney(rate, `Hospedagem — ${loc.name}`);
          this.player.energy = 100;
          this.player.health = Math.min(100, this.player.health + 12);
          this.player.meals.breakfast = true;
          soundFX.playSuccess();
          this.showToast(`Energia restaurada em 100% no ${loc.name}!`, "success");
        }
      );
    } else if (loc.id === "restaurante" || loc.id === "cafeteria" || loc.id === "quiosque") {
      addOption(
        "🥗 Refeição Saudável (Prato Executivo / Açaí Natural)",
        "Cumpre a refeição do horário, recupera +10% Saúde e +15% Energia. (R$ 55)",
        "Comer Saudável (R$ 55)",
        () => this.eatMeal(55, "Refeição Saudável", true)
      );
      addOption(
        "🍔 Lanche Rápido / Frituras",
        "Mata a fome rápido (+10% Satisfação), mas reduz -4% Saúde. (R$ 32)",
        "Comer Lanche (R$ 32)",
        () => this.eatMeal(32, "Lanche Rápido", false)
      );
    } else if (loc.id === "banco") {
      addOption(
        "📈 Aplicar R$ 500 na Renda Fixa (Rende 1,5% ao dia)",
        "Protege seu dinheiro contra gastos por impulso e gera rendimento diário.",
        "Investir R$ 500",
        () => {
          if (this.player.money < 500) {
            this.showToast("Saldo insuficiente para aplicar R$ 500.", "danger");
            return;
          }
          this.player.money -= 500;
          this.player.invested += 500;
          this.addTransaction("Aplicação Financeira (Renda Fixa)", -500);
          soundFX.playCoin();
          this.showToast("R$ 500 aplicados! Renderá juros automaticamente na virada do dia.", "success");
        }
      );
      addOption(
        "💸 Resgatar Tudo do Investimento",
        `Saldo investido atual: R$ ${Math.round(this.player.invested)}`,
        "Resgatar",
        () => {
          if (this.player.invested <= 0) return;
          const val = Math.round(this.player.invested);
          this.player.money += val;
          this.player.invested = 0;
          this.addTransaction("Resgate de Investimento", val);
          soundFX.playCoin();
          this.showToast(`R$ ${val} resgatados para sua conta corrente!`, "success");
        }
      );
    } else if (loc.id === "farmacia" || loc.id === "loja") {
      addOption(
        "🧴 Protetor Solar FPS 60",
        "Protege sua pele do sol da praia por 4 horas de jogo. (R$ 42)",
        "Comprar (R$ 42)",
        () => {
          this.chargeMoney(42, "Protetor Solar FPS 60");
          this.player.items.push("🧴 Protetor Solar");
          this.useSunscreen(true);
        }
      );
      addOption(
        "🧊 Cooler Térmico com Água e Frutas",
        "Permite hidratar-se a qualquer momento na areia sem pagar caro nos quiosques! (R$ 65)",
        "Comprar Cooler (R$ 65)",
        () => {
          this.chargeMoney(65, "Cooler Térmico");
          this.player.hasCooler = true;
          this.player.items.push("🧊 Cooler");
          soundFX.playSuccess();
          this.showToast("Cooler adquirido! Use o botão 🧊 Cooler no rodapé quando quiser.", "success");
        }
      );
    } else if (loc.id === "sanitario") {
      addOption(
        "🚻 Usar Sanitário & Ducha",
        "Zera a urgência sanitária e refresca após a praia. (R$ 5)",
        "Usar (R$ 5)",
        () => {
          this.chargeMoney(5, "Taxa Sanitário & Ducha");
          this.player.bathroomUrgency = 0;
          soundFX.playSuccess();
          this.showToast("Banheiro utilizado com sucesso!", "success");
        }
      );
    } else {
      addOption(
        `Explorar ${loc.name}`,
        "Aproveite a vista da orla de Balneário Camboriú! (+10% Satisfação)",
        "Curtir Momento",
        () => {
          this.player.happy = Math.min(100, this.player.happy + 10);
          soundFX.playSuccess();
        }
      );
    }

    document.getElementById("game-modal").classList.remove("hidden");
  }

  closeModal() {
    document.getElementById("game-modal").classList.add("hidden");
  }

  rentSupercar(car) {
    if (!this.registerUniqueFun("supercarros", `Dirigir ${car.name}`)) return;
    this.chargeMoney(car.price, `Aluguel ${car.name}`);
    soundFX.playEngineRev();

    // Coloca o jogador já dentro do carro na Avenida Atlântica!
    this.player.x = -8;
    this.player.z = 10.9;
    this.player.rotY = Math.PI / 2;
    this.player.carModel = car.id;
    this.player.state = "driving_supercar";
    this.player.happy = Math.min(100, this.player.happy + car.happyGain);

    const banner = document.getElementById("action-banner");
    banner.textContent = `🏎️ Dirigindo ${car.name}! Use W/A/S/D (Shift = Turbo). Respeite o radar de 50 km/h!`;
    banner.classList.remove("hidden");

    setTimeout(() => {
      if (this.player.state === "driving_supercar") {
        this.player.state = "idle";
        this.player.carModel = null;
        this.player.z = 5.5;
        banner.classList.add("hidden");
        this.showToast(`🏁 Passeio com ${car.name} encerrado! Carro devolvido à locadora.`, "success");
      }
    }, 18000);
  }

  startTimedActivity(stateName, label, durationSec, cost, gains = {}, onComplete = null) {
    if (stateName === "swimming") {
      if (!this.registerUniqueFun("swimming", "Nadar no Mar")) return;
      this.player.x = 0;
      this.player.z = -21;
    }
    if (cost > 0) this.chargeMoney(cost, label);
    this.player.state = stateName;
    soundFX.playSuccess();

    const banner = document.getElementById("action-banner");
    banner.textContent = `${label} (${durationSec}s)...`;
    banner.classList.remove("hidden");

    setTimeout(() => {
      this.player.state = "idle";
      banner.classList.add("hidden");
      if (gains.happy) this.player.happy = Math.min(100, this.player.happy + gains.happy);
      if (gains.health) this.player.health = Math.min(100, this.player.health + gains.health);
      if (gains.energy) this.player.energy = Math.min(100, this.player.energy + gains.energy);
      if (gains.exercise) this.player.exercise = Math.min(100, this.player.exercise + gains.exercise);
      if (onComplete) onComplete();
      this.showToast(`✅ ${label} concluído!`, "success");
    }, durationSec * 1000);
  }

  eatMeal(cost, label, healthy) {
    this.chargeMoney(cost, label);
    const h = this.player.hourFloat;
    if (h < 11) this.player.meals.breakfast = true;
    else if (h < 17) this.player.meals.lunch = true;
    else this.player.meals.dinner = true;

    this.player.energy = Math.min(100, this.player.energy + 18);
    this.player.bathroomUrgency = Math.min(100, this.player.bathroomUrgency + 25);
    if (healthy) {
      this.player.health = Math.min(100, this.player.health + 10);
      this.player.happy = Math.min(100, this.player.happy + 8);
    } else {
      this.player.health = Math.max(0, this.player.health - 4);
      this.player.happy = Math.min(100, this.player.happy + 12);
    }
    soundFX.playSuccess();
    this.showToast(`${label} concluída!`, "success");
  }

  useSunscreen(free = false) {
    if (!free && this.player.money < 15) {
      this.showToast("Saldo insuficiente.", "danger");
      return;
    }
    if (!free) this.chargeMoney(15, "Aplicação de Protetor Solar");
    this.player.sunscreenMin = 240;
    soundFX.playSuccess();
    this.showToast("🧴 Protetor solar aplicado! Pele protegida por 4h.", "success");
  }

  useCooler() {
    if (!this.player.hasCooler) {
      this.showToast("Compre um Cooler Térmico na Loja PraiaMar primeiro!", "warn");
      return;
    }
    this.player.health = Math.min(100, this.player.health + 6);
    this.player.energy = Math.min(100, this.player.energy + 10);
    soundFX.playSuccess();
    this.showToast("🧊 Você se hidratou com água gelada e frutas do seu Cooler!", "success");
  }

  chargeMoney(amount, desc) {
    this.player.money -= amount;
    this.addTransaction(desc, -amount);
    soundFX.playCoin();
  }

  addTransaction(desc, amount) {
    this.player.transactions.unshift({
      day: this.player.day,
      time: this.formatClock(this.player.hourFloat),
      desc,
      amount
    });
  }

  // ==========================================================================
  // RELÓGIO, VIRADA DE DIA & PENALIDADES PEDAGÓGICAS
  // ==========================================================================
  updateClockAndNeeds(dt) {
    if (this.gameEnded || this.player.uid === "local") return;

    const gameHoursAdded = (dt * GAME_CONFIG.gameMinutesPerRealSecond) / 60;
    this.player.hourFloat += gameHoursAdded;

    // Desgaste gradual de energia e protetor solar
    this.player.energy = Math.max(0, this.player.energy - gameHoursAdded * 4.5);
    if (this.player.sunscreenMin > 0) {
      this.player.sunscreenMin = Math.max(0, this.player.sunscreenMin - dt * GAME_CONFIG.gameMinutesPerRealSecond);
    } else if (this.player.z < 2 && this.player.hourFloat >= 10 && this.player.hourFloat <= 16 && this.player.state !== "reading") {
      // Exposição ao sol forte na areia sem protetor!
      this.player.health = Math.max(0, this.player.health - gameHoursAdded * 3.2);
    }

    this.world.updateLighting(this.player.hourFloat);

    // Virada do dia às 23:00
    if (this.player.hourFloat >= 23) {
      this.endOfDayCheck();
    }
  }

  endOfDayCheck() {
    // 1. Verifica meta das 3 diversões únicas no dia
    const uniqueDone = this.player.dailyFunSet.size;
    if (uniqueDone < GAME_CONFIG.minUniqueFunPerDay) {
      const missing = GAME_CONFIG.minUniqueFunPerDay - uniqueDone;
      this.player.happy = Math.max(0, this.player.happy - missing * 10);
      this.showToast(`⚠️ Fim do Dia ${this.player.day}: você fez ${uniqueDone}/3 diversões diferentes (-${missing * 10}% Satisfação).`, "warn");
    } else {
      this.player.happy = Math.min(100, this.player.happy + 8);
      this.showToast(`🌟 Parabéns! Meta de 3 diversões únicas cumprida no Dia ${this.player.day}!`, "success");
    }

    // 2. Juros de investimento ou multa de cheque especial
    if (this.player.invested > 0) {
      const yieldVal = Math.round(this.player.invested * GAME_CONFIG.dailyInvestmentRate);
      this.player.invested += yieldVal;
      this.addTransaction(`Rendimento Renda Fixa (+1,5%)`, yieldVal);
    }
    if (this.player.money < 0) {
      const penalty = Math.round(Math.abs(this.player.money) * GAME_CONFIG.overdraftDailyPenalty);
      this.player.money -= penalty;
      this.addTransaction(`Juros Cheque Especial (-4%)`, -penalty);
    }

    if (this.player.day >= GAME_CONFIG.totalDays) {
      this.finishGame();
      return;
    }

    // Avança para o próximo dia às 08:00 e zera a lista de diversões únicas do dia!
    this.player.day += 1;
    this.player.hourFloat = GAME_CONFIG.startHour;
    this.player.dailyFunSet.clear();
    this.player.meals = { breakfast: false, lunch: false, dinner: false };
    this.player.exercise = 0;
    this.showToast(`☀️ Bom dia! Começou o Dia ${this.player.day}/3. Explore 3 novas diversões hoje!`, "success");
  }

  calculateScore() {
    const netWorth = this.player.money + this.player.invested;
    const finScore = Math.max(0, Math.round(netWorth / 10));
    const healthScore = Math.round(this.player.health * 3);
    const happyScore = Math.round(this.player.happy * 3);
    const funBonus = this.player.totalUniqueFuns * 40;
    return finScore + healthScore + happyScore + funBonus;
  }

  finishGame() {
    this.gameEnded = true;
    this.pushPlayerState(true);
    document.getElementById("endgame-screen").classList.remove("hidden");
    this.renderRankingTable(document.getElementById("final-tbody"));
  }

  // ==========================================================================
  // ATUALIZAÇÃO DO HUD, MODAIS DE EXTRATO/RANKING & EXPORTAÇÃO CSV
  // ==========================================================================
  formatClock(hFloat) {
    const h = Math.floor(hFloat);
    const m = Math.floor((hFloat - h) * 60);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  updateHUD() {
    document.getElementById("hud-day").textContent = `DIA ${this.player.day}/${GAME_CONFIG.totalDays}`;
    document.getElementById("hud-clock").textContent = this.formatClock(this.player.hourFloat);
    document.getElementById("hud-weather").textContent = this.player.hourFloat >= 18.5 ? "🌙 Noite" : "☀️ Sol";

    document.getElementById("hud-money").textContent = `R$ ${Math.round(this.player.money).toLocaleString("pt-BR")}`;
    document.getElementById("hud-invested").textContent = `Investido: R$ ${Math.round(this.player.invested).toLocaleString("pt-BR")}`;
    document.getElementById("bar-money").style.width = `${Math.max(0, Math.min(100, (this.player.money / 3500) * 100))}%`;

    document.getElementById("hud-health").textContent = `${Math.round(this.player.health)}%`;
    document.getElementById("bar-health").style.width = `${Math.round(this.player.health)}%`;
    document.getElementById("hud-sunburn").textContent = `Protetor: ${Math.round(this.player.sunscreenMin)}m`;

    document.getElementById("hud-happy").textContent = `${Math.round(this.player.happy)}%`;
    document.getElementById("bar-happy").style.width = `${Math.round(this.player.happy)}%`;

    const funCount = this.player.dailyFunSet.size;
    document.getElementById("hud-fun-count").textContent = `🎡 Diversões Hoje: ${funCount}/3`;
    document.getElementById("drawer-fun-count").textContent = `${funCount}/3`;

    // Tags das diversões já realizadas hoje
    const funTagsEl = document.getElementById("daily-fun-tags");
    if (funCount === 0) {
      funTagsEl.innerHTML = `<span class="empty-tag">Nenhuma realizada ainda hoje</span>`;
    } else {
      funTagsEl.innerHTML = Array.from(this.player.dailyFunSet)
        .map(f => `<span class="fun-tag">✅ ${f.toUpperCase()}</span>`)
        .join("");
    }

    // Checklist da Rotina
    let doneGoals = 0;
    if (this.player.meals.breakfast) doneGoals++;
    if (this.player.meals.lunch) doneGoals++;
    if (this.player.meals.dinner) doneGoals++;
    if (this.player.exercise >= 30) doneGoals++;
    if (this.player.energy >= 40) doneGoals++;
    if (funCount >= 3) doneGoals++;
    document.getElementById("hud-routine-badge").textContent = `${doneGoals}/6`;
  }

  openStatementModal() {
    const titleEl = document.getElementById("modal-title");
    const bodyEl = document.getElementById("modal-body");
    titleEl.textContent = "📊 Extrato Financeiro & Patrimônio";

    const rows = this.player.transactions
      .map(t => `<div class="option-card"><div class="option-info"><h4>Dia ${t.day} • ${t.time} — ${t.desc}</h4></div><strong style="color:${t.amount >= 0 ? "#22c55e" : "#ef4444"}">${t.amount >= 0 ? "+" : ""}R$ ${t.amount}</strong></div>`)
      .join("");

    bodyEl.innerHTML = `
      <p style="margin-bottom:10px;font-size:0.85rem;">💰 Saldo: <strong>R$ ${Math.round(this.player.money)}</strong> | 📈 Investido: <strong>R$ ${Math.round(this.player.invested)}</strong></p>
      ${rows || "<p>Nenhuma movimentação registrada.</p>"}
    `;
    document.getElementById("game-modal").classList.remove("hidden");
  }

  openLiveRankingModal() {
    const titleEl = document.getElementById("modal-title");
    const bodyEl = document.getElementById("modal-body");
    titleEl.textContent = `🏆 Ranking ao Vivo — Sala ${this.player.room}`;
    bodyEl.innerHTML = `<table><thead><tr><th>#</th><th>Aluno</th><th>Saldo</th><th>Diversões</th><th>Pontos</th></tr></thead><tbody id="live-rank-tbody"></tbody></table>`;
    this.renderRankingTable(document.getElementById("live-rank-tbody"), true);
    document.getElementById("game-modal").classList.remove("hidden");
  }

  renderRankingTable(tbody, compact = false) {
    const list = Object.values(this.remotePlayersData);
    if (!list.some(p => p.email === this.player.email)) {
      list.push({
        name: this.player.name,
        money: Math.round(this.player.money),
        invested: Math.round(this.player.invested),
        health: Math.round(this.player.health),
        happy: Math.round(this.player.happy),
        totalUniqueFuns: this.player.totalUniqueFuns,
        score: this.calculateScore()
      });
    }
    list.sort((a, b) => (b.score || 0) - (a.score || 0));

    tbody.innerHTML = list.map((p, idx) => {
      if (compact) {
        return `<tr><td>${idx + 1}º</td><td>${p.name}</td><td>R$ ${p.money || 0}</td><td>${p.totalUniqueFuns || 0}</td><td><strong>${p.score || 0}</strong></td></tr>`;
      }
      return `<tr><td>${idx + 1}º</td><td>${p.name}</td><td>R$ ${p.money || 0}</td><td>R$ ${p.invested || 0}</td><td>${p.health || 0}%</td><td>${p.happy || 0}%</td><td>${p.totalUniqueFuns || 0}</td><td><strong>${p.score || 0}</strong></td></tr>`;
    }).join("");
  }

  exportCSV() {
    const list = Object.values(this.remotePlayersData);
    const header = "Aluno,Email,Sala,Saldo,Investido,Saude,Satisfacao,DiversoesUnicas,Pontuacao\n";
    const lines = list.map(p => `"${p.name}","${p.email || ""}","${this.player.room}",${p.money || 0},${p.invested || 0},${p.health || 0},${p.happy || 0},${p.totalUniqueFuns || 0},${p.score || 0}`).join("\n");
    const blob = new Blob([header + lines], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relatorio-ferias-litoral-${this.player.room}.csv`;
    a.click();
  }

  showToast(msg, type = "info") {
    const container = document.getElementById("toast-container");
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  startLoop() {
    this.world.engine.runRenderLoop(() => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;
      this.elapsedSec += dt;

      this.updateMovement(dt);
      this.checkNearbyLocations();
      this.updateClockAndNeeds(dt);
      this.updateHUD();
      this.pushPlayerState(false);

      this.world.animateScene(dt, this.elapsedSec, this.player);
      this.world.scene.render();
    });
  }
}

window.addEventListener("DOMContentLoaded", () => {
  window.gameInstance = new LifeSimGame();
});
