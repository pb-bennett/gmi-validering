'use client';

import L from 'leaflet';
import {
  createLayerComponent,
  updateGridLayer,
} from '@react-leaflet/core';

import { parseWmsServiceAddress, wmsBasicAuthHeader, wmsProxyUrl } from '@/lib/wmsAddress.mjs';

const ProxiedAuthWMSTileLayer = L.TileLayer.WMS.extend({
  initialize: function (url, options) {
    this._authHeader = options.authHeader;
    delete options.authHeader;
    L.TileLayer.WMS.prototype.initialize.call(this, url, options);
  },

  getTileUrl: function (coords) {
    const target = L.TileLayer.WMS.prototype.getTileUrl.call(this, coords);
    return wmsProxyUrl(target);
  },

  createTile: function (coords, done) {
    const tile = document.createElement('img');
    tile.alt = '';
    tile.setAttribute('role', 'presentation');

    // Defer completion until Leaflet has registered the tile. Keep network
    // errors and the request address out of the diagnostic event.
    Promise.resolve().then(async () => {
      const headers = this._authHeader ? { 'x-wms-auth': this._authHeader } : {};
      const response = await fetch(this.getTileUrl(coords), { headers });
      if (!response.ok) throw new Error('WMS tile request failed');
      tile.src = URL.createObjectURL(await response.blob());
      done(null, tile);
    }).catch(() => done(new Error('WMS tile request failed'), tile));

    return tile;
  },
});

const createAuthenticatedWmsLayer = (props, context) => {
  const {
    url,
    username,
    password,
    layers,
    opacity = 1,
    zIndex = 500,
    maxZoom = 25,
    maxNativeZoom = 25,
  } = props;

  const endpoint = parseWmsServiceAddress(url);
  const version = endpoint.searchParams.get('version') || '1.1.1';
  // The copied GetCapabilities options belong to layer discovery. Leaflet
  // supplies the GetMap parameters, including the selected endpoint version.
  endpoint.search = '';
  const authHeader = username && password ? wmsBasicAuthHeader(username, password) : null;

  const instance = new ProxiedAuthWMSTileLayer(endpoint.toString(), {
    layers: layers || '',
    format: 'image/png',
    transparent: true,
    version,
    authHeader,
    opacity,
    zIndex,
    maxZoom,
    maxNativeZoom,
    attribution: 'Gemini WMS',
  });

  return { instance, context };
};

const updateAuthenticatedWmsLayer = (instance, props, prevProps) => {
  updateGridLayer(instance, props, prevProps);

  // MapInner keys the tile layer by endpoint, including its version.
  if (props.layers !== prevProps.layers) {
    instance.setParams({ layers: props.layers || '' });
  }

  if (
    props.username !== prevProps.username ||
    props.password !== prevProps.password
  ) {
    instance._authHeader =
      props.username && props.password
        ? wmsBasicAuthHeader(props.username, props.password)
        : null;
    instance.redraw();
  }

  if (props.maxZoom !== prevProps.maxZoom) {
    instance.options.maxZoom = props.maxZoom;
  }

  if (props.maxNativeZoom !== prevProps.maxNativeZoom) {
    instance.options.maxNativeZoom = props.maxNativeZoom;
  }
};

const AuthenticatedWmsLayer = createLayerComponent(
  createAuthenticatedWmsLayer,
  updateAuthenticatedWmsLayer,
);

export default AuthenticatedWmsLayer;
