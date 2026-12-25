'use strict';

/**
 * peer-webrtc.js — Browser P2P WebRTC Audio & Web Audio Voice Masking
 * Connects two matched Peer Practice Duel participants directly via RTCPeerConnection
 * using REST-backed SDP/ICE signalling on /api/peer/sessions/:id/signal.
 * Degrades cleanly to transcript + TTS mode if mic permission, HTTPS, or NAT fails.
 */
(function () {
  class PeerWebRTCClient {
    constructor() {
      this.pc = null;
      this.rawStream = null;
      this.audioCtx = null;
      this.destNode = null;
      this.muted = false;
      this.masked = true;
      this.dryGain = null;
      this.maskGain = null;
      this.masterGain = null;
      this.remoteAudioEl = null;
      this.sessionId = null;
      this.role = null;
      this.onStatus = null;
      this.sendSignalFn = null;
      this.pendingIce = [];
      this.hasRemoteDesc = false;
      this.offerSent = false;
      this.closed = false;
      this.offerFallbackTimer = null;
      this.lastSignalId = null;
    }

    static isSupported() {
      return Boolean(
        typeof window !== 'undefined' &&
        window.RTCPeerConnection &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === 'function'
      );
    }

    emitStatus(state, message) {
      if (typeof this.onStatus === 'function') {
        this.onStatus(state, message);
      }
    }

    async buildOutgoingTrack(rawStream) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return rawStream.getAudioTracks()[0];

      try {
        const ctx = new Ctx();
        this.audioCtx = ctx;
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }

        const source = ctx.createMediaStreamSource(rawStream);
        const dest = ctx.createMediaStreamDestination();
        this.destNode = dest;

        const master = ctx.createGain();
        master.gain.value = this.muted ? 0 : 1;
        this.masterGain = master;

        const dryGain = ctx.createGain();
        dryGain.gain.value = this.masked ? 0 : 1;
        this.dryGain = dryGain;

        const maskGain = ctx.createGain();
        maskGain.gain.value = this.masked ? 1 : 0;
        this.maskGain = maskGain;

        // Voice character anonymizer: low-end trim + upper-mid formant shift + gentle chorus modulation
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 140;

        const formantShift = ctx.createBiquadFilter();
        formantShift.type = 'peaking';
        formantShift.frequency.value = 1850;
        formantShift.Q.value = 1.4;
        formantShift.gain.value = 6;

        const delayA = ctx.createDelay(0.05);
        delayA.delayTime.value = 0.011;
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.value = 4.5;
        lfoGain.gain.value = 0.0022;
        lfo.connect(lfoGain);
        lfoGain.connect(delayA.delayTime);
        lfo.start();

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -20;
        comp.ratio.value = 4;

        // Dry branch
        source.connect(dryGain);
        dryGain.connect(master);

        // Masked branch
        source.connect(hp);
        hp.connect(formantShift);
        formantShift.connect(delayA);
        delayA.connect(comp);
        comp.connect(maskGain);
        maskGain.connect(master);

        master.connect(dest);
        return dest.stream.getAudioTracks()[0] || rawStream.getAudioTracks()[0];
      } catch (_err) {
        return rawStream.getAudioTracks()[0];
      }
    }

    async connect({ sessionId, role, iceServers, sendSignal, audioMount, onStatus }) {
      this.disconnect(false);
      this.closed = false;
      this.sessionId = sessionId;
      this.role = role;
      this.sendSignalFn = sendSignal;
      this.onStatus = onStatus;
      this.pendingIce = [];
      this.hasRemoteDesc = false;
      this.offerSent = false;
      this.lastSignalId = null;

      if (!PeerWebRTCClient.isSupported()) {
        const isInsecure = typeof location !== 'undefined' &&
          location.protocol !== 'https:' &&
          location.hostname !== 'localhost' &&
          location.hostname !== '127.0.0.1';
        this.emitStatus(
          'fallback',
          isInsecure
            ? 'Live mic requires HTTPS outside localhost — using transcript + TTS mode.'
            : 'WebRTC audio unavailable in this browser — using transcript + TTS mode.'
        );
        return false;
      }

      this.emitStatus('connecting', 'Requesting microphone & connecting P2P voice…');

      try {
        this.rawStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        });
      } catch (err) {
        this.emitStatus('fallback', `Microphone unavailable (${err?.name || 'denied'}) — using transcript + TTS mode.`);
        return false;
      }

      if (this.closed) {
        this.stopMedia();
        return false;
      }

      const outgoingTrack = await this.buildOutgoingTrack(this.rawStream);
      const pc = new window.RTCPeerConnection({
        iceServers: Array.isArray(iceServers) && iceServers.length
          ? iceServers
          : [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      this.pc = pc;

      const outStream = new MediaStream([outgoingTrack]);
      pc.addTrack(outgoingTrack, outStream);

      const audioEl = document.createElement('audio');
      audioEl.autoplay = true;
      audioEl.playsInline = true;
      audioEl.style.display = 'none';
      if (audioMount) audioMount.appendChild(audioEl);
      else document.body.appendChild(audioEl);
      this.remoteAudioEl = audioEl;

      pc.ontrack = (evt) => {
        if (this.remoteAudioEl && evt.streams && evt.streams[0]) {
          this.remoteAudioEl.srcObject = evt.streams[0];
          this.remoteAudioEl.play().catch(() => {});
        }
      };

      pc.onicecandidate = (evt) => {
        if (evt.candidate && !this.closed && this.sendSignalFn) {
          this.sendSignalFn('ice', evt.candidate.toJSON ? evt.candidate.toJSON() : evt.candidate).catch(() => {});
        }
      };

      const checkState = () => {
        const state = pc.connectionState || pc.iceConnectionState;
        if (state === 'connected' || state === 'completed') {
          this.emitStatus('connected', 'Live P2P Voice Active (Masked)');
        } else if (state === 'disconnected') {
          this.emitStatus('reconnecting', 'Reconnecting live audio…');
        } else if (state === 'failed') {
          this.emitStatus('fallback', 'Direct P2P blocked by network/NAT — using transcript + TTS mode.');
          this.disconnect(false);
        }
      };

      pc.onconnectionstatechange = checkState;
      pc.oniceconnectionstatechange = checkState;

      if (this.role === 'answerer') {
        this.emitStatus('connecting', 'Waiting for classmate voice handshake…');
        await this.sendSignalFn('ready', { ts: Date.now() }).catch(() => {});
      } else {
        this.emitStatus('connecting', 'Connecting P2P voice with classmate…');
        this.offerFallbackTimer = setTimeout(() => {
          if (!this.offerSent && !this.closed && this.pc) {
            this.createAndSendOffer().catch(() => {});
          }
        }, 2000);
      }

      return true;
    }

    async createAndSendOffer() {
      if (!this.pc || this.offerSent || this.closed) return;
      this.offerSent = true;
      if (this.offerFallbackTimer) {
        clearTimeout(this.offerFallbackTimer);
        this.offerFallbackTimer = null;
      }
      const offer = await this.pc.createOffer({ offerToReceiveAudio: true });
      await this.pc.setLocalDescription(offer);
      await this.sendSignalFn('offer', { sdp: offer.sdp, type: offer.type });
    }

    async flushPendingIce() {
      if (!this.pc || !this.hasRemoteDesc) return;
      while (this.pendingIce.length > 0) {
        const cand = this.pendingIce.shift();
        try {
          await this.pc.addIceCandidate(new window.RTCIceCandidate(cand));
        } catch (_e) {}
      }
    }

    async handleSignals(signals) {
      if (!Array.isArray(signals) || signals.length === 0 || !this.pc || this.closed) return;

      for (const sig of signals) {
        if (!sig || !sig.type) continue;
        if (sig.id) this.lastSignalId = sig.id;

        if (sig.type === 'ready' && this.role === 'offerer' && !this.offerSent) {
          await this.createAndSendOffer().catch(() => {});
        } else if (sig.type === 'offer' && this.role === 'answerer' && sig.payload) {
          try {
            await this.pc.setRemoteDescription(new window.RTCSessionDescription(sig.payload));
            this.hasRemoteDesc = true;
            await this.flushPendingIce();
            const answer = await this.pc.createAnswer();
            await this.pc.setLocalDescription(answer);
            await this.sendSignalFn('answer', { sdp: answer.sdp, type: answer.type });
          } catch (_e) {}
        } else if (sig.type === 'answer' && this.role === 'offerer' && sig.payload) {
          try {
            if (!this.hasRemoteDesc) {
              await this.pc.setRemoteDescription(new window.RTCSessionDescription(sig.payload));
              this.hasRemoteDesc = true;
              await this.flushPendingIce();
            }
          } catch (_e) {}
        } else if (sig.type === 'ice' && sig.payload) {
          if (this.hasRemoteDesc) {
            try {
              await this.pc.addIceCandidate(new window.RTCIceCandidate(sig.payload));
            } catch (_e) {}
          } else {
            this.pendingIce.push(sig.payload);
          }
        } else if (sig.type === 'bye') {
          this.emitStatus('fallback', 'Partner disconnected live voice.');
          this.disconnect(false);
          break;
        }
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.rawStream) {
        this.rawStream.getAudioTracks().forEach((t) => { t.enabled = !this.muted; });
      }
      if (this.masterGain && this.audioCtx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, this.audioCtx.currentTime, 0.02);
      }
    }

    setMasked(masked) {
      this.masked = Boolean(masked);
      if (this.dryGain && this.maskGain && this.audioCtx) {
        const now = this.audioCtx.currentTime;
        this.dryGain.gain.setTargetAtTime(this.masked ? 0 : 1, now, 0.02);
        this.maskGain.gain.setTargetAtTime(this.masked ? 1 : 0, now, 0.02);
      }
    }

    stopMedia() {
      if (this.rawStream) {
        this.rawStream.getTracks().forEach((t) => { try { t.stop(); } catch (_e) {} });
        this.rawStream = null;
      }
      if (this.audioCtx) {
        try { this.audioCtx.close(); } catch (_e) {}
        this.audioCtx = null;
      }
      if (this.remoteAudioEl) {
        try {
          this.remoteAudioEl.srcObject = null;
          this.remoteAudioEl.remove();
        } catch (_e) {}
        this.remoteAudioEl = null;
      }
      this.dryGain = null;
      this.maskGain = null;
      this.masterGain = null;
      this.destNode = null;
    }

    disconnect(sendBye = true) {
      this.closed = true;
      if (this.offerFallbackTimer) {
        clearTimeout(this.offerFallbackTimer);
        this.offerFallbackTimer = null;
      }
      if (sendBye && this.sendSignalFn && this.pc) {
        this.sendSignalFn('bye', { ts: Date.now() }).catch(() => {});
      }
      if (this.pc) {
        try {
          this.pc.onicecandidate = null;
          this.pc.ontrack = null;
          this.pc.onconnectionstatechange = null;
          this.pc.oniceconnectionstatechange = null;
          this.pc.close();
        } catch (_e) {}
        this.pc = null;
      }
      this.stopMedia();
      this.pendingIce = [];
      this.hasRemoteDesc = false;
      this.offerSent = false;
    }
  }

  window.PeerWebRTC = new PeerWebRTCClient();
  window.PeerWebRTCClient = PeerWebRTCClient;
})();
