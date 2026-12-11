// ============================================================================
// LÓGICA PRINCIPAL: COLISÃO FÍSICA 3D, MULTIPLAYER REALTIME & MINIMAPA — V3.0
// ============================================================================
class LifeSimGame {
  constructor() {
    this.canvas = document.getElementById("renderCanvas");
    this.world = new World3D(this.canvas);
    this.minimapCanvas = document.getElementById("minimapCanvas");
    this.minimapCtx = this.minimapCanvas ? this.minimapCanvas.getContext("2d") : null;

    this.db = null;
    this.auth = null;
    this.roomRef = null;
    this.playerRef = null;
    this.lastNetSync = 0;

    this.keys = {};
    this.gameEnded = false;
    this.lastFrameTime = performance.now();
    this.elapsedSec = 0;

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
      state: "idle",
      carModel: null,
      carSpeed: 0,
      radarCooldown: 0,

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
    document.getElementById("btn-google-login").addEventListener("click", () => this.loginWithGoogle());

    window.addEventListener("keydown", e => {
      this.keys[e.code] = true;
      if (e.code === "KeyE" && this.nearbyLocation && this.player.state === "idle") {
        this.openLocationModal(this.nearbyLocation);
      }
      if (e.code === "Digit1") this.triggerEmote("👋 E aí, galera!");
      if (e.code === "Digit2") this.triggerEmote("🏎️ Olha o possante!");
      if (e.code === "Digit3") this.triggerEmote("⚽ Bora pro fut?");
      if (e.code === "Digit4") this.triggerEmote("💰 Economizei!");
    });
    window.addEventListener("keyup", e => {
      this.keys[e.code] = false;
    });

    window.addEventListener("resize", () => this.world.engine.resize());

    // Gaveta retrátil
    document.getElementById("btn-toggle-drawer").addEventListener("click", () => {
      document.getElementById("side-drawer").classList.toggle("hidden");
    });

    // Botão contextual
    document.getElementById("btn-context-action").addEventListener("click", () => {
      if (this.nearbyLocation) this.openLocationModal(this.nearbyLocation);
    });

    // Dock inferior
    document.getElementById("btn-cam-mode").addEventListener("click", () => {
      const m = this.world.toggleCameraMode();
      const labels = { follow: "🎥 Seguir", panoramic: "🎥 Orla", first_person: "🎥 1ª Pessoa" };
      document.getElementById("btn-cam-mode").textContent = labels[m];
    });
    document.getElementById("btn-swim").addEventListener("click", () => this.startTimedActivity("swimming", "🏊 Nadando no Mar", 6, 0, { happy: 16, exercise: 25, health: 6 }));
    document.getElementById("btn-sunscreen").addEventListener("click", () => this.useSunscreen());
    document.getElementById("btn-cooler").addEventListener("click", () => this.useCooler());
    document.getElementById("btn-statement").addEventListener("click", () => this.openStatementModal());
    document.getElementById("btn-ranking").addEventListener("click", () => this.openLiveRankingModal());
    document.getElementById("btn-mute").addEventListener("click", () => {
      const on = soundFX.toggleMute();
      document.getElementById("btn-mute").textContent = on ? "🔊" : "🔇";
    });

    document.querySelectorAll(".emote-btn").forEach(btn => {
      btn.addEventListener("click", () => this.triggerEmote(btn.dataset.emote));
    });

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
  // MULTIPLAYER REALTIME DATABASE (TODOS OS COLEGAS VISÍVEIS NO MUNDO 3D)
  // ==========================================================================
  connectMultiplayerRoom() {
    if (!this.db || !this.player.uid) return;

    this.roomRef = this.db.ref(`rooms/${this.player.room}/players`);
    this.playerRef = this.roomRef.child(this.player.uid);
    this.playerRef.onDisconnect().remove();

    this.roomRef.on("value", snapshot => {
      const all = snapshot.val() || {};
      this.remotePlayersData = all;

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

      Object.keys(this.world.avatars).forEach(id => {
        if (id !== "local" && !all[id]) {
          this.world.removeAvatar(id);
        }
      });

      const onlineCount = Math.max(1, Object.keys(all).length);
      document.getElementById("hud-online-count").textContent = `👥 ${onlineCount} online`;
    });

    this.pushPlayerState(true);
  }

  pushPlayerState(force = false, extra = {}) {
    if (!this.playerRef) return;
    const now = performance.now();
    if (!force && now - this.lastNetSync < 105) return;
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

  triggerEmote(msg = "👋 E aí, galera!") {
    if (this.player.state === "driving_supercar") soundFX.playHorn();
    else soundFX.playCoin();

    this.world.showAvatarEmote("local", msg);
    this.pushPlayerState(true, { emoteText: msg, emoteTs: Date.now() });
  }

  // ==========================================================================
  // MOVIMENTO COM COLISÃO FÍSICA REAL (moveWithCollisions) & ATRAÇÕES
  // ==========================================================================
  updateMovement(dt) {
    if (this.gameEnded) return;
    const localAv = this.world.avatars["local"];
    if (!localAv) return;
    const mesh = localAv.parts.root;

    // 1. Atrações embarcadas sincronizadas (colegas na praia enxergam você lá em cima!)
    if (this.player.state === "pirate_boat" && this.world.pirateBoat) {
      mesh.position.set(this.world.pirateBoat.position.x, 2.0, this.world.pirateBoat.position.z);
      this.syncPlayerCoordsFromMesh(mesh);
      this.player.rotY = this.world.pirateBoat.rotation.y;
      return;
    }

    if (this.player.state === "ferris_wheel" && this.world.ferrisCabins.length > 0) {
      const cabPos = this.world.ferrisCabins[0].getAbsolutePosition();
      mesh.position.set(cabPos.x, cabPos.y - 1.3, cabPos.z);
      this.syncPlayerCoordsFromMesh(mesh);
      return;
    }

    if (this.player.state === "cable_car" && this.world.cableCarCabin) {
      const cPos = this.world.cableCarCabin.position;
      mesh.position.set(cPos.x, cPos.y - 0.6, cPos.z);
      this.syncPlayerCoordsFromMesh(mesh);
      return;
    }

    if (this.player.state === "helicopter" && this.world.helicopterMesh) {
      const h = this.world.helicopterMesh;
      const t = this.elapsedSec * 0.42;
      h.position.x = Math.sin(t) * 62;
      h.position.y = 35 + Math.sin(t * 2) * 3;
      h.position.z = -6 + Math.cos(t) * 16;
      mesh.position.set(h.position.x, h.position.y + 0.6, h.position.z);
      this.syncPlayerCoordsFromMesh(mesh);
      return;
    }

    if (this.player.state === "paraglider") {
      const t = this.elapsedSec * 0.45;
      mesh.position.set(-45 + Math.sin(t) * 35, 28 + Math.cos(t * 2) * 2, -12 + Math.cos(t) * 10);
      this.syncPlayerCoordsFromMesh(mesh);
      return;
    }

    // 2. Direção Automotiva Real dos Supercarros na Avenida Atlântica
    if (this.player.state === "driving_supercar") {
      const spec = SUPERCAR_FLEET.find(c => c.id === this.player.carModel) || SUPERCAR_FLEET[0];
      const accel = (this.keys["ArrowUp"] || this.keys["KeyW"]) ? 1 : (this.keys["ArrowDown"] || this.keys["KeyS"]) ? -0.6 : 0;
      const steer = (this.keys["ArrowLeft"] || this.keys["KeyA"]) ? -1 : (this.keys["ArrowRight"] || this.keys["KeyD"]) ? 1 : 0;
      const turboMult = (this.keys["ShiftLeft"] || this.keys["ShiftRight"]) ? 1.0 : 0.65;

      const targetSpeed = accel * spec.maxSpeed * turboMult;
      this.player.carSpeed = BABYLON.Scalar.Lerp(this.player.carSpeed, targetSpeed, dt * 3.5);

      if (Math.abs(this.player.carSpeed) > 0.4) {
        this.player.rotY += steer * 1.9 * dt * Math.sign(this.player.carSpeed);
        const vx = Math.sin(this.player.rotY) * this.player.carSpeed * dt;
        const vz = Math.cos(this.player.rotY) * this.player.carSpeed * dt;
        mesh.moveWithCollisions(new BABYLON.Vector3(vx, 0, vz));
        // Mantém o supercarro dentro dos limites da Avenida Atlântica (X: -82 a +82, Z: 8.5 a 13.5)
        mesh.position.x = Math.max(-82, Math.min(82, mesh.position.x));
        mesh.position.z = Math.max(8.5, Math.min(13.5, mesh.position.z));
        mesh.position.y = 0;
      }

      this.syncPlayerCoordsFromMesh(mesh);
      const kmh = Math.round(Math.abs(this.player.carSpeed) * 2.75);

      const speedoEl = document.getElementById("speedometer-hud");
      speedoEl.classList.remove("hidden");
      document.getElementById("speedo-car-name").textContent = spec.name;
      document.getElementById("speedo-value").textContent = `${kmh} km/h`;
      speedoEl.classList.toggle("over-limit", kmh > GAME_CONFIG.speedLimitKmh);

      if (this.player.radarCooldown > 0) this.player.radarCooldown -= dt;
      if (Math.abs(this.player.x - 14) < 2.4 && kmh > GAME_CONFIG.speedLimitKmh && this.player.radarCooldown <= 0) {
        this.player.radarCooldown = 8;
        this.player.money -= GAME_CONFIG.speedingFine;
        this.addTransaction(`📸 Multa Radar (${kmh} km/h > 50 km/h)`, -GAME_CONFIG.speedingFine);
        soundFX.playRadarFlash();
        this.spawnFloatingText(`-R$ ${GAME_CONFIG.speedingFine} (Radar!)`, "#ef4444");
        this.showToast(`📸 FLASH DO RADAR! Você passou a ${kmh} km/h e levou multa de R$ ${GAME_CONFIG.speedingFine}!`, "danger");
      }
      return;
    } else {
      document.getElementById("speedometer-hud").classList.add("hidden");
    }

    if (["reading", "yoga", "fishing", "playing_ball", "swimming"].includes(this.player.state)) {
      return;
    }

    // 3. Caminhada / Corrida com Colisão Física Nativa (moveWithCollisions)
    let dx = 0;
    let dz = 0;
    if (this.keys["ArrowUp"] || this.keys["KeyW"]) dz += 1;
    if (this.keys["ArrowDown"] || this.keys["KeyS"]) dz -= 1;
    if (this.keys["ArrowLeft"] || this.keys["KeyA"]) dx -= 1;
    if (this.keys["ArrowRight"] || this.keys["KeyD"]) dx += 1;

    if (dx !== 0 || dz !== 0) {
      const isRunning = this.keys["ShiftLeft"] || this.keys["ShiftRight"];
      const speed = isRunning ? 13.0 : 8.5;
      const len = Math.hypot(dx, dz);
      const vx = (dx / len) * speed * dt;
      const vz = (dz / len) * speed * dt;

      // Gravidade leve (-0.3) para subir/descer a rampa do Morro do Careca
      mesh.moveWithCollisions(new BABYLON.Vector3(vx, -0.25, vz));
      mesh.position.x = Math.max(-85, Math.min(85, mesh.position.x));
      mesh.position.z = Math.max(-28, Math.min(24, mesh.position.z));
      if (mesh.position.y < 0) mesh.position.y = 0;

      this.syncPlayerCoordsFromMesh(mesh);
      this.player.rotY = Math.atan2(vx, vz);
      this.player.state = isRunning ? "running" : "walking";
      soundFX.updateOceanProximity(this.player.z);
    } else if (this.player.state === "walking" || this.player.state === "running") {
      this.player.state = "idle";
    }
  }

  syncPlayerCoordsFromMesh(mesh) {
    this.player.x = mesh.position.x;
    this.player.y = mesh.position.y;
    this.player.z = mesh.position.z;
  }

  teleportPlayer(x, y, z) {
    const localAv = this.world.avatars["local"];
    if (localAv) localAv.parts.root.position.set(x, y, z);
    this.player.x = x;
    this.player.y = y;
    this.player.z = z;
  }

  checkNearbyLocations() {
    if (!["idle", "walking", "running"].includes(this.player.state)) {
      document.getElementById("btn-context-action").classList.add("hidden");
      return;
    }

    let closest = null;
    let minDist = 7.6;

    for (const loc of LOCATIONS) {
      const frontZ = loc.z - loc.depth / 2;
      const dFront = Math.hypot(this.player.x - loc.x, this.player.z - frontZ);
      const dCenter = Math.hypot(this.player.x - loc.x, this.player.z - loc.z);
      const best = Math.min(dFront, dCenter);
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
  // REGRA PEDAGÓGICA: MÍNIMO 3 DIVERSÕES ÚNICAS POR DIA (SEM REPETIR)
  // ==========================================================================
  registerUniqueFun(funId, funLabel) {
    if (this.player.dailyFunSet.has(funId)) {
      this.showToast(`⚠️ Você já fez "${funLabel}" hoje! Explore outra atração da orla.`, "warn");
      return false;
    }
    this.player.dailyFunSet.add(funId);
    this.player.totalUniqueFuns += 1;
    const count = this.player.dailyFunSet.size;
    if (count === GAME_CONFIG.minUniqueFunPerDay) {
      this.showToast(`🎉 Meta diária concluída! 3/3 diversões diferentes feitas hoje!`, "success");
    } else {
      this.showToast(`🎡 Diversão ${count}/3 de hoje: ${funLabel}`, "success");
    }
    return true;
  }

  // ==========================================================================
  // INTERAÇÃO COM OS LOCAIS (BARRA NORTE, CENTRO E BARRA SUL)
  // ==========================================================================
  openLocationModal(loc) {
    const titleEl = document.getElementById("modal-title");
    const bodyEl = document.getElementById("modal-body");
    titleEl.textContent = `${loc.label} (${loc.zone})`;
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
      const done = this.player.dailyFunSet.has("supercarros");
      SUPERCAR_FLEET.forEach(car => {
        addOption(
          `${car.name} — R$ ${car.price}`,
          `${car.desc} (+${car.happyGain}% Satisfação)`,
          done ? "Já dirigiu hoje" : "Alugar e Acelerar",
          () => this.rentSupercar(car),
          done
        );
      });
    } else if (loc.id === "rodagigante") {
      const done = this.player.dailyFunSet.has("rodagigante");
      addOption(
        "🎡 Big Wheel Roda Gigante (Barra Norte)",
        "Suba a 30m de altura na cabine panorâmica iluminada por LEDs! (+30% Satisfação)",
        done ? "Já andou hoje" : "Embarcar (R$ 75)",
        () => {
          if (!this.registerUniqueFun("rodagigante", "Big Wheel Roda Gigante")) return;
          this.chargeMoney(75, "Ingresso Big Wheel Roda Gigante");
          this.startTimedActivity("ferris_wheel", "🎡 Passeio na Big Wheel", 12, 0, { happy: 30 }, () => {
            this.teleportPlayer(loc.x, 0, loc.z - 4.8);
          });
        },
        done
      );
    } else if (loc.id === "morro_careca") {
      const done = this.player.dailyFunSet.has("morro_careca");
      addOption(
        "🪂 Voo Duplo de Paraglider (Morro do Careca)",
        "Decole do alto do Morro do Careca na Barra Norte sobre toda a praia! (+38% Satisfação)",
        done ? "Já voou hoje" : "Decolar (R$ 260)",
        () => {
          if (!this.registerUniqueFun("morro_careca", "Paraglider Morro do Careca")) return;
          this.chargeMoney(260, "Voo Duplo de Paraglider");
          this.startTimedActivity("paraglider", "🪂 Voando de Paraglider!", 11, 0, { happy: 38 }, () => {
            this.teleportPlayer(-58, 0, -5);
          });
        },
        done
      );
    } else if (loc.id === "unipraias") {
      const done = this.player.dailyFunSet.has("unipraias");
      addOption(
        "🚡 Bondinho Aéreo Parque Unipraias (Barra Sul)",
        "Suba pelos cabos até o mirante do Morro da Aguada com vista panorâmica! (+32% Satisfação)",
        done ? "Já andou hoje" : "Embarcar (R$ 70)",
        () => {
          if (!this.registerUniqueFun("unipraias", "Bondinho Unipraias")) return;
          this.chargeMoney(70, "Ingresso Parque Unipraias");
          this.startTimedActivity("cable_car", "🚡 Subindo no Bondinho Unipraias", 12, 0, { happy: 32 }, () => {
            this.teleportPlayer(loc.x, 0, loc.z - 4.5);
          });
        },
        done
      );
    } else if (loc.id === "heliponto") {
      const done = this.player.dailyFunSet.has("heliponto");
      addOption(
        "🚁 Voo Panorâmico de Helicóptero (Barra Sul)",
        "Sobrevoe toda Balneário Camboriú da Barra Sul à Barra Norte! (+45% Satisfação)",
        done ? "Já voou hoje" : "Decolar (R$ 580)",
        () => {
          if (!this.registerUniqueFun("heliponto", "Helicóptero Barra Sul")) return;
          this.chargeMoney(580, "Voo Panorâmico de Helicóptero");
          this.startTimedActivity("helicopter", "🚁 Sobrevoando Balneário Camboriú", 12, 0, { happy: 45 }, () => {
            this.world.helicopterMesh.position.set(loc.x, 0.4, loc.z);
            this.teleportPlayer(loc.x, 0, loc.z - 5.2);
          });
        },
        done
      );
    } else if (loc.id === "barcopirata") {
      const done = this.player.dailyFunSet.has("barcopirata");
      addOption(
        "🏴‍☠️ Passeio de Barco Pirata (Saída Barra Sul)",
        "Embarque no cais do Molhe e navegue por toda a enseada! (+28% Satisfação)",
        done ? "Já navegou hoje" : "Embarcar (R$ 110)",
        () => {
          if (!this.registerUniqueFun("barcopirata", "Barco Pirata")) return;
          this.chargeMoney(110, "Passeio de Barco Pirata");
          this.startTimedActivity("pirate_boat", "🏴‍☠️ Navegando no Barco Pirata", 12, 0, { happy: 28 }, () => {
            this.teleportPlayer(loc.x, 0, loc.z + 2);
          });
        },
        done
      );
    } else if (loc.id === "pesca") {
      const done = this.player.dailyFunSet.has("pesca");
      addOption(
        "🎣 Pesca no Molhe da Barra Sul",
        "Alugue vara e isca na ponta iluminada do molhe sobre o mar! (+25% Satisfação)",
        done ? "Já pescou hoje" : "Pescar (R$ 35)",
        () => {
          if (!this.registerUniqueFun("pesca", "Pesca no Molhe")) return;
          this.chargeMoney(35, "Aluguel de Vara e Isca no Molhe");
          this.teleportPlayer(loc.x, 1.05, loc.z - 7.0);
          this.player.rotY = Math.PI;
          this.startTimedActivity("fishing", "🎣 Pescando na ponta do Molhe...", 8, 0, { happy: 25, health: 5 }, () => {
            this.teleportPlayer(loc.x, 0, loc.z + 9.5);
          });
        },
        done
      );
    } else if (loc.id === "futebol") {
      const done = this.player.dailyFunSet.has("futebol");
      addOption(
        "⚽ Futebol de Areia na Orla",
        "Jogue bola na arena demarcada! (+30% Satisfação, +40% Exercício)",
        done ? "Já jogou hoje" : "Jogar (Grátis)",
        () => {
          if (!this.registerUniqueFun("futebol", "Futebol de Areia")) return;
          this.teleportPlayer(loc.x - 1.5, 0, loc.z);
          this.startTimedActivity("playing_ball", "⚽ Jogando Futebol de Areia!", 8, 0, { happy: 30, exercise: 40, health: 8 });
        },
        done
      );
    } else if (loc.id === "leitura") {
      const done = this.player.dailyFunSet.has("leitura");
      addOption(
        "📚 Leitura sob as Árvores do Calçadão",
        "Descanse na sombra lendo um bom livro. (+20% Satisfação, +20% Energia, +10% Saúde)",
        done ? "Já leu hoje" : "Ler (Grátis)",
        () => {
          if (!this.registerUniqueFun("leitura", "Leitura sob as Árvores")) return;
          this.teleportPlayer(loc.x, 0, loc.z - 0.3);
          this.startTimedActivity("reading", "📚 Lendo à sombra das árvores...", 7, 0, { happy: 20, energy: 20, health: 10 });
        },
        done
      );
    } else if (loc.id === "yoga") {
      const done = this.player.dailyFunSet.has("yoga");
      const price = this.player.hourFloat < 10 ? 0 : 25;
      addOption(
        `🧘 Yoga & Alongamento (${price === 0 ? "Grátis até 10h!" : "R$ 25"})`,
        "Pratique no deck de madeira frente ao mar. (+20% Satisfação, +25% Energia, +15% Saúde)",
        done ? "Já praticou hoje" : "Iniciar",
        () => {
          if (!this.registerUniqueFun("yoga", "Yoga ao Ar Livre")) return;
          if (price > 0) this.chargeMoney(price, "Aula de Yoga no Deck");
          this.teleportPlayer(loc.x, 0.25, loc.z);
          this.startTimedActivity("yoga", "🧘 Praticando Yoga no Deck...", 7, 0, { happy: 20, energy: 25, health: 15 }, () => {
            this.teleportPlayer(loc.x, 0, loc.z + 3.2);
          });
        },
        done
      );
    } else if (loc.id === "surf") {
      const done = this.player.dailyFunSet.has("surf");
      addOption(
        "🏄 Aula & Prancha de Surf",
        "Pegue ondas no mar! (+26% Satisfação, +35% Exercício)",
        done ? "Já surfou hoje" : "Surfar (R$ 60)",
        () => {
          if (!this.registerUniqueFun("surf", "Surf nas Ondas")) return;
          this.chargeMoney(60, "Aluguel de Prancha de Surf");
          this.teleportPlayer(loc.x, 0, -21);
          this.startTimedActivity("swimming", "🏄 Surfando nas ondas!", 8, 0, { happy: 26, exercise: 35, health: 8 }, () => {
            this.teleportPlayer(loc.x, 0, -12);
          });
        },
        done
      );
    } else if (loc.id === "mobilidade") {
      const done = this.player.dailyFunSet.has("mobilidade");
      addOption(
        "🛴 Patinete Elétrico na Ciclovia",
        "Percorra toda a orla de ponta a ponta! (+20% Satisfação)",
        done ? "Já andou hoje" : "Alugar (R$ 45)",
        () => {
          if (!this.registerUniqueFun("mobilidade", "Patinete Elétrico")) return;
          this.chargeMoney(45, "Aluguel de Patinete Elétrico");
          this.startTimedActivity("running", "🛴 Passeando de Patinete", 6, 0, { happy: 20, exercise: 15 });
        },
        done
      );
    } else if (loc.id === "hotel" || loc.id === "pousada") {
      const rate = loc.id === "hotel" ? 320 : 160;
      addOption(
        `🛏️ Diária / Descanso (${loc.name})`,
        `Recupera 100% da Energia e +12% Saúde.`,
        `Descansar (R$ ${rate})`,
        () => {
          this.chargeMoney(rate, `Hospedagem — ${loc.name}`);
          this.player.energy = 100;
          this.player.health = Math.min(100, this.player.health + 12);
          this.player.meals.breakfast = true;
          soundFX.playSuccess();
          this.spawnFloatingText("+100% ⚡ Energia", "#38bdf8");
        }
      );
    } else if (loc.id === "restaurante" || loc.id === "cafeteria" || loc.id === "quiosque") {
      addOption(
        "🥗 Refeição Saudável / Açaí Natural",
        "Cumpre a refeição, recupera +10% Saúde e +18% Energia.",
        "Comer Saudável (R$ 55)",
        () => this.eatMeal(55, "Refeição Saudável", true)
      );
      addOption(
        "🍔 Lanche Rápido / Frituras",
        "+12% Satisfação, mas reduz -4% Saúde.",
        "Comer Lanche (R$ 32)",
        () => this.eatMeal(32, "Lanche Rápido", false)
      );
    } else if (loc.id === "banco") {
      addOption(
        "📈 Aplicar R$ 500 na Renda Fixa (+1,5%/dia)",
        "Gera rendimento automático na virada do dia.",
        "Investir R$ 500",
        () => {
          if (this.player.money < 500) {
            this.showToast("Saldo insuficiente para aplicar R$ 500.", "danger");
            return;
          }
          this.player.money -= 500;
          this.player.invested += 500;
          this.addTransaction("Aplicação Renda Fixa", -500);
          soundFX.playCoin();
          this.spawnFloatingText("📈 +R$ 500 Investido", "#22c55e");
        }
      );
      addOption(
        "💸 Resgatar Tudo do Investimento",
        `Saldo investido: R$ ${Math.round(this.player.invested)}`,
        "Resgatar",
        () => {
          if (this.player.invested <= 0) return;
          const val = Math.round(this.player.invested);
          this.player.money += val;
          this.player.invested = 0;
          this.addTransaction("Resgate de Investimento", val);
          soundFX.playCoin();
          this.spawnFloatingText(`+R$ ${val}`, "#22c55e");
        }
      );
    } else if (loc.id === "farmacia" || loc.id === "loja") {
      addOption(
        "🧴 Protetor Solar FPS 60",
        "Protege sua pele do sol por 4h de jogo.",
        "Comprar (R$ 42)",
        () => {
          this.chargeMoney(42, "Protetor Solar FPS 60");
          this.useSunscreen(true);
        }
      );
      addOption(
        "🧊 Cooler Térmico com Água e Frutas",
        "Hidrate-se na praia a qualquer momento sem gastar nos quiosques.",
        "Comprar (R$ 65)",
        () => {
          this.chargeMoney(65, "Cooler Térmico");
          this.player.hasCooler = true;
          soundFX.playSuccess();
          this.showToast("🧊 Cooler adquirido! Clique em 🧊 Cooler no rodapé para hidratar.", "success");
        }
      );
    } else {
      addOption(
        `Curtir ${loc.name}`,
        "Aproveite a vista da orla! (+10% Satisfação)",
        "Explorar",
        () => {
          this.player.happy = Math.min(100, this.player.happy + 10);
          soundFX.playSuccess();
          this.spawnFloatingText("+10% 😊", "#facc15");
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

    this.teleportPlayer(-7, 0, 11.0);
    this.player.rotY = Math.PI / 2;
    this.player.carModel = car.id;
    this.player.carSpeed = 0;
    this.player.state = "driving_supercar";
    this.player.happy = Math.min(100, this.player.happy + car.happyGain);
    this.spawnFloatingText(`+${car.happyGain}% 😊`, "#facc15");

    const banner = document.getElementById("action-banner");
    banner.textContent = `🏎️ Dirigindo ${car.name}! W/S acelera, A/D esterça (Shift = Turbo). Radar: 50 km/h!`;
    banner.classList.remove("hidden");

    setTimeout(() => {
      if (this.player.state === "driving_supercar") {
        this.player.state = "idle";
        this.player.carModel = null;
        this.player.carSpeed = 0;
        this.teleportPlayer(this.player.x, 0, 5.2);
        banner.classList.add("hidden");
        this.showToast(`🏁 Passeio com ${car.name} encerrado!`, "success");
      }
    }, 18000);
  }

  startTimedActivity(stateName, label, durationSec, cost, gains = {}, onComplete = null) {
    if (stateName === "swimming") {
      if (!this.registerUniqueFun("swimming", "Nadar no Mar")) return;
      this.teleportPlayer(0, 0, -21);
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
      if (gains.happy) {
        this.player.happy = Math.min(100, this.player.happy + gains.happy);
        this.spawnFloatingText(`+${gains.happy}% 😊`, "#facc15");
      }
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
    if (healthy) {
      this.player.health = Math.min(100, this.player.health + 10);
      this.player.happy = Math.min(100, this.player.happy + 8);
      this.spawnFloatingText("+10% ❤️ Saúde", "#22c55e");
    } else {
      this.player.health = Math.max(0, this.player.health - 4);
      this.player.happy = Math.min(100, this.player.happy + 12);
      this.spawnFloatingText("-4% ❤️ Saúde", "#ef4444");
    }
  }

  useSunscreen(free = false) {
    if (!free && this.player.money < 15) {
      this.showToast("Saldo insuficiente.", "danger");
      return;
    }
    if (!free) this.chargeMoney(15, "Protetor Solar");
    this.player.sunscreenMin = 240;
    soundFX.playSuccess();
    this.spawnFloatingText("🧴 Protegido 4h", "#38bdf8");
  }

  useCooler() {
    if (!this.player.hasCooler) {
      this.showToast("Compre um Cooler Térmico na Loja PraiaMar primeiro!", "warn");
      return;
    }
    this.player.health = Math.min(100, this.player.health + 6);
    this.player.energy = Math.min(100, this.player.energy + 10);
    soundFX.playSuccess();
    this.spawnFloatingText("+6% ❤️ +10% ⚡", "#38bdf8");
  }

  chargeMoney(amount, desc) {
    this.player.money -= amount;
    this.addTransaction(desc, -amount);
    soundFX.playCoin();
    this.spawnFloatingText(`-R$ ${amount}`, "#f43f5e");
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
  // RELÓGIO, VIRADA DO DIA & MINIMAPA RADAR AO VIVO
  // ==========================================================================
  updateClockAndNeeds(dt) {
    if (this.gameEnded || this.player.uid === "local") return;

    const gameHoursAdded = (dt * GAME_CONFIG.gameMinutesPerRealSecond) / 60;
    this.player.hourFloat += gameHoursAdded;

    this.player.energy = Math.max(0, this.player.energy - gameHoursAdded * 4.2);
    if (this.player.sunscreenMin > 0) {
      this.player.sunscreenMin = Math.max(0, this.player.sunscreenMin - dt * GAME_CONFIG.gameMinutesPerRealSecond);
    } else if (this.player.z < 2 && this.player.hourFloat >= 10 && this.player.hourFloat <= 16 && this.player.state !== "reading") {
      this.player.health = Math.max(0, this.player.health - gameHoursAdded * 3.0);
    }

    this.world.updateLighting(this.player.hourFloat);

    if (this.player.hourFloat >= 23) {
      this.endOfDayCheck();
    }
  }

  endOfDayCheck() {
    const uniqueDone = this.player.dailyFunSet.size;
    if (uniqueDone < GAME_CONFIG.minUniqueFunPerDay) {
      const missing = GAME_CONFIG.minUniqueFunPerDay - uniqueDone;
      this.player.happy = Math.max(0, this.player.happy - missing * 10);
      this.showToast(`⚠️ Fim do Dia ${this.player.day}: ${uniqueDone}/3 diversões (-${missing * 10}% Satisfação).`, "warn");
    } else {
      this.player.happy = Math.min(100, this.player.happy + 8);
      this.showToast(`🌟 Meta de 3 diversões cumprida no Dia ${this.player.day}!`, "success");
    }

    if (this.player.invested > 0) {
      const yVal = Math.round(this.player.invested * GAME_CONFIG.dailyInvestmentRate);
      this.player.invested += yVal;
      this.addTransaction("Rendimento Renda Fixa (+1,5%)", yVal);
    }
    if (this.player.money < 0) {
      const pen = Math.round(Math.abs(this.player.money) * GAME_CONFIG.overdraftDailyPenalty);
      this.player.money -= pen;
      this.addTransaction("Juros Cheque Especial (-4%)", -pen);
    }

    if (this.player.day >= GAME_CONFIG.totalDays) {
      this.gameEnded = true;
      this.pushPlayerState(true);
      document.getElementById("endgame-screen").classList.remove("hidden");
      this.renderRankingTable(document.getElementById("final-tbody"));
      return;
    }

    this.player.day += 1;
    this.player.hourFloat = GAME_CONFIG.startHour;
    this.player.dailyFunSet.clear();
    this.player.meals = { breakfast: false, lunch: false, dinner: false };
    this.player.exercise = 0;
    this.showToast(`☀️ Bom dia! Dia ${this.player.day}/3 iniciado.`, "success");
  }

  renderMinimap() {
    if (!this.minimapCtx) return;
    const ctx = this.minimapCtx;
    const W = this.minimapCanvas.width;
    const H = this.minimapCanvas.height;

    ctx.clearRect(0, 0, W, H);

    // Faixas do mapa: Mar (baixo), Areia (meio), Avenida/Cidade (topo)
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, 0, W, 24);
    ctx.fillStyle = "#fde68a";
    ctx.fillRect(0, 24, W, 24);
    ctx.fillStyle = "#0284c7";
    ctx.fillRect(0, 48, W, 30);

    // Converte mundo (X: -85..+85, Z: +25..-32) para canvas
    const toMX = x => ((x + 85) / 170) * W;
    const toMZ = z => ((25 - z) / 57) * H;

    // Pontos dos locais principais
    LOCATIONS.forEach(loc => {
      ctx.fillStyle = loc.zone === "Barra Norte" ? "#f97316" : loc.zone === "Barra Sul" ? "#2dd4bf" : "#94a3b8";
      ctx.fillRect(toMX(loc.x) - 2, toMZ(loc.z) - 2, 4, 4);
    });

    // Pontos dos colegas online
    Object.entries(this.remotePlayersData).forEach(([uid, data]) => {
      if (uid === this.player.uid) return;
      ctx.beginPath();
      ctx.arc(toMX(data.x || 0), toMZ(data.z || 4.5), 3.5, 0, Math.PI * 2);
      ctx.fillStyle = data.color || "#38bdf8";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    // Ponto do jogador local (branco pulsante)
    ctx.beginPath();
    ctx.arc(toMX(this.player.x), toMZ(this.player.z), 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "#facc15";
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  calculateScore() {
    const netWorth = this.player.money + this.player.invested;
    return Math.max(0, Math.round(netWorth / 10)) +
      Math.round(this.player.health * 3) +
      Math.round(this.player.happy * 3) +
      this.player.totalUniqueFuns * 40;
  }

  formatClock(hFloat) {
    const h = Math.floor(hFloat);
    const m = Math.floor((hFloat - h) * 60);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  updateHUD() {
    document.getElementById("hud-day").textContent = `DIA ${this.player.day}/${GAME_CONFIG.totalDays}`;
    document.getElementById("hud-clock").textContent = this.formatClock(this.player.hourFloat);

    const zone = this.player.x < -45 ? "🏔️ Barra Norte" : this.player.x > 45 ? "🚡 Barra Sul" : "🏙️ Centro";
    document.getElementById("hud-zone").textContent = zone;

    document.getElementById("hud-money").textContent = `R$ ${Math.round(this.player.money).toLocaleString("pt-BR")}`;
    document.getElementById("hud-invested").textContent = `Inv: R$ ${Math.round(this.player.invested).toLocaleString("pt-BR")}`;

    document.getElementById("hud-health").textContent = `${Math.round(this.player.health)}%`;
    document.getElementById("bar-health").style.width = `${Math.round(this.player.health)}%`;

    document.getElementById("hud-happy").textContent = `${Math.round(this.player.happy)}%`;
    document.getElementById("bar-happy").style.width = `${Math.round(this.player.happy)}%`;

    const funCount = this.player.dailyFunSet.size;
    document.getElementById("hud-fun-count").textContent = `${funCount}/3 Hoje`;
    document.getElementById("drawer-fun-count").textContent = `${funCount}/3`;

    const funTagsEl = document.getElementById("daily-fun-tags");
    funTagsEl.innerHTML = funCount === 0
      ? `<span class="muted-chip">Explore 3 atrações diferentes</span>`
      : Array.from(this.player.dailyFunSet).map(f => `<span class="fun-pill-tag">✅ ${f.toUpperCase()}</span>`).join("");

    document.getElementById("rt-breakfast").classList.toggle("done", this.player.meals.breakfast);
    document.getElementById("rt-lunch").classList.toggle("done", this.player.meals.lunch);
    document.getElementById("rt-dinner").classList.toggle("done", this.player.meals.dinner);
    document.getElementById("rt-exercise").classList.toggle("done", this.player.exercise >= 30);
    document.getElementById("rt-energy").classList.toggle("done", this.player.energy >= 50);
    document.getElementById("rt-sun").classList.toggle("done", this.player.sunscreenMin > 0);

    let doneGoals = 0;
    if (this.player.meals.breakfast) doneGoals++;
    if (this.player.meals.lunch) doneGoals++;
    if (this.player.meals.dinner) doneGoals++;
    if (this.player.exercise >= 30) doneGoals++;
    if (this.player.energy >= 50) doneGoals++;
    if (funCount >= 3) doneGoals++;
    document.getElementById("hud-routine-badge").textContent = `${doneGoals}/6`;
  }

  openStatementModal() {
    document.getElementById("modal-title").textContent = "📊 Extrato Financeiro";
    const rows = this.player.transactions
      .map(t => `<div class="option-card"><div class="option-info"><h4>Dia ${t.day} • ${t.time} — ${t.desc}</h4></div><strong style="color:${t.amount >= 0 ? "#22c55e" : "#ef4444"}">${t.amount >= 0 ? "+" : ""}R$ ${t.amount}</strong></div>`)
      .join("");
    document.getElementById("modal-body").innerHTML = `
      <p style="margin-bottom:10px;font-size:0.84rem;">💰 Saldo: <strong>R$ ${Math.round(this.player.money)}</strong> | 📈 Investido: <strong>R$ ${Math.round(this.player.invested)}</strong></p>
      ${rows || "<p>Nenhuma movimentação ainda.</p>"}
    `;
    document.getElementById("game-modal").classList.remove("hidden");
  }

  openLiveRankingModal() {
    document.getElementById("modal-title").textContent = `🏆 Ranking ao Vivo — Sala ${this.player.room}`;
    document.getElementById("modal-body").innerHTML = `<table><thead><tr><th>#</th><th>Aluno</th><th>Saldo</th><th>Diversões</th><th>Pontos</th></tr></thead><tbody id="live-rank-tbody"></tbody></table>`;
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

    tbody.innerHTML = list.map((p, idx) => compact
      ? `<tr><td>${idx + 1}º</td><td>${p.name}</td><td>R$ ${p.money || 0}</td><td>${p.totalUniqueFuns || 0}</td><td><strong>${p.score || 0}</strong></td></tr>`
      : `<tr><td>${idx + 1}º</td><td>${p.name}</td><td>R$ ${p.money || 0}</td><td>R$ ${p.invested || 0}</td><td>${p.health || 0}%</td><td>${p.happy || 0}%</td><td>${p.totalUniqueFuns || 0}</td><td><strong>${p.score || 0}</strong></td></tr>`
    ).join("");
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

  spawnFloatingText(text, color = "#facc15") {
    const container = document.getElementById("floating-feedback");
    const el = document.createElement("div");
    el.className = "float-num";
    el.style.color = color;
    el.textContent = text;
    container.appendChild(el);
    setTimeout(() => el.remove(), 1500);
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
      this.renderMinimap();
      this.pushPlayerState(false);

      this.world.animateScene(dt, this.elapsedSec, this.player);
      this.world.scene.render();
    });
  }
}

window.addEventListener("DOMContentLoaded", () => {
  window.gameInstance = new LifeSimGame();
});
