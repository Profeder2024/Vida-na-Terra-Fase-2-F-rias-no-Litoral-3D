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

  // Libera o botão em 2 segundos caso o Firebase demore ou falhe
  const timer = setTimeout(() => {
    if (enterBtn.disabled) {
      unlock("⚠️ Modo Local Ativo (pronto para jogar).");
    }
  }, 2000);

  try {
    if (typeof firebase === "undefined" || !firebaseConfig.apiKey || firebaseConfig.apiKey.includes("SUA_API_KEY")) {
      clearTimeout(timer);
      unlock("⚠️ Modo Local Ativo.");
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
        unlock("⚠️ Modo Local Ativo (" + (err.code || "sem rede") + ").");
      });
  } catch (e) {
    clearTimeout(timer);
    unlock("⚠️ Modo Local Ativo.");
  }
}
