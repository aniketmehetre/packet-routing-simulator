(function (global) {
  'use strict';

  function isReducedMotion() {
    return Boolean(
      global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function routerNameMap(routers) {
    const map = {};
    (routers || []).forEach(function (r) {
      map[r.id] = r.name;
    });
    return map;
  }

  function getHopSequence(packet) {
    if (!packet) return [];
    if (Array.isArray(packet.hopSequence)) return packet.hopSequence;
    if (Array.isArray(packet.hops)) return packet.hops;
    return [];
  }

  function getHopCount(packet) {
    if (!packet) return 0;
    if (typeof packet.hops === 'number') return packet.hops;
    if (typeof packet.hopCount === 'number') return packet.hopCount;
    return getHopSequence(packet).length;
  }

  function syncRouterDropdowns(routers, currentSourceId, currentTargetId) {
    const list = Array.isArray(routers) ? routers : [];
    const validIds = new Set(list.map(function (r) { return String(r.id); }));

    let nextSource = currentSourceId !== null && currentSourceId !== undefined ? String(currentSourceId) : '';
    let nextTarget = currentTargetId !== null && currentTargetId !== undefined ? String(currentTargetId) : '';

    if (!validIds.has(nextSource)) {
      nextSource = list.length > 0 ? String(list[0].id) : '';
    }
    const hasExplicitTarget = currentTargetId !== null && currentTargetId !== undefined && currentTargetId !== '';
    if (!validIds.has(nextTarget) || (list.length > 1 && nextTarget === nextSource && !hasExplicitTarget)) {
      nextTarget = list.length > 1 ? String(list[list.length - 1].id) : nextSource;
    }

    const optionsHtml = list.length === 0
      ? '<option value="">No stations available</option>'
      : list.map(function (r) {
          const suffix = r.active ? '' : ' (down)';
          return '<option value="' + escapeHtml(r.id) + '">' + escapeHtml(r.name + suffix) + ' [#' + escapeHtml(r.id) + ']</option>';
        }).join('');

    document.querySelectorAll('.sync-source').forEach(function (sel) {
      sel.innerHTML = optionsHtml;
      if (nextSource) sel.value = nextSource;
    });

    document.querySelectorAll('.sync-target').forEach(function (sel) {
      sel.innerHTML = optionsHtml;
      if (nextTarget) sel.value = nextTarget;
    });

    document.querySelectorAll('.router-dropdown').forEach(function (sel) {
      const prev = sel.value;
      sel.innerHTML = optionsHtml;
      if (prev && validIds.has(prev)) {
        sel.value = prev;
      } else if (sel.id === 'new-link-to' && list.length > 1) {
        sel.value = String(list[1].id);
      }
    });

    const tablesRouter = document.getElementById('tables-router');
    if (tablesRouter) {
      const prevScope = tablesRouter.value;
      tablesRouter.innerHTML = '<option value="">All Routers</option>' +
        list.map(function (r) {
          return '<option value="' + escapeHtml(r.id) + '">' + escapeHtml(r.name) + ' [#' + escapeHtml(r.id) + ']</option>';
        }).join('');
      if (prevScope && validIds.has(prevScope)) {
        tablesRouter.value = prevScope;
      }
    }

    const pairPill = document.getElementById('race-pair-pill');
    if (pairPill) {
      const names = routerNameMap(list);
      if (nextSource && nextTarget) {
        pairPill.textContent = 'Active pair: ' + (names[nextSource] || '#' + nextSource) + ' \u2192 ' + (names[nextTarget] || '#' + nextTarget);
      } else {
        pairPill.textContent = 'Active pair: \u2014';
      }
    }

    return {
      sourceId: nextSource ? Number(nextSource) : null,
      targetId: nextTarget ? Number(nextTarget) : null
    };
  }

  function renderInspector(selection, network, handlers) {
    const titleEl = document.getElementById('inspector-title');
    const badgeEl = document.getElementById('inspector-badge');
    const bodyEl = document.getElementById('inspector-body');
    if (!titleEl || !badgeEl || !bodyEl) return;

    const routers = (network && network.routers) || [];
    const links = (network && network.links) || [];
    const names = routerNameMap(routers);

    if (!selection) {
      titleEl.textContent = 'Selection Inspector';
      badgeEl.className = 'hud-badge badge-slate';
      badgeEl.textContent = 'No Selection';
      bodyEl.innerHTML =
        '<p class="hud-note">Click any <strong>station (router)</strong> or <strong>track (link)</strong> on the map to rename, edit IP/cost, cut/restore, toggle directionality, set Source/Dest, or delete.</p>';
      return;
    }

    if (selection.type === 'router') {
      const router = routers.find(function (r) { return Number(r.id) === Number(selection.id); });
      if (!router) {
        renderInspector(null, network, handlers);
        return;
      }
      titleEl.textContent = 'Station #' + router.id + ' \u2014 ' + router.name;
      badgeEl.className = 'hud-badge ' + (router.active ? 'badge-green' : 'badge-red');
      badgeEl.textContent = router.active ? 'Active' : 'Down';

      bodyEl.innerHTML =
        '<form id="inspector-router-form">' +
          '<div class="hud-form-row">' +
            '<div class="hud-field">' +
              '<label for="insp-router-name">Name</label>' +
              '<input id="insp-router-name" class="hud-input" type="text" value="' + escapeHtml(router.name) + '" required />' +
            '</div>' +
            '<div class="hud-field">' +
              '<label for="insp-router-ip">IP Address</label>' +
              '<input id="insp-router-ip" class="hud-input mono" type="text" value="' + escapeHtml(router.ipAddress || '') + '" required />' +
            '</div>' +
          '</div>' +
          '<div class="hud-form-row">' +
            '<div class="hud-field">' +
              '<label>Saved Position (X, Y)</label>' +
              '<input class="hud-input mono" type="text" value="' + escapeHtml(Math.round(router.x || 0) + ', ' + Math.round(router.y || 0)) + '" readonly />' +
            '</div>' +
          '</div>' +
          '<div class="inspector-actions">' +
            '<button type="submit" class="hud-btn hud-btn-sm hud-btn-yel">Save Router</button>' +
            '<button type="button" class="hud-btn hud-btn-sm ' + (router.active ? 'hud-btn-amber' : 'hud-btn-green') + '" id="btn-insp-toggle-router">' +
              (router.active ? 'Take Down' : 'Bring Up') +
            '</button>' +
            '<button type="button" class="hud-btn hud-btn-sm" id="btn-insp-set-src">Set FROM</button>' +
            '<button type="button" class="hud-btn hud-btn-sm" id="btn-insp-set-dst">Set TO</button>' +
            '<button type="button" class="hud-btn hud-btn-sm hud-btn-red" id="btn-insp-del-router">Delete</button>' +
          '</div>' +
        '</form>';

      document.getElementById('inspector-router-form').addEventListener('submit', function (e) {
        e.preventDefault();
        const name = document.getElementById('insp-router-name').value.trim();
        const ipAddress = document.getElementById('insp-router-ip').value.trim();
        handlers.onSaveRouter(router.id, { name: name, ipAddress: ipAddress });
      });
      document.getElementById('btn-insp-toggle-router').addEventListener('click', function () {
        handlers.onSaveRouter(router.id, { active: !router.active });
      });
      document.getElementById('btn-insp-set-src').addEventListener('click', function () {
        handlers.onSetSource(router.id);
      });
      document.getElementById('btn-insp-set-dst').addEventListener('click', function () {
        handlers.onSetTarget(router.id);
      });
      document.getElementById('btn-insp-del-router').addEventListener('click', function () {
        handlers.onDeleteRouter(router.id);
      });
      return;
    }

    if (selection.type === 'link') {
      const link = links.find(function (l) { return Number(l.id) === Number(selection.id); });
      if (!link) {
        renderInspector(null, network, handlers);
        return;
      }
      const fromLabel = names[link.fromId] || ('#' + link.fromId);
      const toLabel = names[link.toId] || ('#' + link.toId);
      const arrow = link.bidirectional ? ' \u2194 ' : ' \u2192 ';

      titleEl.textContent = 'Track #' + link.id + ' (' + fromLabel + arrow + toLabel + ')';
      badgeEl.className = 'hud-badge ' + (link.active ? 'badge-green' : 'badge-red');
      badgeEl.textContent = link.active ? 'Active' : 'Cut / Disabled';

      bodyEl.innerHTML =
        '<form id="inspector-link-form">' +
          '<div class="hud-form-row">' +
            '<div class="hud-field">' +
              '<label>Endpoints</label>' +
              '<input class="hud-input" type="text" value="' + escapeHtml(fromLabel + arrow + toLabel) + '" readonly />' +
            '</div>' +
            '<div class="hud-field">' +
              '<label for="insp-link-cost">Cost (&ge; 1)</label>' +
              '<input id="insp-link-cost" class="hud-input mono" type="number" min="1" step="1" value="' + escapeHtml(link.cost) + '" required />' +
            '</div>' +
          '</div>' +
          '<div class="hud-form-row">' +
            '<div class="hud-field">' +
              '<label>Directionality</label>' +
              '<input class="hud-input" type="text" value="' + (link.bidirectional ? 'Bidirectional (\u2194)' : 'One-way (\u2192)') + '" readonly />' +
            '</div>' +
          '</div>' +
          '<div class="inspector-actions">' +
            '<button type="submit" class="hud-btn hud-btn-sm hud-btn-yel">Update Cost</button>' +
            '<button type="button" class="hud-btn hud-btn-sm ' + (link.active ? 'hud-btn-amber' : 'hud-btn-green') + '" id="btn-insp-toggle-link">' +
              (link.active ? 'Cut Track' : 'Restore Track') +
            '</button>' +
            '<button type="button" class="hud-btn hud-btn-sm" id="btn-insp-toggle-bidir">' +
              (link.bidirectional ? 'Make One-way' : 'Make Bidirectional') +
            '</button>' +
            '<button type="button" class="hud-btn hud-btn-sm hud-btn-red" id="btn-insp-del-link">Delete</button>' +
          '</div>' +
        '</form>';

      document.getElementById('inspector-link-form').addEventListener('submit', function (e) {
        e.preventDefault();
        const cost = Number(document.getElementById('insp-link-cost').value);
        handlers.onSaveLink(link.id, { cost: cost });
      });
      document.getElementById('btn-insp-toggle-link').addEventListener('click', function () {
        handlers.onSaveLink(link.id, { active: !link.active });
      });
      document.getElementById('btn-insp-toggle-bidir').addEventListener('click', function () {
        handlers.onSaveLink(link.id, { bidirectional: !link.bidirectional });
      });
      document.getElementById('btn-insp-del-link').addEventListener('click', function () {
        handlers.onDeleteLink(link.id);
      });
    }
  }

  function renderRouteResult(data, routers, onFocusStep) {
    const emptyHint = document.getElementById('trace-empty-hint');
    const box = document.getElementById('route-result-box');
    const badge = document.getElementById('route-reachable-badge');
    const chain = document.getElementById('route-path-chain');
    const costEl = document.getElementById('route-cost');
    const hopsEl = document.getElementById('route-hops');
    const timeEl = document.getElementById('route-time');
    const convEl = document.getElementById('route-conv');
    const stepCountEl = document.getElementById('route-step-count');
    const traceList = document.getElementById('route-trace-list');

    if (!box) return;
    if (emptyHint) emptyHint.classList.add('hidden');
    box.classList.remove('hidden');

    const names = routerNameMap(routers);
    const reachable = Boolean(data.reachable);
    badge.className = 'hud-badge ' + (reachable ? 'badge-green' : 'badge-red');
    badge.textContent = reachable ? 'Reachable (' + (data.algorithmName || data.algorithm) + ')' : 'Unreachable';

    const pathIds = Array.isArray(data.path) ? data.path : [];
    const pathNames = Array.isArray(data.pathNames) && data.pathNames.length === pathIds.length
      ? data.pathNames
      : pathIds.map(function (id) { return names[id] || ('R' + id); });

    if (reachable && pathNames.length > 0) {
      chain.innerHTML = pathNames.map(function (name) {
        return '<span class="path-node">' + escapeHtml(name) + '</span>';
      }).join('<span class="path-arrow">\u2192</span>');
    } else {
      chain.innerHTML = '<span style="color:#ff8fa3;">' + escapeHtml(data.error || 'No valid active path between selected routers.') + '</span>';
    }

    const totalCost = data.cost !== undefined ? data.cost : data.totalCost;
    const hopCount = data.hops !== undefined ? data.hops : data.hopCount;
    costEl.textContent = reachable ? String(totalCost) : '\u221E';
    hopsEl.textContent = reachable ? String(hopCount) : '-';
    timeEl.textContent = (data.executionTimeUs !== undefined ? data.executionTimeUs : 0) + ' \u00B5s';
    convEl.textContent = String(data.convergenceSteps !== undefined ? data.convergenceSteps : (data.steps ? data.steps.length : 0));

    const steps = Array.isArray(data.steps) ? data.steps : [];
    stepCountEl.textContent = steps.length + ' step' + (steps.length === 1 ? '' : 's');
    traceList.innerHTML = '';

    if (steps.length === 0) {
      traceList.innerHTML = '<li class="log-item"><span class="log-msg">No trace events recorded.</span></li>';
      return;
    }

    steps.forEach(function (step, idx) {
      const li = document.createElement('li');
      const hasTarget = (step.nodeId !== undefined && step.nodeId >= 0) || (step.edgeId !== undefined && step.edgeId >= 0);
      li.className = 'log-item' + (hasTarget ? ' clickable' : '');
      const typeLabel = step.type ? String(step.type).toUpperCase() : 'INFO';
      let badgeCls = 'badge-slate';
      if (typeLabel === 'EXTRACT' || typeLabel === 'ROUND') badgeCls = 'badge-blue';
      else if (typeLabel === 'RELAX') badgeCls = 'badge-green';
      else if (typeLabel === 'ERROR') badgeCls = 'badge-red';

      li.innerHTML =
        '<span class="log-step-idx">#' + (idx + 1) + '</span>' +
        '<span class="log-msg">' + escapeHtml(step.message || '') + '</span>' +
        '<span class="hud-badge ' + badgeCls + '">' + escapeHtml(typeLabel) + '</span>';

      if (hasTarget && onFocusStep) {
        li.addEventListener('click', function () {
          onFocusStep(step.nodeId, step.edgeId);
        });
      }
      traceList.appendChild(li);
    });
  }

  function renderPacketLive(packet, routers) {
    const emptyHint = document.getElementById('trace-empty-hint');
    const box = document.getElementById('pkt-live-box');
    const titleEl = document.getElementById('pkt-live-title');
    const statusEl = document.getElementById('pkt-live-status');
    const failureEl = document.getElementById('pkt-live-failure');
    const hopLog = document.getElementById('pkt-hop-log');
    if (!box) return;

    if (emptyHint) emptyHint.classList.add('hidden');
    box.classList.remove('hidden');
    const names = routerNameMap(routers);
    const srcName = names[packet.sourceId] || ('R' + packet.sourceId);
    const dstName = names[packet.targetId] || ('R' + packet.targetId);

    titleEl.textContent = (packet.id || 'Packet') + ': ' + srcName + ' \u2192 ' + dstName;
    statusEl.className = 'hud-badge ' + (packet.delivered ? 'badge-green' : 'badge-red');
    statusEl.textContent = packet.delivered ? 'Delivered' : 'Failed';

    if (packet.delivered) {
      failureEl.innerHTML =
        '<span style="color:#5af0b0;font-weight:700;">Delivered</span> via ' +
        escapeHtml(packet.algorithmName || packet.algorithm) +
        ' &bull; Cost: <b>' + escapeHtml(packet.totalCost) + '</b> &bull; Hops: <b>' + escapeHtml(getHopCount(packet)) + '</b>' +
        (packet.retriedFrom ? ' &bull; Retried from ' + escapeHtml(packet.retriedFrom) : '');
    } else {
      failureEl.innerHTML =
        '<span style="color:#ff8fa3;font-weight:700;">Failure:</span> ' +
        escapeHtml(packet.failureReason || 'Destination unreachable');
    }

    const hops = getHopSequence(packet);
    hopLog.innerHTML = '';
    if (hops.length === 0) {
      hopLog.innerHTML = '<li class="log-item"><span class="log-msg">No hops traversed.</span></li>';
      return;
    }

    hops.forEach(function (hop, idx) {
      const li = document.createElement('li');
      li.className = 'log-item';
      const st = String(hop.status || 'forwarded');
      const isErr = st.toLowerCase().indexOf('fail') !== -1 || st.toLowerCase().indexOf('drop') !== -1;
      const badgeCls = isErr ? 'badge-red' : (st.toLowerCase() === 'delivered' ? 'badge-green' : 'badge-blue');
      li.innerHTML =
        '<span class="log-step-idx">H' + (idx + 1) + '</span>' +
        '<span class="log-msg">' +
          escapeHtml((names[hop.fromId] || ('R' + hop.fromId)) + ' \u2192 ' + (names[hop.toId] || ('R' + hop.toId))) +
          ' <span class="mono" style="color:#9aa7bd;">(link #' + escapeHtml(hop.edgeId) + ', cost ' + escapeHtml(hop.cost) + ')</span>' +
        '</span>' +
        '<span class="hud-badge ' + badgeCls + '">' + escapeHtml(st) + '</span>';
      hopLog.appendChild(li);
    });
  }

  function renderPacketJournal(packets, stats, routers, onRetry, onAnimate) {
    const sentEl = document.getElementById('js');
    const delivEl = document.getElementById('jd');
    const failEl = document.getElementById('jf');
    const tbody = document.getElementById('jb');

    const list = Array.isArray(packets) ? packets : [];
    const okCount = stats && stats.packetsDelivered !== undefined
      ? stats.packetsDelivered
      : list.filter(function (p) { return p.delivered; }).length;
    const failCount = stats && stats.packetsFailed !== undefined
      ? stats.packetsFailed
      : list.filter(function (p) { return !p.delivered; }).length;
    const sentCount = stats && stats.packetsSent !== undefined
      ? stats.packetsSent
      : list.length;

    if (sentEl) sentEl.textContent = String(sentCount);
    if (delivEl) delivEl.textContent = String(okCount);
    if (failEl) failEl.textContent = String(failCount);

    if (!tbody) return;
    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="jt-empty">No packets transmitted yet. Click <b>Send Packet</b> on the sandbox to record a train.</td></tr>';
      return;
    }

    const names = routerNameMap(routers);
    tbody.innerHTML = '';

    list.slice().reverse().forEach(function (pkt) {
      const tr = document.createElement('tr');
      const srcName = names[pkt.sourceId] || ('R' + pkt.sourceId);
      const dstName = names[pkt.targetId] || ('R' + pkt.targetId);
      const hopSeq = getHopSequence(pkt);
      let routeText = srcName + ' \u2192 ' + dstName;
      if (pkt.delivered && hopSeq.length > 0) {
        const chain = [names[hopSeq[0].fromId] || ('R' + hopSeq[0].fromId)];
        hopSeq.forEach(function (h) {
          chain.push(names[h.toId] || ('R' + h.toId));
        });
        routeText = chain.join(' \u2192 ');
      }

      const retryTag = pkt.retriedFrom
        ? '<span class="jt-retry-tag">Retry of ' + escapeHtml(pkt.retriedFrom) + '</span>'
        : '';

      const statusHtml = pkt.delivered
        ? '<span class="cp ok">Delivered</span>'
        : '<span class="cp bad">Failed</span>';

      tr.innerHTML =
        '<td><strong class="mono">' + escapeHtml(pkt.id) + '</strong>' + retryTag + '</td>' +
        '<td>' +
          '<div>' + escapeHtml(routeText) + ' <span class="mono" style="font-size:12px;color:#5b667c;">(' + escapeHtml(pkt.algorithm || '') + ')</span></div>' +
          (!pkt.delivered && pkt.failureReason
            ? '<div class="jt-fail-reason">' + escapeHtml(pkt.failureReason) + '</div>'
            : '') +
        '</td>' +
        '<td class="mono">' + (pkt.delivered ? escapeHtml(pkt.totalCost) : '\u2013') + '</td>' +
        '<td class="mono">' + (pkt.delivered ? escapeHtml(getHopCount(pkt)) : '\u2013') + '</td>' +
        '<td>' +
          '<div class="jt-actions">' +
            statusHtml +
            '<button type="button" class="btn-replay">Replay</button>' +
            (!pkt.delivered ? '<button type="button" class="btn-retry">Retry</button>' : '') +
          '</div>' +
        '</td>';

      tr.querySelector('.btn-replay').addEventListener('click', function () {
        onAnimate(pkt);
      });
      const retryBtn = tr.querySelector('.btn-retry');
      if (retryBtn) {
        retryBtn.addEventListener('click', function () {
          onRetry(pkt.id);
        });
      }
      tbody.appendChild(tr);
    });
  }

  function renderForwardingTables(data) {
    const container = document.getElementById('tables-container');
    if (!container) return;

    const tables = Array.isArray(data && data.tables) ? data.tables : [];
    if (tables.length === 0) {
      container.innerHTML = '<div class="hud-subcard"><span class="hud-note">No forwarding tables available for the current topology.</span></div>';
      return;
    }

    container.innerHTML = tables.map(function (tbl) {
      const entries = Array.isArray(tbl.entries) ? tbl.entries : [];
      const rowsHtml = entries.map(function (e) {
        const nextHop = e.reachable
          ? (e.nextHopId === tbl.routerId ? 'Local (Self)' : escapeHtml(e.nextHopName || ('R' + e.nextHopId)))
          : '<span style="color:#8d98ad;">-</span>';
        const costText = e.reachable ? escapeHtml(e.cost) : '\u221E';
        const statusBadge = e.reachable
          ? '<span class="hud-badge badge-green">Reachable</span>'
          : '<span class="hud-badge badge-red">Unreachable</span>';
        return (
          '<tr>' +
            '<td>' + escapeHtml(e.destinationName || ('R' + e.destinationId)) + '</td>' +
            '<td>' + nextHop + '</td>' +
            '<td class="mono">' + costText + '</td>' +
            '<td>' + statusBadge + '</td>' +
          '</tr>'
        );
      }).join('');

      return (
        '<div class="hud-subcard">' +
          '<div class="hud-subcard-head">' +
            '<span>Station #' + escapeHtml(tbl.routerId) + ': ' + escapeHtml(tbl.routerName) +
              (tbl.routerActive === false ? ' (Down)' : '') +
            '</span>' +
            '<span class="hud-badge badge-blue">' + escapeHtml(data.algorithm || '') + '</span>' +
          '</div>' +
          '<div class="hud-table-wrap">' +
            '<table class="data-table">' +
              '<thead><tr><th>Destination</th><th>Next Hop</th><th>Cost</th><th>Status</th></tr></thead>' +
              '<tbody>' + (rowsHtml || '<tr><td colspan="4">No entries</td></tr>') + '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function renderRaceComparison(data, routers) {
    const names = routerNameMap(routers);
    const dij = data.dijkstra || {};
    const dv = data.distanceVector || {};

    const dMetric = Math.max(
      1,
      Number(dij.convergenceSteps !== undefined ? dij.convergenceSteps : (dij.steps ? dij.steps.length : 0))
    );
    const dvMetric = Math.max(
      1,
      Number(dv.convergenceSteps !== undefined ? dv.convergenceSteps : (dv.steps ? dv.steps.length : 0))
    );
    const dijVal = Number(dij.convergenceSteps !== undefined ? dij.convergenceSteps : (dij.steps ? dij.steps.length : 0));
    const dvVal = Number(dv.convergenceSteps !== undefined ? dv.convergenceSteps : (dv.steps ? dv.steps.length : 0));
    const maxVal = Math.max(1, dMetric, dvMetric);

    function formatRoute(res) {
      if (!res.reachable) return res.error || 'Unreachable';
      const pNames = Array.isArray(res.pathNames) && res.pathNames.length
        ? res.pathNames
        : (Array.isArray(res.path) ? res.path.map(function (id) { return names[id] || ('R' + id); }) : []);
      return pNames.join(' \u2192 ');
    }

    function animateLane(numSel, barSel, val, max) {
      const numEl = document.querySelector(numSel);
      const barEl = document.querySelector(barSel);
      if (!numEl || !barEl) return;
      const pct = Math.min(100, Math.round((val / max) * 100)) + '%';

      if (typeof global.anime === 'function' && !isReducedMotion()) {
        const counter = { v: 0 };
        global.anime({
          targets: counter,
          v: val,
          round: 1,
          duration: 1000,
          easing: 'easeOutExpo',
          update: function () {
            numEl.textContent = String(counter.v);
          }
        });
        barEl.style.width = pct;
      } else {
        numEl.textContent = String(val);
        barEl.style.width = pct;
      }
    }

    animateLane('#n1', '#p1', dijVal, maxVal);
    animateLane('#n2', '#p2', dvVal, maxVal);

    document.getElementById('race-dij-cost').textContent = dij.reachable ? String(dij.cost) : '\u221E';
    document.getElementById('race-dij-hops').textContent = dij.reachable ? String(dij.hops) : '-';
    document.getElementById('race-dij-time').textContent = (dij.executionTimeUs !== undefined ? dij.executionTimeUs : 0) + ' \u00B5s';
    document.getElementById('race-dij-route').textContent = formatRoute(dij);

    document.getElementById('race-dv-cost').textContent = dv.reachable ? String(dv.cost) : '\u221E';
    document.getElementById('race-dv-hops').textContent = dv.reachable ? String(dv.hops) : '-';
    document.getElementById('race-dv-time').textContent = (dv.executionTimeUs !== undefined ? dv.executionTimeUs : 0) + ' \u00B5s';
    document.getElementById('race-dv-route').textContent = formatRoute(dv);

    const vdEl = document.getElementById('vd');
    if (vdEl) {
      const srcName = names[data.sourceId] || ('R' + data.sourceId);
      const dstName = names[data.targetId] || ('R' + data.targetId);
      if (dij.reachable && dv.reachable) {
        const matchText = data.optimalMatch
          ? '<span style="color:var(--green);">Optimality verified \u2713</span>'
          : '<span style="color:var(--red);">Cost mismatch!</span>';
        vdEl.innerHTML =
          escapeHtml(srcName + ' \u2192 ' + dstName) +
          ': cost <span style="color:var(--green);">' + escapeHtml(dij.cost) + '</span> (' +
          escapeHtml(dij.hops) + ' hops) &bull; ' + matchText;
      } else {
        vdEl.innerHTML =
          escapeHtml(srcName + ' \u2192 ' + dstName) +
          ': <span style="color:var(--red);">Unreachable</span> &bull; ' +
          (data.optimalMatch ? 'Both engines agree \u2713' : 'Mismatch');
      }
    }
  }

  function renderEditorInventory(network, handlers) {
    const routers = (network && network.routers) || [];
    const links = (network && network.links) || [];
    const names = routerNameMap(routers);

    const rCount = document.getElementById('inv-router-count');
    const lCount = document.getElementById('inv-link-count');
    const rList = document.getElementById('inv-routers-list');
    const lList = document.getElementById('inv-links-list');
    if (!rList || !lList) return;

    rCount.textContent = String(routers.length);
    lCount.textContent = String(links.length);

    rList.innerHTML = '';
    if (routers.length === 0) {
      rList.innerHTML = '<div class="hud-note">No routers yet.</div>';
    } else {
      routers.forEach(function (r) {
        const div = document.createElement('div');
        div.className = 'inventory-item';
        div.innerHTML =
          '<div class="inventory-main">' +
            '<strong>' + escapeHtml(r.name) + ' <span class="mono" style="color:#9aa7bd;">#' + escapeHtml(r.id) + '</span></strong>' +
            '<span class="inventory-sub mono">' + escapeHtml(r.ipAddress || '') + ' &bull; ' + (r.active ? 'Active' : 'Down') + '</span>' +
          '</div>' +
          '<div class="inventory-actions">' +
            '<button type="button" class="hud-btn hud-btn-sm btn-inv-inspect">Inspect</button>' +
            '<button type="button" class="hud-btn hud-btn-sm ' + (r.active ? 'hud-btn-amber' : 'hud-btn-green') + ' btn-inv-toggle">' + (r.active ? 'Down' : 'Up') + '</button>' +
            '<button type="button" class="hud-btn hud-btn-sm hud-btn-red btn-inv-del">Del</button>' +
          '</div>';
        div.querySelector('.btn-inv-inspect').addEventListener('click', function () { handlers.onInspectRouter(r.id); });
        div.querySelector('.btn-inv-toggle').addEventListener('click', function () { handlers.onSaveRouter(r.id, { active: !r.active }); });
        div.querySelector('.btn-inv-del').addEventListener('click', function () { handlers.onDeleteRouter(r.id); });
        rList.appendChild(div);
      });
    }

    lList.innerHTML = '';
    if (links.length === 0) {
      lList.innerHTML = '<div class="hud-note">No links yet.</div>';
    } else {
      links.forEach(function (l) {
        const fromName = names[l.fromId] || ('R' + l.fromId);
        const toName = names[l.toId] || ('R' + l.toId);
        const arrow = l.bidirectional ? ' \u2194 ' : ' \u2192 ';
        const div = document.createElement('div');
        div.className = 'inventory-item';
        div.innerHTML =
          '<div class="inventory-main">' +
            '<strong>' + escapeHtml(fromName + arrow + toName) + '</strong>' +
            '<span class="inventory-sub mono">#' + escapeHtml(l.id) + ' &bull; cost ' + escapeHtml(l.cost) + ' &bull; ' + (l.active ? 'Active' : 'Cut') + '</span>' +
          '</div>' +
          '<div class="inventory-actions">' +
            '<button type="button" class="hud-btn hud-btn-sm btn-inv-inspect">Inspect</button>' +
            '<button type="button" class="hud-btn hud-btn-sm ' + (l.active ? 'hud-btn-amber' : 'hud-btn-green') + ' btn-inv-toggle">' + (l.active ? 'Cut' : 'Restore') + '</button>' +
            '<button type="button" class="hud-btn hud-btn-sm hud-btn-red btn-inv-del">Del</button>' +
          '</div>';
        div.querySelector('.btn-inv-inspect').addEventListener('click', function () { handlers.onInspectLink(l.id); });
        div.querySelector('.btn-inv-toggle').addEventListener('click', function () { handlers.onSaveLink(l.id, { active: !l.active }); });
        div.querySelector('.btn-inv-del').addEventListener('click', function () { handlers.onDeleteLink(l.id); });
        lList.appendChild(div);
      });
    }
  }

  function renderSavedFiles(files, onLoad) {
    const listEl = document.getElementById('server-files-list');
    if (!listEl) return;
    const items = Array.isArray(files) ? files : [];

    listEl.innerHTML = '';
    if (items.length === 0) {
      listEl.innerHTML = '<div class="hud-note">No saved .net files found in saved_networks/.</div>';
      return;
    }

    items.forEach(function (item) {
      const name = typeof item === 'string' ? item : (item.filename || item.name || '');
      if (!name) return;
      const div = document.createElement('div');
      div.className = 'inventory-item';
      div.innerHTML =
        '<div class="inventory-main"><strong class="mono">' + escapeHtml(name) + '</strong></div>' +
        '<div class="inventory-actions"><button type="button" class="hud-btn hud-btn-sm hud-btn-yel btn-load-file">Load</button></div>';
      div.querySelector('.btn-load-file').addEventListener('click', function () {
        onLoad(name);
      });
      listEl.appendChild(div);
    });
  }

  const SVG_BOXES = [
    { name: 'RoutingAlgorithm', x: 400, y: 48, w: 220, sub: 'abstract \u00B7 pure virtual', p: ['abstraction', 'inheritance', 'polymorphism'] },
    { name: 'DijkstraRouter', x: 185, y: 155, w: 175, sub: 'priority_queue', p: ['inheritance', 'polymorphism'] },
    { name: 'DistanceVectorRouter', x: 615, y: 155, w: 200, sub: 'Bellman-Ford rounds', p: ['inheritance', 'polymorphism'] },
    { name: 'PacketSimulator', x: 400, y: 155, w: 175, sub: 'uses RoutingAlgorithm*', p: ['polymorphism', 'encapsulation', 'composition'] },
    { name: 'Network', x: 195, y: 288, w: 155, sub: 'adjacency + invariants', p: ['encapsulation', 'composition'] },
    { name: 'Packet', x: 605, y: 288, w: 145, sub: 'PKT-001 \u2026', p: ['encapsulation', 'composition'] },
    { name: 'Node', x: 110, y: 382, w: 120, sub: 'router / station', p: ['encapsulation', 'composition'] },
    { name: 'Edge', x: 290, y: 382, w: 120, sub: 'link + cost', p: ['encapsulation', 'composition'] }
  ];

  const SVG_LINKS = [
    [1, 0, 'tri', 'inheritance'],
    [2, 0, 'tri', 'inheritance'],
    [3, 0, 'ar', 'polymorphism'],
    [4, 6, 'dia', 'composition'],
    [4, 7, 'dia', 'composition'],
    [3, 5, 'dia', 'composition']
  ];

  function clipBoxPoint(box, dx, dy) {
    const safeDx = dx || 1e-9;
    const safeDy = dy || 1e-9;
    const t = Math.min((box.w / 2) / Math.abs(safeDx), 24 / Math.abs(safeDy));
    return [box.x + dx * t, box.y + dy * t];
  }

  function renderOopBlueprint(data) {
    const chipsEl = document.getElementById('ch');
    const bpEl = document.getElementById('bp');
    const whyEl = document.getElementById('why');
    const refContainer = document.getElementById('oop-reference-container');
    if (!chipsEl || !bpEl || !whyEl || !refContainer) return;

    const pillars = Array.isArray(data && data.pillars) ? data.pillars : [];
    const classes = Array.isArray(data && data.classes) ? data.classes : [];

    const pillarByKey = {};
    pillars.forEach(function (p) { pillarByKey[p.key] = p; });
    const classByName = {};
    classes.forEach(function (c) { classByName[c.name] = c; });

    // Build interactive SVG UML diagram
    const defs =
      '<defs>' +
        '<marker id="tri" markerWidth="14" markerHeight="14" refX="12" refY="7" orient="auto">' +
          '<path d="M1 1L13 7L1 13Z" fill="#0b1320" stroke="#ffd100" stroke-width="1.5"/>' +
        '</marker>' +
        '<marker id="dia" markerWidth="16" markerHeight="12" refX="14" refY="6" orient="auto">' +
          '<path d="M1 6L7 1L14 6L7 11Z" fill="#ffd100"/>' +
        '</marker>' +
        '<marker id="ar" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">' +
          '<path d="M1 1L9 5L1 9" fill="none" stroke="#ffd100" stroke-width="2"/>' +
        '</marker>' +
      '</defs>';

    const linesSvg = SVG_LINKS.map(function (lnk) {
      const a = SVG_BOXES[lnk[0]];
      const b = SVG_BOXES[lnk[1]];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const s = clipBoxPoint(a, dx, dy);
      const e = clipBoxPoint(b, -dx, -dy);
      return '<line class="k" data-p="' + escapeHtml(lnk[3]) + '" x1="' + s[0] + '" y1="' + s[1] + '" x2="' + e[0] + '" y2="' + e[1] + '" marker-end="url(#' + lnk[2] + ')"/>';
    }).join('');

    const boxesSvg = SVG_BOXES.map(function (b) {
      const clsData = classByName[b.name];
      const pList = clsData && Array.isArray(clsData.pillars) ? clsData.pillars.join(' ') : b.p.join(' ');
      const isAbs = clsData ? Boolean(clsData.isAbstract) : (b.name === 'RoutingAlgorithm');
      return (
        '<g class="b" data-cls="' + escapeHtml(b.name) + '" data-p="' + escapeHtml(pList) + '" role="button" tabindex="0" aria-label="Class ' + escapeHtml(b.name) + '">' +
          '<rect x="' + (b.x - b.w / 2) + '" y="' + (b.y - 24) + '" width="' + b.w + '" height="48" rx="10"/>' +
          '<text x="' + b.x + '" y="' + (b.y - 3) + '"' + (isAbs ? ' font-style="italic"' : '') + '>' + escapeHtml(b.name) + '</text>' +
          '<text class="s" x="' + b.x + '" y="' + (b.y + 14) + '">' + escapeHtml(b.sub) + '</text>' +
        '</g>'
      );
    }).join('');

    bpEl.innerHTML = defs + linesSvg + boxesSvg;

    // Build pillar chips
    chipsEl.innerHTML =
      '<button type="button" data-k="" aria-pressed="true">All Five Pillars</button>' +
      pillars.map(function (p) {
        return '<button type="button" data-k="' + escapeHtml(p.key) + '" aria-pressed="false">' + escapeHtml(p.title) + '</button>';
      }).join('');

    // Build 8-class architecture cards below
    let refHtml = '<div class="oop-subhead"><span>8-Class C++17 Architecture</span><span class="hud-badge badge-blue">' + classes.length + ' classes</span></div>';
    refHtml += '<div class="oop-grid" id="oop-class-cards">';
    classes.forEach(function (c) {
      const methods = Array.isArray(c.keyMethods) ? c.keyMethods.join(', ') : '';
      const rels = Array.isArray(c.relationships) ? c.relationships.join('; ') : '';
      const pAttr = Array.isArray(c.pillars) ? c.pillars.join(' ') : '';
      refHtml +=
        '<div class="oop-card" data-cls="' + escapeHtml(c.name) + '" data-p="' + escapeHtml(pAttr) + '">' +
          '<h4><span>' + escapeHtml(c.name) + '</span>' + (c.isAbstract ? '<span class="hud-badge badge-amber">Abstract</span>' : '') + '</h4>' +
          '<p>' + escapeHtml(c.role || '') + '</p>' +
          (methods ? '<div class="oop-meta"><strong>Methods:</strong> <span class="mono">' + escapeHtml(methods) + '</span></div>' : '') +
          (rels ? '<div class="oop-meta" style="margin-top:4px;"><strong>Relations:</strong> ' + escapeHtml(rels) + '</div>' : '') +
        '</div>';
    });
    refHtml += '</div>';
    refContainer.innerHTML = refHtml;

    function selectPillar(key) {
      chipsEl.querySelectorAll('button').forEach(function (btn) {
        btn.setAttribute('aria-pressed', btn.dataset.k === key ? 'true' : 'false');
      });
      bpEl.querySelectorAll('[data-p]').forEach(function (node) {
        const match = !key || (node.dataset.p || '').split(/\s+/).indexOf(key) !== -1;
        node.classList.toggle('dim', !match);
        node.classList.toggle('hit', Boolean(key) && match);
      });
      refContainer.querySelectorAll('.oop-card').forEach(function (card) {
        const match = !key || (card.dataset.p || '').split(/\s+/).indexOf(key) !== -1;
        card.classList.toggle('dimmed', Boolean(key) && !match);
        card.classList.toggle('highlighted', Boolean(key) && match);
      });

      if (!key) {
        whyEl.innerHTML =
          '<b>All five pillars</b>' +
          '<p style="margin:0;">Choose a pillar chip or click any class node in the diagram to inspect the C++17 classes, code pattern, and UML relationships that implement it.</p>';
        return;
      }

      const p = pillarByKey[key];
      if (!p) return;
      const involved = Array.isArray(p.classesInvolved) ? p.classesInvolved.join(', ') : '';
      whyEl.innerHTML =
        '<b>' + escapeHtml(p.title) + '</b>' +
        '<p style="margin:0 0 8px;">' + escapeHtml(p.description || '') + '</p>' +
        (involved ? '<div style="font-size:13px;color:#aeb8cc;"><strong>Classes:</strong> <span class="mono">' + escapeHtml(involved) + '</span></div>' : '') +
        (p.codeExample ? '<pre>' + escapeHtml(p.codeExample) + '</pre>' : '');
    }

    function selectClass(clsName) {
      const c = classByName[clsName];
      if (!c) return;
      chipsEl.querySelectorAll('button').forEach(function (btn) {
        btn.setAttribute('aria-pressed', 'false');
      });
      bpEl.querySelectorAll('.b').forEach(function (g) {
        const hit = g.dataset.cls === clsName;
        g.classList.toggle('dim', !hit);
        g.classList.toggle('hit', hit);
      });
      bpEl.querySelectorAll('.k').forEach(function (k) {
        k.classList.remove('dim', 'hit');
      });
      refContainer.querySelectorAll('.oop-card').forEach(function (card) {
        const hit = card.dataset.cls === clsName;
        card.classList.toggle('dimmed', !hit);
        card.classList.toggle('highlighted', hit);
      });
      const methods = Array.isArray(c.keyMethods) ? c.keyMethods.join(', ') : '';
      const rels = Array.isArray(c.relationships) ? c.relationships.join('; ') : '';
      whyEl.innerHTML =
        '<b>' + escapeHtml(c.name) + (c.isAbstract ? ' (Abstract)' : '') + '</b>' +
        '<p style="margin:0 0 10px;">' + escapeHtml(c.role || '') + '</p>' +
        (methods ? '<div style="font-size:13px;color:#aeb8cc;margin-bottom:6px;"><strong>Key Methods:</strong> <span class="mono">' + escapeHtml(methods) + '</span></div>' : '') +
        (rels ? '<div style="font-size:13px;color:#aeb8cc;"><strong>Relationships:</strong> ' + escapeHtml(rels) + '</div>' : '');
    }

    chipsEl.onclick = function (e) {
      const btn = e.target.closest('button');
      if (btn) selectPillar(btn.dataset.k || '');
    };

    bpEl.onclick = function (e) {
      const box = e.target.closest('.b');
      if (box && box.dataset.cls) {
        selectClass(box.dataset.cls);
      }
    };

    bpEl.onkeydown = function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const box = e.target.closest('.b');
      if (box && box.dataset.cls) {
        e.preventDefault();
        selectClass(box.dataset.cls);
      }
    };

    selectPillar('');
  }

  global.App = global.App || {};
  global.App.panels = {
    escapeHtml: escapeHtml,
    syncRouterDropdowns: syncRouterDropdowns,
    renderInspector: renderInspector,
    renderRouteResult: renderRouteResult,
    renderPacketLive: renderPacketLive,
    renderPacketJournal: renderPacketJournal,
    renderForwardingTables: renderForwardingTables,
    renderRaceComparison: renderRaceComparison,
    renderEditorInventory: renderEditorInventory,
    renderSavedFiles: renderSavedFiles,
    renderOopBlueprint: renderOopBlueprint
  };
})(window);
