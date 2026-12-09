// ============================================================================
// CENÁRIO 3D DO LITORAL (THREE.JS) — ORLA, MAR COM BOIAS, PRÉDIOS E AVATARES
// ============================================================================

class LitoralWorld3D {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7dd3fc);
    this.scene.fog = new THREE.Fog(0x7dd3fc, 55, 140);

    this.camera = new THREE.PerspectiveCamera(
      55,
      window.innerWidth / window.innerHeight,
      0.1,
      250
    );
    this.camera.position.set(0, 18, 28);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.container.appendChild(this.renderer.domElement);

    this.remoteAvatars = {};
    this.beachKitGroup = null;
    this.buoys = [];
    this.seaMesh = null;

    this.setupLights();
    this.buildEnvironment();
    this.buildLocations();

    window.addEventListener("resize", () => this.onResize());
  }

  setupLights() {
    const hemi = new THREE.HemisphereLight(0xffffff, 0xfde68a, 0.75);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.0);
    this.sunLight.position.set(25, 45, 20);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.scene.add(this.sunLight);
  }

  updateLightingByHour(hour) {
    if (hour >= 18 || hour < 6) {
      this.scene.background.setHex(0x0f172a);
      this.scene.fog.color.setHex(0x0f172a);
      this.sunLight.intensity = 0.35;
    } else if (hour >= 16.5) {
      this.scene.background.setHex(0xfb923c);
      this.scene.fog.color.setHex(0xfb923c);
      this.sunLight.intensity = 0.75;
    } else {
      this.scene.background.setHex(0x7dd3fc);
      this.scene.fog.color.setHex(0x7dd3fc);
      this.sunLight.intensity = 1.05;
    }
  }

  buildEnvironment() {
    // 1. Gramado / Área Urbana e Camping (z: -36 a -9)
    const cityGround = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 28),
      new THREE.MeshLambertMaterial({ color: 0x4ade80 })
    );
    cityGround.rotation.x = -Math.PI / 2;
    cityGround.position.set(0, 0, -23);
    cityGround.receiveShadow = true;
    this.scene.add(cityGround);

    // 2. Calçadão da Orla (z: -9 a -6)
    const boardwalk = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 3.2),
      new THREE.MeshLambertMaterial({ color: 0xd6d3d1 })
    );
    boardwalk.rotation.x = -Math.PI / 2;
    boardwalk.position.set(0, 0.03, -7.5);
    boardwalk.receiveShadow = true;
    this.scene.add(boardwalk);

    // 3. Faixa de Areia da Praia (z: -6 a +10)
    const sand = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 16),
      new THREE.MeshLambertMaterial({ color: 0xfde047 })
    );
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(0, 0.01, 2);
    sand.receiveShadow = true;
    this.scene.add(sand);

    // 4. Oceano (z: +10 a +42)
    this.seaMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 32, 24, 12),
      new THREE.MeshPhongMaterial({
        color: 0x0284c7,
        shininess: 80,
        transparent: true,
        opacity: 0.9
      })
    );
    this.seaMesh.rotation.x = -Math.PI / 2;
    this.seaMesh.position.set(0, -0.05, 26);
    this.scene.add(this.seaMesh);

    // 5. Linha de Boias de Segurança no Mar (z = GAME_RULES.SEA_SAFE_Z_LIMIT)
    const buoyGeo = new THREE.SphereGeometry(0.45, 12, 12);
    const buoyRed = new THREE.MeshLambertMaterial({ color: 0xef4444 });
    const buoyYellow = new THREE.MeshLambertMaterial({ color: 0xfacc15 });

    for (let x = -38; x <= 38; x += 3.5) {
      const buoy = new THREE.Mesh(buoyGeo, Math.abs(x) % 7 === 0 ? buoyRed : buoyYellow);
      buoy.position.set(x, 0.15, GAME_RULES.SEA_SAFE_Z_LIMIT);
      this.scene.add(buoy);
      this.buoys.push(buoy);
    }

    // 6. Coqueiros decorativos na orla
    for (let x = -34; x <= 34; x += 8.5) {
      if (Math.abs(x) < 4) continue;
      this.createPalmTree(x, -6.2);
    }
  }

  createPalmTree(x, z) {
    const group = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.35, 4.5, 8),
      new THREE.MeshLambertMaterial({ color: 0x78350f })
    );
    trunk.position.y = 2.25;
    trunk.castShadow = true;
    group.add(trunk);

    const leafMat = new THREE.MeshLambertMaterial({ color: 0x15803d });
    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.4, 5), leafMat);
      leaf.position.y = 4.6;
      leaf.rotation.z = 0.9;
      leaf.rotation.y = (i * Math.PI * 2) / 5;
      group.add(leaf);
    }
    group.position.set(x, 0, z);
    this.scene.add(group);
  }

  buildLocations() {
    MAP_LOCATIONS.forEach((loc) => {
      const group = new THREE.Group();

      // Estrutura principal do local
      let h = 3.2, w = 5.2, d = 4.4;
      if (loc.id === "hotel") { h = 8.5; w = 7.5; d = 5.5; }
      if (loc.id === "camping") { h = 1.6; w = 5.5; d = 5.0; }
      if (loc.id === "beachtennis" || loc.id === "ginasio") { h = 0.3; w = 6.5; d = 4.5; }
      if (loc.id === "guardavidas") { h = 3.6; w = 2.2; d = 2.2; }

      const building = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshLambertMaterial({ color: loc.color })
      );
      building.position.y = h / 2;
      building.castShadow = true;
      building.receiveShadow = true;
      group.add(building);

      // Roda Gigante decorativa no Pier
      if (loc.id === "passeios") {
        const wheel = new THREE.Mesh(
          new THREE.TorusGeometry(3.4, 0.25, 8, 24),
          new THREE.MeshLambertMaterial({ color: 0xf43f5e })
        );
        wheel.position.set(0, 5.2, 0);
        group.add(wheel);
      }

      // Anel luminoso no chão indicando zona de interação
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(loc.radius - 0.35, loc.radius, 32),
        new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      group.add(ring);

      group.position.set(loc.x, 0, loc.z);
      this.scene.add(group);
    });
  }

  // Cria modelo articulado humano estilizado
  createHumanAvatar(colorHex, labelName) {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color: colorHex });
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xfdba74 });

    // Tronco
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.15, 0.5), bodyMat);
    torso.position.y = 1.45;
    torso.castShadow = true;
    group.add(torso);

    // Cabeça
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 14), skinMat);
    head.position.y = 2.35;
    head.castShadow = true;
    group.add(head);

    // Pernas
    const legGeo = new THREE.BoxGeometry(0.32, 0.85, 0.35);
    const leftLeg = new THREE.Mesh(legGeo, bodyMat);
    leftLeg.position.set(-0.24, 0.45, 0);
    const rightLeg = new THREE.Mesh(legGeo, bodyMat);
    rightLeg.position.set(0.24, 0.45, 0);
    group.add(leftLeg, rightLeg);

    // Braços
    const armGeo = new THREE.BoxGeometry(0.25, 0.9, 0.25);
    const leftArm = new THREE.Mesh(armGeo, skinMat);
    leftArm.position.set(-0.62, 1.45, 0);
    const rightArm = new THREE.Mesh(armGeo, skinMat);
    rightArm.position.set(0.62, 1.45, 0);
    group.add(leftArm, rightArm);

    // Placa com o nome sobre a cabeça
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fillRect(10, 10, 236, 44);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 24px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(labelName || "Aluno", 128, 40);

    const spriteTex = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: spriteTex }));
    sprite.position.y = 3.15;
    sprite.scale.set(2.6, 0.65, 1);
    group.add(sprite);

    group.userData = { torso, head, leftLeg, rightLeg, leftArm, rightArm };
    return group;
  }

  initLocalPlayer(colorHex, name) {
    this.localAvatar = this.createHumanAvatar(colorHex, name);
    this.localAvatar.position.set(0, 0, -7.5);
    this.scene.add(this.localAvatar);
  }

  updateLocalPlayer(x, z, rotY, isMoving, isDragging, timeSec) {
    if (!this.localAvatar) return;
    this.localAvatar.position.set(x, z > 10 ? -0.35 : 0, z);
    this.localAvatar.rotation.y = rotY;

    const { torso, head, leftLeg, rightLeg, leftArm, rightArm } = this.localAvatar.userData;

    // Postura "andando se arrastando" quando perdeu horário da refeição
    if (isDragging) {
      torso.rotation.x = 0.45;
      head.position.z = 0.35;
      head.position.y = 2.15;
    } else {
      torso.rotation.x = 0;
      head.position.z = 0;
      head.position.y = 2.35;
    }

    if (isMoving) {
      const speed = isDragging ? 4 : 9;
      const swing = Math.sin(timeSec * speed) * 0.55;
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.7;
      rightArm.rotation.x = swing * 0.7;
    } else {
      leftLeg.rotation.x = 0;
      rightLeg.rotation.x = 0;
      leftArm.rotation.x = 0;
      rightArm.rotation.x = 0;
    }

    // Câmera segue suavemente o jogador
    this.camera.position.x += (x - this.camera.position.x) * 0.1;
    this.camera.position.z += (z + 18 - this.camera.position.z) * 0.1;
    this.camera.lookAt(x, 1.2, z - 2);
  }

  // Monta Guarda-Sol e Cadeira na areia
  deployBeachKit(x, z) {
    if (this.beachKitGroup) {
      this.scene.remove(this.beachKitGroup);
    }
    const group = new THREE.Group();

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8),
      new THREE.MeshLambertMaterial({ color: 0xffffff })
    );
    pole.position.y = 1.4;
    group.add(pole);

    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(2.3, 0.9, 12),
      new THREE.MeshLambertMaterial({ color: 0xef4444 })
    );
    canopy.position.y = 2.7;
    group.add(canopy);

    const chair = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.5, 1.1),
      new THREE.MeshLambertMaterial({ color: 0x0284c7 })
    );
    chair.position.set(0.8, 0.25, 0.4);
    group.add(chair);

    group.position.set(x, 0, z);
    this.scene.add(group);
    this.beachKitGroup = group;
    return { x, z };
  }

  syncRemotePlayers(playersMap, localUid) {
    // Remove avatares que saíram
    Object.keys(this.remoteAvatars).forEach((uid) => {
      if (!playersMap[uid] || uid === localUid) {
        this.scene.remove(this.remoteAvatars[uid]);
        delete this.remoteAvatars[uid];
      }
    });

    // Atualiza ou cria colegas na sala
    Object.entries(playersMap).forEach(([uid, data]) => {
      if (uid === localUid || !data) return;
      if (!this.remoteAvatars[uid]) {
        const av = this.createHumanAvatar(data.color || "#0ea5e9", data.name || "Colega");
        this.scene.add(av);
        this.remoteAvatars[uid] = av;
      }
      const av = this.remoteAvatars[uid];
      av.position.x += ((data.x || 0) - av.position.x) * 0.25;
      av.position.z += ((data.z || -7.5) - av.position.z) * 0.25;
      av.rotation.y = data.rotY || 0;
    });
  }

  animateScene(timeSec) {
    // Balanço suave das boias no mar
    this.buoys.forEach((b, idx) => {
      b.position.y = 0.12 + Math.sin(timeSec * 3 + idx) * 0.08;
    });
    this.renderer.render(this.scene, this.camera);
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
