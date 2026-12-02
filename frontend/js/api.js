(function (global) {
  'use strict';

  class ApiError extends Error {
    constructor(message, status, payload) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.payload = payload || null;
    }
  }

  async function request(path, options) {
    const opts = options || {};
    const headers = Object.assign({}, opts.headers || {});
    let body = opts.body;

    if (body !== undefined && typeof body !== 'string') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }

    let response;
    try {
      response = await fetch(path, {
        method: opts.method || 'GET',
        headers: headers,
        body: body,
        cache: 'no-store'
      });
    } catch (networkErr) {
      throw new ApiError(
        'Cannot reach C++ backend server (' + (networkErr && networkErr.message ? networkErr.message : 'network error') + ')',
        0,
        null
      );
    }

    const rawText = await response.text();
    let data = null;
    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch (_parseErr) {
        data = { raw: rawText };
      }
    }

    if (!response.ok) {
      const msg =
        (data && (data.error || data.message)) ||
        ('Request failed with HTTP ' + response.status + (response.statusText ? ' ' + response.statusText : ''));
      throw new ApiError(msg, response.status, data);
    }

    return data;
  }

  const api = {
    ApiError: ApiError,

    getHealth: function () {
      return request('/api/health');
    },

    getNetwork: function () {
      return request('/api/network');
    },

    addRouter: function (payload) {
      return request('/api/network/routers', { method: 'POST', body: payload });
    },

    updateRouter: function (id, payload) {
      return request('/api/network/routers/' + encodeURIComponent(id), { method: 'PATCH', body: payload });
    },

    deleteRouter: function (id) {
      return request('/api/network/routers/' + encodeURIComponent(id), { method: 'DELETE' });
    },

    addLink: function (payload) {
      return request('/api/network/links', { method: 'POST', body: payload });
    },

    updateLink: function (id, payload) {
      return request('/api/network/links/' + encodeURIComponent(id), { method: 'PATCH', body: payload });
    },

    deleteLink: function (id) {
      return request('/api/network/links/' + encodeURIComponent(id), { method: 'DELETE' });
    },

    resetNetwork: function (preset) {
      return request('/api/network/reset', { method: 'POST', body: { preset: preset } });
    },

    exportNetwork: function () {
      return request('/api/network/export');
    },

    importNetwork: function (content) {
      return request('/api/network/import', { method: 'POST', body: { content: content } });
    },

    listNetworkFiles: function () {
      return request('/api/network/files');
    },

    saveNetworkFile: function (filename) {
      return request('/api/network/files/save', { method: 'POST', body: { filename: filename } });
    },

    loadNetworkFile: function (filename) {
      return request('/api/network/files/load', { method: 'POST', body: { filename: filename } });
    },

    setDefaultAlgorithm: function (algorithm) {
      return request('/api/algorithm', { method: 'PUT', body: { algorithm: algorithm } });
    },

    findRoute: function (sourceId, targetId, algorithm) {
      const body = { sourceId: Number(sourceId), targetId: Number(targetId) };
      if (algorithm) {
        body.algorithm = algorithm;
      }
      return request('/api/route', { method: 'POST', body: body });
    },

    getTables: function (routerId, algorithm) {
      const params = [];
      if (routerId !== undefined && routerId !== null && routerId !== '') {
        params.push('routerId=' + encodeURIComponent(routerId));
      }
      if (algorithm) {
        params.push('algorithm=' + encodeURIComponent(algorithm));
      }
      const qs = params.length ? '?' + params.join('&') : '';
      return request('/api/tables' + qs);
    },

    compareAlgorithms: function (sourceId, targetId) {
      return request('/api/compare', {
        method: 'POST',
        body: { sourceId: Number(sourceId), targetId: Number(targetId) }
      });
    },

    sendPacket: function (sourceId, targetId, algorithm) {
      const body = { sourceId: Number(sourceId), targetId: Number(targetId) };
      if (algorithm) {
        body.algorithm = algorithm;
      }
      return request('/api/packets/send', { method: 'POST', body: body });
    },

    getPackets: function () {
      return request('/api/packets');
    },

    retryPacket: function (id) {
      return request('/api/packets/' + encodeURIComponent(id) + '/retry', { method: 'POST', body: {} });
    },

    getOopReference: function () {
      return request('/api/oop-reference');
    }
  };

  global.App = global.App || {};
  global.App.api = api;
})(window);
