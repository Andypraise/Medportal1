import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Send,
  ShieldCheck,
  Video,
  VideoOff,
} from 'lucide-react';
import { useMedPortal } from '../context/MedPortalContext';
import { AvatarWithFallback } from './AvatarWithFallback';

interface ChatMessage {
  id: string;
  sender: 'patient' | 'physician';
  author: string;
  text: string;
  time: string;
}

export const TelehealthView: React.FC = () => {
  const {
    patient,
    physicians,
    appointments,
    vitals,
    phiMasked,
    activeTelehealthAppointmentId,
    openTelehealthVisit,
    completeTelehealthVisit,
    setActiveSection,
    recordAuditEvent,
  } = useMedPortal();

  const telehealthAppointments = appointments.filter(
    (a) => a.mode === 'telehealth' && a.status !== 'cancelled'
  );
  const currentAppointment =
    telehealthAppointments.find((a) => a.id === activeTelehealthAppointmentId) ??
    telehealthAppointments[0];
  const physician = physicians.find((p) => p.id === currentAppointment?.physicianId) ?? physicians[0];

  const [inCall, setInCall] = useState(false);
  const [micEnabled, setMicEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [showVitalsOverlay, setShowVitalsOverlay] = useState(true);
  const [showChatPanel, setShowChatPanel] = useState(true);
  const [hardwareNotice, setHardwareNotice] = useState<string | null>(null);
  const [hasLiveCamera, setHasLiveCamera] = useState(false);
  const [micLevel, setMicLevel] = useState(18);
  const [callSeconds, setCallSeconds] = useState(0);
  const [callCompletedBanner, setCallCompletedBanner] = useState(false);

  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-1',
      sender: 'physician',
      author: physician.name,
      text: 'Hello Jordan, our encrypted telehealth room is active. Whenever you are ready, click Join Consultation to begin.',
      time: '02:28 PM',
    },
  ]);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const stopMediaTracks = () => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setHasLiveCamera(false);
  };

  const initializeHardwareCheck = async () => {
    setHardwareNotice(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setHardwareNotice('Browser media capture is restricted here. Encrypted virtual clinic mode is ready.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      setHasLiveCamera(true);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      // Live audio input level meter
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const sample = () => {
          analyser.getByteFrequencyData(dataArray);
          const avg = dataArray.reduce((acc, v) => acc + v, 0) / dataArray.length;
          setMicLevel(Math.min(100, Math.max(8, Math.round((avg / 128) * 100))));
          animFrameRef.current = requestAnimationFrame(sample);
        };
        sample();
      }
    } catch {
      setHasLiveCamera(false);
      setHardwareNotice(
        'Camera or microphone permission was declined or unavailable. You can still join using virtual audio/video mode.'
      );
    }
  };

  useEffect(() => {
    void initializeHardwareCheck();
    return () => {
      stopMediaTracks();
    };
  }, []);

  // Keep video element attached when switching between pre-call and in-call view
  useEffect(() => {
    if (localVideoRef.current && streamRef.current) {
      localVideoRef.current.srcObject = streamRef.current;
    }
  }, [inCall, cameraEnabled]);

  // Toggle actual audio/video tracks when muted or camera disabled
  useEffect(() => {
    if (!streamRef.current) return;
    streamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = micEnabled;
    });
    streamRef.current.getVideoTracks().forEach((track) => {
      track.enabled = cameraEnabled;
    });
  }, [micEnabled, cameraEnabled]);

  // Live call duration timer
  useEffect(() => {
    if (!inCall) return undefined;
    const interval = window.setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [inCall]);

  // Simulated mic meter pulse when in virtual mode without hardware mic
  useEffect(() => {
    if (hasLiveCamera || !micEnabled) return undefined;
    const interval = window.setInterval(() => {
      setMicLevel(Math.floor(14 + Math.random() * 34));
    }, 450);
    return () => window.clearInterval(interval);
  }, [hasLiveCamera, micEnabled]);

  const formatDuration = (secs: number) => {
    const mins = Math.floor(secs / 60).toString().padStart(2, '0');
    const rem = (secs % 60).toString().padStart(2, '0');
    return `${mins}:${rem}`;
  };

  const handleJoinCall = async () => {
    setCallCompletedBanner(false);
    setCallSeconds(0);
    setInCall(true);
    if (currentAppointment) {
      await recordAuditEvent(
        'Joined E2EE Telehealth Video Consultation',
        `${physician.name} (${currentAppointment.locationOrRoom})`,
        'telehealth'
      );
    }
  };

  const handleToggleScreenShare = async () => {
    if (screenSharing) {
      setScreenSharing(false);
      return;
    }
    if (navigator.mediaDevices?.getDisplayMedia) {
      try {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        setScreenSharing(true);
        displayStream.getVideoTracks()[0].onended = () => setScreenSharing(false);
      } catch {
        setHardwareNotice('Screen sharing cancelled or unavailable in browser.');
      }
    } else {
      setHardwareNotice('Screen sharing is not supported in this browser environment.');
    }
  };

  const handleEndCall = async () => {
    setInCall(false);
    setScreenSharing(false);
    if (currentAppointment) {
      await completeTelehealthVisit(currentAppointment.id);
    }
    setCallCompletedBanner(true);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const outgoing: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'patient',
      author: patient.fullName,
      text: chatInput.trim(),
      time: nowTime,
    };
    setMessages((prev) => [...prev, outgoing]);
    setChatInput('');

    window.setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-doc-${Date.now()}`,
          sender: 'physician',
          author: physician.name,
          text: 'Received—I have noted that in your consultation chart and will address it directly during our review.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }, 950);
  };

  return (
    <div className="space-y-6">
      {/* Header & Visit Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Telehealth Video Consultation
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            End-to-end encrypted HIPAA clinical video suite (DTLS-SRTP / AES-256-GCM).
          </p>
        </div>

        {telehealthAppointments.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="telehealth-visit-select" className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Active Room:
            </label>
            <select
              id="telehealth-visit-select"
              value={currentAppointment?.id ?? ''}
              onChange={(e) => {
                setInCall(false);
                openTelehealthVisit(e.target.value);
              }}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-600"
            >
              {telehealthAppointments.map((apt) => {
                const d = physicians.find((p) => p.id === apt.physicianId);
                return (
                  <option key={apt.id} value={apt.id}>
                    {d?.name} · {apt.date} {apt.time} ({apt.status})
                  </option>
                );
              })}
            </select>
          </div>
        )}
      </div>

      {callCompletedBanner && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>
              Consultation with {physician.name} ended cleanly. Encrypted visit notes have been archived to your Medical Records.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveSection('records')}
            className="px-3.5 py-1.5 text-xs font-medium text-emerald-900 bg-white border border-emerald-300 rounded-lg hover:bg-emerald-100 whitespace-nowrap shrink-0"
          >
            View Medical Records
          </button>
        </div>
      )}

      {!inCall ? (
        /* Pre-Call HIPAA Waiting Room & Device Check */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between">
            <div className="relative aspect-video bg-slate-900 flex items-center justify-center overflow-hidden">
              {hasLiveCamera && cameraEnabled ? (
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-center p-6">
                  <AvatarWithFallback
                    src={patient.avatarUrl}
                    alt={patient.fullName}
                    initials="JM"
                    className="w-20 h-20 rounded-full border-slate-700"
                  />
                  <p className="mt-3 text-sm font-medium text-white">
                    {cameraEnabled ? 'Local Camera Preview Ready (Virtual Mode)' : 'Camera Disabled'}
                  </p>
                  <p className="mt-1 text-xs text-slate-400 max-w-md">
                    {hardwareNotice ?? 'Allow browser camera access or join securely with your clinical profile avatar.'}
                  </p>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs text-slate-200">
                  <Lock className="w-3.5 h-3.5 text-teal-400" aria-hidden="true" />
                  <span>HIPAA Encrypted Preview</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMicEnabled((prev) => !prev)}
                    className={`p-2.5 rounded-lg transition-colors ${
                      micEnabled ? 'bg-slate-800/90 text-white hover:bg-slate-700' : 'bg-rose-600 text-white'
                    }`}
                    aria-label={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
                  >
                    {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCameraEnabled((prev) => !prev)}
                    className={`p-2.5 rounded-lg transition-colors ${
                      cameraEnabled ? 'bg-slate-800/90 text-white hover:bg-slate-700' : 'bg-rose-600 text-white'
                    }`}
                    aria-label={cameraEnabled ? 'Turn camera off' : 'Turn camera on'}
                  >
                    {cameraEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1 min-w-[200px]">
                <Mic className="w-4 h-4 text-teal-400 shrink-0" aria-hidden="true" />
                <div className="flex-1">
                  <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
                    <span>Microphone Input Level</span>
                    <span className="font-mono tabular-nums">{micEnabled ? `${micLevel}%` : 'Muted'}</span>
                  </div>
                  <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-400 transition-all duration-150"
                      style={{ width: `${micEnabled ? micLevel : 0}%` }}
                    />
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void initializeHardwareCheck()}
                className="px-3 py-1.5 text-xs font-medium text-slate-200 border border-slate-700 rounded-lg hover:bg-slate-800"
              >
                Recheck Devices
              </button>
            </div>
          </div>

          {/* Waiting Room Clinical Card */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-teal-700">HIPAA Waiting Room</span>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {currentAppointment?.locationOrRoom ?? 'E2EE-904'}
                </span>
              </div>

              <div className="mt-4 flex items-center gap-3.5 pb-5 border-b border-slate-200">
                <AvatarWithFallback
                  src={physician.avatarUrl}
                  alt={physician.name}
                  initials="MD"
                  className="w-14 h-14 rounded-lg"
                />
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">{physician.name}</h2>
                  <p className="text-xs text-slate-600">
                    {physician.credentials} · {physician.specialty}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{physician.department}</p>
                </div>
              </div>

              <div className="mt-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Appointment Slot</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {currentAppointment?.date ?? '2026-12-05'} · {currentAppointment?.time ?? '02:30 PM'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Visit Topic</span>
                  <span className="font-medium text-slate-900 text-right max-w-[220px] truncate">
                    {phiMasked ? 'Masked (Privacy Shield)' : currentAppointment?.reason ?? 'Cardiology Follow-up'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Encryption Protocol</span>
                  <span className="font-mono text-slate-800">DTLS-SRTP / AES-256</span>
                </div>
              </div>

              <div className="mt-5 p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-start gap-2.5 text-xs text-slate-600">
                <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Video and audio streams are peer-encrypted and never recorded to browser storage. Access is logged under HIPAA §164.312(b).
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleJoinCall()}
              className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 transition-colors"
            >
              <Video className="w-4 h-4" aria-hidden="true" />
              <span>Join Encrypted Consultation</span>
            </button>
          </div>
        </div>
      ) : (
        /* Live Video Consultation Room */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          {/* Primary Video Stage */}
          <div
            className={`${
              showChatPanel ? 'xl:col-span-8' : 'xl:col-span-12'
            } bg-slate-950 border border-slate-800 rounded-xl overflow-hidden flex flex-col`}
          >
            <div className="relative aspect-video bg-slate-900 overflow-hidden">
              <img
                src={physician.telehealthVideoUrl ?? physician.avatarUrl}
                alt={`Live telehealth feed of ${physician.name}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />

              {/* Top Contrast Scrim & Encrypted Call HUD */}
              <div className="absolute inset-x-0 top-0 p-4 bg-gradient-to-b from-black/75 via-black/35 to-transparent flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white bg-black/50 backdrop-blur-xs px-2.5 py-1 rounded-md border border-white/15">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                    <span>Live E2EE Call</span>
                  </span>
                  <span className="text-xs font-mono tabular-nums text-white bg-black/50 px-2.5 py-1 rounded-md">
                    {formatDuration(callSeconds)}
                  </span>
                </div>

                <div className="text-xs text-slate-200 bg-black/50 px-2.5 py-1 rounded-md">
                  {physician.name} · {physician.specialty}
                </div>
              </div>

              {/* Optional Vitals Telemetry Overlay */}
              {showVitalsOverlay && (
                <div className="hidden sm:block absolute left-4 bottom-4 bg-slate-950/85 backdrop-blur-xs border border-white/15 rounded-lg p-3 text-white max-w-xs">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-teal-300 mb-2">
                    <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Shared Patient Vitals</span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-xs">
                    {vitals.slice(0, 3).map((v) => (
                      <div key={v.id}>
                        <span className="text-[10px] text-slate-400 block">{v.label.split(' ')[0]}</span>
                        <span className="font-mono tabular-nums font-semibold">
                          {phiMasked ? '•••' : v.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Picture-in-Picture Local Patient Video */}
              <div className="absolute right-4 bottom-4 w-36 sm:w-44 aspect-video bg-slate-900 border border-white/20 rounded-lg overflow-hidden shadow-lg">
                {hasLiveCamera && cameraEnabled ? (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover scale-x-[-1]"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-slate-300">
                    <AvatarWithFallback
                      src={patient.avatarUrl}
                      alt={patient.fullName}
                      initials="JM"
                      className="w-10 h-10 rounded-full border-slate-700"
                    />
                    <span className="text-[10px] mt-1">
                      {cameraEnabled ? 'You (Virtual)' : 'Camera Off'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Video Control Dock */}
            <div className="px-4 py-3.5 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMicEnabled((p) => !p)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                    micEnabled
                      ? 'bg-slate-800 text-white hover:bg-slate-700'
                      : 'bg-rose-600 text-white hover:bg-rose-700'
                  }`}
                >
                  {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                  <span>{micEnabled ? 'Mute' : 'Unmute'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCameraEnabled((p) => !p)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                    cameraEnabled
                      ? 'bg-slate-800 text-white hover:bg-slate-700'
                      : 'bg-rose-600 text-white hover:bg-rose-700'
                  }`}
                >
                  {cameraEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                  <span>{cameraEnabled ? 'Stop Video' : 'Start Video'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleToggleScreenShare()}
                  className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                    screenSharing
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <MonitorUp className="w-4 h-4" />
                  <span>{screenSharing ? 'Sharing Screen' : 'Share Screen'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowVitalsOverlay((p) => !p)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                    showVitalsOverlay ? 'bg-slate-800 text-teal-300' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  <Activity className="w-4 h-4" />
                  <span className="hidden md:inline">Vitals</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowChatPanel((p) => !p)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                    showChatPanel ? 'bg-slate-800 text-teal-300' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  <MessageSquare className="w-4 h-4" />
                  <span className="hidden md:inline">Chat</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleEndCall()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 rounded-lg hover:bg-rose-700 transition-colors"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>End Call</span>
                </button>
              </div>
            </div>
          </div>

          {/* Encrypted In-Call Chat Panel */}
          {showChatPanel && (
            <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl flex flex-col justify-between min-h-[380px]">
              <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Encrypted Room Chat</h2>
                  <p className="text-xs text-slate-500">HIPAA TLS 1.3 Consultation Channel</p>
                </div>
                <Lock className="w-4 h-4 text-teal-700" aria-hidden="true" />
              </div>

              <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[360px]">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.sender === 'patient' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div className="text-[11px] text-slate-500 mb-1">
                      {msg.author} · <span className="font-mono tabular-nums">{msg.time}</span>
                    </div>
                    <div
                      className={`px-3.5 py-2 rounded-lg text-xs leading-relaxed max-w-[88%] ${
                        msg.sender === 'patient'
                          ? 'bg-teal-700 text-white'
                          : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSendMessage} className="p-3 border-t border-slate-200 flex items-center gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Send message to doctor..."
                  aria-label="In-call chat message"
                  className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-teal-600"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="p-2 text-white bg-teal-700 rounded-lg hover:bg-teal-800"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
