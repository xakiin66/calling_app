(function () {
  "use strict";

  // ─── State ────────────────────────────────────────────────
  let localStream = null;
  let peerConnection = null;
  let currentPeer = null;
  let currentPeerName = null;
  let isCaller = false;
  let callLogName = null;
  let callStartTime = null;
  let allUsers = [];
  let timerInterval = null;
  let isMuted = false;

  // LAN only — no TURN needed
  const ICE_SERVERS = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
    ],
  };

  // ─── Styles ───────────────────────────────────────────────
  function injectStyles() {
    const css = `
      /* ── Floating call button (bottom-right) ── */
      #ca-btn {
        position:fixed;bottom:24px;right:24px;z-index:9998;
        background:#4CAF50;color:#fff;border:none;border-radius:50%;
        width:56px;height:56px;font-size:24px;cursor:pointer;
        box-shadow:0 4px 16px rgba(0,0,0,0.3);transition:background 0.2s;
      }
      #ca-btn:hover{background:#43a047;}

      #ca-panel {
        display:none;position:fixed;bottom:90px;right:24px;
        background:#fff;border-radius:14px;padding:16px;width:290px;
        max-height:480px;overflow-y:auto;
        box-shadow:0 4px 24px rgba(0,0,0,0.18);z-index:9998;
      }
      #ca-panel h4{margin:0 0 4px;font-size:15px;color:#333;}
      #ca-lan-badge {
        display:inline-block;background:#e3f2fd;color:#1565c0;
        font-size:10px;padding:2px 8px;border-radius:20px;
        margin-bottom:12px;font-weight:500;
      }
      #ca-search {
        width:100%;padding:7px 10px;border-radius:8px;
        border:1px solid #ddd;margin-bottom:10px;
        font-size:13px;box-sizing:border-box;outline:none;
      }
      #ca-search:focus{border-color:#4CAF50;}
      #ca-tabs{display:flex;gap:8px;margin-bottom:12px;}
      .ca-tab {
        flex:1;padding:6px;border:none;border-radius:8px;
        background:#f0f0f0;cursor:pointer;font-size:12px;transition:background 0.2s;
      }
      .ca-tab.active{background:#4CAF50;color:#fff;}
      .ca-user-item {
        padding:9px 10px;border-radius:9px;cursor:pointer;
        display:flex;align-items:center;gap:10px;font-size:13px;
        transition:background 0.15s;
      }
      .ca-user-item:hover{background:#f5f5f5;}
      .ca-user-item.offline{opacity:0.55;cursor:default;}
      .ca-avatar {
        position:relative;width:36px;height:36px;border-radius:50%;
        background:#4CAF50;color:#fff;display:flex;align-items:center;
        justify-content:center;font-weight:bold;font-size:15px;flex-shrink:0;
      }
      .ca-avatar img{width:36px;height:36px;border-radius:50%;object-fit:cover;}
      .ca-status-dot {
        position:absolute;bottom:0;right:0;
        width:11px;height:11px;border-radius:50%;border:2px solid #fff;
      }
      .ca-status-dot.online{background:#4CAF50;}
      .ca-status-dot.offline{background:#bbb;}
      .ca-user-info{display:flex;flex-direction:column;gap:1px;flex:1;overflow:hidden;}
      .ca-name{font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
      .ca-status-text{font-size:11px;}
      .ca-status-text.online{color:#4CAF50;}
      .ca-status-text.offline{color:#bbb;}
      .ca-call-btn{
        background:#4CAF50;color:#fff;border:none;border-radius:50%;
        width:34px;height:34px;font-size:15px;cursor:pointer;flex-shrink:0;
        display:flex;align-items:center;justify-content:center;
        box-shadow:0 2px 6px rgba(76,175,80,0.4);transition:background 0.15s,transform 0.1s;
      }
      .ca-call-btn:hover{background:#43a047;transform:scale(1.08);}
      .ca-call-btn:active{transform:scale(0.95);}
      .ca-empty{color:#aaa;font-size:13px;text-align:center;padding:20px 0;margin:0;}
      #ca-incoming {
        display:none;position:fixed;top:50%;left:50%;
        transform:translate(-50%,-50%);
        background:#fff;padding:28px 32px;border-radius:18px;
        box-shadow:0 8px 40px rgba(0,0,0,0.22);z-index:99999;
        text-align:center;min-width:280px;
      }
      .ca-ring{font-size:48px;display:inline-block;animation:ca-ring 0.5s infinite alternate;}
      @keyframes ca-ring{from{transform:rotate(-15deg);}to{transform:rotate(15deg);}}
      #ca-incoming h3{margin:12px 0 4px;font-size:20px;}
      #ca-incoming p{color:#888;font-size:13px;margin:0 0 20px;}
      .ca-incoming-btns{display:flex;gap:24px;justify-content:center;}
      .ca-incoming-btns button{
        border:none;border-radius:50%;width:60px;height:60px;
        font-size:24px;cursor:pointer;transition:transform 0.15s;
        box-shadow:0 4px 12px rgba(0,0,0,0.15);
      }
      .ca-incoming-btns button:hover{transform:scale(1.1);}
      #ca-accept-btn{background:#4CAF50;}
      #ca-reject-btn{background:#f44336;}
      #ca-active-bar {
        display:none;position:fixed;top:16px;left:50%;
        transform:translateX(-50%);
        background:#1a1a2e;color:#fff;padding:10px 20px;
        border-radius:50px;z-index:99999;
        align-items:center;gap:16px;font-size:14px;
        box-shadow:0 4px 20px rgba(0,0,0,0.3);white-space:nowrap;
      }
      .ca-pulse{
        width:10px;height:10px;border-radius:50%;background:#4CAF50;
        animation:ca-pulse 1.2s infinite;flex-shrink:0;
      }
      @keyframes ca-pulse{
        0%{box-shadow:0 0 0 0 rgba(76,175,80,0.7);}
        70%{box-shadow:0 0 0 8px rgba(76,175,80,0);}
        100%{box-shadow:0 0 0 0 rgba(76,175,80,0);}
      }
      #ca-timer{font-variant-numeric:tabular-nums;color:#a5d6a7;min-width:42px;}
      #ca-mute-btn{
        border:none;background:#333;color:#fff;border-radius:50%;
        width:36px;height:36px;font-size:16px;cursor:pointer;transition:background 0.2s;
      }
      #ca-mute-btn.muted{background:#ff9800;}
      #ca-end-btn{
        border:none;background:#f44336;color:#fff;border-radius:50%;
        width:36px;height:36px;font-size:16px;cursor:pointer;transition:background 0.2s;
      }
      #ca-overlay{
        display:none;position:fixed;inset:0;
        background:rgba(0,0,0,0.35);z-index:99997;
      }
      .ca-log-item{
        padding:9px 10px;display:flex;flex-direction:column;gap:3px;
        border-bottom:1px solid #f0f0f0;font-size:13px;
      }
      .ca-log-item:last-child{border-bottom:none;}
      .ca-log-top{display:flex;align-items:center;gap:8px;}
      .ca-log-peer{flex:1;font-weight:500;}
      .ca-log-meta{font-size:11px;color:#aaa;padding-left:24px;}
      .ca-divider{
        font-size:11px;color:#aaa;text-align:center;
        margin:8px 0 4px;text-transform:uppercase;letter-spacing:0.5px;
      }

      /* ── Ringing status shown to caller ── */
      #ca-calling-status {
        font-size:12px;color:#a5d6a7;
        margin-left:4px;letter-spacing:0.3px;
      }
    `;
    const el = document.createElement("style");
    el.innerHTML = css;
    document.head.appendChild(el);
  }

  // ─── HTML ─────────────────────────────────────────────────
  function injectHTML() {
    document.body.insertAdjacentHTML("beforeend", `
      <div id="ca-overlay"></div>

      <!--
        ╔══════════════════════════════════╗
        ║  📞 GREEN BUTTON — bottom right  ║
        ║  Click it to open the call panel ║
        ╚══════════════════════════════════╝
      -->
      <button id="ca-btn" title="Open Calling App">📞</button>

      <div id="ca-panel">
        <h4>📞 Calling App</h4>
        <span id="ca-lan-badge">🏠 LAN Mode</span>
        <div id="ca-tabs">
          <button class="ca-tab active" onclick="CallingApp.showTab('users')">👥 Users</button>
          <button class="ca-tab" onclick="CallingApp.showTab('logs')">📋 Logs</button>
        </div>
        <input id="ca-search" type="text" placeholder="🔍 Search users..."
          oninput="CallingApp.filterUsers(this.value)" />
        <div id="ca-user-list"><p class="ca-empty">Loading...</p></div>
        <div id="ca-log-list" style="display:none;"></div>
      </div>

      <div id="ca-incoming">
        <span class="ca-ring">📲</span>
        <h3 id="ca-caller-name">Unknown</h3>
        <p>Incoming audio call...</p>
        <div class="ca-incoming-btns">
          <button id="ca-accept-btn" onclick="CallingApp.acceptCall()" title="Accept">✅</button>
          <button id="ca-reject-btn" onclick="CallingApp.rejectCall()" title="Reject">❌</button>
        </div>
      </div>

      <div id="ca-active-bar">
        <div class="ca-pulse"></div>
        <span>🔊 <b id="ca-peer-label">...</b></span>
        <span id="ca-calling-status"></span>
        <span id="ca-timer">00:00</span>
        <button id="ca-mute-btn" onclick="CallingApp.toggleMute()" title="Mute">🎙️</button>
        <button id="ca-end-btn" onclick="CallingApp.endCall()" title="End Call">📵</button>
      </div>

      <audio id="ca-local-audio" autoplay muted></audio>
      <audio id="ca-remote-audio" autoplay></audio>
    `);
  }

  // ─── Panel ────────────────────────────────────────────────
  function togglePanel() {
    const panel = document.getElementById("ca-panel");
    const isOpen = panel.style.display === "block";
    panel.style.display = isOpen ? "none" : "block";

    if (!isOpen) loadUsers();
  }

  function closePanel() {
    document.getElementById("ca-panel").style.display = "none";
  }

  // ─── Tabs ─────────────────────────────────────────────────
  function showTab(tab) {
    document.querySelectorAll(".ca-tab").forEach((t, i) => {
      t.classList.toggle("active",
        (i === 0 && tab === "users") || (i === 1 && tab === "logs")
      );
    });
    const isUsers = tab === "users";
    document.getElementById("ca-user-list").style.display = isUsers ? "block" : "none";
    document.getElementById("ca-log-list").style.display  = isUsers ? "none"  : "block";
    document.getElementById("ca-search").style.display    = isUsers ? "block" : "none";
    if (!isUsers) loadLogs();
  }

  // ─── Users ────────────────────────────────────────────────
  function loadUsers() {
    document.getElementById("ca-user-list").innerHTML =
      "<p class='ca-empty'>Loading...</p>";
    frappe.call({
      method: "calling_app.api.calling.get_online_users_with_status",
      callback(r) {
        allUsers = r.message || [];
        renderUsers(allUsers);
      }
    });
  }

  function renderUsers(users) {
    const list = document.getElementById("ca-user-list");
    if (!users.length) {
      list.innerHTML = "<p class='ca-empty'>No users found.</p>";
      return;
    }

    const online  = users.filter(u => u.is_online);
    const offline = users.filter(u => !u.is_online);

    function userHTML(u) {
      const name = u.full_name || u.name;
      const initials = name.charAt(0).toUpperCase();
      const isOnline = u.is_online;
      const avatarInner = u.user_image
        ? `<img src="${u.user_image}" alt="${name}" />`
        : initials;
      return `
        <div class="ca-user-item ${isOnline ? "" : "offline"}">
          <div class="ca-avatar">
            ${avatarInner}
            <span class="ca-status-dot ${isOnline ? "online" : "offline"}"></span>
          </div>
          <div class="ca-user-info">
            <span class="ca-name">${name}</span>
            <span class="ca-status-text ${isOnline ? "online" : "offline"}">
              ${isOnline ? "● Online" : "● Offline"}
            </span>
          </div>
          ${isOnline
            ? `<button class="ca-call-btn"
                onclick="CallingApp.startCall('${u.name}','${name}',true)"
                title="Call ${name}">📞</button>`
            : `<span style="font-size:11px;color:#bbb;">Offline</span>`}
        </div>`;
    }

    let html = "";
    if (online.length) {
      html += `<div class="ca-divider">🟢 Online (${online.length})</div>`;
      html += online.map(userHTML).join("");
    }
    if (offline.length) {
      html += `<div class="ca-divider">⚫ Offline (${offline.length})</div>`;
      html += offline.map(userHTML).join("");
    }
    list.innerHTML = html;
  }

  function filterUsers(query) {
    const q = query.toLowerCase();
    renderUsers(allUsers.filter(u =>
      (u.full_name || u.name).toLowerCase().includes(q)
    ));
  }

  // ─── Call Logs ────────────────────────────────────────────
  function loadLogs() {
    const list = document.getElementById("ca-log-list");
    list.innerHTML = "<p class='ca-empty'>Loading...</p>";
    frappe.call({
      method: "calling_app.api.calling.get_call_logs",
      callback(r) {
        const logs = r.message || [];
        if (!logs.length) {
          list.innerHTML = "<p class='ca-empty'>No call history yet.</p>";
          return;
        }
        const current = frappe.session.user;
        const colors = {
          Answered: "#4CAF50", Ended: "#4CAF50",
          Rejected: "#f44336", Missed: "#ff9800", Initiated: "#888"
        };
        list.innerHTML = logs.map(l => {
          const isOut = l.from_user === current;
          const peer  = isOut ? l.to_user : l.from_user;
          const dur   = l.duration ? `⏱ ${l.duration}s` : "";
          const time  = l.started_at
            ? frappe.datetime.str_to_user(l.started_at) : "";
          return `
            <div class="ca-log-item">
              <div class="ca-log-top">
                <span>${isOut ? "📤" : "📥"}</span>
                <span class="ca-log-peer">${peer}</span>
                <span style="font-size:11px;color:${colors[l.status]||"#888"};font-weight:500;">
                  ${l.status}
                </span>
              </div>
              <div class="ca-log-meta">${time} &nbsp; ${dur}</div>
            </div>`;
        }).join("");
      }
    });
  }

  // ─── Start Call ───────────────────────────────────────────
  async function startCall(toUser, fullName, isOnline) {
    if (!isOnline) {
      frappe.show_alert({ message: `${fullName} is offline.`, indicator: "orange" });
      return;
    }
    if (currentPeer) {
      frappe.show_alert({ message: "Already on a call.", indicator: "red" });
      return;
    }
    currentPeer = toUser;
    currentPeerName = fullName;
    isCaller = true;

    // Show ringing bar FIRST so user sees feedback immediately
    showCallerWaiting(fullName);
    closePanel();

    try {
      // Step 1: request mic — browser shows permission popup here
      await getLocalStream();

      // Step 2: set up WebRTC peer connection
      createPeerConnection();

      // Step 3: create call log in database
      const logRes = await frappe.call({
        method: "calling_app.api.calling.create_call_log",
        args: { to_user: toUser }
      });
      callLogName = logRes.message;

      // Step 4: create SDP offer and send to callee
      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);

      sendSignal(toUser, "call-request", JSON.stringify({
        sdp: offer,
        callerFullName: frappe.boot.user.full_name || frappe.session.user,
        call_log_name: callLogName,
      }));

      frappe.show_alert({ message: `📞 Calling ${fullName}…`, indicator: "green" });

      // Step 5: auto-cancel after 30s if no answer (Missed)
      window._callTimeout = setTimeout(() => {
        if (currentPeer) {
          frappe.show_alert({ message: `📵 ${fullName} didn't answer.`, indicator: "orange" });
          updateLog(callLogName, "Missed");
          sendSignal(toUser, "call-ended", "", callLogName);
          cleanup();
        }
      }, 30000);

    } catch (e) {
      console.error("CallingApp startCall error:", e);
      if (e.name === "NotAllowedError" || e.name === "PermissionDeniedError") {
        frappe.show_alert({ message: "❌ Microphone permission denied. Please allow mic access and try again.", indicator: "red" });
      } else if (e.name === "NotFoundError") {
        frappe.show_alert({ message: "❌ No microphone found on this device.", indicator: "red" });
      } else {
        frappe.show_alert({ message: "❌ Call failed: " + e.message, indicator: "red" });
      }
      cleanup();
    }
  }

  // ─── Accept Call ──────────────────────────────────────────
  async function acceptCall() {
    hideIncoming();
    const payload = window._pendingOffer;
    try {
      await getLocalStream();
      createPeerConnection();
      await peerConnection.setRemoteDescription(
        new RTCSessionDescription(payload.sdp)
      );
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);
      sendSignal(currentPeer, "answer", JSON.stringify({ sdp: answer }), callLogName);
      updateLog(callLogName, "Answered");
      // ✅ FIX #4: callee starts timer here (call is now live)
      showActiveBar(currentPeerName || currentPeer);
    } catch (e) {
      frappe.show_alert({ message: "Error: " + e.message, indicator: "red" });
      cleanup();
    }
  }

  // ─── Reject ───────────────────────────────────────────────
  function rejectCall() {
    sendSignal(currentPeer, "call-rejected", "", callLogName);
    updateLog(callLogName, "Rejected");
    hideIncoming();
    cleanup();
  }

  // ─── End Call ─────────────────────────────────────────────
  function endCall() {
    sendSignal(currentPeer, "call-ended", "", callLogName);
    updateLog(callLogName, "Ended");
    cleanup();
    frappe.show_alert({ message: "📵 Call ended", indicator: "red" });
  }

  // ─── Mute ─────────────────────────────────────────────────
  function toggleMute() {
    if (!localStream) return;
    isMuted = !isMuted;
    localStream.getAudioTracks().forEach(t => (t.enabled = !isMuted));
    const btn = document.getElementById("ca-mute-btn");
    btn.innerText = isMuted ? "🔇" : "🎙️";
    btn.classList.toggle("muted", isMuted);
    frappe.show_alert({
      message: isMuted ? "🔇 Muted" : "🎙️ Unmuted",
      indicator: isMuted ? "orange" : "green"
    });
  }

  // ─── WebRTC ───────────────────────────────────────────────
  async function getLocalStream() {
    localStream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: false
    });
    document.getElementById("ca-local-audio").srcObject = localStream;
  }

  function createPeerConnection() {
    peerConnection = new RTCPeerConnection(ICE_SERVERS);

    localStream.getTracks().forEach(t =>
      peerConnection.addTrack(t, localStream)
    );

    peerConnection.ontrack = (e) => {
      document.getElementById("ca-remote-audio").srcObject = e.streams[0];
    };

    peerConnection.onicecandidate = (e) => {
      if (e.candidate) {
        sendSignal(
          currentPeer, "ice-candidate",
          JSON.stringify(e.candidate), callLogName
        );
      }
    };

    peerConnection.onconnectionstatechange = () => {
      const state = peerConnection?.connectionState;
      if (["disconnected", "failed", "closed"].includes(state)) {
        frappe.show_alert({ message: "⚠️ Call disconnected.", indicator: "red" });
        cleanup();
      }
    };
  }

  // ─── Timer ────────────────────────────────────────────────
  function startTimer() {
    callStartTime = Date.now();
    timerInterval = setInterval(() => {
      const s  = Math.floor((Date.now() - callStartTime) / 1000);
      const mm = String(Math.floor(s / 60)).padStart(2, "0");
      const ss = String(s % 60).padStart(2, "0");
      const el = document.getElementById("ca-timer");
      if (el) el.innerText = `${mm}:${ss}`;
    }, 1000);
  }

  function stopTimer() {
    clearInterval(timerInterval);
    timerInterval = null;
  }

  // ─── UI Helpers ───────────────────────────────────────────

  // ✅ FIX #4: caller sees "Ringing…" bar — no timer ticking yet
  function showCallerWaiting(name) {
    document.getElementById("ca-peer-label").innerText = name;
    document.getElementById("ca-calling-status").innerText = "🔔 Ringing…";
    document.getElementById("ca-timer").innerText = "";
    document.getElementById("ca-active-bar").style.display = "flex";
    document.getElementById("ca-mute-btn").innerText = "🎙️";
    document.getElementById("ca-mute-btn").classList.remove("muted");
    isMuted = false;
  }

  // ✅ FIX #4: called when call is actually answered — start timer now
  function showActiveBar(name) {
    document.getElementById("ca-peer-label").innerText = name;
    document.getElementById("ca-calling-status").innerText = "";
    document.getElementById("ca-active-bar").style.display = "flex";
    document.getElementById("ca-timer").innerText = "00:00";
    document.getElementById("ca-mute-btn").innerText = "🎙️";
    document.getElementById("ca-mute-btn").classList.remove("muted");
    isMuted = false;
    startTimer();
  }

  function hideIncoming() {
    document.getElementById("ca-incoming").style.display = "none";
    document.getElementById("ca-overlay").style.display = "none";
  }

  function cleanup() {
    // ✅ FIX #6: always clear the no-answer timeout
    clearTimeout(window._callTimeout);
    stopTimer();
    if (peerConnection) { peerConnection.close(); peerConnection = null; }
    if (localStream) {
      localStream.getTracks().forEach(t => t.stop());
      localStream = null;
    }
    document.getElementById("ca-active-bar").style.display = "none";
    document.getElementById("ca-remote-audio").srcObject = null;
    currentPeer     = null;
    currentPeerName = null;
    isCaller        = false;
    callLogName     = null;
    callStartTime   = null;
    isMuted         = false;
    window._pendingOffer = null;
  }

  // ─── Signaling ────────────────────────────────────────────
  function sendSignal(toUser, signalType, data, logName) {
    console.log("CallingApp sendSignal →", signalType, "to:", toUser);
    frappe.call({
      method: "calling_app.api.calling.send_call_signal",
      args: {
        to_user: toUser,
        signal_type: signalType,
        data: data || "",
        call_log_name: logName || "",
      }
    });
  }

  function updateLog(logName, status) {
    if (!logName) return;
    frappe.call({
      method: "calling_app.api.calling.update_call_log",
      args: { call_log_name: logName, status }
    });
  }

  function listenSignals() {
    frappe.realtime.on("call_signal", async (msg) => {
      const { from_user, signal_type, data, call_log_name } = msg;
      console.log("CallingApp received signal ←", signal_type, "from:", from_user);

      if (signal_type === "call-request") {
        if (currentPeer) {
          sendSignal(from_user, "call-rejected", "", call_log_name);
          return;
        }
        const payload = JSON.parse(data);
        window._pendingOffer = payload;
        currentPeer     = from_user;
        // ✅ FIX #5: use callerFullName only
        currentPeerName = payload.callerFullName || from_user;
        callLogName     = call_log_name || payload.call_log_name;
        document.getElementById("ca-caller-name").innerText = currentPeerName;
        document.getElementById("ca-incoming").style.display = "block";
        document.getElementById("ca-overlay").style.display  = "block";
      }

      else if (signal_type === "answer") {
        const payload = JSON.parse(data);
        await peerConnection.setRemoteDescription(
          new RTCSessionDescription(payload.sdp)
        );
        updateLog(callLogName, "Answered");
        // ✅ FIX #4: caller starts timer only NOW (answer received)
        clearTimeout(window._callTimeout);
        showActiveBar(currentPeerName || currentPeer);
      }

      else if (signal_type === "ice-candidate") {
        if (peerConnection) {
          try {
            await peerConnection.addIceCandidate(
              new RTCIceCandidate(JSON.parse(data))
            );
          } catch (_) {}
        }
      }

      else if (signal_type === "call-rejected") {
        frappe.show_alert({ message: "📵 Call rejected.", indicator: "red" });
        updateLog(callLogName, "Rejected");
        cleanup();
      }

      else if (signal_type === "call-ended") {
        frappe.show_alert({ message: "📵 Call ended by other user.", indicator: "orange" });
        updateLog(callLogName, "Ended");
        cleanup();
      }
    });
  }

  // ─── Presence refresh every 30s ───────────────────────────
  function startPresenceRefresh() {
    setInterval(() => {
      const panel    = document.getElementById("ca-panel");
      const userList = document.getElementById("ca-user-list");
      if (
        panel.style.display === "block" &&
        userList.style.display !== "none"
      ) {
        loadUsers();
      }
    }, 30000);
  }

  // ─── Init ─────────────────────────────────────────────────
  function init() {
    injectStyles();
    injectHTML();
    document.getElementById("ca-btn").addEventListener("click", togglePanel);
    document.getElementById("ca-overlay").addEventListener("click", () => {
      const incoming = document.getElementById("ca-incoming");
      if (incoming.style.display !== "block") closePanel();
    });
    listenSignals();
    startPresenceRefresh();
  }

  // ─── Public API ───────────────────────────────────────────
  window.CallingApp = {
    startCall,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    showTab,
    filterUsers,
  };

  // frappe.ready was removed in newer Frappe versions — use DOM ready instead
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
