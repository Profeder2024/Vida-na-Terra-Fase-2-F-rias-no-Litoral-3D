// ============================================================================
// MOTOR 3D BABYLON.JS — BALNEÁRIO CAMBORIÚ, ANIMAÇÕES & CÂMERAS (VERSÃO 2.1)
// ============================================================================
class World3D {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.engine = new BABYLON.Engine(this.canvas, true, { preserveDrawingBuffer: true, stencil: true });
    this.scene = new BABYLON.Scene(this.engine);
    this.scene.clearColor = new BABYLON.Color4(0.52, 0.81, 0.98, 1);

    this.cameraMode = "follow";
    this.camRadius = 24;
    this.avatars = {};
    this.outdoorSeats = { restaurante: [], cafeteria: [] };
    this.campingSpots = [];
    this.animClock = 0;

    this.setupLighting();
    this.setupCamera();
    this.buildTerrainAndOcean();
    this.buildSkylineAndBuildings();
    this.buildBeachAttractions();

    window.addEventListener("resize", () => this.engine.resize());
  }

  setupLighting() {
    this.hemiLight = new BABYLON.HemisphericLight("hemi", new BABYLON.Vector3(0, 1, 0), this.scene);
    this.hemiLight.intensity = 0.85;
    this.hemiLight.groundColor = new BABYLON.Color3(0.35, 0.32, 0.28);

    this.sunLight = new BABYLON.DirectionalLight("sun", new BABYLON.Vector3(-0.5, -1, -0.4), this.scene);
    this.sunLight.position = new BABYLON.Vector3(40, 70, 40);
    this.sunLight.intensity = 1.15;
  }

  setupCamera() {
    this.camera = new BABYLON.ArcRotateCamera(
      "mainCam",
      -Math.PI / 2,
      Math.PI / 3.2,
      this.camRadius,
      new BABYLON.Vector3(0, 2, 0),
      this.scene
    );
    this.camera.attachControl(this.canvas, true);
    this.camera.lowerRadiusLimit = 8;
    this.camera.upperRadiusLimit = 95;
    this.camera.lowerBetaLimit = 0.22;
    this.camera.upperBetaLimit = Math.PI / 2.12;
  }

  cycleCameraMode() {
    const modes = ["follow", "overview", "cinematic"];
    const nextIdx = (modes.indexOf(this.cameraMode) + 1) % modes.length;
    this.cameraMode = modes[nextIdx];

    if (this.cameraMode === "overview") {
      this.camera.target = new BABYLON.Vector3(0, 2, -2);
      this.camera.radius = 68;
      this.camera.beta = 0.72;
    } else if (this.cameraMode === "follow") {
      this.camera.radius = this.camRadius;
      this.camera.beta = Math.PI / 3.2;
    }
    return this.cameraMode;
  }

  adjustZoom(delta) {
    this.camRadius = BABYLON.Scalar.Clamp(this.camRadius + delta, 8, 95);
    this.camera.radius = this.camRadius;
  }

  createLabelPlane(text, width, height, bgColor = "rgba(15,23,42,0.88)", textColor = "#ffffff", fontSize = 36) {
    const tex = new BABYLON.DynamicTexture("lblTex_" + text + Math.random(), { width: 512, height: 128 }, this.scene, false);
    tex.hasAlpha = true;
    const ctx = tex.getContext();
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(8, 8, 496, 112, 22);
    ctx.fill();
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.font = `bold ${fontSize}px Segoe UI, sans-serif`;
    ctx.fillStyle = textColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 66);
    tex.update();

    const mat = new BABYLON.StandardMaterial("lblMat_" + text + Math.random(), this.scene);
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    mat.opacityTexture = tex;
    mat.backFaceCulling = false;

    const plane = BABYLON.MeshBuilder.CreatePlane("lbl_" + text, { width, height }, this.scene);
    plane.material = mat;
    plane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_Y;
    return plane;
  }

  buildTerrainAndOcean() {
    const urbanGround = BABYLON.MeshBuilder.CreateGround("urban", { width: 140, height: 38 }, this.scene);
    urbanGround.position = new BABYLON.Vector3(0, 0.08, 17);
    const urbanMat = new BABYLON.StandardMaterial("urbanMat", this.scene);
    urbanMat.diffuseColor = new BABYLON.Color3(0.28, 0.31, 0.36);
    urbanGround.material = urbanMat;

    const bikeLane = BABYLON.MeshBuilder.CreateBox("bikeLane", { width: 136, height: 0.04, depth: 1.6 }, this.scene);
    bikeLane.position = new BABYLON.Vector3(0, 0.11, 1.5);
    const bikeMat = new BABYLON.StandardMaterial("bikeMat", this.scene);
    bikeMat.diffuseColor = new BABYLON.Color3(0.75, 0.18, 0.18);
    bikeLane.material = bikeMat;

    const sandGround = BABYLON.MeshBuilder.CreateGround("sand", { width: 140, height: 18 }, this.scene);
    sandGround.position = new BABYLON.Vector3(0, 0.04, -10.2);
    const sandMat = new BABYLON.StandardMaterial("sandMat", this.scene);
    sandMat.diffuseColor = new BABYLON.Color3(0.93, 0.84, 0.62);
    sandGround.material = sandMat;

    this.ocean = BABYLON.MeshBuilder.CreateGround("ocean", { width: 160, height: 46, subdivisions: 24 }, this.scene);
    this.ocean.position = new BABYLON.Vector3(0, -0.05, -40);
    const oceanMat = new BABYLON.StandardMaterial("oceanMat", this.scene);
    oceanMat.diffuseColor = new BABYLON.Color3(0.02, 0.45, 0.68);
    oceanMat.specularColor = new BABYLON.Color3(0.5, 0.8, 1);
    oceanMat.alpha = 0.92;
    this.ocean.material = oceanMat;

    // Linha de Boias de Segurança (z = -25.2)
    for (let x = -56; x <= 56; x += 7) {
      const buoy = BABYLON.MeshBuilder.CreateSphere("buoy_" + x, { diameter: 0.65 }, this.scene);
      buoy.position = new BABYLON.Vector3(x, 0.15, -25.2);
      const bMat = new BABYLON.StandardMaterial("bMat_" + x, this.scene);
      bMat.diffuseColor = x % 14 === 0 ? new BABYLON.Color3(0.95, 0.2, 0.2) : new BABYLON.Color3(0.98, 0.8, 0.1);
      buoy.material = bMat;
    }

    // Coqueiros
    for (let x = -50; x <= 50; x += 12) {
      if (Math.abs(x) < 4) continue;
      const trunk = BABYLON.MeshBuilder.CreateCylinder("palmT_" + x, { height: 5.5, diameterTop: 0.25, diameterBottom: 0.42 }, this.scene);
      trunk.position = new BABYLON.Vector3(x, 2.8, -1.2);
      const tMat = new BABYLON.StandardMaterial("tMat", this.scene);
      tMat.diffuseColor = new BABYLON.Color3(0.45, 0.3, 0.18);
      trunk.material = tMat;

      const crown = BABYLON.MeshBuilder.CreateSphere("palmC_" + x, { diameterX: 3.4, diameterY: 1.4, diameterZ: 3.4 }, this.scene);
      crown.position = new BABYLON.Vector3(x, 5.6, -1.2);
      const cMat = new BABYLON.StandardMaterial("cMat", this.scene);
      cMat.diffuseColor = new BABYLON.Color3(0.12, 0.55, 0.22);
      crown.material = cMat;
    }
  }

  buildSkylineAndBuildings() {
    const towers = [
      { x: -30, z: 28, w: 8, d: 8, h: 48, name: "ONE TOWER SKYLINE" },
      { x: -12, z: 29, w: 9, d: 8, h: 54, name: "YACHTHOUSE RESIDENCE" },
      { x: 6, z: 29, w: 8, d: 8, h: 44, name: "INFINITY COAST" },
      { x: 26, z: 29, w: 9, d: 8, h: 50, name: "EPIC TOWER BC" },
      { x: 44, z: 29, w: 8, d: 8, h: 42, name: "SPLENDIA TOWER" }
    ];

    towers.forEach((t, idx) => {
      const box = BABYLON.MeshBuilder.CreateBox("skyTower_" + idx, { width: t.w, height: t.h, depth: t.d }, this.scene);
      box.position = new BABYLON.Vector3(t.x, t.h / 2, t.z);
      const mat = new BABYLON.StandardMaterial("skyMat_" + idx, this.scene);
      mat.diffuseColor = new BABYLON.Color3(0.16, 0.28, 0.44);
      mat.specularColor = new BABYLON.Color3(0.6, 0.85, 1);
      box.material = mat;

      const sign = this.createLabelPlane(t.name, 9.5, 2.2, "rgba(15,23,42,0.8)", "#7dd3fc", 30);
      sign.position = new BABYLON.Vector3(t.x, t.h + 2.2, t.z);
    });

    LOCATIONS.forEach((loc) => {
      if (loc.type === "building") {
        const mesh = BABYLON.MeshBuilder.CreateBox(loc.id, { width: loc.width, height: loc.height, depth: loc.depth }, this.scene);
        mesh.position = new BABYLON.Vector3(loc.x, loc.height / 2, loc.z);
        const mat = new BABYLON.StandardMaterial("mat_" + loc.id, this.scene);
        mat.diffuseColor = BABYLON.Color3.FromHexString(loc.color);
        mesh.material = mat;

        const label = this.createLabelPlane(loc.label, 9.2, 2.2);
        label.position = new BABYLON.Vector3(loc.x, loc.height + 2.4, loc.z);

        if (loc.hasPool) {
          const poolDeck = BABYLON.MeshBuilder.CreateBox("hotelPoolDeck", { width: 8, height: 0.3, depth: 5 }, this.scene);
          poolDeck.position = new BABYLON.Vector3(loc.x + 9.5, 0.2, loc.z);
          const water = BABYLON.MeshBuilder.CreateBox("hotelPoolWater", { width: 6.8, height: 0.35, depth: 3.8 }, this.scene);
          water.position = new BABYLON.Vector3(loc.x + 9.5, 0.24, loc.z);
          const wMat = new BABYLON.StandardMaterial("poolWMat", this.scene);
          wMat.diffuseColor = new BABYLON.Color3(0.05, 0.75, 0.95);
          water.material = wMat;
        }

        if (loc.hasOutdoorTables) {
          for (let i = -1; i <= 1; i++) {
            const tx = loc.x + i * 2.8;
            const tz = loc.z - loc.depth / 2 - 2.2;
            const table = BABYLON.MeshBuilder.CreateCylinder(`tbl_${loc.id}_${i}`, { height: 0.85, diameter: 1.3 }, this.scene);
            table.position = new BABYLON.Vector3(tx, 0.5, tz);
            const tMat = new BABYLON.StandardMaterial("tblMat", this.scene);
            tMat.diffuseColor = new BABYLON.Color3(0.95, 0.95, 0.95);
            table.material = tMat;

            this.outdoorSeats[loc.id].push({ x: tx - 0.85, y: 0.45, z: tz });
          }
        }
      } else if (loc.type === "camping") {
        for (let i = -1; i <= 1; i++) {
          const cx = loc.x + i * 3.5;
          const cz = loc.z;
          const tent = BABYLON.MeshBuilder.CreateCylinder("tent_" + i, { diameterTop: 0, diameterBottom: 2.8, height: 1.9, tessellation: 4 }, this.scene);
          tent.position = new BABYLON.Vector3(cx, 1.0, cz);
          const tMat = new BABYLON.StandardMaterial("tentMat", this.scene);
          tMat.diffuseColor = new BABYLON.Color3(0.15, 0.65, 0.35);
          tent.material = tMat;
          this.campingSpots.push({ x: cx, z: cz - 1.5 });
        }
        const label = this.createLabelPlane(loc.label, 8, 2);
        label.position = new BABYLON.Vector3(loc.x, 4.5, loc.z);
      } else if (loc.type !== "ferris" && loc.type !== "hill" && loc.type !== "pier") {
        const kiosk = BABYLON.MeshBuilder.CreateBox(loc.id, { width: loc.width, height: loc.height, depth: loc.depth }, this.scene);
        kiosk.position = new BABYLON.Vector3(loc.x, loc.height / 2 + 0.1, loc.z);
        const kMat = new BABYLON.StandardMaterial("kMat_" + loc.id, this.scene);
        kMat.diffuseColor = BABYLON.Color3.FromHexString(loc.color);
        kiosk.material = kMat;

        const label = this.createLabelPlane(loc.label, 7.2, 1.8);
        label.position = new BABYLON.Vector3(loc.x, loc.height + 2.0, loc.z);
      }
    });
  }

  buildBeachAttractions() {
    // 1. Roda Gigante
    const fwLoc = LOCATIONS.find((l) => l.id === "rodagigante");
    if (fwLoc) {
      const stand = BABYLON.MeshBuilder.CreateCylinder("fwStand", { height: 14, diameter: 1.4 }, this.scene);
      stand.position = new BABYLON.Vector3(fwLoc.x, 7, fwLoc.z);

      this.ferrisWheel = BABYLON.MeshBuilder.CreateTorus("ferrisWheel", { diameter: 21, thickness: 0.7, tessellation: 32 }, this.scene);
      this.ferrisWheel.position = new BABYLON.Vector3(fwLoc.x, 14, fwLoc.z);
      this.ferrisWheel.rotation.y = Math.PI / 2;
      const fwMat = new BABYLON.StandardMaterial("fwMat", this.scene);
      fwMat.diffuseColor = new BABYLON.Color3(0.95, 0.25, 0.6);
      fwMat.emissiveColor = new BABYLON.Color3(0.3, 0.05, 0.2);
      this.ferrisWheel.material = fwMat;

      const label = this.createLabelPlane(fwLoc.label, 8.5, 2.1);
      label.position = new BABYLON.Vector3(fwLoc.x, 26.5, fwLoc.z);
    }

    // 2. Morro Rampa Paraglider
    const hillLoc = LOCATIONS.find((l) => l.id === "paraglider");
    if (hillLoc) {
      const hill = BABYLON.MeshBuilder.CreateCylinder("morroCareca", { diameterTop: 6, diameterBottom: 22, height: 18, tessellation: 16 }, this.scene);
      hill.position = new BABYLON.Vector3(hillLoc.x, 9, hillLoc.z);
      const hMat = new BABYLON.StandardMaterial("hillMat", this.scene);
      hMat.diffuseColor = new BABYLON.Color3(0.13, 0.45, 0.2);
      hill.material = hMat;

      const label = this.createLabelPlane(hillLoc.label, 8.5, 2.1);
      label.position = new BABYLON.Vector3(hillLoc.x, 20.5, hillLoc.z);
    }

    // 3. Pier & Barco Pirata além das boias
    const pierLoc = LOCATIONS.find((l) => l.id === "barcopirata");
    if (pierLoc) {
      const pier = BABYLON.MeshBuilder.CreateBox("pierWood", { width: 3.2, height: 0.4, depth: 12 }, this.scene);
      pier.position = new BABYLON.Vector3(pierLoc.x, 0.35, -18);
      const pMat = new BABYLON.StandardMaterial("pierMat", this.scene);
      pMat.diffuseColor = new BABYLON.Color3(0.45, 0.26, 0.12);
      pier.material = pMat;

      this.pirateShip = BABYLON.MeshBuilder.CreateBox("pirateHull", { width: 8.5, height: 2.4, depth: 3.6 }, this.scene);
      this.pirateShip.position = new BABYLON.Vector3(28, 0.8, -32);
      const sMat = new BABYLON.StandardMaterial("shipMat", this.scene);
      sMat.diffuseColor = new BABYLON.Color3(0.32, 0.16, 0.08);
      this.pirateShip.material = sMat;

      const sail = BABYLON.MeshBuilder.CreateBox("pirateSail", { width: 0.3, height: 4.8, depth: 3.4 }, this.scene);
      sail.parent = this.pirateShip;
      sail.position = new BABYLON.Vector3(0, 3.3, 0);
      const sailMat = new BABYLON.StandardMaterial("sailMat", this.scene);
      sailMat.diffuseColor = new BABYLON.Color3(0.1, 0.1, 0.12);
      sail.material = sailMat;

      const label = this.createLabelPlane(pierLoc.label, 8.2, 2.0);
      label.position = new BABYLON.Vector3(pierLoc.x, 4.2, pierLoc.z);
    }
  }

  createOrUpdateAvatar(id, data, isLocal = false) {
    let av = this.avatars[id];
    if (!av) {
      const root = new BABYLON.TransformNode("avRoot_" + id, this.scene);

      // Tronco articulado para permitir inclinar ao nadar
      const torso = new BABYLON.TransformNode("avTorso_" + id, this.scene);
      torso.parent = root;

      const body = BABYLON.MeshBuilder.CreateCylinder("avBody_" + id, { height: 1.05, diameterTop: 0.48, diameterBottom: 0.56 }, this.scene);
      body.parent = torso;
      body.position.y = 0.75;
      const bMat = new BABYLON.StandardMaterial("avBMat_" + id, this.scene);
      bMat.diffuseColor = BABYLON.Color3.FromHexString(data.color || "#2563eb");
      body.material = bMat;

      const head = BABYLON.MeshBuilder.CreateSphere("avHead_" + id, { diameter: 0.52 }, this.scene);
      head.parent = torso;
      head.position.y = 1.52;
      const hMat = new BABYLON.StandardMaterial("avHMat_" + id, this.scene);
      hMat.diffuseColor = new BABYLON.Color3(0.96, 0.78, 0.64);
      head.material = hMat;

      // Braços esquerdo e direito para braçadas de nado / guidão de patinete / bola
      const leftArm = BABYLON.MeshBuilder.CreateCylinder("avLArm_" + id, { height: 0.72, diameter: 0.16 }, this.scene);
      leftArm.parent = torso;
      leftArm.position.set(-0.36, 0.92, 0);
      leftArm.material = hMat;

      const rightArm = BABYLON.MeshBuilder.CreateCylinder("avRArm_" + id, { height: 0.72, diameter: 0.16 }, this.scene);
      rightArm.parent = torso;
      rightArm.position.set(0.36, 0.92, 0);
      rightArm.material = hMat;

      // Prancha de Surf
      const surfboard = BABYLON.MeshBuilder.CreateBox("surf_" + id, { width: 0.7, height: 0.08, depth: 2.1 }, this.scene);
      surfboard.parent = root;
      surfboard.position.y = 0.08;
      const sbMat = new BABYLON.StandardMaterial("sbMat_" + id, this.scene);
      sbMat.diffuseColor = new BABYLON.Color3(0.98, 0.8, 0.1);
      surfboard.material = sbMat;
      surfboard.setEnabled(false);

      // Patinete 3D (base + haste + guidão + 2 rodas)
      const scooterGroup = new BABYLON.TransformNode("scooter_" + id, this.scene);
      scooterGroup.parent = root;
      const deck = BABYLON.MeshBuilder.CreateBox("scDeck_" + id, { width: 0.28, height: 0.06, depth: 1.15 }, this.scene);
      deck.parent = scooterGroup;
      deck.position.y = 0.12;
      const stem = BABYLON.MeshBuilder.CreateCylinder("scStem_" + id, { height: 1.05, diameter: 0.07 }, this.scene);
      stem.parent = scooterGroup;
      stem.position.set(0, 0.62, 0.45);
      const handleBar = BABYLON.MeshBuilder.CreateCylinder("scBar_" + id, { height: 0.55, diameter: 0.06 }, this.scene);
      handleBar.parent = scooterGroup;
      handleBar.rotation.z = Math.PI / 2;
      handleBar.position.set(0, 1.12, 0.45);
      const scMat = new BABYLON.StandardMaterial("scMat_" + id, this.scene);
      scMat.diffuseColor = new BABYLON.Color3(0.1, 0.85, 0.45);
      deck.material = scMat;
      stem.material = scMat;
      handleBar.material = scMat;
      scooterGroup.setEnabled(false);

      // Paraglider colorido (velame arqueado + cabos)
      const gliderGroup = new BABYLON.TransformNode("glider_" + id, this.scene);
      gliderGroup.parent = root;
      const canopy = BABYLON.MeshBuilder.CreateCylinder("glCanopy_" + id, { diameter: 5.4, height: 2.2, tessellation: 18, arc: 0.5 }, this.scene);
      canopy.parent = gliderGroup;
      canopy.rotation.z = Math.PI / 2;
      canopy.rotation.y = Math.PI / 2;
      canopy.position.y = 3.2;
      const gMat = new BABYLON.StandardMaterial("gMat_" + id, this.scene);
      gMat.diffuseColor = new BABYLON.Color3(0.96, 0.35, 0.12);
      gMat.backFaceCulling = false;
      canopy.material = gMat;
      gliderGroup.setEnabled(false);

      // Bola de Praia para atividade de jogar bola na areia
      const beachBall = BABYLON.MeshBuilder.CreateSphere("ball_" + id, { diameter: 0.48 }, this.scene);
      beachBall.parent = root;
      beachBall.position.set(0, 1.2, 1.3);
      const ballMat = new BABYLON.StandardMaterial("ballMat_" + id, this.scene);
      ballMat.diffuseColor = new BABYLON.Color3(0.98, 0.85, 0.15);
      beachBall.material = ballMat;
      beachBall.setEnabled(false);

      const nameTag = this.createLabelPlane(data.name || "Aluno", 4.2, 1.0, "rgba(15,23,42,0.75)", "#ffffff", 34);
      nameTag.parent = root;
      nameTag.position.y = 2.45;

      av = { root, torso, body, head, leftArm, rightArm, hMat, surfboard, scooterGroup, gliderGroup, beachBall };
      this.avatars[id] = av;
    }

    const state = data.state || "walking";
    let posX = data.x || 0;
    let posY = data.y || 0.22;
    let posZ = data.z || 4;
    let rotY = data.rotY || 0;

    // 1. Se estiver no Barco Pirata: acompanha o navio além das boias
    if (state === "boating" && this.pirateShip) {
      posX = this.pirateShip.position.x;
      posY = this.pirateShip.position.y + 1.45;
      posZ = this.pirateShip.position.z;
      rotY = 0; // Olhando de frente para a praia (+Z)
    }

    // 2. Se estiver voando de Paraglider: sobe até 26m de altura e plana sobre a orla
    if (state === "paragliding") {
      posY = 25.5 + Math.sin(this.animClock * 1.8) * 1.2;
      posX = -54 + ((this.animClock * 4.5) % 90);
      posZ = -8 + Math.sin(this.animClock * 0.9) * 8;
      rotY = Math.PI / 2;
    }

    av.root.position.set(posX, posY, posZ);
    av.root.rotation.y = rotY;

    // Reset de rotações corporais
    av.torso.rotation.x = 0;
    av.leftArm.rotation.x = 0;
    av.rightArm.rotation.x = 0;
    av.surfboard.setEnabled(state === "surfing");
    av.scooterGroup.setEnabled(state === "scooter");
    av.gliderGroup.setEnabled(state === "paragliding");
    av.beachBall.setEnabled(state === "playing_ball");

    // 3. Animação de Nado (braçadas alternadas e corpo horizontal na água)
    if (state === "swimming") {
      av.root.position.y = -0.15 + Math.sin(this.animClock * 4) * 0.08;
      av.torso.rotation.x = Math.PI / 2.2;
      av.leftArm.rotation.x = Math.sin(this.animClock * 6) * 1.5;
      av.rightArm.rotation.x = -Math.sin(this.animClock * 6) * 1.5;
    }

    // 4. Animação de Patinete (mãos no guidão e leve elevação sobre a base)
    if (state === "scooter") {
      av.torso.position.y = 0.14;
      av.leftArm.rotation.x = -0.85;
      av.rightArm.rotation.x = -0.85;
    } else {
      av.torso.position.y = 0;
    }

    // 5. Animação de Jogar Bola na Areia (bola quicando/rebatida e braços erguidos)
    if (state === "playing_ball") {
      const bounce = Math.abs(Math.sin(this.animClock * 4.5));
      av.beachBall.position.set(Math.sin(this.animClock * 2.2) * 0.9, 0.4 + bounce * 2.2, 1.6);
      av.leftArm.rotation.x = -1.2 - bounce * 0.6;
      av.rightArm.rotation.x = -1.2 - bounce * 0.6;
    }

    // Vermelhidão de insolação
    if ((data.sunburn || 0) > 60) {
      av.hMat.diffuseColor = new BABYLON.Color3(0.92, 0.32, 0.32);
    } else {
      av.hMat.diffuseColor = new BABYLON.Color3(0.96, 0.78, 0.64);
    }

    // Controle Inteligente de Câmera para o jogador local
    if (isLocal && this.cameraMode === "follow") {
      this.camera.target = new BABYLON.Vector3(av.root.position.x, av.root.position.y + 1.5, av.root.position.z);

      if (state === "boating") {
        // CÂMERA DO BARCO PIRATA: vira 180° (alpha = +PI/2) para ver a PRAIA e os prédios de frente!
        this.camera.alpha = BABYLON.Scalar.Lerp(this.camera.alpha, Math.PI / 2, 0.08);
        this.camera.beta = BABYLON.Scalar.Lerp(this.camera.beta, 1.18, 0.08);
        this.camera.radius = BABYLON.Scalar.Lerp(this.camera.radius, 18, 0.08);
      } else if (state === "paragliding") {
        // CÂMERA DO PARAGLIDER: afasta o zoom para mostrar o velame e toda a orla abaixo
        this.camera.radius = BABYLON.Scalar.Lerp(this.camera.radius, 36, 0.08);
        this.camera.beta = BABYLON.Scalar.Lerp(this.camera.beta, 1.05, 0.08);
      } else {
        // Visão padrão atrás do personagem
        this.camera.alpha = BABYLON.Scalar.Lerp(this.camera.alpha, -Math.PI / 2, 0.08);
        this.camera.radius = BABYLON.Scalar.Lerp(this.camera.radius, this.camRadius, 0.08);
      }
    }
  }

  removeRemoteAvatar(id) {
    if (this.avatars[id]) {
      this.avatars[id].root.dispose();
      delete this.avatars[id];
    }
  }

  updateAtmosphere(hour, isRaining) {
    if (isRaining) {
      this.scene.clearColor = new BABYLON.Color4(0.32, 0.38, 0.45, 1);
      this.sunLight.intensity = 0.45;
      this.hemiLight.intensity = 0.55;
      return;
    }

    if (hour >= 6 && hour < 17) {
      this.scene.clearColor = new BABYLON.Color4(0.45, 0.78, 0.98, 1);
      this.sunLight.intensity = 1.2;
      this.hemiLight.intensity = 0.85;
    } else if (hour >= 17 && hour < 19.5) {
      this.scene.clearColor = new BABYLON.Color4(0.92, 0.52, 0.32, 1);
      this.sunLight.intensity = 0.85;
      this.hemiLight.intensity = 0.7;
    } else {
      this.scene.clearColor = new BABYLON.Color4(0.05, 0.08, 0.18, 1);
      this.sunLight.intensity = 0.25;
      this.hemiLight.intensity = 0.45;
    }
  }

  startRenderLoop(onTick) {
    let lastTime = performance.now();
    this.engine.runRenderLoop(() => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;
      this.animClock += dt;

      if (this.ferrisWheel) {
        this.ferrisWheel.rotation.x += dt * 0.28;
      }
      if (this.pirateShip) {
        this.pirateShip.position.x = Math.sin(now * 0.00032) * 32;
        this.pirateShip.rotation.z = Math.sin(now * 0.0025) * 0.05;
      }
      if (this.cameraMode === "cinematic") {
        this.camera.alpha += dt * 0.18;
      }

      if (onTick) onTick(dt);
      this.scene.render();
    });
  }
}
