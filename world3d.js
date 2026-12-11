// ============================================================================
// CENÁRIO 3D DE BALNEÁRIO CAMBORIÚ, ARQUITETURA, SUPERCARROS & MULTIPLAYER 3.0
// ============================================================================
class World3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.engine = new BABYLON.Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
    this.scene = new BABYLON.Scene(this.engine);
    this.scene.collisionsEnabled = true;

    this.glow = new BABYLON.GlowLayer("glow", this.scene, { blurKernelSize: 32 });
    this.glow.intensity = 0.65;

    this.avatars = {};
    this.cameraMode = "follow";
    this.cameraRadius = 15;
    this.cameraAlpha = -Math.PI / 2;
    this.cameraBeta = 1.12;

    // Elementos animados do cenário
    this.ferrisWheelHub = null;
    this.ferrisCabins = [];
    this.ferrisLedMats = [];
    this.pirateBoat = null;
    this.helicopterMesh = null;
    this.helicopterRotor = null;
    this.cableCarCabin = null;
    this.cableCarStart = new BABYLON.Vector3(54, 6.2, 5.5);
    this.cableCarEnd = new BABYLON.Vector3(82, 24.5, -14);
    this.soccerBall = null;
    this.soccerNPCs = [];
    this.fishingFish = null;
    this.sunLight = null;
    this.hemiLight = null;

    this.setupEnvironment();
    this.buildCoastlineAndAvenue();
    this.buildAllLocations();
    this.setupCamera();
  }

  setupEnvironment() {
    this.scene.clearColor = new BABYLON.Color4(0.42, 0.78, 0.98, 1);
    this.scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
    this.scene.fogDensity = 0.0022;
    this.scene.fogColor = new BABYLON.Color3(0.74, 0.88, 0.98);

    this.hemiLight = new BABYLON.HemisphericLight("hemi", new BABYLON.Vector3(0, 1, 0), this.scene);
    this.hemiLight.intensity = 0.88;

    this.sunLight = new BABYLON.DirectionalLight("sun", new BABYLON.Vector3(-0.35, -1, -0.45), this.scene);
    this.sunLight.position = new BABYLON.Vector3(45, 90, 45);
    this.sunLight.intensity = 1.1;
  }

  updateLighting(hourFloat) {
    const isNight = hourFloat >= 18.5 || hourFloat < 6;
    if (isNight) {
      this.scene.clearColor = new BABYLON.Color4(0.04, 0.07, 0.16, 1);
      this.scene.fogColor = new BABYLON.Color3(0.05, 0.08, 0.18);
      this.hemiLight.intensity = 0.45;
      this.sunLight.intensity = 0.28;
      this.glow.intensity = 1.05;
    } else if (hourFloat >= 16.5) {
      this.scene.clearColor = new BABYLON.Color4(0.92, 0.52, 0.32, 1);
      this.scene.fogColor = new BABYLON.Color3(0.92, 0.58, 0.4);
      this.hemiLight.intensity = 0.74;
      this.sunLight.intensity = 0.85;
      this.glow.intensity = 0.85;
    } else {
      this.scene.clearColor = new BABYLON.Color4(0.42, 0.78, 0.98, 1);
      this.scene.fogColor = new BABYLON.Color3(0.74, 0.88, 0.98);
      this.hemiLight.intensity = 0.88;
      this.sunLight.intensity = 1.1;
      this.glow.intensity = 0.55;
    }
  }

  makeMat(name, hex, emissiveHex = null, alpha = 1, metallic = false) {
    const mat = new BABYLON.StandardMaterial(name, this.scene);
    mat.diffuseColor = BABYLON.Color3.FromHexString(hex);
    if (emissiveHex) mat.emissiveColor = BABYLON.Color3.FromHexString(emissiveHex);
    if (metallic) {
      mat.specularColor = new BABYLON.Color3(0.95, 0.95, 0.95);
      mat.specularPower = 96;
    }
    mat.alpha = alpha;
    return mat;
  }

  // Textura procedural de fachada com janelas iluminadas e sacadas
  createBuildingFacadeMat(id, baseHex, floors = 8) {
    const tex = new BABYLON.DynamicTexture("facade_" + id, { width: 256, height: 512 }, this.scene, true);
    const ctx = tex.getContext();
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 512);

    const rows = Math.max(3, floors);
    const rowH = Math.floor(470 / rows);
    for (let r = 0; r < rows; r++) {
      const y = 14 + r * rowH;
      // Laje da sacada
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(8, y + rowH - 8, 240, 5);

      // 4 janelas por andar
      for (let c = 0; c < 4; c++) {
        const x = 18 + c * 58;
        const lit = (r + c) % 3 === 0;
        ctx.fillStyle = lit ? "#fef08a" : "#0f172a";
        ctx.fillRect(x, y + 6, 42, rowH - 18);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y + 6, 42, rowH - 18);
      }
    }
    tex.update();

    const mat = new BABYLON.StandardMaterial("matFacade_" + id, this.scene);
    mat.diffuseTexture = tex;
    return mat;
  }

  // Textura procedural de telhado de telha cerâmica para os quiosques
  createTiledRoofMat(id, tileHex = "#b45309") {
    const tex = new BABYLON.DynamicTexture("roofTex_" + id, { width: 256, height: 256 }, this.scene, true);
    const ctx = tex.getContext();
    ctx.fillStyle = tileHex;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = "rgba(0,0,0,0.32)";
    ctx.lineWidth = 3;
    for (let y = 0; y < 256; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
      for (let x = (y % 48 === 0 ? 0 : 12); x < 256; x += 24) {
        ctx.beginPath();
        ctx.arc(x + 12, y + 12, 11, 0, Math.PI, false);
        ctx.stroke();
      }
    }
    tex.update();

    const mat = new BABYLON.StandardMaterial("matRoof_" + id, this.scene);
    mat.diffuseTexture = tex;
    return mat;
  }

  createSignBoard(text, x, y, z, width = 6.2, height = 1.2, bgHex = "#0f172a", textHex = "#ffffff") {
    const plane = BABYLON.MeshBuilder.CreatePlane("sign_" + text + "_" + x, { width, height }, this.scene);
    plane.position = new BABYLON.Vector3(x, y, z);

    const tex = new BABYLON.DynamicTexture("tex_" + text + "_" + x, { width: 512, height: 110 }, this.scene, true);
    const ctx = tex.getContext();
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 110);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 7;
    ctx.strokeRect(4, 4, 504, 102);

    ctx.fillStyle = textHex;
    ctx.font = "bold 30px Segoe UI, Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 56);
    tex.update();

    const mat = new BABYLON.StandardMaterial("matSign_" + text + "_" + x, this.scene);
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    mat.backFaceCulling = false;
    plane.material = mat;
    return plane;
  }

  buildCoastlineAndAvenue() {
    // 1. Mar (Z: -64 até -17)
    const ocean = BABYLON.MeshBuilder.CreateGround("ocean", { width: 210, height: 48 }, this.scene);
    ocean.position = new BABYLON.Vector3(0, -0.15, -41);
    ocean.material = this.makeMat("oceanMat", "#0284c7", "#0369a1", 0.92);

    // 2. Faixa de Areia (Z: -17 até +2.5)
    const sand = BABYLON.MeshBuilder.CreateGround("sand", { width: 210, height: 20 }, this.scene);
    sand.position = new BABYLON.Vector3(0, 0, -7.2);
    sand.material = this.makeMat("sandMat", "#fde68a");
    sand.checkCollisions = true;

    // 3. Calçadão de Pedra Portuguesa (Z: 2.5 até 6.5)
    const boardwalk = BABYLON.MeshBuilder.CreateGround("boardwalk", { width: 210, height: 4.2 }, this.scene);
    boardwalk.position = new BABYLON.Vector3(0, 0.04, 4.5);
    boardwalk.material = this.makeMat("bwMat", "#e2e8f0");
    boardwalk.checkCollisions = true;

    // 4. Ciclovia Vermelha (Z: 6.5 até 8.3)
    const bikeLane = BABYLON.MeshBuilder.CreateGround("bikeLane", { width: 210, height: 1.8 }, this.scene);
    bikeLane.position = new BABYLON.Vector3(0, 0.05, 7.4);
    bikeLane.material = this.makeMat("bikeMat", "#dc2626");
    bikeLane.checkCollisions = true;

    // 5. Avenida Atlântica Asfaltada (Z: 8.3 até 13.8 — pista 100% livre para supercarros!)
    const avenue = BABYLON.MeshBuilder.CreateGround("avenue", { width: 210, height: 5.5 }, this.scene);
    avenue.position = new BABYLON.Vector3(0, 0.03, 11.0);
    avenue.material = this.makeMat("aveMat", "#1e293b");
    avenue.checkCollisions = true;

    for (let x = -84; x <= 84; x += 6) {
      const dash = BABYLON.MeshBuilder.CreateBox("dash_" + x, { width: 2.8, height: 0.03, depth: 0.18 }, this.scene);
      dash.position = new BABYLON.Vector3(x, 0.05, 11.0);
      dash.material = this.makeMat("dashMat", "#facc15", "#ca8a04");
    }

    // Radar 50 km/h no Centro da Avenida Atlântica
    const radarPole = BABYLON.MeshBuilder.CreateCylinder("radarPole", { height: 3.4, diameter: 0.22 }, this.scene);
    radarPole.position = new BABYLON.Vector3(14, 1.7, 8.2);
    radarPole.material = this.makeMat("rPoleMat", "#475569");
    radarPole.checkCollisions = true;
    this.createSignBoard("📸 RADAR 50 KM/H", 14, 3.6, 8.2, 3.8, 0.95, "#7f1d1d", "#fef08a");

    // 6. Calçada e Quadra dos Prédios (Z: 13.8 até 34)
    const cityBlock = BABYLON.MeshBuilder.CreateGround("cityBlock", { width: 210, height: 22 }, this.scene);
    cityBlock.position = new BABYLON.Vector3(0, 0.02, 24.5);
    cityBlock.material = this.makeMat("cityMat", "#64748b");
    cityBlock.checkCollisions = true;

    // Coqueiros com colisão no tronco
    for (let x = -60; x <= 44; x += 15) {
      if (Math.abs(x - (-28)) < 6) continue;
      this.createPalmTree(x, 2.7);
    }

    // Boias de segurança no mar
    for (let x = -45; x <= 38; x += 13) {
      const buoy = BABYLON.MeshBuilder.CreateSphere("buoy_" + x, { diameter: 0.85 }, this.scene);
      buoy.position = new BABYLON.Vector3(x, 0.1, -22);
      buoy.material = this.makeMat("buoyMat", "#f97316", "#ea580c");
    }
  }

  createPalmTree(x, z) {
    const trunk = BABYLON.MeshBuilder.CreateCylinder("trunk_" + x, { height: 5.5, diameterTop: 0.3, diameterBottom: 0.52 }, this.scene);
    trunk.position = new BABYLON.Vector3(x, 2.75, z);
    trunk.material = this.makeMat("trunkMat", "#78350f");
    trunk.checkCollisions = true;

    for (let i = 0; i < 5; i++) {
      const leaf = BABYLON.MeshBuilder.CreateBox("leaf_" + x + "_" + i, { width: 2.6, height: 0.12, depth: 0.65 }, this.scene);
      leaf.position = new BABYLON.Vector3(x, 5.4, z);
      leaf.rotation.y = (i * Math.PI * 2) / 5;
      leaf.rotation.z = 0.35;
      leaf.material = this.makeMat("leafMat", "#15803d");
    }
  }

  buildAllLocations() {
    LOCATIONS.forEach(loc => {
      switch (loc.type) {
        case "building": this.buildBuilding(loc); break;
        case "showroom": this.buildSupercarShowroom(loc); break;
        case "kiosk_tiled": this.buildTiledKiosk(loc); break;
        case "ferris": this.buildFerrisWheel(loc); break;
        case "morro_norte": this.buildMorroDoCareca(loc); break;
        case "unipraias": this.buildUnipraias(loc); break;
        case "helipad": this.buildHelipad(loc); break;
        case "pier": this.buildFishingPier(loc); break;
        case "soccer_field": this.buildSoccerField(loc); break;
        case "reading_park": this.buildReadingPark(loc); break;
        case "yoga_deck": this.buildYogaDeck(loc); break;
        case "totem": this.buildTotem(loc); break;
      }
    });

    this.buildPirateBoat();
  }

  // PRÉDIOS COM JANELAS ILUMINADAS, SACADAS, PORTAS DUPLAS E COLISÃO SÓLIDA
  buildBuilding(loc) {
    const floors = Math.max(3, Math.floor(loc.height / 3.2));
    const box = BABYLON.MeshBuilder.CreateBox(loc.id, {
      width: loc.width,
      height: loc.height,
      depth: loc.depth
    }, this.scene);
    box.position = new BABYLON.Vector3(loc.x, loc.height / 2, loc.z);
    box.material = this.createBuildingFacadeMat(loc.id, loc.color, floors);
    box.checkCollisions = true;

    const frontZ = loc.z - loc.depth / 2;

    // Porta dupla de vidro iluminada na fachada frontal
    const doorFrame = BABYLON.MeshBuilder.CreateBox("door_" + loc.id, { width: 2.4, height: 2.6, depth: 0.25 }, this.scene);
    doorFrame.position = new BABYLON.Vector3(loc.x, 1.3, frontZ - 0.05);
    doorFrame.material = this.makeMat("doorMat_" + loc.id, "#38bdf8", "#0284c7", 0.85);

    // Marquise arquitetônica no térreo
    const marquee = BABYLON.MeshBuilder.CreateBox("mq_" + loc.id, { width: loc.width + 0.6, height: 0.35, depth: 1.5 }, this.scene);
    marquee.position = new BABYLON.Vector3(loc.x, 3.0, frontZ - 0.65);
    marquee.material = this.makeMat("mqMat_" + loc.id, loc.accent, loc.accent);

    // Letreiro luminoso no térreo (y = 3.9m)
    this.createSignBoard(loc.label, loc.x, 3.9, frontZ - 0.7, Math.min(loc.width, 8.6), 1.2);

    // Luz vermelha de sinalização aérea nos arranha-céus
    if (loc.height >= 20) {
      const beacon = BABYLON.MeshBuilder.CreateSphere("beacon_" + loc.id, { diameter: 0.7 }, this.scene);
      beacon.position = new BABYLON.Vector3(loc.x, loc.height + 0.5, loc.z);
      beacon.material = this.makeMat("beaconMat_" + loc.id, "#ef4444", "#dc2626");
    }

    // Piscina do Grand Hotel Atlântico
    if (loc.hasPool) {
      const deck = BABYLON.MeshBuilder.CreateBox("poolDeck", { width: 6.5, height: 0.28, depth: 5.5 }, this.scene);
      deck.position = new BABYLON.Vector3(loc.x - 9.2, 0.14, loc.z);
      deck.material = this.makeMat("deckMat", "#f8fafc");
      deck.checkCollisions = true;

      const water = BABYLON.MeshBuilder.CreateBox("poolWater", { width: 5.2, height: 0.32, depth: 4.2 }, this.scene);
      water.position = new BABYLON.Vector3(loc.x - 9.2, 0.18, loc.z);
      water.material = this.makeMat("pWaterMat", "#06b6d4", "#0891b2");
    }
  }

  // QUIOSQUES COM TELHADO INCLINADO DE TELHA CERÂMICA, PORTA E BALCÃO
  buildTiledKiosk(loc) {
    const walls = BABYLON.MeshBuilder.CreateBox(loc.id, {
      width: loc.width,
      height: loc.height,
      depth: loc.depth
    }, this.scene);
    walls.position = new BABYLON.Vector3(loc.x, loc.height / 2, loc.z);
    walls.material = this.makeMat("kWall_" + loc.id, loc.color);
    walls.checkCollisions = true;

    const frontZ = loc.z - loc.depth / 2;

    // Porta e balcão frontal de atendimento
    const door = BABYLON.MeshBuilder.CreateBox("kDoor_" + loc.id, { width: 1.1, height: 2.1, depth: 0.18 }, this.scene);
    door.position = new BABYLON.Vector3(loc.x - loc.width * 0.26, 1.05, frontZ - 0.04);
    door.material = this.makeMat("kDoorMat_" + loc.id, "#78350f");

    const counter = BABYLON.MeshBuilder.CreateBox("kCounter_" + loc.id, { width: loc.width * 0.52, height: 1.05, depth: 0.45 }, this.scene);
    counter.position = new BABYLON.Vector3(loc.x + loc.width * 0.18, 0.55, frontZ - 0.15);
    counter.material = this.makeMat("kCntMat_" + loc.id, loc.accent);
    counter.checkCollisions = true;

    // Telhado piramidal / 4 águas texturizado com telhas cerâmicas
    const roof = BABYLON.MeshBuilder.CreateCylinder("kRoof_" + loc.id, {
      diameterTop: 0.4,
      diameterBottom: Math.max(loc.width, loc.depth) * 1.48,
      height: 1.45,
      tessellation: 4
    }, this.scene);
    roof.rotation.y = Math.PI / 4;
    roof.position = new BABYLON.Vector3(loc.x, loc.height + 0.65, loc.z);
    roof.material = this.createTiledRoofMat(loc.id, "#b45309");

    this.createSignBoard(loc.label, loc.x, loc.height + 1.85, loc.z, 5.2, 1.05);
  }

  // LOCADORA SUPERCARROS BC + ESCULTURA DOS SUPERCARROS
  buildSupercarShowroom(loc) {
    const base = BABYLON.MeshBuilder.CreateBox(loc.id, {
      width: loc.width,
      height: loc.height,
      depth: loc.depth
    }, this.scene);
    base.position = new BABYLON.Vector3(loc.x, loc.height / 2, loc.z);
    base.material = this.createBuildingFacadeMat(loc.id, "#0f172a", 2);
    base.checkCollisions = true;

    const frontZ = loc.z - loc.depth / 2;
    this.createSignBoard(loc.label, loc.x, 4.2, frontZ - 0.3, 9.2, 1.35, "#7f1d1d", "#facc15");

    // 3 Supercarros de vitrine (Lamborghini, Ferrari e Porsche)
    const vitrine = [
      { id: "lamborghini", x: loc.x - 4.0 },
      { id: "ferrari", x: loc.x },
      { id: "porsche", x: loc.x + 4.0 }
    ];
    vitrine.forEach((v, i) => {
      const car = this.createSupercarMesh("showCar_" + i, v.id);
      car.position = new BABYLON.Vector3(v.x, 0.05, frontZ - 1.1);
      car.rotation.y = Math.PI / 5;
    });
  }

  // ESCULTURA AERODINÂMICA DE SUPERCARRO (CUNHA, AEROFÓLIO, LEDS E NEON)
  createSupercarMesh(name, modelId) {
    const spec = SUPERCAR_FLEET.find(c => c.id === modelId) || SUPERCAR_FLEET[0];
    const root = new BABYLON.TransformNode(name, this.scene);

    const bodyMat = this.makeMat(name + "_bodyMat", spec.color, null, 1, true);
    const carbonMat = this.makeMat(name + "_carbon", "#111827", null, 1, true);
    const stripeMat = this.makeMat(name + "_stripe", spec.stripe);
    const glassMat = this.makeMat(name + "_glass", "#020617", "#1e293b", 0.72, true);

    // Chassi inferior largo e baixo
    const lowerBody = BABYLON.MeshBuilder.CreateBox(name + "_low", { width: 2.05, height: 0.42, depth: 4.3 }, this.scene);
    lowerBody.position.y = 0.42;
    lowerBody.material = bodyMat;
    lowerBody.parent = root;

    // Capô dianteiro em cunha inclinada (aerodinâmico)
    const nose = BABYLON.MeshBuilder.CreateBox(name + "_nose", { width: 1.95, height: 0.28, depth: 1.55 }, this.scene);
    nose.position = new BABYLON.Vector3(0, 0.52, 1.35);
    nose.rotation.x = 0.14;
    nose.material = bodyMat;
    nose.parent = root;

    // Faixa esportiva central
    const stripe = BABYLON.MeshBuilder.CreateBox(name + "_str", { width: 0.36, height: 0.44, depth: 4.32 }, this.scene);
    stripe.position.y = 0.43;
    stripe.material = stripeMat;
    stripe.parent = root;

    // Para-brisa inclinado e cabine conversível
    const windshield = BABYLON.MeshBuilder.CreateBox(name + "_ws", { width: 1.68, height: 0.46, depth: 0.9 }, this.scene);
    windshield.position = new BABYLON.Vector3(0, 0.84, 0.35);
    windshield.rotation.x = -0.55;
    windshield.material = glassMat;
    windshield.parent = root;

    // Entradas de ar laterais esportivas
    [-1.04, 1.04].forEach((sx, i) => {
      const intake = BABYLON.MeshBuilder.CreateBox(name + "_int_" + i, { width: 0.14, height: 0.34, depth: 1.3 }, this.scene);
      intake.position = new BABYLON.Vector3(sx, 0.48, -0.35);
      intake.material = carbonMat;
      intake.parent = root;
    });

    // Aerofólio traseiro elevado (Lamborghini / Ferrari / Porsche)
    if (modelId !== "fusca") {
      const wing = BABYLON.MeshBuilder.CreateBox(name + "_wing", { width: 2.0, height: 0.08, depth: 0.42 }, this.scene);
      wing.position = new BABYLON.Vector3(0, 0.96, -1.95);
      wing.material = carbonMat;
      wing.parent = root;

      [-0.65, 0.65].forEach((wx, i) => {
        const strut = BABYLON.MeshBuilder.CreateBox(name + "_wst_" + i, { width: 0.08, height: 0.34, depth: 0.25 }, this.scene);
        strut.position = new BABYLON.Vector3(wx, 0.78, -1.95);
        strut.material = carbonMat;
        strut.parent = root;
      });
    }

    // Faróis LED dianteiros e lanterna traseira brilhante
    [-0.7, 0.7].forEach((lx, i) => {
      const hl = BABYLON.MeshBuilder.CreateBox(name + "_hl_" + i, { width: 0.42, height: 0.12, depth: 0.12 }, this.scene);
      hl.position = new BABYLON.Vector3(lx, 0.48, 2.14);
      hl.material = this.makeMat(name + "_hlMat_" + i, "#ffffff", "#e0f2fe");
      hl.parent = root;
    });

    const tailLed = BABYLON.MeshBuilder.CreateBox(name + "_tl", { width: 1.85, height: 0.12, depth: 0.1 }, this.scene);
    tailLed.position = new BABYLON.Vector3(0, 0.56, -2.15);
    tailLed.material = this.makeMat(name + "_tlMat", "#ef4444", "#dc2626");
    tailLed.parent = root;

    // Luz Neon Underglow sob o chassi
    const underglow = BABYLON.MeshBuilder.CreateBox(name + "_neon", { width: 1.7, height: 0.05, depth: 3.6 }, this.scene);
    underglow.position.y = 0.16;
    underglow.material = this.makeMat(name + "_neonMat", spec.neon, spec.neon, 0.85);
    underglow.parent = root;

    // 4 Rodas Esportivas com Aro Metálico
    const wheels = [];
    const offsets = [
      [-1.02, 0.34, 1.32],
      [1.02, 0.34, 1.32],
      [-1.02, 0.34, -1.32],
      [1.02, 0.34, -1.32]
    ];
    offsets.forEach((pos, i) => {
      const tire = BABYLON.MeshBuilder.CreateCylinder(name + "_w_" + i, { diameter: 0.68, height: 0.3 }, this.scene);
      tire.rotation.z = Math.PI / 2;
      tire.position = new BABYLON.Vector3(pos[0], pos[1], pos[2]);
      tire.material = carbonMat;
      tire.parent = root;

      const rim = BABYLON.MeshBuilder.CreateCylinder(name + "_rim_" + i, { diameter: 0.44, height: 0.32 }, this.scene);
      rim.rotation.z = Math.PI / 2;
      rim.position = new BABYLON.Vector3(pos[0], pos[1], pos[2]);
      rim.material = this.makeMat(name + "_rimMat_" + i, "#e2e8f0", "#94a3b8", 1, true);
      rim.parent = root;

      wheels.push(tire);
    });

    root.wheels = wheels;
    return root;
  }

  // BIG WHEEL RODA GIGANTE COM TRELIÇAS, GÔNDOLAS DE VIDRO E SHOW DE LEDS
  buildFerrisWheel(loc) {
    // 4 Pernas trianguladas em "A" com colisão na base
    [-1.8, 1.8].forEach((dz, idx) => {
      const leg1 = BABYLON.MeshBuilder.CreateBox("fwLeg1_" + idx, { width: 0.65, height: 18, depth: 0.65 }, this.scene);
      leg1.position = new BABYLON.Vector3(loc.x - 4.0, 8.2, loc.z + dz);
      leg1.rotation.z = -0.34;
      leg1.material = this.makeMat("fwLegMat_" + idx, "#334155", null, 1, true);
      leg1.checkCollisions = true;

      const leg2 = BABYLON.MeshBuilder.CreateBox("fwLeg2_" + idx, { width: 0.65, height: 18, depth: 0.65 }, this.scene);
      leg2.position = new BABYLON.Vector3(loc.x + 4.0, 8.2, loc.z + dz);
      leg2.rotation.z = 0.34;
      leg2.material = this.makeMat("fwLegMat2_" + idx, "#334155", null, 1, true);
      leg2.checkCollisions = true;
    });

    // Plataforma de embarque térrea
    const platform = BABYLON.MeshBuilder.CreateBox("fwPlat", { width: 6.5, height: 0.4, depth: 4.5 }, this.scene);
    platform.position = new BABYLON.Vector3(loc.x, 0.2, loc.z);
    platform.material = this.makeMat("fwPlatMat", "#1e293b");
    platform.checkCollisions = true;

    this.ferrisWheelHub = new BABYLON.TransformNode("ferrisHub", this.scene);
    this.ferrisWheelHub.position = new BABYLON.Vector3(loc.x, 16.5, loc.z);

    // Aro duplo externo + anel interno treliçado
    [-1.25, 1.25].forEach((dz, i) => {
      const outerRim = BABYLON.MeshBuilder.CreateTorus("fwOuter_" + i, { diameter: 25, thickness: 0.38, tessellation: 48 }, this.scene);
      outerRim.rotation.x = Math.PI / 2;
      outerRim.position.z = dz;
      outerRim.material = this.makeMat("fwOuterMat_" + i, "#f8fafc", "#38bdf8", 1, true);
      outerRim.parent = this.ferrisWheelHub;

      const innerRim = BABYLON.MeshBuilder.CreateTorus("fwInner_" + i, { diameter: 15, thickness: 0.24, tessellation: 36 }, this.scene);
      innerRim.rotation.x = Math.PI / 2;
      innerRim.position.z = dz;
      innerRim.material = this.makeMat("fwInnerMat_" + i, "#818cf8", "#4f46e5");
      innerRim.parent = this.ferrisWheelHub;
    });

    // 12 Raios com LEDs pulsantes + 12 Cabines panorâmicas niveladas
    this.ferrisCabins = [];
    this.ferrisLedMats = [];
    const numCabins = 12;
    const radius = 12.5;

    for (let i = 0; i < numCabins; i++) {
      const angle = (i * Math.PI * 2) / numCabins;
      const spoke = BABYLON.MeshBuilder.CreateBox("spoke_" + i, { width: 0.16, height: radius * 2, depth: 0.16 }, this.scene);
      spoke.rotation.z = angle;
      spoke.material = this.makeMat("spokeMat_" + i, "#e2e8f0");
      spoke.parent = this.ferrisWheelHub;

      // LED colorido na ponta de cada raio
      const ledMat = this.makeMat("fwLedMat_" + i, "#38bdf8", "#38bdf8");
      this.ferrisLedMats.push(ledMat);
      const led = BABYLON.MeshBuilder.CreateSphere("fwLed_" + i, { diameter: 0.55 }, this.scene);
      led.position = new BABYLON.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, -1.35);
      led.material = ledMat;
      led.parent = this.ferrisWheelHub;

      // Cabine panorâmica nivelada por gravidade
      const cabNode = new BABYLON.TransformNode("cabNode_" + i, this.scene);
      cabNode.position = new BABYLON.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
      cabNode.parent = this.ferrisWheelHub;

      const pod = BABYLON.MeshBuilder.CreateSphere("cabPod_" + i, { diameterX: 2.1, diameterY: 2.0, diameterZ: 2.1 }, this.scene);
      pod.position.y = -1.0;
      pod.material = this.makeMat("cabPodMat_" + i, i === 0 ? "#facc15" : "#38bdf8", i === 0 ? "#ca8a04" : "#0284c7", 0.72);
      pod.parent = cabNode;

      this.ferrisCabins.push(cabNode);
    }

    this.createSignBoard(loc.label, loc.x, 3.8, loc.z - 2.8, 6.6, 1.2);
  }

  // BARRA NORTE: MORRO DO CARECA + PARAGLIDER
  buildMorroDoCareca(loc) {
    // Morro verde escalonado no extremo esquerdo
    const hill = BABYLON.MeshBuilder.CreateCylinder("morroCareca", {
      diameterTop: 8,
      diameterBottom: 32,
      height: 18,
      tessellation: 24
    }, this.scene);
    hill.position = new BABYLON.Vector3(loc.x, 9, loc.z);
    hill.material = this.makeMat("morroMat", "#15803d");
    hill.checkCollisions = true;

    // Rampa de acesso frontal até o mirante
    const ramp = BABYLON.MeshBuilder.CreateBox("morroRamp", { width: 4.5, height: 0.5, depth: 24 }, this.scene);
    ramp.position = new BABYLON.Vector3(loc.x + 11, 8.8, loc.z + 2);
    ramp.rotation.z = 0.65;
    ramp.material = this.makeMat("rampMat", "#a16207");
    ramp.checkCollisions = true;

    // Vela de Paraglider colorida pronta no topo do Morro do Careca
    const wing = BABYLON.MeshBuilder.CreateSphere("paraWing", { diameterX: 5.5, diameterY: 1.2, diameterZ: 2.4 }, this.scene);
    wing.position = new BABYLON.Vector3(loc.x, 19.2, loc.z);
    wing.material = this.makeMat("paraMat", "#f97316", "#ea580c");

    this.createSignBoard(loc.label, loc.x + 12, 3.6, loc.z + 6, 6.8, 1.2, "#14532d", "#fed7aa");
  }

  // BARRA SUL: PARQUE UNIPRAIAS (ESTAÇÃO + CABOS + BONDINHO ATÉ O MORRO DA AGUADA)
  buildUnipraias(loc) {
    const station = BABYLON.MeshBuilder.CreateBox(loc.id, { width: loc.width, height: loc.height, depth: loc.depth }, this.scene);
    station.position = new BABYLON.Vector3(loc.x, loc.height / 2, loc.z);
    station.material = this.createBuildingFacadeMat(loc.id, "#0f766e", 2);
    station.checkCollisions = true;

    const roof = BABYLON.MeshBuilder.CreateCylinder("uniRoof", { diameterTop: 0.5, diameterBottom: 11, height: 1.8, tessellation: 4 }, this.scene);
    roof.rotation.y = Math.PI / 4;
    roof.position = new BABYLON.Vector3(loc.x, loc.height + 0.85, loc.z);
    roof.material = this.createTiledRoofMat("uniRoof", "#0d9488");

    // Morro da Aguada no extremo direito da Barra Sul
    const aguadaHill = BABYLON.MeshBuilder.CreateCylinder("morroAguada", { diameterTop: 9, diameterBottom: 30, height: 24, tessellation: 20 }, this.scene);
    aguadaHill.position = new BABYLON.Vector3(84, 12, -16);
    aguadaHill.material = this.makeMat("aguadaMat", "#166534");
    aguadaHill.checkCollisions = true;

    // Cabos de aço ligando a Estação Barra Sul ao Morro da Aguada
    const cable = BABYLON.MeshBuilder.CreateTube("uniCable", {
      path: [this.cableCarStart, this.cableCarEnd],
      radius: 0.08
    }, this.scene);
    cable.material = this.makeMat("cableMat", "#cbd5e1");

    // Cabine do Bondinho Aéreo
    this.cableCarCabin = BABYLON.MeshBuilder.CreateBox("bondinhoCabin", { width: 2.0, height: 1.7, depth: 1.8 }, this.scene);
    this.cableCarCabin.position = this.cableCarStart.clone();
    this.cableCarCabin.material = this.makeMat("bondMat", "#ef4444", "#dc2626", 0.85);

    this.createSignBoard(loc.label, loc.x, 4.1, loc.z - loc.depth / 2 - 0.5, 6.8, 1.2, "#134e4a", "#5eead4");
  }

  buildHelipad(loc) {
    const pad = BABYLON.MeshBuilder.CreateCylinder("helipadBase", { diameter: 8.8, height: 0.35 }, this.scene);
    pad.position = new BABYLON.Vector3(loc.x, 0.18, loc.z);
    pad.material = this.makeMat("padMat", "#1e293b");
    pad.checkCollisions = true;

    const hMat = this.makeMat("hMat", "#facc15", "#eab308");
    const hL = BABYLON.MeshBuilder.CreateBox("hL", { width: 0.45, height: 0.05, depth: 3.2 }, this.scene);
    hL.position = new BABYLON.Vector3(loc.x - 1.0, 0.38, loc.z);
    hL.material = hMat;

    const hR = BABYLON.MeshBuilder.CreateBox("hR", { width: 0.45, height: 0.05, depth: 3.2 }, this.scene);
    hR.position = new BABYLON.Vector3(loc.x + 1.0, 0.38, loc.z);
    hR.material = hMat;

    const hM = BABYLON.MeshBuilder.CreateBox("hM", { width: 2.0, height: 0.05, depth: 0.45 }, this.scene);
    hM.position = new BABYLON.Vector3(loc.x, 0.38, loc.z);
    hM.material = hMat;

    this.helicopterMesh = new BABYLON.TransformNode("helicopter", this.scene);
    this.helicopterMesh.position = new BABYLON.Vector3(loc.x, 0.4, loc.z);

    const fuse = BABYLON.MeshBuilder.CreateSphere("heliFuse", { diameterX: 2.2, diameterY: 1.7, diameterZ: 3.8 }, this.scene);
    fuse.position.y = 1.2;
    fuse.material = this.makeMat("heliMat", "#0f172a", null, 1, true);
    fuse.parent = this.helicopterMesh;

    const glass = BABYLON.MeshBuilder.CreateSphere("heliGlass", { diameterX: 1.9, diameterY: 1.3, diameterZ: 2.0 }, this.scene);
    glass.position = new BABYLON.Vector3(0, 1.3, 1.1);
    glass.material = this.makeMat("heliGlassMat", "#38bdf8", "#0284c7", 0.75);
    glass.parent = this.helicopterMesh;

    this.helicopterRotor = BABYLON.MeshBuilder.CreateBox("heliRotor", { width: 6.8, height: 0.08, depth: 0.35 }, this.scene);
    this.helicopterRotor.position = new BABYLON.Vector3(0, 2.25, 0);
    this.helicopterRotor.material = this.makeMat("rotorMat", "#e2e8f0");
    this.helicopterRotor.parent = this.helicopterMesh;

    this.createSignBoard(loc.label, loc.x, 3.6, loc.z - 4.4, 6.2, 1.1);
  }

  buildFishingPier(loc) {
    const pier = BABYLON.MeshBuilder.CreateBox("fishingPier", { width: loc.width, height: 1.2, depth: loc.depth }, this.scene);
    pier.position = new BABYLON.Vector3(loc.x, 0.45, loc.z);
    pier.material = this.makeMat("pierMat", "#57534e");
    pier.checkCollisions = true;

    [-1.7, 1.7].forEach((dx, i) => {
      const lamp = BABYLON.MeshBuilder.CreateCylinder("pierLamp_" + i, { height: 2.4, diameter: 0.2 }, this.scene);
      lamp.position = new BABYLON.Vector3(loc.x + dx, 2.1, loc.z - 7.5);
      lamp.material = this.makeMat("lampPostMat", "#1e293b");

      const bulb = BABYLON.MeshBuilder.CreateSphere("pierBulb_" + i, { diameter: 0.45 }, this.scene);
      bulb.position = new BABYLON.Vector3(loc.x + dx, 3.3, loc.z - 7.5);
      bulb.material = this.makeMat("bulbMat", "#fef08a", "#facc15");
    });

    this.fishingFish = BABYLON.MeshBuilder.CreateSphere("silverFish", { diameterX: 0.35, diameterY: 0.45, diameterZ: 0.95 }, this.scene);
    this.fishingFish.position = new BABYLON.Vector3(loc.x, -0.5, loc.z - 10.2);
    this.fishingFish.material = this.makeMat("fishMat", "#38bdf8", "#e0f2fe");

    this.createSignBoard(loc.label, loc.x, 3.2, loc.z + 7.2, 5.6, 1.1);
  }

  buildSoccerField(loc) {
    const lines = [
      { w: 14, d: 0.2, x: loc.x, z: loc.z - 4 },
      { w: 14, d: 0.2, x: loc.x, z: loc.z + 4 },
      { w: 0.2, d: 8, x: loc.x - 7, z: loc.z },
      { w: 0.2, d: 8, x: loc.x + 7, z: loc.z },
      { w: 0.2, d: 8, x: loc.x, z: loc.z }
    ];
    lines.forEach((l, i) => {
      const m = BABYLON.MeshBuilder.CreateBox("sLine_" + i, { width: l.w, height: 0.06, depth: l.d }, this.scene);
      m.position = new BABYLON.Vector3(l.x, 0.04, l.z);
      m.material = this.makeMat("sLineMat", "#ffffff", "#e2e8f0");
    });

    [-7, 7].forEach((gx, idx) => {
      const postL = BABYLON.MeshBuilder.CreateCylinder("gPostL_" + idx, { height: 2.1, diameter: 0.16 }, this.scene);
      postL.position = new BABYLON.Vector3(loc.x + gx, 1.05, loc.z - 1.5);
      postL.material = this.makeMat("gPostMat", "#ffffff");

      const postR = BABYLON.MeshBuilder.CreateCylinder("gPostR_" + idx, { height: 2.1, diameter: 0.16 }, this.scene);
      postR.position = new BABYLON.Vector3(loc.x + gx, 1.05, loc.z + 1.5);
      postR.material = this.makeMat("gPostMat2", "#ffffff");

      const cross = BABYLON.MeshBuilder.CreateCylinder("gCross_" + idx, { height: 3.1, diameter: 0.16 }, this.scene);
      cross.rotation.x = Math.PI / 2;
      cross.position = new BABYLON.Vector3(loc.x + gx, 2.1, loc.z);
      cross.material = this.makeMat("gCrossMat", "#ffffff");
    });

    this.soccerBall = BABYLON.MeshBuilder.CreateSphere("soccerBall", { diameter: 0.48 }, this.scene);
    this.soccerBall.position = new BABYLON.Vector3(loc.x, 0.25, loc.z);
    this.soccerBall.material = this.makeMat("ballMat", "#ffffff", "#94a3b8");

    this.createSignBoard(loc.label, loc.x, 3.1, loc.z + 4.3, 5.4, 1.05);
  }

  buildReadingPark(loc) {
    [-2.5, 0, 2.5].forEach((dx, i) => {
      const trunk = BABYLON.MeshBuilder.CreateCylinder("rTrunk_" + i, { height: 4.2, diameter: 0.45 }, this.scene);
      trunk.position = new BABYLON.Vector3(loc.x + dx, 2.1, loc.z + 1.1);
      trunk.material = this.makeMat("rTrunkMat", "#78350f");
      trunk.checkCollisions = true;

      const canopy = BABYLON.MeshBuilder.CreateSphere("rCanopy_" + i, { diameter: 3.8 }, this.scene);
      canopy.position = new BABYLON.Vector3(loc.x + dx, 4.8, loc.z + 0.8);
      canopy.material = this.makeMat("rCanopyMat", "#16a34a");

      const bench = BABYLON.MeshBuilder.CreateBox("rBench_" + i, { width: 1.8, height: 0.48, depth: 0.7 }, this.scene);
      bench.position = new BABYLON.Vector3(loc.x + dx, 0.28, loc.z - 0.3);
      bench.material = this.makeMat("rBenchMat", "#92400e");
    });

    this.createSignBoard(loc.label, loc.x, 3.3, loc.z - 1.4, 6.4, 1.05, "#14532d", "#bbf7d0");
  }

  buildYogaDeck(loc) {
    const deck = BABYLON.MeshBuilder.CreateBox("yogaDeck", { width: loc.width, height: 0.25, depth: loc.depth }, this.scene);
    deck.position = new BABYLON.Vector3(loc.x, 0.13, loc.z);
    deck.material = this.makeMat("yDeckMat", "#b45309");

    const colors = ["#a855f7", "#14b8a6", "#f43f5e"];
    [-2.2, 0, 2.2].forEach((dx, i) => {
      const mat = BABYLON.MeshBuilder.CreateBox("yMat_" + i, { width: 1.1, height: 0.05, depth: 2.4 }, this.scene);
      mat.position = new BABYLON.Vector3(loc.x + dx, 0.28, loc.z);
      mat.material = this.makeMat("yMatColor_" + i, colors[i]);
    });

    this.createSignBoard(loc.label, loc.x, 3.1, loc.z + 2.9, 5.4, 1.05);
  }

  buildTotem(loc) {
    const post = BABYLON.MeshBuilder.CreateCylinder("post_" + loc.id, { height: 3.4, diameter: 0.35 }, this.scene);
    post.position = new BABYLON.Vector3(loc.x, 1.7, loc.z);
    post.material = this.makeMat("postMat_" + loc.id, loc.color);
    post.checkCollisions = true;

    this.createSignBoard(loc.label, loc.x, 3.3, loc.z, 5.6, 1.1);
  }

  buildPirateBoat() {
    this.pirateBoat = new BABYLON.TransformNode("pirateBoat", this.scene);
    this.pirateBoat.position = new BABYLON.Vector3(48, 0.2, -26);

    const hull = BABYLON.MeshBuilder.CreateBox("boatHull", { width: 10.5, height: 1.9, depth: 3.8 }, this.scene);
    hull.position.y = 0.8;
    hull.material = this.makeMat("hullMat", "#78350f");
    hull.parent = this.pirateBoat;

    const deck = BABYLON.MeshBuilder.CreateBox("boatDeck", { width: 9.6, height: 0.25, depth: 3.4 }, this.scene);
    deck.position.y = 1.8;
    deck.material = this.makeMat("bDeckMat", "#b45309");
    deck.parent = this.pirateBoat;

    const mast = BABYLON.MeshBuilder.CreateCylinder("boatMast", { height: 6.8, diameter: 0.32 }, this.scene);
    mast.position.y = 5.0;
    mast.material = this.makeMat("mastMat", "#451a03");
    mast.parent = this.pirateBoat;

    const sail = BABYLON.MeshBuilder.CreateBox("boatSail", { width: 0.16, height: 3.8, depth: 3.0 }, this.scene);
    sail.position = new BABYLON.Vector3(0.2, 5.6, 0);
    sail.material = this.makeMat("sailMat", "#111827", "#374151");
    sail.parent = this.pirateBoat;
  }

  // ==========================================================================
  // AVATARES 3D COM COLISOR FÍSICO (ELLIPSOID) & SINCRONIZAÇÃO MULTIPLAYER
  // ==========================================================================
  buildCharacterMesh(id, hexColor, isLocal = false) {
    // Malha raiz invisível que carrega o elipsoide de colisão real do Babylon.js!
    const collider = BABYLON.MeshBuilder.CreateBox("col_" + id, { width: 0.85, height: 2.0, depth: 0.85 }, this.scene);
    collider.isVisible = false;
    collider.checkCollisions = isLocal;
    collider.ellipsoid = new BABYLON.Vector3(0.45, 0.98, 0.45);
    collider.ellipsoidOffset = new BABYLON.Vector3(0, 0.98, 0);

    const torso = BABYLON.MeshBuilder.CreateBox(id + "_torso", { width: 0.74, height: 0.92, depth: 0.44 }, this.scene);
    torso.position.y = 1.25;
    torso.material = this.makeMat(id + "_shirt", hexColor);
    torso.parent = collider;

    const head = BABYLON.MeshBuilder.CreateSphere(id + "_head", { diameter: 0.56 }, this.scene);
    head.position.y = 2.02;
    head.material = this.makeMat(id + "_skin", "#fed7aa");
    head.parent = collider;

    const legL = BABYLON.MeshBuilder.CreateBox(id + "_legL", { width: 0.27, height: 0.78, depth: 0.28 }, this.scene);
    legL.position = new BABYLON.Vector3(-0.2, 0.39, 0);
    legL.material = this.makeMat(id + "_shL", "#1e293b");
    legL.parent = collider;

    const legR = BABYLON.MeshBuilder.CreateBox(id + "_legR", { width: 0.27, height: 0.78, depth: 0.28 }, this.scene);
    legR.position = new BABYLON.Vector3(0.2, 0.39, 0);
    legR.material = this.makeMat(id + "_shR", "#1e293b");
    legR.parent = collider;

    const armL = BABYLON.MeshBuilder.CreateBox(id + "_armL", { width: 0.21, height: 0.74, depth: 0.23 }, this.scene);
    armL.position = new BABYLON.Vector3(-0.52, 1.28, 0);
    armL.material = this.makeMat(id + "_arL", "#fed7aa");
    armL.parent = collider;

    const armR = BABYLON.MeshBuilder.CreateBox(id + "_armR", { width: 0.21, height: 0.74, depth: 0.23 }, this.scene);
    armR.position = new BABYLON.Vector3(0.52, 1.28, 0);
    armR.material = this.makeMat(id + "_arR", "#fed7aa");
    armR.parent = collider;

    return { root: collider, torso, head, legL, legR, armL, armR, carNode: null, emotePlane: null };
  }

  ensureAvatar(id, name, hexColor, isLocal = false) {
    if (this.avatars[id]) return this.avatars[id];

    const parts = this.buildCharacterMesh(id, hexColor || "#2563eb", isLocal);
    parts.root.position = new BABYLON.Vector3(0, 0, 4.5);

    const namePlane = BABYLON.MeshBuilder.CreatePlane("tag_" + id, { width: 3.3, height: 0.65 }, this.scene);
    namePlane.position.y = 2.75;
    namePlane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    namePlane.parent = parts.root;

    const tex = new BABYLON.DynamicTexture("tagTex_" + id, { width: 320, height: 64 }, this.scene, true);
    const ctx = tex.getContext();
    ctx.fillStyle = isLocal ? "rgba(37, 99, 235, 0.88)" : "rgba(15, 23, 42, 0.88)";
    ctx.fillRect(0, 0, 320, 64);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 25px Segoe UI, Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(name.slice(0, 18), 160, 33);
    tex.update();

    const mat = new BABYLON.StandardMaterial("tagMat_" + id, this.scene);
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    namePlane.material = mat;

    this.avatars[id] = {
      id,
      name,
      color: hexColor,
      isLocal,
      parts,
      targetPos: new BABYLON.Vector3(0, 0, 4.5),
      targetRotY: 0,
      state: "idle",
      carModel: null
    };
    return this.avatars[id];
  }

  removeAvatar(id) {
    const av = this.avatars[id];
    if (!av) return;
    if (av.parts.carNode) av.parts.carNode.dispose();
    av.parts.root.dispose();
    delete this.avatars[id];
  }

  syncAvatarVehicle(av, state, carModelId, wheelSpin = 0) {
    if (state === "driving_supercar" && carModelId) {
      if (!av.parts.carNode || av.carModel !== carModelId) {
        if (av.parts.carNode) av.parts.carNode.dispose();
        const car = this.createSupercarMesh("activeCar_" + av.id, carModelId);
        car.parent = av.parts.root;
        av.parts.carNode = car;
        av.carModel = carModelId;
      }
      if (av.parts.carNode && av.parts.carNode.wheels) {
        av.parts.carNode.wheels.forEach(w => { w.rotation.x += wheelSpin; });
      }
      av.parts.legL.setEnabled(false);
      av.parts.legR.setEnabled(false);
    } else {
      if (av.parts.carNode) {
        av.parts.carNode.dispose();
        av.parts.carNode = null;
        av.carModel = null;
      }
      av.parts.legL.setEnabled(true);
      av.parts.legR.setEnabled(true);
    }
  }

  showAvatarEmote(id, text = "👋 Oi!") {
    const av = this.avatars[id];
    if (!av) return;
    if (av.parts.emotePlane) av.parts.emotePlane.dispose();

    const plane = BABYLON.MeshBuilder.CreatePlane("emote_" + id, { width: 3.1, height: 0.72 }, this.scene);
    plane.position.y = 3.5;
    plane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    plane.parent = av.parts.root;

    const tex = new BABYLON.DynamicTexture("emTex_" + id + "_" + Date.now(), { width: 310, height: 72 }, this.scene, true);
    const ctx = tex.getContext();
    ctx.fillStyle = "#facc15";
    ctx.fillRect(0, 0, 310, 72);
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 26px Segoe UI, Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 155, 37);
    tex.update();

    const mat = new BABYLON.StandardMaterial("emMat_" + id, this.scene);
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    plane.material = mat;
    av.parts.emotePlane = plane;

    setTimeout(() => {
      if (av.parts.emotePlane === plane) {
        plane.dispose();
        av.parts.emotePlane = null;
      }
    }, 3200);
  }

  setupCamera() {
    this.camera = new BABYLON.ArcRotateCamera("cam", this.cameraAlpha, this.cameraBeta, this.cameraRadius, new BABYLON.Vector3(0, 1.5, 4.5), this.scene);
    this.camera.attachControl(this.canvas, true);
    this.camera.lowerRadiusLimit = 5;
    this.camera.upperRadiusLimit = 58;
    this.camera.upperBetaLimit = Math.PI / 2 - 0.05;
  }

  toggleCameraMode() {
    const modes = ["follow", "panoramic", "first_person"];
    const next = modes[(modes.indexOf(this.cameraMode) + 1) % modes.length];
    this.cameraMode = next;
    return next;
  }

  animateScene(dt, timeSec, localPlayer) {
    // 1. Roda Gigante girando + Show de LEDs colorido + Cabines niveladas
    if (this.ferrisWheelHub) {
      this.ferrisWheelHub.rotation.z += dt * 0.28;
      this.ferrisCabins.forEach(cab => {
        cab.rotation.z = -this.ferrisWheelHub.rotation.z;
      });
      const palette = ["#38bdf8", "#f43f5e", "#facc15", "#22c55e", "#a855f7"];
      this.ferrisLedMats.forEach((mat, idx) => {
        const cHex = palette[(idx + Math.floor(timeSec * 3)) % palette.length];
        mat.diffuseColor = BABYLON.Color3.FromHexString(cHex);
        mat.emissiveColor = BABYLON.Color3.FromHexString(cHex);
      });
    }

    // 2. Barco Pirata navegando da Barra Sul até a Barra Norte e voltando
    if (this.pirateBoat) {
      const boatX = -4 + Math.sin(timeSec * 0.13) * 52;
      const dir = Math.cos(timeSec * 0.13) >= 0 ? 0 : Math.PI;
      this.pirateBoat.position.x = boatX;
      this.pirateBoat.position.y = 0.25 + Math.sin(timeSec * 2.4) * 0.16;
      this.pirateBoat.rotation.y = dir;
      this.pirateBoat.rotation.z = Math.sin(timeSec * 2.1) * 0.04;
    }

    // 3. Bondinho Unipraias circulando nos cabos da Barra Sul até o Morro da Aguada
    if (this.cableCarCabin) {
      const alpha = (Math.sin(timeSec * 0.25) + 1) / 2;
      this.cableCarCabin.position = BABYLON.Vector3.Lerp(this.cableCarStart, this.cableCarEnd, alpha);
    }

    // 4. Hélices do Helicóptero
    if (this.helicopterRotor) {
      this.helicopterRotor.rotation.y += dt * 20;
    }

    // 5. Peixe saltando no Molhe da Barra Sul quando alguém pesca
    if (this.fishingFish) {
      if (localPlayer && localPlayer.state === "fishing") {
        this.fishingFish.position.y = Math.sin(timeSec * 4) * 1.4;
      } else {
        this.fishingFish.position.y = -0.6;
      }
    }

    // 6. Bola quicando no Futebol de Areia
    if (this.soccerBall && localPlayer && localPlayer.state === "playing_ball") {
      this.soccerBall.position.x = -12 + Math.sin(timeSec * 5) * 4.5;
      this.soccerBall.position.y = 0.25 + Math.abs(Math.sin(timeSec * 8)) * 0.9;
    }

    // 7. Sincronização visual de todos os avatares (local + colegas online)
    Object.values(this.avatars).forEach(av => {
      const root = av.parts.root;
      if (av.isLocal && localPlayer) {
        root.rotation.y = localPlayer.rotY;
        const spin = localPlayer.state === "driving_supercar" ? (localPlayer.carSpeed || 0) * dt * 1.5 : 0;
        this.syncAvatarVehicle(av, localPlayer.state, localPlayer.carModel, spin);
      } else {
        root.position = BABYLON.Vector3.Lerp(root.position, av.targetPos, Math.min(1, dt * 10));
        root.rotation.y = av.targetRotY;
        this.syncAvatarVehicle(av, av.state, av.carModel, dt * 8);
      }

      const moving = av.state === "walking" || av.state === "running";
      if (moving) {
        const swing = Math.sin(timeSec * 12) * 0.58;
        av.parts.legL.rotation.x = swing;
        av.parts.legR.rotation.x = -swing;
        av.parts.armL.rotation.x = -swing * 0.8;
        av.parts.armR.rotation.x = swing * 0.8;
      } else {
        av.parts.legL.rotation.x = 0;
        av.parts.legR.rotation.x = 0;
        av.parts.armL.rotation.x = 0;
        av.parts.armR.rotation.x = 0;
      }
    });

    // 8. Câmera dinâmica
    if (localPlayer && this.avatars["local"]) {
      const pPos = this.avatars["local"].parts.root.position;
      if (this.cameraMode === "follow") {
        const dynRadius = localPlayer.state === "driving_supercar" ? 13 + (localPlayer.carSpeed || 0) * 0.14 : this.cameraRadius;
        this.camera.target = BABYLON.Vector3.Lerp(this.camera.target, new BABYLON.Vector3(pPos.x, pPos.y + 1.6, pPos.z), 0.15);
        this.camera.radius = BABYLON.Scalar.Lerp(this.camera.radius, dynRadius, 0.1);
      } else if (this.cameraMode === "panoramic") {
        this.camera.target = new BABYLON.Vector3(0, 6, 0);
        this.camera.radius = 54;
        this.camera.beta = 0.92;
      } else if (this.cameraMode === "first_person") {
        this.camera.target = new BABYLON.Vector3(
          pPos.x + Math.sin(localPlayer.rotY) * 7,
          pPos.y + 1.8,
          pPos.z + Math.cos(localPlayer.rotY) * 7
        );
        this.camera.radius = 1.1;
      }
    }
  }
}
