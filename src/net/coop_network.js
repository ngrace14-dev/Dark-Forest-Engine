// ============================================================================
// Dark Forest Engine - Cooperative Multiplayer Network & State Manager
// File: src/net/coop_network.js
// Protocol: DFE-COOP-NET-1.0 (Local BroadcastChannel, WebSocket Relay, WebRTC P2P)
// Headless-safe (Node.js & Browser)
// ============================================================================

export const COOP_NET_PROTOCOL = 'DFE-COOP-NET-1.0';

export class CoopNetworkManager {
    constructor(opts = {}) {
        this.protocol = COOP_NET_PROTOCOL;
        this.mode = opts.mode || 'local_broadcast';
        this.isHost = Boolean(opts.isHost);
        this.peerId = opts.peerId || `seeker_${Math.random().toString(36).slice(2, 8)}`;
        this.playerName = opts.playerName || `Seeker ${this.peerId.slice(-4).toUpperCase()}`;
        this.roomId = opts.roomId || 'aethelgard_coop_room';
        this.channelName = opts.channelName || 'aethelgard_coop_sync';
        this.wsUrl = opts.wsUrl || 'ws://localhost:8787';
        this.connected = false;
        this.socket = null;
        this.rtcConnection = null;
        this.rtcDataChannel = null;
        this._bc = null;
        this._sendAccum = 0;
        this.sendHz = opts.sendHz || 18;

        this.remotePlayers = new Map();
        this.eventQueue = [];
        this.onPlayerJoined = opts.onPlayerJoined || (() => {});
        this.onPlayerLeft = opts.onPlayerLeft || (() => {});
        this.onRemoteAction = opts.onRemoteAction || (() => {});
        this.onStateSync = opts.onStateSync || (() => {});
    }

    connect(modeOverride, urlOverride) {
        if (modeOverride) this.mode = modeOverride;
        if (urlOverride) this.wsUrl = urlOverride;
        this.disconnect(true);
        if (this.mode === 'local_broadcast' && typeof BroadcastChannel !== 'undefined') {
            this._bc = new BroadcastChannel(this.channelName);
            this._bc.onmessage = (ev) => this._handleIncomingMessage(ev?.data);
            this.connected = true;
            this.send({ type: 'JOIN', peerId: this.peerId, playerName: this.playerName, roomId: this.roomId });
        } else if (this.mode === 'websocket' && this.wsUrl && typeof WebSocket !== 'undefined') {
            try {
                this.socket = new WebSocket(this.wsUrl);
                this.socket.onopen = () => {
                    this.connected = true;
                    this.send({ type: 'JOIN', peerId: this.peerId, playerName: this.playerName, roomId: this.roomId });
                };
                this.socket.onmessage = (ev) => {
                    try { this._handleIncomingMessage(JSON.parse(ev.data)); } catch (_) {}
                };
                this.socket.onclose = () => { this.connected = false; };
                this.socket.onerror = () => { this.connected = false; };
            } catch (_) { this.connected = false; }
        }
        return this;
    }

    send(packet) {
        const payload = { protocol: this.protocol, senderId: this.peerId, roomId: this.roomId, timestamp: Date.now(), ...packet };
        const raw = JSON.stringify(payload);
        if (this.socket && this.socket.readyState === 1) { try { this.socket.send(raw); } catch (_) {} }
        if (this.rtcDataChannel && this.rtcDataChannel.readyState === 'open') { try { this.rtcDataChannel.send(raw); } catch (_) {} }
        if (this._bc) { try { this._bc.postMessage(payload); } catch (_) {} }
        return payload;
    }

    broadcastPlayerState(stateData) {
        return this.send({ type: 'PLAYER_STATE', peerId: this.peerId, playerName: this.playerName, ...stateData });
    }

    broadcastAction(actionKind, actionPayload = {}) {
        return this.send({ type: 'PLAYER_ACTION', peerId: this.peerId, playerName: this.playerName, actionKind, actionPayload });
    }

