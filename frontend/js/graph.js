(function (global) {
  'use strict';

  const PACKET_NODE_ID = '__packet_marker__';

  function isReducedMotion() {
    return Boolean(
      global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function isFailedHopStatus(status) {
    if (!status) return false;
    const s = String(status).toLowerCase();
    return (
      s.indexOf('fail') !== -1 ||
      s.indexOf('drop') !== -1 ||
      s.indexOf('block') !== -1 ||
      s.indexOf('cut') !== -1 ||
      s.indexOf('unreach') !== -1 ||
      s.indexOf('error') !== -1 ||
      s.indexOf('inactive') !== -1 ||
      s.indexOf('down') !== -1
    );
  }

  function formatEdgeLabel(link) {
    let label = String(link.cost);
    if (!link.bidirectional) {
      label += ' \u2192';
    }
    if (!link.active) {
      label += ' CUT';
    }
    return label;
  }

  function formatNodeLabel(name, ipAddress, isSource, isTarget) {
    const parts = [];
    if (isSource && isTarget) parts.push('[FROM / TO]');
    else if (isSource) parts.push('[FROM]');
    else if (isTarget) parts.push('[TO]');
    parts.push(name);
    if (ipAddress) parts.push(ipAddress);
    return parts.join('\n');
  }

  function createGraphController(options) {
    const container = options.container;
    const onSelectRouter = options.onSelectRouter || function () {};
    const onSelectLink = options.onSelectLink || function () {};
    const onClearSelection = options.onClearSelection || function () {};
    const onRouterMoved = options.onRouterMoved || function () {};
    const onBannerUpdate = options.onBannerUpdate || function () {};

    let cy = null;
    let currentNetwork = { routers: [], links: [] };
    let sourceId = null;
    let targetId = null;
    let animToken = 0;

    function ensureCy() {
      if (cy) return cy;
      if (typeof global.cytoscape !== 'function') {
        return null;
      }

      cy = global.cytoscape({
        container: container,
        minZoom: 0.3,
        maxZoom: 2.8,
        wheelSensitivity: 0.2,
        boxSelectionEnabled: false,
        style: [
          {
            selector: 'node',
            style: {
              'width': 36,
              'height': 36,
              'background-color': '#ffffff',
              'border-color': '#0b1320',
              'border-width': 5.5,
              'label': 'data(label)',
              'text-valign': 'bottom',
              'text-halign': 'center',
              'text-margin-y': 8,
              'text-wrap': 'wrap',
              'font-size': 12,
              'font-weight': 800,
              'font-family': 'Archivo, DM Sans, system-ui, sans-serif',
              'color': '#0b1320',
              'text-background-color': '#ffffff',
              'text-background-opacity': 0.94,
              'text-background-padding': '4px',
              'text-background-shape': 'roundrectangle',
              'text-border-width': 1,
              'text-border-color': '#d7dde6',
              'underlay-color': '#ffffff',
              'underlay-padding': 3,
              'underlay-opacity': 0.7,
              'z-index': 10
            }
          },
          {
            selector: 'node.inactive',
            style: {
              'background-color': '#e9edf2',
              'border-color': '#8d98ad',
              'border-style': 'dashed',
              'color': '#6f7d99',
              'opacity': 0.72
            }
          },
          {
            selector: 'node.in-path',
            style: {
              'background-color': '#eef6ff',
              'border-color': '#0065bd',
              'border-width': 6,
              'z-index': 15
            }
          },
          {
            selector: 'node.in-path-dij',
            style: {
              'background-color': '#fff0f3',
              'border-color': '#e4002b',
              'border-width': 6,
              'z-index': 15
            }
          },
          {
            selector: 'node.is-source',
            style: {
              'background-color': '#e7f9ef',
              'border-color': '#00a651',
              'border-width': 6.5,
              'text-border-color': '#00a651',
              'color': '#065f32',
              'z-index': 18
            }
          },
          {
            selector: 'node.is-target',
            style: {
              'background-color': '#fde8ec',
              'border-color': '#e4002b',
              'border-width': 6.5,
              'text-border-color': '#e4002b',
              'color': '#9f001d',
              'z-index': 18
            }
          },
          {
            selector: 'node.node-failed',
            style: {
              'background-color': '#fecaca',
              'border-color': '#e4002b',
              'border-width': 7,
              'z-index': 25
            }
          },
          {
            selector: 'node:selected',
            style: {
              'overlay-color': '#ffd100',
              'overlay-opacity': 0.28,
              'overlay-padding': 9
            }
          },
          {
            selector: 'edge',
            style: {
              'width': 9,
              'line-color': '#c9cfd6',
              'line-cap': 'round',
              'underlay-color': '#ffffff',
              'underlay-padding': 4,
              'underlay-opacity': 0.96,
              'curve-style': 'bezier',
              'control-point-step-size': 42,
              'target-arrow-shape': 'none',
              'source-arrow-shape': 'none',
              'label': 'data(label)',
              'font-size': 12,
              'font-weight': 800,
              'font-family': 'Archivo, DM Sans, system-ui, sans-serif',
              'color': '#0b1320',
              'text-background-color': '#ffffff',
              'text-background-opacity': 1,
              'text-background-padding': '4px',
              'text-background-shape': 'roundrectangle',
              'text-border-width': 2.2,
              'text-border-color': '#0b1320',
              'text-rotation': 'none',
              'z-index': 5
            }
          },
          {
            selector: 'edge.directed',
            style: {
              'target-arrow-shape': 'triangle',
              'target-arrow-color': '#0b1320',
              'arrow-scale': 1.25
            }
          },
          {
            selector: 'edge.inactive',
            style: {
              'line-style': 'dashed',
              'line-color': '#e0e4ea',
              'target-arrow-color': '#9aa3b2',
              'color': '#8d98ad',
              'text-border-color': '#aab2bf',
              'text-border-width': 1.8,
              'opacity': 0.78,
              'width': 6
            }
          },
          {
            selector: 'edge.in-path',
            style: {
              'line-color': '#0065bd',
              'target-arrow-color': '#0065bd',
              'width': 11,
              'text-border-color': '#0065bd',
              'color': '#004b8d',
              'z-index': 14
            }
          },
          {
            selector: 'edge.in-path-dij',
            style: {
              'line-color': '#e4002b',
              'target-arrow-color': '#e4002b',
              'width': 11,
              'text-border-color': '#e4002b',
              'color': '#a8001f',
              'z-index': 14
            }
          },
          {
            selector: 'edge.pkt-traversed',
            style: {
              'line-color': '#00a651',
              'target-arrow-color': '#00a651',
              'width': 11.5,
              'text-border-color': '#00a651',
              'color': '#065f32',
              'z-index': 16
            }
          },
          {
            selector: 'edge.edge-failed',
            style: {
              'line-color': '#e4002b',
              'target-arrow-color': '#e4002b',
              'line-style': 'dashed',
              'width': 10,
              'z-index': 24
            }
          },
          {
            selector: 'edge:selected',
            style: {
              'overlay-color': '#ffd100',
              'overlay-opacity': 0.34,
              'overlay-padding': 7
            }
          },
          {
            selector: 'node.packet-marker',
            style: {
              'width': 44,
              'height': 28,
              'shape': 'round-rectangle',
              'background-color': '#ffd100',
              'border-color': '#0b1320',
              'border-width': 4,
              'label': 'data(label)',
              'font-size': 10.5,
              'font-weight': 900,
              'font-family': 'Archivo, system-ui, sans-serif',
              'color': '#0b1320',
              'text-valign': 'center',
              'text-halign': 'center',
              'text-background-opacity': 0,
              'text-border-width': 0,
              'text-margin-y': 0,
              'underlay-color': '#ffd100',
              'underlay-padding': 6,
              'underlay-opacity': 0.35,
              'z-index': 99
            }
          },
          {
            selector: 'node.packet-marker.pkt-delivered',
            style: {
              'background-color': '#00a651',
              'border-color': '#0b1320',
              'underlay-color': '#00a651',
              'color': '#ffffff'
            }
          },
          {
            selector: 'node.packet-marker.pkt-failed',
            style: {
              'background-color': '#e4002b',
              'border-color': '#0b1320',
              'underlay-color': '#e4002b',
              'color': '#ffffff'
            }
          }
        ]
      });

      cy.on('tap', 'node', function (evt) {
        const node = evt.target;
        if (node.id() === PACKET_NODE_ID) return;
        onSelectRouter(node.data('rawId'));
      });

      cy.on('tap', 'edge', function (evt) {
        onSelectLink(evt.target.data('rawId'));
      });

      cy.on('tap', function (evt) {
        if (evt.target === cy) {
          onClearSelection();
        }
      });

      cy.on('dragfree', 'node', function (evt) {
        const node = evt.target;
        if (node.id() === PACKET_NODE_ID) return;
        const pos = node.position();
        onRouterMoved(
          node.data('rawId'),
          Math.round(pos.x * 10) / 10,
          Math.round(pos.y * 10) / 10
        );
      });

      return cy;
    }

    function applyEndpointsHighlight() {
      if (!cy) return;
      cy.nodes().forEach(function (n) {
        if (n.id() === PACKET_NODE_ID) return;
        const rawId = Number(n.data('rawId'));
        const isSrc = sourceId !== null && rawId === Number(sourceId);
        const isDst = targetId !== null && rawId === Number(targetId);
        n.toggleClass('is-source', isSrc);
        n.toggleClass('is-target', isDst);
        n.data(
          'label',
          formatNodeLabel(n.data('name'), n.data('ipAddress'), isSrc, isDst)
        );
      });
    }

    function setNetwork(networkData, opts) {
      currentNetwork = networkData || { routers: [], links: [] };
      const instance = ensureCy();
      if (!instance) return;

      const routers = Array.isArray(currentNetwork.routers) ? currentNetwork.routers : [];
      const links = Array.isArray(currentNetwork.links) ? currentNetwork.links : [];

      animToken += 1;

      const selectedIds = instance.$(':selected').map(function (el) {
        return el.id();
      });

      const routerIdSet = new Set(routers.map(function (r) { return r.id; }));
      const elements = [];

      let allZeroCoords = routers.length > 1;
      for (let i = 0; i < routers.length; i++) {
        const r = routers[i];
        const rx = Number(r.x) || 0;
        const ry = Number(r.y) || 0;
        if (rx !== 0 || ry !== 0) {
          allZeroCoords = false;
        }
        const isSrc = sourceId !== null && Number(r.id) === Number(sourceId);
        const isDst = targetId !== null && Number(r.id) === Number(targetId);
        elements.push({
          group: 'nodes',
          data: {
            id: 'r-' + r.id,
            rawId: r.id,
            name: r.name,
            ipAddress: r.ipAddress || '',
            active: Boolean(r.active),
            label: formatNodeLabel(r.name, r.ipAddress || '', isSrc, isDst)
          },
          position: { x: rx, y: ry },
          classes: r.active ? '' : 'inactive'
        });
      }

      for (let j = 0; j < links.length; j++) {
        const l = links[j];
        if (!routerIdSet.has(l.fromId) || !routerIdSet.has(l.toId)) {
          continue;
        }
        const classes = [];
        if (!l.bidirectional) classes.push('directed');
        if (!l.active) classes.push('inactive');
        elements.push({
          group: 'edges',
          data: {
            id: 'e-' + l.id,
            rawId: l.id,
            source: 'r-' + l.fromId,
            target: 'r-' + l.toId,
            fromId: l.fromId,
            toId: l.toId,
            cost: l.cost,
            bidirectional: Boolean(l.bidirectional),
            active: Boolean(l.active),
            label: formatEdgeLabel(l)
          },
          classes: classes.join(' ')
        });
      }

      instance.batch(function () {
        instance.elements().remove();
        if (elements.length > 0) {
          instance.add(elements);
        }
        selectedIds.forEach(function (id) {
          const el = instance.getElementById(id);
          if (el.nonempty()) el.select();
        });
      });

      applyEndpointsHighlight();

      if (routers.length > 0 && !(opts && opts.skipLayout)) {
        const layoutName = allZeroCoords ? 'circle' : ((opts && opts.layout) || 'preset');
        runLayout(layoutName, true);
      }
    }

    function runLayout(layoutName, skipPersist) {
      if (!cy) return;
      const nodes = cy.nodes().filter(function (n) { return n.id() !== PACKET_NODE_ID; });
      if (nodes.length === 0) return;

      const animateLayout = !isReducedMotion();
      let config;
      if (layoutName === 'cose') {
        config = {
          name: 'cose',
          animate: animateLayout,
          animationDuration: animateLayout ? 350 : 0,
          fit: true,
          padding: 56,
          nodeRepulsion: 10000,
          idealEdgeLength: 145
        };
      } else if (layoutName === 'circle') {
        config = {
          name: 'circle',
          animate: animateLayout,
          animationDuration: animateLayout ? 300 : 0,
          fit: true,
          padding: 56
        };
      } else {
        config = {
          name: 'preset',
          fit: true,
          padding: 56
        };
      }

      const layout = cy.layout(config);
      if ((layoutName === 'cose' || layoutName === 'circle') && !skipPersist) {
        layout.one('layoutstop', function () {
          nodes.forEach(function (n) {
            const pos = n.position();
            onRouterMoved(
              n.data('rawId'),
              Math.round(pos.x * 10) / 10,
              Math.round(pos.y * 10) / 10
            );
          });
        });
      }
      layout.run();
    }

    function zoomIn() {
      if (!cy) return;
      const next = Math.min(cy.maxZoom(), cy.zoom() * 1.2);
      cy.zoom({ level: next, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } });
    }

    function zoomOut() {
      if (!cy) return;
      const next = Math.max(cy.minZoom(), cy.zoom() / 1.2);
      cy.zoom({ level: next, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } });
    }

    function fit() {
      if (!cy) return;
      cy.fit(undefined, 56);
    }

    function clearTrace() {
      animToken += 1;
      if (!cy) return;
      cy.getElementById(PACKET_NODE_ID).remove();
      cy.elements().removeClass('in-path in-path-dij pkt-traversed edge-failed node-failed');
      onBannerUpdate(null);
    }

    function setEndpoints(src, dst) {
      sourceId = src !== undefined && src !== null && src !== '' ? Number(src) : null;
      targetId = dst !== undefined && dst !== null && dst !== '' ? Number(dst) : null;
      applyEndpointsHighlight();
    }

    function highlightPath(pathNodeIds, algorithm) {
      clearTrace();
      if (!cy || !Array.isArray(pathNodeIds) || pathNodeIds.length === 0) return;

      const pathCls = algorithm === 'dijkstra' ? 'in-path-dij' : 'in-path';
      const links = Array.isArray(currentNetwork.links) ? currentNetwork.links : [];
      for (let i = 0; i < pathNodeIds.length; i++) {
        const nid = pathNodeIds[i];
        const node = cy.getElementById('r-' + nid);
        if (node.nonempty()) {
          node.addClass(pathCls);
        }
        if (i + 1 < pathNodeIds.length) {
          const u = Number(pathNodeIds[i]);
          const v = Number(pathNodeIds[i + 1]);
          let bestLink = null;
          for (let j = 0; j < links.length; j++) {
            const l = links[j];
            if (!l.active) continue;
            const forward = l.fromId === u && l.toId === v;
            const reverse = Boolean(l.bidirectional) && l.fromId === v && l.toId === u;
            if (forward || reverse) {
              if (!bestLink || l.cost < bestLink.cost) {
                bestLink = l;
              }
            }
          }
          if (bestLink) {
            const edge = cy.getElementById('e-' + bestLink.id);
            if (edge.nonempty()) edge.addClass(pathCls);
          }
        }
      }
    }

    function focusElement(nodeId, edgeId) {
      if (!cy) return;
      cy.elements().unselect();
      if (edgeId !== undefined && edgeId !== null && edgeId >= 0) {
        const e = cy.getElementById('e-' + edgeId);
        if (e.nonempty()) e.select();
      }
      if (nodeId !== undefined && nodeId !== null && nodeId >= 0) {
        const n = cy.getElementById('r-' + nodeId);
        if (n.nonempty()) n.select();
      }
    }

    function getRouterName(id) {
      const routers = currentNetwork.routers || [];
      for (let i = 0; i < routers.length; i++) {
        if (Number(routers[i].id) === Number(id)) return routers[i].name;
      }
      return 'R' + id;
    }

    function animateNodeTo(cyNode, targetPos, duration, token) {
      return new Promise(function (resolve) {
        if (token !== animToken || cyNode.empty()) {
          resolve(false);
          return;
        }
        if (isReducedMotion() || duration <= 0) {
          cyNode.position({ x: targetPos.x, y: targetPos.y });
          resolve(token === animToken);
          return;
        }
        cyNode.animate(
          { position: { x: targetPos.x, y: targetPos.y } },
          {
            duration: duration,
            easing: 'ease-in-out-cubic',
            complete: function () {
              resolve(token === animToken);
            }
          }
        );
      });
    }

    function sleep(ms) {
      if (isReducedMotion() || ms <= 0) return Promise.resolve();
      return new Promise(function (resolve) {
        setTimeout(resolve, ms);
      });
    }

    async function animatePacket(packet) {
      clearTrace();
      if (!cy || !packet) return;

      const myToken = ++animToken;
      const hops = Array.isArray(packet.hopSequence) ? packet.hopSequence : [];
      const srcNode = cy.getElementById('r-' + packet.sourceId);

      let startPos = { x: 0, y: 0 };
      if (hops.length > 0 && cy.getElementById('r-' + hops[0].fromId).nonempty()) {
        startPos = Object.assign({}, cy.getElementById('r-' + hops[0].fromId).position());
      } else if (srcNode.nonempty()) {
        startPos = Object.assign({}, srcNode.position());
      } else {
        onBannerUpdate({
          kind: packet.delivered ? 'success' : 'failure',
          text: packet.delivered
            ? 'Packet ' + packet.id + ' delivered.'
            : 'Packet ' + packet.id + ' failed: ' + (packet.failureReason || 'Source router not found')
        });
        return;
      }

      const shortId = packet.id ? String(packet.id).replace(/^PKT-?/, '') : 'PKT';
      const marker = cy.add({
        group: 'nodes',
        data: { id: PACKET_NODE_ID, label: shortId || 'PKT' },
        position: startPos,
        classes: 'packet-marker',
        grabbable: false,
        selectable: false
      });

      if (hops.length === 0) {
        if (packet.delivered) {
          marker.data('label', 'OK');
          marker.addClass('pkt-delivered');
          onBannerUpdate({
            kind: 'success',
            text: 'Train ' + packet.id + ' arrived at ' + getRouterName(packet.sourceId) + ' (0 hops, cost 0).'
          });
        } else {
          marker.data('label', 'ERR');
          marker.addClass('pkt-failed');
          if (srcNode.nonempty()) srcNode.addClass('node-failed');
          onBannerUpdate({
            kind: 'failure',
            text: 'Train ' + packet.id + ' dropped at ' + getRouterName(packet.sourceId) + ': ' + (packet.failureReason || 'Unreachable')
          });
        }
        return;
      }

      let lastNodeId = hops[0].fromId;
      let hitExplicitFailure = false;

      for (let i = 0; i < hops.length; i++) {
        if (myToken !== animToken) return;

        const hop = hops[i];
        const fromNode = cy.getElementById('r-' + hop.fromId);
        const toNode = cy.getElementById('r-' + hop.toId);
        const edge = hop.edgeId !== undefined && hop.edgeId !== null && hop.edgeId >= 0
          ? cy.getElementById('e-' + hop.edgeId)
          : cy.collection();

        const hopFailed = isFailedHopStatus(hop.status);

        if (hopFailed) {
          hitExplicitFailure = true;
          marker.data('label', 'ERR');
          marker.addClass('pkt-failed');
          if (edge.nonempty()) edge.addClass('edge-failed');
          if (toNode.nonempty()) toNode.addClass('node-failed');
          else if (fromNode.nonempty()) fromNode.addClass('node-failed');

          if (fromNode.nonempty() && toNode.nonempty()) {
            const p1 = fromNode.position();
            const p2 = toNode.position();
            await animateNodeTo(
              marker,
              { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 },
              360,
              myToken
            );
          }
          if (myToken !== animToken) return;

          onBannerUpdate({
            kind: 'failure',
            text:
              'Train ' + packet.id + ' stopped at hop ' + (i + 1) + ' (' +
              getRouterName(hop.fromId) + ' \u2192 ' + getRouterName(hop.toId) + '): ' +
              (packet.failureReason || hop.status || 'Track or station unavailable')
          });
          return;
        }

        if (fromNode.nonempty()) fromNode.addClass('in-path');
        onBannerUpdate({
          kind: 'info',
          text:
            'Train ' + packet.id + ': Hop ' + (i + 1) + '/' + hops.length + ' \u2014 ' +
            getRouterName(hop.fromId) + ' \u2192 ' + getRouterName(hop.toId) +
            ' (cost ' + hop.cost + ')'
        });

        if (toNode.nonempty()) {
          const ok = await animateNodeTo(marker, toNode.position(), 450, myToken);
          if (!ok) return;
          toNode.addClass('in-path');
          lastNodeId = hop.toId;
        }
        if (edge.nonempty()) {
          edge.addClass('pkt-traversed');
        }
        await sleep(100);
      }

      if (myToken !== animToken) return;

      if (packet.delivered && !hitExplicitFailure) {
        marker.data('label', 'OK');
        marker.addClass('pkt-delivered');
        onBannerUpdate({
          kind: 'success',
          text:
            'Train ' + packet.id + ' delivered to ' + getRouterName(packet.targetId) +
            ' (Cost: ' + packet.totalCost + ', Hops: ' + (packet.hops !== undefined ? packet.hops : hops.length) + ').'
        });
      } else {
        marker.data('label', 'ERR');
        marker.addClass('pkt-failed');
        const failNode = cy.getElementById('r-' + lastNodeId);
        if (failNode.nonempty()) failNode.addClass('node-failed');
        onBannerUpdate({
          kind: 'failure',
          text:
            'Train ' + packet.id + ' failed at ' + getRouterName(lastNodeId) + ': ' +
            (packet.failureReason || 'Destination unreachable')
        });
      }
    }

    function selectRouterById(id) {
      if (!cy) return;
      cy.elements().unselect();
      const n = cy.getElementById('r-' + id);
      if (n.nonempty()) n.select();
    }

    function selectLinkById(id) {
      if (!cy) return;
      cy.elements().unselect();
      const e = cy.getElementById('e-' + id);
      if (e.nonempty()) e.select();
    }

    return {
      setNetwork: setNetwork,
      runLayout: runLayout,
      zoomIn: zoomIn,
      zoomOut: zoomOut,
      fit: fit,
      clearTrace: clearTrace,
      setEndpoints: setEndpoints,
      highlightPath: highlightPath,
      focusElement: focusElement,
      animatePacket: animatePacket,
      selectRouterById: selectRouterById,
      selectLinkById: selectLinkById
    };
  }

  global.App = global.App || {};
  global.App.createGraphController = createGraphController;
})(window);
