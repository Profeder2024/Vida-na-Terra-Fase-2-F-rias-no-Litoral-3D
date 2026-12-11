// ============================================================================
// CENÁRIO 3D DE BALNEÁRIO CAMBORIÚ & RENDERIZAÇÃO MULTIPLAYER — VERSÃO 3.0
// ============================================================================
class World3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.engine = new BABYLON.Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
    this.scene = new BABYLON.Scene(this.engine);

    this.avatars = {};       // Avatares locais e remotos (multiplayer)
    this.cameraMode = "follow";
    this.cameraRadius = 15;
    this.cameraAlpha = -Math.PI / 2;
    this.cameraBeta = 1.12;

    // Objetos animados do cenário
    this.ferrisWheelHub = null;
    this.ferrisCabins = [];
    this.pirateBoat = null;
    this.helicopterRotor = null;
    this.helicopterTailRotor = null;
    this.helicopterMesh = null;
    this.soccerBall = null;
    this.soccerNPCs = [];
    this.fishingFish = null;
    this.waterMesh = null;
    this.sunLight = null;
    this.hemiLight = null;

    this.setupEnvironment();
    this.buildBeachAndAvenue();
    this.buildAllLocations();
    this.setupCamera();
  }

  setupEnvironment() {
    this.scene.clearColor = new BABYLON.Color4(0.45, 0.78, 0.98, 1);
    this.scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
    this.scene.fogDensity = 0.0028;
    this.scene.fogColor = new BABYLON.Color3(0.75, 0.88, 0.98);

    this.hemiLight = new BABYLON.HemisphericLight("hemi", new BABYLON.Vector3(0, 1, 0), this.scene);
    this.hemiLight.intensity = 0.85;

    this.sunLight = new BABYLON.DirectionalLight("sun", new BABYLON.Vector3(-0.4, -1, -0.5), this.scene);
    this.sunLight.position = new BABYLON.Vector3(40, 80, 40);
    this.sunLight.intensity = 1.05;
  }

  updateLighting(hourFloat) {
    // Ciclo dia / pôr do sol / noite
    if (hourFloat >= 18.5 || hourFloat < 6) {
      this.scene.clearColor = new BABYLON.Color4(0.05, 0.08, 0.18, 1);
      this.scene.fogColor = new BABYLON.Color3(0.06, 0.09, 0.2);
      this.hemiLight.intensity = 0.42;
      this.sunLight.intensity = 0.25;
    } else if (hourFloat >= 16.5) {
      this.scene.clearColor = new BABYLON.Color4(0.92, 0.52, 0.32, 1);
      this.scene.fogColor = new BABYLON.Color3(0.92, 0.58, 0.4);
      this.hemiLight.intensity = 0.72;
      this.sunLight.intensity = 0.85;
    } else {
      this.scene.clearColor = new BABYLON.Color4(0.42, 0.78, 0.98, 1);
      this.scene.fogColor = new BABYLON.Color3(0.72, 0.88, 0.98);
      this.hemiLight.intensity = 0.88;
      this.sunLight.intensity = 1.1;
    }
  }

  makeMat(name, hex, emissiveHex = null, alpha = 1) {
    const mat = new BABYLON.StandardMaterial(name, this.scene);
    mat.diffuseColor = BABYLON.Color3.FromHexString(hex);
    if (emissiveHex) mat.emissiveColor = BABYLON.Color3.FromHexString(emissiveHex);
    mat.alpha = alpha;
    return mat;
  }

  createSignBoard(text, x, y, z, width = 6.2, height = 1.25, bgHex = "#0f172a", textHex = "#ffffff") {
    const plane = BABYLON.MeshBuilder.CreatePlane("sign_" + text, { width, height }, this.scene);
    plane.position = new BABYLON.Vector3(x, y, z);

    const tex = new BABYLON.DynamicTexture("tex_" + text, { width: 512, height: 110 }, this.scene, true);
    const ctx = tex.getContext();
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 110);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 102);

    ctx.fillStyle = textHex;
    ctx.font = "bold 32px Segoe UI, Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 56);
    tex.update();

    const mat = new BABYLON.StandardMaterial("matSign_" + text, this.scene);
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    mat.backFaceCulling = false;
    plane.material = mat;
    return plane;
  }

  buildBeachAndAvenue() {
    // 1. Mar (z: -60 até -17)
    this.waterMesh = BABYLON.MeshBuilder.CreateGround("ocean", { width: 170, height: 46 }, this.scene);
    this.waterMesh.position = new BABYLON.Vector3(0, -0.15, -39);
    this.waterMesh.material = this.makeMat("waterMat", "#0284c7", "#0369a1", 0.9);

    // 2. Faixa de Areia (z: -17 até +2.5)
    const sand = BABYLON.MeshBuilder.CreateGround("sand", { width: 170, height: 20 }, this.scene);
    sand.position = new BABYLON.Vector3(0, 0, -7.2);
    sand.material = this.makeMat("sandMat", "#fde68a");

    // 3. Calçadão de Pedra Portuguesa (z: 2.5 até 6.5)
    const boardwalk = BABYLON.MeshBuilder.CreateGround("boardwalk", { width: 170, height: 4.2 }, this.scene);
    boardwalk.position = new BABYLON.Vector3(0, 0.04, 4.5);
    boardwalk.material = this.makeMat("bwMat", "#e2e8f0");

    // 4. Ciclovia Vermelha (z: 6.5 até 8.3)
    const bikeLane = BABYLON.MeshBuilder.CreateGround("bikeLane", { width: 170, height: 1.8 }, this.scene);
    bikeLane.position = new BABYLON.Vector3(0, 0.05, 7.4);
    bikeLane.material = this.makeMat("bikeMat", "#dc2626");

    // 5. Avenida Atlântica Asfaltada (z: 8.3 até 13.5 — totalmente livre do Hotel em z: 14!)
    const avenue = BABYLON.MeshBuilder.CreateGround("avenue", { width: 170, height: 5.2 }, this.scene);
    avenue.position = new BABYLON.Vector3(0, 0.03, 10.9);
    avenue.material = this.makeMat("aveMat", "#1e293b");

    // Faixa tracejada amarela da avenida e radar de 50 km/h
    for (let x = -72; x <= 72; x += 6) {
      const dash = BABYLON.MeshBuilder.CreateBox("dash_" + x, { width: 2.8, height: 0.03, depth: 0.18 }, this.scene);
      dash.position = new BABYLON.Vector3(x, 0.05, 10.9);
      dash.material = this.makeMat("dashMat", "#facc15", "#ca8a04");
    }

    // Placa Radar 50 km/h na Avenida
    this.createSignBoard("📸 RADAR 50 KM/H", 14, 3.2, 8.2, 3.6, 0.95, "#7f1d1d", "#fef08a");

    // 6. Calçada e Quadra dos Prédios (z: 13.5 até 34)
    const cityBlock = BABYLON.MeshBuilder.CreateGround("cityBlock", { width: 170, height: 22 }, this.scene);
    cityBlock.position = new BABYLON.Vector3(0, 0.02, 24);
    cityBlock.material = this.makeMat("cityMat", "#64748b");

    // Coqueiros ao longo do calçadão
    for (let x = -64; x <= 64; x += 14) {
      if (Math.abs(x - (-16)) < 5) continue; // espaço para o bosque de leitura
      this.createPalmTree(x, 2.7);
    }

    // Boias de segurança no mar
    for (let x = -45; x <= 30; x += 12) {
      const buoy = BABYLON.MeshBuilder.CreateSphere("buoy_" + x, { diameter: 0.8 }, this.scene);
      buoy.position = new BABYLON.Vector3(x, 0.1, -23);
      buoy.material = this.makeMat("buoyMat", "#f97316", "#ea580c");
    }
  }

  createPalmTree(x, z) {
    const trunk = BABYLON.MeshBuilder.CreateCylinder("trunk_" + x + "_" + z, {
      height: 5.5,
      diameterTop: 0.32,
      diameterBottom: 0.55
    }, this.scene);
    trunk.position = new BABYLON.Vector3(x, 2.75, z);
    trunk.material = this.makeMat("trunkMat", "#78350f");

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
      if (loc.type === "building") {
        this.buildBuilding(loc);
      } else if (loc.type === "showroom") {
        this.buildSupercarShowroom(loc);
      } else if (loc.type === "kiosk") {
        this.buildKiosk(loc);
      } else if (loc.type === "ferris") {
        this.buildFerrisWheel(loc);
      } else if (loc.type === "soccer_field") {
        this.buildSoccerField(loc);
      } else if (loc.type === "reading_park") {
        this.buildReadingPark(loc);
      } else if (loc.type === "helipad") {
        this.buildHelipad(loc);
      } else if (loc.type === "yoga_deck") {
        this.buildYogaDeck(loc);
      } else if (loc.type === "pier") {
        this.buildFishingPier(loc);
      } else if (loc.type === "totem") {
        this.buildTotem(loc);
      }
    });

    // Barco Pirata real navegando no mar (para todos os jogadores verem!)
    this.buildPirateBoat();
  }

  buildBuilding(loc) {
    const box = BABYLON.MeshBuilder.CreateBox(loc.id, {
      width: loc.width,
      height: loc.height,
      depth: loc.depth
    }, this.scene);
    box.position = new BABYLON.Vector3(loc.x, loc.height / 2, loc.z);
    box.material = this.makeMat("mat_" + loc.id, loc.color);

    // Marquise e Letreiro no térreo (y = 3.8m) bem na altura dos olhos!
    const marquee = BABYLON.MeshBuilder.CreateBox("mq_" + loc.id, {
      width: loc.width + 0.6,
      height: 0.4,
      depth: 1.6
    }, this.scene);
    marquee.position = new BABYLON.Vector3(loc.x, 3.2, loc.z - loc.depth / 2 - 0.5);
    marquee.material = this.makeMat("mqMat_" + loc.id, loc.accent, loc.accent);

    this.createSignBoard(loc.label, loc.x, 4.1, loc.z - loc.depth / 2 - 0.55, Math.min(loc.width, 8.5), 1.25);

    // Piscina do Grand Hotel Atlântico
    if (loc.hasPool) {
      const poolDeck = BABYLON.MeshBuilder.CreateBox("poolDeck", { width: 7, height: 0.3, depth: 6 }, this.scene);
      poolDeck.position = new BABYLON.Vector3(loc.x - 9.5, 0.15, loc.z);
      poolDeck.material = this.makeMat("deckMat", "#f1f5f9");

      const poolWater = BABYLON.MeshBuilder.CreateBox("poolWater", { width: 5.6, height: 0.35, depth: 4.6 }, this.scene);
      poolWater.position = new BABYLON.Vector3(loc.x - 9.5, 0.2, loc.z);
      poolWater.material = this.makeMat("poolWaterMat", "#06b6d4", "#0891b2");
    }
  }

  buildSupercarShowroom(loc) {
    const base = BABYLON.MeshBuilder.CreateBox(loc.id, {
      width: loc.width,
      height: loc.height,
      depth: loc.depth
    }, this.scene);
    base.position = new BABYLON.Vector3(loc.x, loc.height / 2, loc.z);
    base.material = this.makeMat("showroomMat", loc.color);

    this.createSignBoard(loc.label, loc.x, 4.1, loc.z - loc.depth / 2 - 0.3, 8.5, 1.3, "#7f1d1d", "#facc15");

    // 3 Supercarros expostos na vitrine frontal (Ferrari Vermelha, Lamborghini Amarela, Porsche Prata)
    const demoCars = [
      { color: "#dc2626", x: loc.x - 3.6 },
      { color: "#eab308", x: loc.x },
      { color: "#e2e8f0", x: loc.x + 3.6 }
    ];
    demoCars.forEach((c, idx) => {
      const car = this.createCarMesh("demoCar_" + idx, c.color, "#111827");
      car.position = new BABYLON.Vector3(c.x, 0.35, loc.z - loc.depth / 2 - 1.3);
      car.rotation.y = Math.PI / 6;
    });
  }

  createCarMesh(name, bodyHex, stripeHex) {
    const root = new BABYLON.TransformNode(name, this.scene);

    const chassis = BABYLON.MeshBuilder.CreateBox(name + "_body", { width: 1.9, height: 0.55, depth: 3.9 }, this.scene);
    chassis.position.y = 0.45;
    chassis.material = this.makeMat(name + "_mat", bodyHex);
    chassis.parent = root;

    const cabin = BABYLON.MeshBuilder.CreateBox(name + "_cabin", { width: 1.55, height: 0.48, depth: 1.8 }, this.scene);
    cabin.position = new BABYLON.Vector3(0, 0.9, -0.2);
    cabin.material = this.makeMat(name + "_glass", "#0f172a", "#1e293b", 0.85);
    cabin.parent = root;

    const stripe = BABYLON.MeshBuilder.CreateBox(name + "_stripe", { width: 0.35, height: 0.57, depth: 3.92 }, this.scene);
    stripe.position.y = 0.46;
    stripe.material = this.makeMat(name + "_stripeMat", stripeHex);
    stripe.parent = root;

    // Faróis dianteiros
    [-0.65, 0.65].forEach((lx, i) => {
      const light = BABYLON.MeshBuilder.CreateSphere(name + "_hl_" + i, { diameter: 0.25 }, this.scene);
      light.position = new BABYLON.Vector3(lx, 0.5, 1.92);
      light.material = this.makeMat(name + "_hlMat", "#fef08a", "#fde047");
      light.parent = root;
    });

    // 4 Rodas
    const wheelOffsets = [
      [-0.95, 0.32, 1.2],
      [0.95, 0.32, 1.2],
      [-0.95, 0.32, -1.2],
      [0.95, 0.32, -1.2]
    ];
    wheelOffsets.forEach((pos, i) => {
      const w = BABYLON.MeshBuilder.CreateCylinder(name + "_w_" + i, { diameter: 0.64, height: 0.28 }, this.scene);
      w.rotation.z = Math.PI / 2;
      w.position = new BABYLON.Vector3(pos[0], pos[1], pos[2]);
      w.material = this.makeMat(name + "_wMat", "#111827");
      w.parent = root;
    });

    return root;
  }

  buildKiosk(loc) {
    const body = BABYLON.MeshBuilder.CreateBox(loc.id, {
      width: loc.width,
      height: loc.height,
      depth: loc.depth
    }, this.scene);
    body.position = new BABYLON.Vector3(loc.x, loc.height / 2, loc.z);
    body.material = this.makeMat("kMat_" + loc.id, loc.color);

    const roof = BABYLON.MeshBuilder.CreateBox("roof_" + loc.id, {
      width: loc.width + 0.8,
      height: 0.35,
      depth: loc.depth + 0.8
    }, this.scene);
    roof.position = new BABYLON.Vector3(loc.x, loc.height + 0.15, loc.z);
    roof.material = this.makeMat("rMat_" + loc.id, loc.accent);

    this.createSignBoard(loc.label, loc.x, loc.height + 1.0, loc.z, 5.2, 1.05);
  }

  buildTotem(loc) {
    const post = BABYLON.MeshBuilder.CreateCylinder("post_" + loc.id, { height: 3.4, diameter: 0.35 }, this.scene);
    post.position = new BABYLON.Vector3(loc.x, 1.7, loc.z);
    post.material = this.makeMat("postMat_" + loc.id, loc.color);

    this.createSignBoard(loc.label, loc.x, 3.3, loc.z, 5.4, 1.1);
  }

  buildFerrisWheel(loc) {
    // Base em A
    [-1.6, 1.6].forEach((dz, idx) => {
      const leg1 = BABYLON.MeshBuilder.CreateBox("fwLeg1_" + idx, { width: 0.6, height: 16, depth: 0.6 }, this.scene);
      leg1.position = new BABYLON.Vector3(loc.x - 3.5, 7.5, loc.z + dz);
      leg1.rotation.z = -0.32;
      leg1.material = this.makeMat("fwLegMat", "#334155");

      const leg2 = BABYLON.MeshBuilder.CreateBox("fwLeg2_" + idx, { width: 0.6, height: 16, depth: 0.6 }, this.scene);
      leg2.position = new BABYLON.Vector3(loc.x + 3.5, 7.5, loc.z + dz);
      leg2.rotation.z = 0.32;
      leg2.material = this.makeMat("fwLegMat2", "#334155");
    });

    // Eixo giratório central (y = 15m, raio = 11.5m)
    this.ferrisWheelHub = new BABYLON.TransformNode("ferrisHub", this.scene);
    this.ferrisWheelHub.position = new BABYLON.Vector3(loc.x, 15, loc.z);

    // Aro duplo
    [-1.1, 1.1].forEach((dz, i) => {
      const torus = BABYLON.MeshBuilder.CreateTorus("fwRim_" + i, {
        diameter: 23,
        thickness: 0.35,
        tessellation: 48
      }, this.scene);
      torus.rotation.x = Math.PI / 2;
      torus.position.z = dz;
      torus.material = this.makeMat("fwRimMat", "#6366f1", "#4f46e5");
      torus.parent = this.ferrisWheelHub;
    });

    // 12 Raios e 12 Cabines niveladas
    this.ferrisCabins = [];
    const numCabins = 12;
    const radius = 11.5;
    for (let i = 0; i < numCabins; i++) {
      const angle = (i * Math.PI * 2) / numCabins;
      const spoke = BABYLON.MeshBuilder.CreateBox("spoke_" + i, { width: 0.16, height: radius * 2, depth: 0.16 }, this.scene);
      spoke.rotation.z = angle;
      spoke.material = this.makeMat("spokeMat", "#cbd5e1");
      spoke.parent = this.ferrisWheelHub;

      const cabinNode = new BABYLON.TransformNode("cabinNode_" + i, this.scene);
      cabinNode.position = new BABYLON.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
      cabinNode.parent = this.ferrisWheelHub;

      const cabinBox = BABYLON.MeshBuilder.CreateBox("cabin_" + i, { width: 1.7, height: 1.6, depth: 1.8 }, this.scene);
      cabinBox.position.y = -0.8;
      cabinBox.material = this.makeMat("cabMat_" + i, i === 0 ? "#facc15" : "#38bdf8", i === 0 ? "#ca8a04" : "#0284c7", 0.85);
      cabinBox.parent = cabinNode;

      this.ferrisCabins.push(cabinNode);
    }

    this.createSignBoard(loc.label, loc.x, 3.6, loc.z - 2.6, 6.2, 1.15);
  }

  buildSoccerField(loc) {
    // Linhas brancas demarcando a arena de futebol de areia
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

    // Duas traves com rede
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

      const net = BABYLON.MeshBuilder.CreateBox("gNet_" + idx, { width: 0.9, height: 2.0, depth: 3.0 }, this.scene);
      net.position = new BABYLON.Vector3(loc.x + gx + (gx < 0 ? -0.45 : 0.45), 1.0, loc.z);
      net.material = this.makeMat("gNetMat", "#cbd5e1", null, 0.35);
    });

    // Bola oficial
    this.soccerBall = BABYLON.MeshBuilder.CreateSphere("soccerBall", { diameter: 0.48 }, this.scene);
    this.soccerBall.position = new BABYLON.Vector3(loc.x, 0.25, loc.z);
    this.soccerBall.material = this.makeMat("ballMat", "#ffffff", "#94a3b8");

    // 3 Jogadores da Arena (Goleiro + 2 de linha)
    this.soccerNPCs = [];
    const npcConfigs = [
      { x: loc.x + 6.4, z: loc.z, color: "#ef4444" },
      { x: loc.x - 2.0, z: loc.z - 1.8, color: "#22c55e" },
      { x: loc.x + 2.2, z: loc.z + 1.8, color: "#22c55e" }
    ];
    npcConfigs.forEach((cfg, i) => {
      const npc = this.buildCharacterMesh("soccerNPC_" + i, cfg.color);
      npc.root.position = new BABYLON.Vector3(cfg.x, 0, cfg.z);
      this.soccerNPCs.push(npc);
    });

    this.createSignBoard(loc.label, loc.x, 3.1, loc.z + 4.3, 5.4, 1.05);
  }

  buildReadingPark(loc) {
    // 3 Árvores frondosas + 3 Bancos de madeira na sombra
    [-2.5, 0, 2.5].forEach((dx, i) => {
      const treeTrunk = BABYLON.MeshBuilder.CreateCylinder("rTrunk_" + i, { height: 4.2, diameter: 0.45 }, this.scene);
      treeTrunk.position = new BABYLON.Vector3(loc.x + dx, 2.1, loc.z + 1.1);
      treeTrunk.material = this.makeMat("rTrunkMat", "#78350f");

      const canopy = BABYLON.MeshBuilder.CreateSphere("rCanopy_" + i, { diameter: 3.8 }, this.scene);
      canopy.position = new BABYLON.Vector3(loc.x + dx, 4.8, loc.z + 0.8);
      canopy.material = this.makeMat("rCanopyMat", "#16a34a");

      const bench = BABYLON.MeshBuilder.CreateBox("rBench_" + i, { width: 1.8, height: 0.48, depth: 0.7 }, this.scene);
      bench.position = new BABYLON.Vector3(loc.x + dx, 0.28, loc.z - 0.3);
      bench.material = this.makeMat("rBenchMat", "#92400e");
    });

    this.createSignBoard(loc.label, loc.x, 3.3, loc.z - 1.4, 6.4, 1.05, "#14532d", "#bbf7d0");
  }

  buildHelipad(loc) {
    const pad = BABYLON.MeshBuilder.CreateCylinder("helipadBase", { diameter: 8.5, height: 0.35 }, this.scene);
    pad.position = new BABYLON.Vector3(loc.x, 0.18, loc.z);
    pad.material = this.makeMat("padMat", "#1e293b");

    // Letra H amarela
    const hL = BABYLON.MeshBuilder.CreateBox("hL", { width: 0.45, height: 0.05, depth: 3.2 }, this.scene);
    hL.position = new BABYLON.Vector3(loc.x - 1.0, 0.38, loc.z);
    hL.material = this.makeMat("hMat", "#facc15", "#eab308");

    const hR = BABYLON.MeshBuilder.CreateBox("hR", { width: 0.45, height: 0.05, depth: 3.2 }, this.scene);
    hR.position = new BABYLON.Vector3(loc.x + 1.0, 0.38, loc.z);
    hR.material = this.makeMat("hMat2", "#facc15", "#eab308");

    const hM = BABYLON.MeshBuilder.CreateBox("hM", { width: 2.0, height: 0.05, depth: 0.45 }, this.scene);
    hM.position = new BABYLON.Vector3(loc.x, 0.38, loc.z);
    hM.material = this.makeMat("hMat3", "#facc15", "#eab308");

    // Helicóptero Executivo 3D
    this.helicopterMesh = new BABYLON.TransformNode("helicopter", this.scene);
    this.helicopterMesh.position = new BABYLON.Vector3(loc.x, 0.4, loc.z);

    const fuse = BABYLON.MeshBuilder.CreateSphere("heliFuse", { diameterX: 2.2, diameterY: 1.7, diameterZ: 3.8 }, this.scene);
    fuse.position.y = 1.2;
    fuse.material = this.makeMat("heliMat", "#0f172a");
    fuse.parent = this.helicopterMesh;

    const glass = BABYLON.MeshBuilder.CreateSphere("heliGlass", { diameterX: 1.9, diameterY: 1.3, diameterZ: 2.0 }, this.scene);
    glass.position = new BABYLON.Vector3(0, 1.3, 1.1);
    glass.material = this.makeMat("heliGlassMat", "#38bdf8", "#0284c7", 0.75);
    glass.parent = this.helicopterMesh;

    const tail = BABYLON.MeshBuilder.CreateCylinder("heliTail", { height: 3.6, diameterTop: 0.25, diameterBottom: 0.55 }, this.scene);
    tail.rotation.x = Math.PI / 2;
    tail.position = new BABYLON.Vector3(0, 1.3, -2.8);
    tail.material = this.makeMat("heliTailMat", "#ef4444");
    tail.parent = this.helicopterMesh;

    this.helicopterRotor = BABYLON.MeshBuilder.CreateBox("heliRotor", { width: 6.8, height: 0.08, depth: 0.35 }, this.scene);
    this.helicopterRotor.position = new BABYLON.Vector3(0, 2.25, 0);
    this.helicopterRotor.material = this.makeMat("rotorMat", "#cbd5e1");
    this.helicopterRotor.parent = this.helicopterMesh;

    this.createSignBoard(loc.label, loc.x, 3.6, loc.z - 4.4, 6.2, 1.1);
  }

  buildYogaDeck(loc) {
    const deck = BABYLON.MeshBuilder.CreateBox("yogaDeck", { width: loc.width, height: 0.25, depth: loc.depth }, this.scene);
    deck.position = new BABYLON.Vector3(loc.x, 0.13, loc.z);
    deck.material = this.makeMat("yDeckMat", "#b45309");

    const matColors = ["#a855f7", "#14b8a6", "#f43f5e"];
    [-2.2, 0, 2.2].forEach((dx, i) => {
      const mat = BABYLON.MeshBuilder.CreateBox("yMat_" + i, { width: 1.1, height: 0.05, depth: 2.4 }, this.scene);
      mat.position = new BABYLON.Vector3(loc.x + dx, 0.28, loc.z);
      mat.material = this.makeMat("yMatColor_" + i, matColors[i]);
    });

    this.createSignBoard(loc.label, loc.x, 3.1, loc.z + 2.9, 5.4, 1.05);
  }

  buildFishingPier(loc) {
    // Píer de pedras avançando sobre o mar
    const pier = BABYLON.MeshBuilder.CreateBox("fishingPier", { width: loc.width, height: 1.2, depth: loc.depth }, this.scene);
    pier.position = new BABYLON.Vector3(loc.x, 0.45, loc.z);
    pier.material = this.makeMat("pierMat", "#57534e");

    // Lanternas e cestos de pesca na ponta do molhe
    [-1.6, 1.6].forEach((dx, i) => {
      const lamp = BABYLON.MeshBuilder.CreateCylinder("pierLamp_" + i, { height: 2.4, diameter: 0.2 }, this.scene);
      lamp.position = new BABYLON.Vector3(loc.x + dx, 2.1, loc.z - 5.5);
      lamp.material = this.makeMat("lampPostMat", "#1e293b");

      const bulb = BABYLON.MeshBuilder.CreateSphere("pierBulb_" + i, { diameter: 0.45 }, this.scene);
      bulb.position = new BABYLON.Vector3(loc.x + dx, 3.3, loc.z - 5.5);
      bulb.material = this.makeMat("bulbMat", "#fef08a", "#facc15");
    });

    const basket = BABYLON.MeshBuilder.CreateCylinder("fishBasket", { height: 0.7, diameter: 0.8 }, this.scene);
    basket.position = new BABYLON.Vector3(loc.x + 1.2, 1.35, loc.z - 4.5);
    basket.material = this.makeMat("basketMat", "#d97706");

    // Peixe prateado animado
    this.fishingFish = BABYLON.MeshBuilder.CreateSphere("silverFish", { diameterX: 0.35, diameterY: 0.45, diameterZ: 0.9 }, this.scene);
    this.fishingFish.position = new BABYLON.Vector3(loc.x, -0.5, loc.z - 8.2);
    this.fishingFish.material = this.makeMat("fishMat", "#38bdf8", "#e0f2fe");

    this.createSignBoard(loc.label, loc.x, 3.2, loc.z + 5.5, 5.4, 1.05);
  }

  buildPirateBoat() {
    this.pirateBoat = new BABYLON.TransformNode("pirateBoat", this.scene);
    this.pirateBoat.position = new BABYLON.Vector3(38, 0.2, -26);

    const hull = BABYLON.MeshBuilder.CreateBox("boatHull", { width: 9.5, height: 1.8, depth: 3.6 }, this.scene);
    hull.position.y = 0.8;
    hull.material = this.makeMat("hullMat", "#78350f");
    hull.parent = this.pirateBoat;

    const deck = BABYLON.MeshBuilder.CreateBox("boatDeck", { width: 8.8, height: 0.25, depth: 3.2 }, this.scene);
    deck.position.y = 1.75;
    deck.material = this.makeMat("bDeckMat", "#b45309");
    deck.parent = this.pirateBoat;

    const mast = BABYLON.MeshBuilder.CreateCylinder("boatMast", { height: 6.5, diameter: 0.3 }, this.scene);
    mast.position.y = 4.8;
    mast.material = this.makeMat("mastMat", "#451a03");
    mast.parent = this.pirateBoat;

    const sail = BABYLON.MeshBuilder.CreateBox("boatSail", { width: 0.15, height: 3.6, depth: 2.8 }, this.scene);
    sail.position = new BABYLON.Vector3(0.2, 5.4, 0);
    sail.material = this.makeMat("sailMat", "#111827", "#374151");
    sail.parent = this.pirateBoat;
  }

  // ==========================================================================
  // AVATARES 3D (LOCAL + COLEGAS MULTIPLAYER EM TEMPO REAL)
  // ==========================================================================
  buildCharacterMesh(id, hexColor) {
    const root = new BABYLON.TransformNode("char_" + id, this.scene);

    const torso = BABYLON.MeshBuilder.CreateBox(id + "_torso", { width: 0.75, height: 0.95, depth: 0.45 }, this.scene);
    torso.position.y = 1.25;
    torso.material = this.makeMat(id + "_shirt", hexColor);
    torso.parent = root;

    const head = BABYLON.MeshBuilder.CreateSphere(id + "_head", { diameter: 0.56 }, this.scene);
    head.position.y = 2.02;
    head.material = this.makeMat(id + "_skin", "#fed7aa");
    head.parent = root;

    const legL = BABYLON.MeshBuilder.CreateBox(id + "_legL", { width: 0.28, height: 0.78, depth: 0.3 }, this.scene);
    legL.position = new BABYLON.Vector3(-0.2, 0.39, 0);
    legL.material = this.makeMat(id + "_shorts", "#1e293b");
    legL.parent = root;

    const legR = BABYLON.MeshBuilder.CreateBox(id + "_legR", { width: 0.28, height: 0.78, depth: 0.3 }, this.scene);
    legR.position = new BABYLON.Vector3(0.2, 0.39, 0);
    legR.material = this.makeMat(id + "_shorts2", "#1e293b");
    legR.parent = root;

    const armL = BABYLON.MeshBuilder.CreateBox(id + "_armL", { width: 0.22, height: 0.75, depth: 0.24 }, this.scene);
    armL.position = new BABYLON.Vector3(-0.52, 1.28, 0);
    armL.material = this.makeMat(id + "_armSkinL", "#fed7aa");
    armL.parent = root;

    const armR = BABYLON.MeshBuilder.CreateBox(id + "_armR", { width: 0.22, height: 0.75, depth: 0.24 }, this.scene);
    armR.position = new BABYLON.Vector3(0.52, 1.28, 0);
    armR.material = this.makeMat(id + "_armSkinR", "#fed7aa");
    armR.parent = root;

    return { root, torso, head, legL, legR, armL, armR, carNode: null, namePlane: null, emotePlane: null };
  }

  ensureAvatar(id, name, hexColor, isLocal = false) {
    if (this.avatars[id]) {
      return this.avatars[id];
    }

    const parts = this.buildCharacterMesh(id, hexColor || "#2563eb");

    // Crachá flutuante com o nome do aluno (visível a distância para os colegas!)
    const namePlane = BABYLON.MeshBuilder.CreatePlane("tag_" + id, { width: 3.2, height: 0.65 }, this.scene);
    namePlane.position.y = 2.75;
    namePlane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    namePlane.parent = parts.root;

    const tex = new BABYLON.DynamicTexture("tagTex_" + id, { width: 320, height: 64 }, this.scene, true);
    const ctx = tex.getContext();
    ctx.fillStyle = isLocal ? "rgba(37, 99, 235, 0.85)" : "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(0, 0, 320, 64);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 26px Segoe UI, Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(name.slice(0, 18), 160, 33);
    tex.update();

    const mat = new BABYLON.StandardMaterial("tagMat_" + id, this.scene);
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    mat.backFaceCulling = false;
    namePlane.material = mat;
    parts.namePlane = namePlane;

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

  syncAvatarVehicle(av, state, carModelId) {
    // Mostra/esconde carro acoplado ao avatar quando ele aluga um supercarro!
    if (state === "driving_supercar" && carModelId) {
      if (!av.parts.carNode || av.carModel !== carModelId) {
        if (av.parts.carNode) av.parts.carNode.dispose();
        const spec = SUPERCAR_FLEET.find(c => c.id === carModelId) || SUPERCAR_FLEET[0];
        const car = this.createCarMesh("playerCar_" + av.id, spec.color, spec.stripe);
        car.parent = av.parts.root;
        av.parts.carNode = car;
        av.carModel = carModelId;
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

  showAvatarEmote(id, text = "👋 Oi galera!") {
    const av = this.avatars[id];
    if (!av) return;
    if (av.parts.emotePlane) av.parts.emotePlane.dispose();

    const plane = BABYLON.MeshBuilder.CreatePlane("emote_" + id, { width: 3.0, height: 0.7 }, this.scene);
    plane.position.y = 3.5;
    plane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    plane.parent = av.parts.root;

    const tex = new BABYLON.DynamicTexture("emoteTex_" + id + "_" + Date.now(), { width: 300, height: 70 }, this.scene, true);
    const ctx = tex.getContext();
    ctx.fillStyle = "#facc15";
    ctx.fillRect(0, 0, 300, 70);
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 28px Segoe UI, Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 150, 36);
    tex.update();

    const mat = new BABYLON.StandardMaterial("emoteMat_" + id, this.scene);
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
    this.camera.upperRadiusLimit = 55;
    this.camera.upperBetaLimit = Math.PI / 2 - 0.05;
  }

  toggleCameraMode() {
    const modes = ["follow", "panoramic", "first_person"];
    const next = modes[(modes.indexOf(this.cameraMode) + 1) % modes.length];
    this.cameraMode = next;
    return next;
  }

  zoom(delta) {
    this.cameraRadius = Math.max(5, Math.min(55, this.cameraRadius + delta));
  }

  animateScene(dt, timeSec, localPlayer) {
    // 1. Roda Gigante girando continuamente com cabines niveladas
    if (this.ferrisWheelHub) {
      this.ferrisWheelHub.rotation.z += dt * 0.28;
      this.ferrisCabins.forEach(cab => {
        cab.rotation.z = -this.ferrisWheelHub.rotation.z;
      });
    }

    // 2. Barco Pirata navegando ao longo da orla (z = -26, x oscilando entre -35 e +42)
    if (this.pirateBoat) {
      const boatX = 4 + Math.sin(timeSec * 0.14) * 38;
      const dir = Math.cos(timeSec * 0.14) >= 0 ? 0 : Math.PI;
      this.pirateBoat.position.x = boatX;
      this.pirateBoat.position.y = 0.25 + Math.sin(timeSec * 2.5) * 0.15;
      this.pirateBoat.rotation.y = dir;
      this.pirateBoat.rotation.z = Math.sin(timeSec * 2.1) * 0.04;
    }

    // 3. Hélices do Helicóptero girando
    if (this.helicopterRotor) {
      this.helicopterRotor.rotation.y += dt * 18;
    }

    // 4. Interpolação suave de TODOS os avatares (local + colegas online!)
    Object.values(this.avatars).forEach(av => {
      const root = av.parts.root;
      if (av.isLocal && localPlayer) {
        root.position.set(localPlayer.x, localPlayer.y, localPlayer.z);
        root.rotation.y = localPlayer.rotY;
        this.syncAvatarVehicle(av, localPlayer.state, localPlayer.carModel);
      } else {
        // Suaviza posição dos colegas vindos do Firebase Realtime Database
        root.position = BABYLON.Vector3.Lerp(root.position, av.targetPos, Math.min(1, dt * 10));
        root.rotation.y = av.targetRotY;
        this.syncAvatarVehicle(av, av.state, av.carModel);
      }

      // Animação de caminhada / corrida
      const moving = av.state === "walking" || av.state === "running";
      if (moving) {
        const swing = Math.sin(timeSec * 11) * 0.55;
        av.parts.legL.rotation.x = swing;
        av.parts.legR.rotation.x = -swing;
        av.parts.armL.rotation.x = -swing * 0.8;
        av.parts.armR.rotation.x = swing * 0.8;
      } else if (av.state === "reading") {
        av.parts.armL.rotation.x = -0.9;
        av.parts.armR.rotation.x = -0.9;
      } else {
        av.parts.legL.rotation.x = 0;
        av.parts.legR.rotation.x = 0;
        av.parts.armL.rotation.x = 0;
        av.parts.armR.rotation.x = 0;
      }
    });

    // 5. Câmera seguindo o jogador local (inclusive no alto do Barco, Roda Gigante e Helicóptero!)
    if (localPlayer && this.avatars["local"]) {
      const pPos = this.avatars["local"].parts.root.position;
      if (this.cameraMode === "follow") {
        this.camera.target = BABYLON.Vector3.Lerp(this.camera.target, new BABYLON.Vector3(pPos.x, pPos.y + 1.6, pPos.z), 0.14);
        this.camera.radius = BABYLON.Scalar.Lerp(this.camera.radius, this.cameraRadius, 0.1);
      } else if (this.cameraMode === "panoramic") {
        this.camera.target = new BABYLON.Vector3(0, 4, 0);
        this.camera.radius = 48;
        this.camera.beta = 0.95;
      } else if (this.cameraMode === "first_person") {
        this.camera.target = new BABYLON.Vector3(
          pPos.x + Math.sin(localPlayer.rotY) * 6,
          pPos.y + 1.8,
          pPos.z + Math.cos(localPlayer.rotY) * 6
        );
        this.camera.radius = 1.2;
      }
    }
  }
}
