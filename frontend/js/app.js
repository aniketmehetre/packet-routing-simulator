(function (global) {
  'use strict';

  const App = global.App || {};
  const api = App.api;
  const panels = App.panels;

  const state = {
    network: { defaultAlgorithm: 'dijkstra', routers: [], links: [], stats: {} },
    selection: null,
    sourceId: null,
    targetId: null,
    packets: [],
    packetStats: {},
    oopData: null,
    activeTab: 'trace',
    clickMode: 'inspect', // 'inspect' | 'route'
    routePickPending: false,
    connected: false,
    racing: false
  };

  let graph = null;
  const apiTimers = {};

  function isReducedMotion() {
    return Boolean(
      global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function pulseApiCard(epKey) {
    if (!epKey) return;
    const card = document.querySelector('[data-api-ep="' + epKey + '"]');
    if (!card) return;
    card.classList.add('live');
    if (apiTimers[epKey]) {
      clearTimeout(apiTimers[epKey]);
    }
    apiTimers[epKey] = setTimeout(function () {
      card.classList.remove('live');
    }, 1800);
  }

  function tracked(epKey, promise) {
    pulseApiCard(epKey);
    return promise;
  }

  function showToast(message, kind) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast ' + (kind || 'info');
    toast.setAttribute('role', kind === 'error' ? 'alert' : 'status');

    const msgSpan = document.createElement('span');
    msgSpan.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.textContent = '\u00D7';
    closeBtn.addEventListener('click', function () {
      toast.remove();
    });

    toast.appendChild(msgSpan);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    setTimeout(function () {
      if (toast.parentNode) toast.remove();
    }, kind === 'error' ? 6000 : 3500);
  }

  function handleError(err, fallbackMsg) {
    const msg = (err && err.message) ? err.message : (fallbackMsg || 'Operation failed');
    showToast(msg, 'error');
    if (err && err.status === 0) {
      setConnectionState(false, 'Disconnected');
    }
  }

  function setConnectionState(ok, text) {
    state.connected = ok;
    const badge = document.getElementById('conn-badge');
    const textEl = document.getElementById('conn-text');
    if (!badge || !textEl) return;
    badge.className = 'health-pill ' + (ok ? 'ok' : 'err');
    textEl.textContent = text || (ok ? 'Live C++ Engine' : 'Offline');
  }

  function updateBanner(banner) {
    const el = document.getElementById('packet-anim-banner');
    const textEl = document.getElementById('packet-anim-text');
    if (!el || !textEl) return;
    if (!banner) {
      el.classList.add('hidden');
      textEl.textContent = '';
      return;
    }
    el.className = 'cy-overlay-banner ' + (banner.kind || 'info');
    textEl.textContent = banner.text || '';
    el.classList.remove('hidden');
  }

  function syncAlgorithmButtons(algorithm) {
    const isDij = algorithm !== 'distance_vector';
    const a1 = document.getElementById('a1');
    const a2 = document.getElementById('a2');
    if (a1) a1.setAttribute('aria-pressed', isDij ? 'true' : 'false');
    if (a2) a2.setAttribute('aria-pressed', !isDij ? 'true' : 'false');
  }

  function updateHeaderStats(network) {
    const routers = Array.isArray(network.routers) ? network.routers : [];
    const links = Array.isArray(network.links) ? network.links : [];
    const stats = network.stats || {};

    const activeRouters = stats.activeRouters !== undefined
      ? stats.activeRouters
      : routers.filter(function (r) { return r.active; }).length;
    const routerCount = stats.routerCount !== undefined ? stats.routerCount : routers.length;

    const activeLinks = stats.activeLinks !== undefined
      ? stats.activeLinks
      : links.filter(function (l) { return l.active; }).length;
    const linkCount = stats.linkCount !== undefined ? stats.linkCount : links.length;

    document.getElementById('stat-routers').textContent = activeRouters + '/' + routerCount;
    document.getElementById('stat-links').textContent = activeLinks + '/' + linkCount;
    document.getElementById('stat-sent').textContent = String(stats.packetsSent !== undefined ? stats.packetsSent : 0);
    document.getElementById('stat-delivered').textContent = String(stats.packetsDelivered !== undefined ? stats.packetsDelivered : 0);
    document.getElementById('stat-failed').textContent = String(stats.packetsFailed !== undefined ? stats.packetsFailed : 0);

    if (network.defaultAlgorithm) {
      syncAlgorithmButtons(network.defaultAlgorithm);
    }
  }

  function getInspectorHandlers() {
    return {
      onInspectRouter: function (id) {
        state.selection = { type: 'router', id: Number(id) };
        if (graph) graph.selectRouterById(id);
        switchTab('inspector');
        panels.renderInspector(state.selection, state.network, getInspectorHandlers());
      },
      onInspectLink: function (id) {
        state.selection = { type: 'link', id: Number(id) };
        if (graph) graph.selectLinkById(id);
        switchTab('inspector');
        panels.renderInspector(state.selection, state.network, getInspectorHandlers());
      },
      onSaveRouter: async function (id, patch) {
        try {
          await tracked('router', api.updateRouter(id, patch));
          await refreshNetwork({ skipLayout: true });
          showToast('Station #' + id + ' updated.', 'success');
        } catch (err) {
          handleError(err);
        }
      },
      onDeleteRouter: async function (id) {
        try {
          await tracked('router', api.deleteRouter(id));
          if (state.selection && state.selection.type === 'router' && Number(state.selection.id) === Number(id)) {
            state.selection = null;
          }
          await refreshNetwork({ skipLayout: true });
          showToast('Station #' + id + ' deleted.', 'success');
        } catch (err) {
          handleError(err);
        }
      },
      onSaveLink: async function (id, patch) {
        try {
          await tracked('link', api.updateLink(id, patch));
          await refreshNetwork({ skipLayout: true });
          showToast('Track #' + id + ' updated.', 'success');
        } catch (err) {
          handleError(err);
        }
      },
      onDeleteLink: async function (id) {
        try {
          await tracked('link', api.deleteLink(id));
          if (state.selection && state.selection.type === 'link' && Number(state.selection.id) === Number(id)) {
            state.selection = null;
          }
          await refreshNetwork({ skipLayout: true });
          showToast('Track #' + id + ' deleted.', 'success');
        } catch (err) {
          handleError(err);
        }
      },
      onSetSource: function (id) {
        setEndpoints(id, state.targetId);
        showToast('FROM set to Station #' + id, 'info');
      },
      onSetTarget: function (id) {
        setEndpoints(state.sourceId, id);
        showToast('TO set to Station #' + id, 'info');
      }
    };
  }

  function setEndpoints(srcId, dstId) {
    state.sourceId = srcId !== null && srcId !== undefined && srcId !== '' ? Number(srcId) : null;
    state.targetId = dstId !== null && dstId !== undefined && dstId !== '' ? Number(dstId) : null;
    const synced = panels.syncRouterDropdowns(state.network.routers, state.sourceId, state.targetId);
    state.sourceId = synced.sourceId;
    state.targetId = synced.targetId;
    if (graph) {
      graph.setEndpoints(state.sourceId, state.targetId);
    }
  }

  function applyNetwork(networkData, opts) {
    if (!networkData || !Array.isArray(networkData.routers)) return;
    state.network = networkData;
    setConnectionState(true, 'Live C++ Engine');

    const emptyOverlay = document.getElementById('graph-empty-state');
    if (emptyOverlay) {
      emptyOverlay.classList.toggle('hidden', networkData.routers.length > 0);
    }

    updateHeaderStats(networkData);

    const synced = panels.syncRouterDropdowns(networkData.routers, state.sourceId, state.targetId);
    state.sourceId = synced.sourceId;
    state.targetId = synced.targetId;

    if (graph) {
      graph.setEndpoints(state.sourceId, state.targetId);
      graph.setNetwork(networkData, opts);
    }

    const handlers = getInspectorHandlers();
    panels.renderInspector(state.selection, state.network, handlers);
    panels.renderEditorInventory(state.network, handlers);
  }

  async function refreshNetwork(opts) {
    const data = await api.getNetwork();
    applyNetwork(data, opts);
    if (state.activeTab === 'tables') {
      loadForwardingTables().catch(function () {});
    }
  }

  async function refreshPacketHistory() {
    try {
      const data = await api.getPackets();
      state.packets = Array.isArray(data && data.packets) ? data.packets : [];
      state.packetStats = (data && data.stats) || {};
      if (data && data.stats) {
        document.getElementById('stat-sent').textContent = String(data.stats.packetsSent || 0);
        document.getElementById('stat-delivered').textContent = String(data.stats.packetsDelivered || 0);
        document.getElementById('stat-failed').textContent = String(data.stats.packetsFailed || 0);
      }
      panels.renderPacketJournal(
        state.packets,
        state.packetStats,
        state.network.routers,
        handleRetryPacket,
        handleReplayPacket
      );
    } catch (err) {
      handleError(err);
    }
  }

  async function handleReplayPacket(pkt) {
    const mapSection = document.getElementById('map');
    if (mapSection) mapSection.scrollIntoView({ behavior: isReducedMotion() ? 'auto' : 'smooth' });
    switchTab('trace');
    panels.renderPacketLive(pkt, state.network.routers);
    if (graph) {
      await graph.animatePacket(pkt);
    }
  }

  async function handleRetryPacket(packetId) {
    try {
      const res = await tracked('retry', api.retryPacket(packetId));
      const pkt = res && res.packet ? res.packet : res;
      panels.renderPacketLive(pkt, state.network.routers);
      await refreshNetwork({ skipLayout: true });
      await refreshPacketHistory();
      if (graph) {
        await graph.animatePacket(pkt);
      }
      if (pkt.delivered) {
        showToast('Retry ' + pkt.id + ' delivered!', 'success');
      } else {
        showToast('Retry ' + pkt.id + ' failed: ' + (pkt.failureReason || 'Unreachable'), 'error');
      }
    } catch (err) {
      handleError(err);
    }
  }

  async function loadForwardingTables() {
    const routerEl = document.getElementById('tables-router');
    const algoEl = document.getElementById('tables-algo');
    const routerId = routerEl ? routerEl.value : '';
    const algo = algoEl ? algoEl.value : '';
    try {
      const data = await tracked('tables', api.getTables(routerId, algo));
      panels.renderForwardingTables(data);
    } catch (err) {
      handleError(err);
    }
  }

  async function refreshSavedFiles() {
    try {
      const data = await api.listNetworkFiles();
      panels.renderSavedFiles(data && data.files, async function (filename) {
        try {
          const loaded = await tracked('editor', api.loadNetworkFile(filename));
          if (loaded && Array.isArray(loaded.routers)) {
            applyNetwork(loaded);
          } else {
            await refreshNetwork();
          }
          showToast('Loaded topology "' + filename + '"', 'success');
        } catch (err) {
          handleError(err);
        }
      });
    } catch (err) {
      handleError(err);
    }
  }

  async function loadOopReference() {
    if (state.oopData) {
      panels.renderOopBlueprint(state.oopData);
      return;
    }
    try {
      const data = await tracked('oop', api.getOopReference());
      state.oopData = data;
      panels.renderOopBlueprint(data);
    } catch (err) {
      handleError(err);
    }
  }

  async function runFindRoute() {
    const src = state.sourceId;
    const dst = state.targetId;
    if (src === null || dst === null) {
      showToast('Please select both source and destination stations.', 'warning');
      return null;
    }
    try {
      const algo = state.network.defaultAlgorithm || 'dijkstra';
      const res = await tracked('route', api.findRoute(src, dst, algo));
      switchTab('trace');
      panels.renderRouteResult(res, state.network.routers, function (nodeId, edgeId) {
        if (graph) graph.focusElement(nodeId, edgeId);
      });
      if (graph) {
        if (res.reachable && Array.isArray(res.path)) {
          graph.highlightPath(res.path, res.algorithm || algo);
        } else {
          graph.clearTrace();
          updateBanner({ kind: 'failure', text: res.error || 'No reachable path found.' });
        }
      }
      return res;
    } catch (err) {
      handleError(err);
      return null;
    }
  }

  async function runSendPacket() {
    const src = state.sourceId;
    const dst = state.targetId;
    if (src === null || dst === null) {
      showToast('Please select both source and destination stations.', 'warning');
      return null;
    }
    try {
      const algo = state.network.defaultAlgorithm || 'dijkstra';
      const res = await tracked('send', api.sendPacket(src, dst, algo));
      const pkt = res && res.packet ? res.packet : res;
      switchTab('trace');
      panels.renderPacketLive(pkt, state.network.routers);
      await refreshNetwork({ skipLayout: true });
      await refreshPacketHistory();
      if (graph) {
        await graph.animatePacket(pkt);
      }
      return pkt;
    } catch (err) {
      handleError(err);
      return null;
    }
  }

  async function runRaceComparison() {
    if (state.racing) return;
    const src = state.sourceId;
    const dst = state.targetId;
    if (src === null || dst === null) {
      showToast('Load a topology with at least one station to run the algorithm race.', 'warning');
      return;
    }
    const raceBtn = document.getElementById('rb');
    state.racing = true;
    if (raceBtn) {
      raceBtn.disabled = true;
      raceBtn.textContent = 'Racing\u2026';
    }
    try {
      const res = await tracked('compare', api.compareAlgorithms(src, dst));
      panels.renderRaceComparison(res, state.network.routers);
      if (graph && res.dijkstra && res.dijkstra.reachable && Array.isArray(res.dijkstra.path)) {
        graph.highlightPath(res.dijkstra.path, 'dijkstra');
      }
    } catch (err) {
      handleError(err);
    } finally {
      state.racing = false;
      if (raceBtn) {
        raceBtn.disabled = false;
        raceBtn.textContent = 'Start the race';
      }
    }
  }

  async function runLiveDemo() {
    const mapSection = document.getElementById('map');
    if (mapSection) mapSection.scrollIntoView({ behavior: isReducedMotion() ? 'auto' : 'smooth' });

    const routers = Array.isArray(state.network.routers) ? state.network.routers : [];
    if (routers.length < 2) {
      try {
        const net = await tracked('reset', api.resetNetwork('sample7'));
        applyNetwork(net);
      } catch (err) {
        handleError(err);
        return;
      }
    }

    const list = state.network.routers || [];
    if (list.length >= 2 && (state.sourceId === null || state.targetId === null || state.sourceId === state.targetId)) {
      const activeList = list.filter(function (r) { return r.active; });
      const pool = activeList.length >= 2 ? activeList : list;
      setEndpoints(pool[0].id, pool[pool.length - 1].id);
    }

    try {
      await tracked('reset', api.setDefaultAlgorithm('dijkstra'));
      state.network.defaultAlgorithm = 'dijkstra';
      syncAlgorithmButtons('dijkstra');
    } catch (err) {
      handleError(err);
    }

    await runFindRoute();
    await runSendPacket();
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll('.hud-tab-btn').forEach(function (btn) {
      const isMatch = btn.getAttribute('data-tab') === tabName;
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
      btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
    });
    document.querySelectorAll('.hud-pane').forEach(function (pane) {
      pane.classList.toggle('active', pane.id === 'tab-' + tabName);
    });

    if (tabName === 'tables') loadForwardingTables();
    else if (tabName === 'files') refreshSavedFiles();
  }

  async function switchAlgorithm(algo) {
    syncAlgorithmButtons(algo);
    try {
      const res = await tracked('reset', api.setDefaultAlgorithm(algo));
      state.network.defaultAlgorithm = (res && res.defaultAlgorithm) || algo;
      syncAlgorithmButtons(state.network.defaultAlgorithm);
      showToast('Algorithm switched to ' + (state.network.defaultAlgorithm === 'dijkstra' ? 'Dijkstra' : 'Distance Vector'), 'success');
      if (state.activeTab === 'tables') {
        loadForwardingTables();
      }
    } catch (err) {
      handleError(err);
    }
  }

  function initVisualEffects() {
    const reduced = isReducedMotion();

    // Scroll progress bar
    const barEl = document.getElementById('bar');
    if (barEl) {
      const updateBar = function () {
        const denom = Math.max(1, document.body.scrollHeight - global.innerHeight);
        barEl.style.width = Math.min(100, (global.scrollY / denom) * 100) + '%';
      };
      global.addEventListener('scroll', updateBar, { passive: true });
      updateBar();
    }

    // Marquee content
    const mqEl = document.getElementById('mq');
    if (mqEl) {
      const terms = [
        'Encapsulation',
        'Abstraction',
        'Inheritance',
        'Polymorphism',
        'Composition',
        'Next-Hop Table',
        'O((V + E) log V)',
        'Bellman-Ford',
        'Link-State',
        'PKT-001'
      ];
      mqEl.innerHTML = terms.concat(terms, terms).map(function (t) {
        return '<span>' + panels.escapeHtml(t) + ' \u25CF</span>';
      }).join('');
    }

    // Optional Lenis smooth scroll (guarded cleanly)
    if (typeof global.Lenis === 'function' && !reduced) {
      try {
        const lenis = new global.Lenis({ lerp: 0.09 });
        const raf = function (time) {
          lenis.raf(time);
          global.requestAnimationFrame(raf);
        };
        global.requestAnimationFrame(raf);
      } catch (_err) {
        // Ignore Lenis init errors
      }
    }

    // Optional Anime.js hero animations (guarded cleanly)
    const h1 = document.getElementById('h1');
    if (h1 && typeof global.anime === 'function' && !reduced) {
      const words = h1.textContent.trim().split(/\s+/);
      h1.innerHTML = words.map(function (w) {
        return '<span class="w">' + Array.from(w).map(function (ch) {
          return '<span class="l">' + panels.escapeHtml(ch) + '</span>';
        }).join('') + '</span>';
      }).join(' ');

      global.anime({
        targets: '#h1 .l',
        rotateX: [-90, 0],
        translateY: [32, 0],
        opacity: [0, 1],
        delay: global.anime.stagger(24, { start: 100 }),
        duration: 850,
        easing: 'easeOutExpo'
      });

      [['#b1', 80, 50], ['#b2', -70, 60], ['#b3', 60, -60]].forEach(function (cfg) {
        global.anime({
          targets: cfg[0],
          translateX: cfg[1],
          translateY: cfg[2],
          duration: 6200,
          direction: 'alternate',
          loop: true,
          easing: 'easeInOutSine'
        });
      });
    }

    // Magnetic buttons & spotlight lanes (guarded for reduced motion)
    if (!reduced) {
      document.querySelectorAll('.mag').forEach(function (btn) {
        btn.addEventListener('pointermove', function (e) {
          const r = btn.getBoundingClientRect();
          const dx = (e.clientX - r.left - r.width / 2) * 0.18;
          const dy = (e.clientY - r.top - r.height / 2) * 0.25;
          btn.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
        });
        btn.addEventListener('pointerleave', function () {
          btn.style.transform = '';
        });
      });
    }

    document.querySelectorAll('.lane').forEach(function (lane) {
      lane.addEventListener('pointermove', function (e) {
        const r = lane.getBoundingClientRect();
        lane.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        lane.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }

  function bindEvents() {
    // HUD tab switching
    document.querySelectorAll('.hud-tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchTab(btn.getAttribute('data-tab'));
      });
    });

    // Source / Target dropdown sync
    document.querySelectorAll('.sync-source').forEach(function (sel) {
      sel.addEventListener('change', function () {
        setEndpoints(sel.value, state.targetId);
      });
    });
    document.querySelectorAll('.sync-target').forEach(function (sel) {
      sel.addEventListener('change', function () {
        setEndpoints(state.sourceId, sel.value);
      });
    });

    document.getElementById('btn-swap-endpoints').addEventListener('click', function () {
      setEndpoints(state.targetId, state.sourceId);
    });

    // Algorithm segmented toggle
    document.getElementById('a1').addEventListener('click', function () {
      switchAlgorithm('dijkstra');
    });
    document.getElementById('a2').addEventListener('click', function () {
      switchAlgorithm('distance_vector');
    });

    // Sandbox main action buttons
    document.getElementById('btn-find-route').addEventListener('click', function () {
      runFindRoute();
    });
    document.getElementById('btn-send-packet').addEventListener('click', function () {
      runSendPacket();
    });
    document.getElementById('btn-sandbox-compare').addEventListener('click', function () {
      const raceSec = document.getElementById('race');
      if (raceSec) raceSec.scrollIntoView({ behavior: isReducedMotion() ? 'auto' : 'smooth' });
      runRaceComparison();
    });
    document.getElementById('again').addEventListener('click', function () {
      runLiveDemo();
    });

    // Preset reset buttons
    document.querySelectorAll('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const preset = btn.getAttribute('data-preset');
        try {
          state.selection = null;
          state.routePickPending = false;
          if (graph) graph.clearTrace();
          const net = await tracked('reset', api.resetNetwork(preset));
          if (net && Array.isArray(net.routers)) {
            applyNetwork(net);
          } else {
            await refreshNetwork();
          }
          await refreshPacketHistory();
          showToast('Reset topology to "' + preset + '"', 'success');
        } catch (err) {
          handleError(err);
        }
      });
    });

    document.getElementById('btn-empty-load-sample7').addEventListener('click', async function () {
      try {
        const net = await tracked('reset', api.resetNetwork('sample7'));
        applyNetwork(net);
        showToast('Loaded 7-Router Sample topology', 'success');
      } catch (err) {
        handleError(err);
      }
    });

    document.getElementById('btn-empty-open-editor').addEventListener('click', function () {
      switchTab('editor');
      document.getElementById('new-router-name').focus();
    });

    // Graph toolbar controls
    document.getElementById('btn-layout-preset').addEventListener('click', function () {
      refreshNetwork({ layout: 'preset' }).catch(handleError);
    });
    document.getElementById('btn-layout-cose').addEventListener('click', function () {
      if (graph) graph.runLayout('cose');
    });
    document.getElementById('btn-layout-circle').addEventListener('click', function () {
      if (graph) graph.runLayout('circle');
    });
    document.getElementById('btn-zoom-in').addEventListener('click', function () {
      if (graph) graph.zoomIn();
    });
    document.getElementById('btn-zoom-out').addEventListener('click', function () {
      if (graph) graph.zoomOut();
    });
    document.getElementById('btn-graph-fit').addEventListener('click', function () {
      if (graph) graph.fit();
    });
    document.getElementById('btn-clear-highlight').addEventListener('click', function () {
      if (graph) graph.clearTrace();
    });
    document.getElementById('btn-close-anim-banner').addEventListener('click', function () {
      updateBanner(null);
    });

    // Click mode toggle (Inspect/Edit vs Click-to-Route)
    document.getElementById('btn-click-mode').addEventListener('click', function () {
      const btn = document.getElementById('btn-click-mode');
      const label = document.getElementById('click-mode-label');
      state.clickMode = state.clickMode === 'inspect' ? 'route' : 'inspect';
      state.routePickPending = false;
      const isRoute = state.clickMode === 'route';
      btn.setAttribute('aria-pressed', isRoute ? 'true' : 'false');
      label.textContent = isRoute ? 'Route' : 'Inspect';
      showToast(
        isRoute
          ? 'Click-to-Route enabled: click two stations to find path, or click a track to cut/restore.'
          : 'Inspect mode enabled: click any station or track to edit it in the Inspector.',
        'info'
      );
    });

    // Forwarding Tables form
    document.getElementById('form-tables').addEventListener('submit', function (e) {
      e.preventDefault();
      loadForwardingTables();
    });

    // Race section button
    document.getElementById('rb').addEventListener('click', function () {
      runRaceComparison();
    });

    // Packet journal refresh
    document.getElementById('btn-refresh-packets').addEventListener('click', function () {
      refreshPacketHistory();
    });

    // Add Router form
    document.getElementById('form-add-router').addEventListener('submit', async function (e) {
      e.preventDefault();
      const name = document.getElementById('new-router-name').value.trim();
      const ipAddress = document.getElementById('new-router-ip').value.trim();
      const xRaw = document.getElementById('new-router-x').value.trim();
      const yRaw = document.getElementById('new-router-y').value.trim();
      const active = document.getElementById('new-router-active').checked;

      const count = (state.network.routers || []).length;
      const x = xRaw !== '' ? Number(xRaw) : 120 + (count % 4) * 160;
      const y = yRaw !== '' ? Number(yRaw) : 120 + Math.floor(count / 4) * 140;

      const payload = { name: name, active: active, x: x, y: y };
      if (ipAddress) payload.ipAddress = ipAddress;

      try {
        await tracked('editor', api.addRouter(payload));
        document.getElementById('new-router-name').value = '';
        document.getElementById('new-router-ip').value = '';
        document.getElementById('new-router-x').value = '';
        document.getElementById('new-router-y').value = '';
        await refreshNetwork();
        showToast('Station "' + name + '" added.', 'success');
      } catch (err) {
        handleError(err);
      }
    });

    // Add Link form
    document.getElementById('form-add-link').addEventListener('submit', async function (e) {
      e.preventDefault();
      const fromId = Number(document.getElementById('new-link-from').value);
      const toId = Number(document.getElementById('new-link-to').value);
      const cost = Number(document.getElementById('new-link-cost').value);
      const bidirectional = document.getElementById('new-link-bidir').checked;
      const active = document.getElementById('new-link-active').checked;

      try {
        await tracked('editor', api.addLink({
          fromId: fromId,
          toId: toId,
          cost: cost,
          bidirectional: bidirectional,
          active: active
        }));
        await refreshNetwork({ skipLayout: true });
        showToast('Weighted track added (cost ' + cost + ').', 'success');
      } catch (err) {
        handleError(err);
      }
    });

    // Save / Load / Export / Import
    document.getElementById('btn-refresh-files').addEventListener('click', refreshSavedFiles);

    document.getElementById('form-save-server').addEventListener('submit', async function (e) {
      e.preventDefault();
      const filename = document.getElementById('save-filename').value.trim();
      if (!filename) return;
      try {
        await tracked('editor', api.saveNetworkFile(filename));
        await refreshSavedFiles();
        showToast('Saved topology as "' + filename + '"', 'success');
      } catch (err) {
        handleError(err);
      }
    });

    document.getElementById('btn-export-download').addEventListener('click', async function () {
      try {
        const res = await tracked('editor', api.exportNetwork());
        const content = (res && res.content) || '';
        const preview = document.getElementById('export-preview-text');
        preview.value = content;
        preview.classList.remove('hidden');

        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'topology.net';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast('Exported topology.net', 'success');
      } catch (err) {
        handleError(err);
      }
    });

    document.getElementById('btn-export-preview').addEventListener('click', async function () {
      try {
        const res = await tracked('editor', api.exportNetwork());
        const preview = document.getElementById('export-preview-text');
        preview.value = (res && res.content) || '';
        preview.classList.remove('hidden');
      } catch (err) {
        handleError(err);
      }
    });

    document.getElementById('import-file-input').addEventListener('change', function (e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        document.getElementById('import-content').value = String(reader.result || '');
      };
      reader.readAsText(file);
    });

    document.getElementById('form-import-config').addEventListener('submit', async function (e) {
      e.preventDefault();
      const content = document.getElementById('import-content').value;
      if (!content.trim()) {
        showToast('Please upload a file or paste configuration content.', 'warning');
        return;
      }
      try {
        state.selection = null;
        const net = await tracked('editor', api.importNetwork(content));
        if (net && Array.isArray(net.routers)) {
          applyNetwork(net);
        } else {
          await refreshNetwork();
        }
        showToast('Topology imported successfully.', 'success');
      } catch (err) {
        handleError(err);
      }
    });
  }

  async function init() {
    initVisualEffects();

    graph = App.createGraphController({
      container: document.getElementById('cy'),
      onSelectRouter: function (routerId) {
        const id = Number(routerId);
        state.selection = { type: 'router', id: id };
        panels.renderInspector(state.selection, state.network, getInspectorHandlers());

        if (state.clickMode === 'route') {
          if (!state.routePickPending) {
            state.routePickPending = true;
            setEndpoints(id, state.targetId);
            showToast('FROM station set. Click destination station to compute route.', 'info');
          } else {
            state.routePickPending = false;
            setEndpoints(state.sourceId, id);
            runFindRoute();
          }
        } else {
          switchTab('inspector');
        }
      },
      onSelectLink: async function (linkId) {
        const id = Number(linkId);
        state.selection = { type: 'link', id: id };
        panels.renderInspector(state.selection, state.network, getInspectorHandlers());

        if (state.clickMode === 'route') {
          const link = (state.network.links || []).find(function (l) { return Number(l.id) === id; });
          if (link) {
            try {
              await tracked('link', api.updateLink(id, { active: !link.active }));
              await refreshNetwork({ skipLayout: true });
              showToast('Track #' + id + (link.active ? ' cut.' : ' restored.'), 'info');
            } catch (err) {
              handleError(err);
            }
          }
        } else {
          switchTab('inspector');
        }
      },
      onClearSelection: function () {
        state.selection = null;
        panels.renderInspector(null, state.network, getInspectorHandlers());
      },
      onRouterMoved: async function (routerId, x, y) {
        try {
          await tracked('router', api.updateRouter(routerId, { x: x, y: y }));
          const router = (state.network.routers || []).find(function (r) {
            return Number(r.id) === Number(routerId);
          });
          if (router) {
            router.x = x;
            router.y = y;
          }
          if (state.selection && state.selection.type === 'router' && Number(state.selection.id) === Number(routerId)) {
            panels.renderInspector(state.selection, state.network, getInspectorHandlers());
          }
        } catch (err) {
          handleError(err);
        }
      },
      onBannerUpdate: updateBanner
    });

    bindEvents();

    if (typeof global.cytoscape !== 'function') {
      showToast('Cytoscape.js failed to load. Check frontend/vendor/cytoscape.min.js or internet access.', 'error');
    }

    try {
      await api.getHealth();
      setConnectionState(true, 'Live C++ Engine');
    } catch (err) {
      setConnectionState(false, 'Disconnected');
      handleError(err, 'C++ backend server is not reachable');
    }

    try {
      await refreshNetwork();
      await refreshPacketHistory();
      await loadOopReference();
    } catch (err) {
      handleError(err);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