    tickBroadcast(dt, localState) {
        if (!this.connected) return false;
        this._sendAccum += dt;
        if (this._sendAccum >= (1 / this.sendHz)) {
            this._sendAccum = 0;
            this.broadcastPlayerState(localState);
            return true;
        }
        return false;
    }
    _handleIncomingMessage(data) {
        if (!data || typeof data !== 'object') return;
        if (data.type === 'SNAPSHOT' && Array.isArray(data.players)) {
            const now = Date.now();
            for (const p of data.players) {
                if (!p.id || p.id === this.peerId) continue;
                const prev = this.remotePlayers.get(p.id);
                this.remotePlayers.set(p.id, {
                    peerId: p.id, playerName: p.name || p.id,
                    x: p.x || 0, z: p.z || 0, heading: p.heading || 0,
                    hp: p.hp ?? 100, maxHp: p.maxHp ?? 100, isMoving: true,
                    renderX: prev ? prev.renderX : (p.x || 0),
                    renderZ: prev ? prev.renderZ : (p.z || 0),
                    lastTs: now
                });
            }
            return;
        }
        if (data.protocol !== this.protocol || data.senderId === this.peerId) return;
        if (data.roomId && data.roomId !== this.roomId) return;
        const { senderId, type } = data;
        const now = Date.now();
        if (type === 'JOIN') {
            this.onPlayerJoined(senderId, data);
            this.send({ type: 'WELCOME', peerId: this.peerId, playerName: this.playerName, isHost: this.isHost });
        } else if (type === 'WELCOME') {
            this.onPlayerJoined(senderId, data);
        } else if (type === 'PLAYER_STATE') {
            const prev = this.remotePlayers.get(senderId);
            const peer = {
                peerId: senderId,
                playerName: data.playerName || prev?.playerName || senderId,
                x: Number(data.x) || 0, z: Number(data.z) || 0,
                heading: Number(data.heading) || 0,
                hp: Number(data.hp ?? 100), maxHp: Number(data.maxHp ?? 100),
                isMoving: Boolean(data.isMoving), isSprinting: Boolean(data.isSprinting),
                weaponType: data.weaponType || 'sword_2h',
                renderX: prev ? prev.renderX : (Number(data.x) || 0),
                renderZ: prev ? prev.renderZ : (Number(data.z) || 0),
                lastTs: now
            };
            this.remotePlayers.set(senderId, peer);
            this.onStateSync(senderId, peer);
        } else if (type === 'PLAYER_ACTION') {
            this.eventQueue.push(data);
            this.onRemoteAction(senderId, data.actionKind, data.actionPayload || {});
        } else if (type === 'LEAVE') {
            this.remotePlayers.delete(senderId);
            this.onPlayerLeft(senderId);
        }
    }

    stepInterpolation(dt) {
        const alpha = 1 - Math.exp(-12 * Math.max(0.001, dt));
        for (const p of this.remotePlayers.values()) {
            p.renderX += (p.x - p.renderX) * alpha;
            p.renderZ += (p.z - p.renderZ) * alpha;
        }
    }

    pollEvents() {
        const batch = [...this.eventQueue];
        this.eventQueue.length = 0;
        const now = Date.now();
        for (const [pid, p] of this.remotePlayers.entries()) {
            if (now - (p.lastTs || 0) > 6500) {
                this.remotePlayers.delete(pid);
                this.onPlayerLeft(pid);
            }
        }
        return batch;
    }

    disconnect(silent = false) {
        if (this.connected && !silent) this.send({ type: 'LEAVE', peerId: this.peerId });
        this.connected = false;
        if (this.socket) { try { this.socket.close(); } catch (_) {} this.socket = null; }
        if (this._bc) { try { this._bc.close(); } catch (_) {} this._bc = null; }
        if (this.rtcDataChannel) { try { this.rtcDataChannel.close(); } catch (_) {} this.rtcDataChannel = null; }
        if (this.rtcConnection) { try { this.rtcConnection.close(); } catch (_) {} this.rtcConnection = null; }
        this.remotePlayers.clear();
    }
}

export default CoopNetworkManager;
