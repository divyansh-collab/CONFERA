import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import io from 'socket.io-client';
import {
    Alert,
    Avatar,
    Badge,
    Box,
    Button,
    Chip,
    CircularProgress,
    Container,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    Grid,
    IconButton,
    Paper,
    Snackbar,
    Stack,
    Tab,
    Tabs,
    TextField,
    Tooltip,
    Typography
} from '@mui/material';
import AspectRatioIcon from '@mui/icons-material/AspectRatio';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import BlurOffIcon from '@mui/icons-material/BlurOff';
import BlurOnIcon from '@mui/icons-material/BlurOn';
import CallEndIcon from '@mui/icons-material/CallEnd';
import CameraswitchIcon from '@mui/icons-material/Cameraswitch';
import ChatIcon from '@mui/icons-material/Chat';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import ClosedCaptionIcon from '@mui/icons-material/ClosedCaption';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import HourglassTopIcon from '@mui/icons-material/HourglassTop';
import LockIcon from '@mui/icons-material/Lock';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import MicIcon from '@mui/icons-material/Mic';
import MicOffIcon from '@mui/icons-material/MicOff';
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutline';
import PersonRemoveIcon from '@mui/icons-material/PersonRemove';
import ScreenShareIcon from '@mui/icons-material/ScreenShare';
import SendIcon from '@mui/icons-material/Send';
import StopScreenShareIcon from '@mui/icons-material/StopScreenShare';
import VideocamIcon from '@mui/icons-material/Videocam';
import VideocamOffIcon from '@mui/icons-material/VideocamOff';
import VolumeOffIcon from '@mui/icons-material/VolumeOff';
import server from '../environment';
import { AuthContext } from '../contexts/AuthContext';
import ConferaLogo from '../components/ConferaLogo';
import {
    ActiveSpeakerMonitor,
    MutedSpeechDetector,
    createBlackTrack,
    createPlaceholderStream,
    createSilenceTrack,
    getAvatarColor,
    getIceServers,
    getInitials
} from '../utils/mediaHelpers';
import { createBlurredCameraPipeline } from '../utils/backgroundBlur';
import styles from '../styles/videoComponent.module.css';

const formatDuration = (totalSeconds) => {
    const mins = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const secs = (totalSeconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
};

export default function VideoMeetComponent() {
    const { url } = useParams();
    const roomCode = (url || '').trim().toLowerCase();
    const isValidCode = /^[a-z0-9_-]{3,64}$/.test(roomCode);

    const navigate = useNavigate();
    const location = useLocation();
    const {
        userData,
        getMeetingRoomInfo,
        getAiStatus,
        getMeetingNotes,
        summarizeMeeting,
        askMeetingCopilot
    } = useContext(AuthContext);

    const socketRef = useRef(null);
    const socketIdRef = useRef(null);
    const localVideoref = useRef(null);
    const localStreamRef = useRef(null);
    const screenStreamRef = useRef(null);
    const rawCameraTrackRef = useRef(null);
    const blurPipelineRef = useRef(null);
    const connectionsRef = useRef({});
    const pendingIceRef = useRef({});
    const remoteStreamsRef = useRef({});
    const speakerMonitorRef = useRef(null);
    const mutedSpeechRef = useRef(null);
    const lastMutePromptAtRef = useRef(0);
    const speechRecRef = useRef(null);
    const showModalRef = useRef(false);
    const inCallRef = useRef(false);
    const videoEnabledRef = useRef(false);
    const audioEnabledRef = useRef(false);
    const videoAvailableRef = useRef(false);
    const roomInfoRef = useRef(null);
    const facingModeRef = useRef('user');
    const displayNameRef = useRef('');
    const cameraBusyRef = useRef(false);
    const blurLevelRef = useRef(0);

    const [videoAvailable, setVideoAvailable] = useState(false);
    const [audioAvailable, setAudioAvailable] = useState(false);
    const [screenAvailable, setScreenAvailable] = useState(false);
    const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
    const [isRearCamera, setIsRearCamera] = useState(false);

    const [video, setVideo] = useState(false);
    const [audio, setAudio] = useState(false);
    const [screen, setScreen] = useState(false);
    const [blurLevel, setBlurLevel] = useState(0); // 0 = off, 12 = soft, 20 = studio
    const [blurLoading, setBlurLoading] = useState(false);
    const [mutedSpeakAlert, setMutedSpeakAlert] = useState(false);

    const [speechSupported] = useState(() =>
        typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
    );
    const [speechEnabled, setSpeechEnabled] = useState(false);
    const [liveCaption, setLiveCaption] = useState('');
    const [transcriptLines, setTranscriptLines] = useState([]);
    const [aiStatus, setAiStatus] = useState({ configured: true, model: 'gemini-3.8-flash' });
    const [aiSummary, setAiSummary] = useState(null);
    const [aiSummaryLoading, setAiSummaryLoading] = useState(false);
    const [aiQuestion, setAiQuestion] = useState('');
    const [aiQaHistory, setAiQaHistory] = useState([]);
    const [aiAskLoading, setAiAskLoading] = useState(false);
    const [aiError, setAiError] = useState('');

    const [askForUsername, setAskForUsername] = useState(true);
    const [inWaitingRoom, setInWaitingRoom] = useState(false);
    const [username, setUsername] = useState('');
    const [passcode, setPasscode] = useState('');
    const [roomInfo, setRoomInfo] = useState(null);
    const [joinError, setJoinError] = useState('');
    const [connecting, setConnecting] = useState(false);
    const [reconnecting, setReconnecting] = useState(false);

    const [isHost, setIsHost] = useState(false);
    const [isLocked, setIsLocked] = useState(false);
    const [waitingRoomEnabled, setWaitingRoomEnabled] = useState(false);
    const [participants, setParticipants] = useState([]);
    const [waitingQueue, setWaitingQueue] = useState([]);
    const [videos, setVideos] = useState([]);
    const [activeSpeakers, setActiveSpeakers] = useState(() => new Set());
    const [fitModes, setFitModes] = useState({});
    const [elapsedSeconds, setElapsedSeconds] = useState(0);

    const [showModal, setShowModal] = useState(false);
    const [drawerTab, setDrawerTab] = useState(0);
    const [messages, setMessages] = useState([]);
    const [message, setMessage] = useState('');
    const [newMessages, setNewMessages] = useState(0);
    const [notice, setNotice] = useState('');
    const [confirmEndOpen, setConfirmEndOpen] = useState(false);
    const [terminalDialog, setTerminalDialog] = useState(null);

    useEffect(() => {
        showModalRef.current = showModal;
    }, [showModal]);

    useEffect(() => {
        inCallRef.current = !askForUsername;
    }, [askForUsername]);

    useEffect(() => {
        videoEnabledRef.current = video;
    }, [video]);

    useEffect(() => {
        audioEnabledRef.current = audio;
    }, [audio]);

    useEffect(() => {
        videoAvailableRef.current = videoAvailable;
    }, [videoAvailable]);

    useEffect(() => {
        roomInfoRef.current = roomInfo;
    }, [roomInfo]);

    useEffect(() => {
        blurLevelRef.current = blurLevel;
    }, [blurLevel]);

    useEffect(() => {
        if (userData?.name) {
            setUsername((prev) => prev || userData.name);
        }
    }, [userData]);

    useEffect(() => {
        if (askForUsername) {
            setElapsedSeconds(0);
            return undefined;
        }
        window.scrollTo(0, 0);
        const timer = setInterval(() => {
            setElapsedSeconds((prev) => prev + 1);
        }, 1000);
        return () => clearInterval(timer);
    }, [askForUsername]);

    useEffect(() => {
        const monitor = new ActiveSpeakerMonitor((nextSet) => {
            setActiveSpeakers(new Set(nextSet));
        });
        speakerMonitorRef.current = monitor;
        return () => {
            monitor.destroy();
            speakerMonitorRef.current = null;
        };
    }, []);

    useEffect(() => {
        speakerMonitorRef.current?.setStream('local', localStreamRef.current, audio);
    }, [audio, video]);

    useEffect(() => {
        const detector = new MutedSpeechDetector(() => {
            const now = Date.now();
            if (now - lastMutePromptAtRef.current > 12000) {
                lastMutePromptAtRef.current = now;
                setMutedSpeakAlert(true);
            }
        });
        mutedSpeechRef.current = detector;
        return () => {
            detector.stop();
            mutedSpeechRef.current = null;
        };
    }, []);

    useEffect(() => {
        if (!askForUsername && !audio && audioAvailable) {
            const audioTrack = localStreamRef.current?.getAudioTracks?.()?.[0];
            mutedSpeechRef.current?.start(audioTrack);
        } else {
            mutedSpeechRef.current?.stop();
            setMutedSpeakAlert(false);
        }
    }, [askForUsername, audio, audioAvailable]);

    useEffect(() => {
        if (!speechSupported || askForUsername || !speechEnabled || !audio) {
            if (speechRecRef.current) {
                try {
                    speechRecRef.current.onend = null;
                    speechRecRef.current.stop();
                } catch (e) {
                    // ignore
                }
                speechRecRef.current = null;
            }
            if (!speechEnabled) setLiveCaption('');
            return undefined;
        }

        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        let active = true;
        const recognition = new SpeechRec();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onresult = (event) => {
            let interim = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const text = event.results[i][0]?.transcript?.trim();
                if (!text) continue;
                if (event.results[i].isFinal) {
                    setLiveCaption(`${displayNameRef.current || 'You'}: ${text}`);
                    socketRef.current?.emit('transcript-entry', text);
                } else {
                    interim += `${text} `;
                }
            }
            if (interim.trim()) {
                setLiveCaption(`${displayNameRef.current || 'You'}: ${interim.trim()}`);
            }
        };

        recognition.onerror = () => {
            // Ignore transient no-speech errors
        };

        recognition.onend = () => {
            if (active && speechEnabled && audioEnabledRef.current && inCallRef.current) {
                try {
                    recognition.start();
                } catch (e) {
                    // ignore restart overlap
                }
            }
        };

        try {
            recognition.start();
            speechRecRef.current = recognition;
        } catch (e) {
            speechRecRef.current = null;
        }

        return () => {
            active = false;
            try {
                recognition.onend = null;
                recognition.stop();
            } catch (e) {
                // ignore
            }
            speechRecRef.current = null;
        };
    }, [askForUsername, audio, speechEnabled, speechSupported]);

    useEffect(() => {
        getAiStatus()
            .then((status) => setAiStatus(status))
            .catch(() => {});
    }, [getAiStatus]);

    useEffect(() => {
        if (!askForUsername && userData && isValidCode) {
            getMeetingNotes(roomCode)
                .then((notes) => {
                    if (notes?.aiSummary) setAiSummary(notes.aiSummary);
                    if (Array.isArray(notes?.transcript) && notes.transcript.length > 0) {
                        setTranscriptLines((prev) => (prev.length >= notes.transcript.length ? prev : notes.transcript));
                    }
                })
                .catch(() => {});
        }
    }, [askForUsername, getMeetingNotes, isValidCode, roomCode, userData]);

    const refreshCameraCount = useCallback(async (activeStream = localStreamRef.current) => {
        const isCoarsePointer = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)')?.matches;
        const activeTrack = activeStream?.getVideoTracks?.()?.[0];
        const caps = activeTrack && !activeTrack._isPlaceholder ? activeTrack.getCapabilities?.() : null;
        const supportsFacingModes = Array.isArray(caps?.facingMode) && caps.facingMode.length > 1;

        if (!navigator.mediaDevices?.enumerateDevices) {
            setHasMultipleCameras(Boolean(supportsFacingModes || isCoarsePointer));
            return;
        }
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const cams = devices.filter((d) => d.kind === 'videoinput');
            setHasMultipleCameras(cams.length > 1 || supportsFacingModes || Boolean(isCoarsePointer));
        } catch (e) {
            setHasMultipleCameras(Boolean(supportsFacingModes || isCoarsePointer));
        }
    }, []);

    useEffect(() => {
        const md = navigator.mediaDevices;
        if (!md?.addEventListener) return undefined;
        const handler = () => refreshCameraCount();
        md.addEventListener('devicechange', handler);
        return () => md.removeEventListener('devicechange', handler);
    }, [refreshCameraCount]);

    const attachLocalPreview = useCallback((stream) => {
        localStreamRef.current = stream;
        if (localVideoref.current && stream) {
            localVideoref.current.srcObject = stream;
            localVideoref.current.play?.().catch(() => {});
        }
    }, []);

    const replaceTrackAcrossPeers = useCallback(async (kind, newTrack, { stopReplaced = true } = {}) => {
        const oldStream = localStreamRef.current;
        const keptTracks = oldStream
            ? oldStream.getTracks().filter((t) => t.kind !== kind)
            : [];
        const replacedTracks = oldStream
            ? oldStream.getTracks().filter((t) => t.kind === kind && t !== newTrack)
            : [];

        if (stopReplaced) {
            replacedTracks.forEach((t) => {
                try {
                    t.stop();
                } catch (e) {
                    // ignore
                }
            });
        }

        const nextTracks = newTrack ? [...keptTracks, newTrack] : keptTracks;
        const nextStream = new MediaStream(nextTracks);
        attachLocalPreview(nextStream);

        if (kind === 'audio') {
            speakerMonitorRef.current?.setStream('local', nextStream, Boolean(newTrack?.enabled));
        }

        const peerEntries = Object.values(connectionsRef.current);
        await Promise.all(
            peerEntries.map(async (pc) => {
                const sender = pc.getSenders().find((s) => s.track && s.track.kind === kind);
                if (sender) {
                    await sender.replaceTrack(newTrack);
                } else if (newTrack) {
                    pc.addTrack(newTrack, nextStream);
                }
            })
        );
    }, [attachLocalPreview]);

    const stopBlurResources = useCallback((alsoStopRaw = false) => {
        if (blurPipelineRef.current) {
            blurPipelineRef.current.stop();
            blurPipelineRef.current = null;
        }
        if (alsoStopRaw && rawCameraTrackRef.current) {
            try {
                rawCameraTrackRef.current.stop();
            } catch (e) {
                // ignore
            }
            rawCameraTrackRef.current = null;
        }
    }, []);

    const closeAllPeerConnections = useCallback(() => {
        Object.values(connectionsRef.current).forEach((pc) => {
            try {
                pc.close();
            } catch (e) {
                // ignore
            }
        });
        connectionsRef.current = {};
        pendingIceRef.current = {};
        remoteStreamsRef.current = {};
        setVideos([]);
    }, []);

    const cleanupSession = useCallback(() => {
        stopBlurResources(true);
        if (speechRecRef.current) {
            try {
                speechRecRef.current.onend = null;
                speechRecRef.current.stop();
            } catch (e) {
                // ignore
            }
            speechRecRef.current = null;
        }
        if (screenStreamRef.current) {
            screenStreamRef.current.getTracks().forEach((t) => t.stop());
            screenStreamRef.current = null;
        }
        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach((t) => t.stop());
            localStreamRef.current = null;
        }
        closeAllPeerConnections();
        if (socketRef.current) {
            socketRef.current.removeAllListeners();
            socketRef.current.disconnect();
            socketRef.current = null;
        }
        setParticipants([]);
        setWaitingQueue([]);
        setBlurLevel(0);
    }, [closeAllPeerConnections, stopBlurResources]);

    useEffect(() => {
        if (!isValidCode) return undefined;
        let active = true;
        getMeetingRoomInfo(roomCode)
            .then((info) => {
                if (active) setRoomInfo(info);
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, [getMeetingRoomInfo, isValidCode, roomCode, userData?.id]);

    useEffect(() => {
        if (!isValidCode) return undefined;

        let mounted = true;
        const initMedia = async () => {
            if (navigator.mediaDevices?.getDisplayMedia) {
                if (mounted) setScreenAvailable(true);
            }

            let stream = null;
            let hasVideo = false;
            let hasAudio = false;

            if (navigator.mediaDevices?.getUserMedia) {
                try {
                    stream = await navigator.mediaDevices.getUserMedia({
                        video: { facingMode: 'user' },
                        audio: true
                    });
                    hasVideo = stream.getVideoTracks().length > 0;
                    hasAudio = stream.getAudioTracks().length > 0;
                } catch (err) {
                    try {
                        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
                        hasVideo = stream.getVideoTracks().length > 0;
                    } catch (videoErr) {
                        hasVideo = false;
                    }

                    if (!stream) {
                        try {
                            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                            hasAudio = stream.getAudioTracks().length > 0;
                        } catch (audioErr) {
                            hasAudio = false;
                        }
                    }
                }
            }

            if (!mounted) {
                if (stream) stream.getTracks().forEach((t) => t.stop());
                return;
            }

            if (!stream) {
                stream = createPlaceholderStream();
            } else {
                if (!hasVideo) {
                    const blackTrack = createBlackTrack();
                    if (blackTrack) stream.addTrack(blackTrack);
                }
                if (!hasAudio) {
                    const silentTrack = createSilenceTrack();
                    if (silentTrack) stream.addTrack(silentTrack);
                }
            }

            setVideoAvailable(hasVideo);
            setAudioAvailable(hasAudio);
            setVideo(hasVideo);
            setAudio(hasAudio);
            attachLocalPreview(stream);
            speakerMonitorRef.current?.setStream('local', stream, hasAudio);
            refreshCameraCount(stream);
        };

        initMedia();

        return () => {
            mounted = false;
            cleanupSession();
        };
    }, [attachLocalPreview, cleanupSession, isValidCode, refreshCameraCount]);

    useEffect(() => {
        if (localVideoref.current && localStreamRef.current) {
            localVideoref.current.srcObject = localStreamRef.current;
            localVideoref.current.play?.().catch(() => {});
        }
    }, [askForUsername, inWaitingRoom]);

    const emitMediaState = useCallback((nextState) => {
        socketRef.current?.emit('media-state', nextState);
    }, []);

    const createPeerConnection = useCallback((peerId) => {
        if (connectionsRef.current[peerId]) {
            return connectionsRef.current[peerId];
        }

        const pc = new RTCPeerConnection({
            iceServers: getIceServers(roomInfoRef.current)
        });
        connectionsRef.current[peerId] = pc;

        pc.onicecandidate = (event) => {
            if (event.candidate && socketRef.current) {
                socketRef.current.emit('signal', peerId, JSON.stringify({ ice: event.candidate }));
            }
        };

        pc.onconnectionstatechange = async () => {
            if (pc.connectionState === 'failed' && socketRef.current && socketIdRef.current) {
                try {
                    pc.restartIce();
                    const offer = await pc.createOffer({ iceRestart: true });
                    await pc.setLocalDescription(offer);
                    socketRef.current.emit('signal', peerId, JSON.stringify({ sdp: pc.localDescription }));
                } catch (e) {
                    // Ignore if peer closed during restart
                }
            }
        };

        pc.ontrack = (event) => {
            const remoteStream = event.streams?.[0] || new MediaStream([event.track]);
            remoteStreamsRef.current[peerId] = remoteStream;
            speakerMonitorRef.current?.setStream(peerId, remoteStream, true);

            setVideos((prev) => {
                const exists = prev.some((v) => v.socketId === peerId);
                if (exists) {
                    return prev.map((v) => (v.socketId === peerId ? { ...v, stream: remoteStream } : v));
                }
                return [...prev, { socketId: peerId, stream: remoteStream }];
            });
        };

        const stream = localStreamRef.current || createPlaceholderStream();
        localStreamRef.current = stream;
        stream.getTracks().forEach((track) => {
            pc.addTrack(track, stream);
        });

        return pc;
    }, []);

    const handleSignal = useCallback(async (fromId, rawMessage) => {
        if (fromId === socketIdRef.current) return;

        let signal;
        try {
            signal = JSON.parse(rawMessage);
        } catch (e) {
            return;
        }

        const pc = createPeerConnection(fromId);

        if (signal.sdp) {
            try {
                await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));

                const queued = pendingIceRef.current[fromId] || [];
                delete pendingIceRef.current[fromId];
                for (const candidate of queued) {
                    await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
                }

                if (signal.sdp.type === 'offer') {
                    const answer = await pc.createAnswer();
                    await pc.setLocalDescription(answer);
                    socketRef.current?.emit('signal', fromId, JSON.stringify({ sdp: pc.localDescription }));
                }
            } catch (err) {
                // Ignore stale negotiation states
            }
        }

        if (signal.ice) {
            if (pc.remoteDescription) {
                await pc.addIceCandidate(new RTCIceCandidate(signal.ice)).catch(() => {});
            } else {
                pendingIceRef.current[fromId] = pendingIceRef.current[fromId] || [];
                pendingIceRef.current[fromId].push(signal.ice);
            }
        }
    }, [createPeerConnection]);

    const leaveAndRedirect = useCallback(() => {
        cleanupSession();
        navigate(userData ? '/home' : '/', { replace: true });
    }, [cleanupSession, navigate, userData]);

    const connectToSocketServer = useCallback((displayNameValue) => {
        if (socketRef.current) {
            socketRef.current.removeAllListeners();
            socketRef.current.disconnect();
        }

        displayNameRef.current = displayNameValue;
        const token = localStorage.getItem('token');
        const socket = server
            ? io(server, { auth: token ? { token } : {} })
            : io({ auth: token ? { token } : {} });
        socketRef.current = socket;

        socket.on('connect', () => {
            const wasInCall = inCallRef.current;
            if (wasInCall) {
                closeAllPeerConnections();
            }
            setReconnecting(false);
            socketIdRef.current = socket.id;
            socket.emit('join-call', {
                roomCode,
                displayName: displayNameValue,
                passcode: passcode.trim() || undefined,
                audioEnabled: audioEnabledRef.current,
                videoEnabled: videoEnabledRef.current
            });
        });

        socket.on('disconnect', () => {
            if (inCallRef.current) {
                setReconnecting(true);
            }
        });

        socket.on('connect_error', (err) => {
            setConnecting(false);
            setReconnecting(false);
            if (!inCallRef.current) {
                setJoinError(
                    err?.message?.includes('Unauthorized')
                        ? 'Your session is invalid or expired. Please sign in again.'
                        : 'Unable to connect to the CONFERA meeting server.'
                );
                socket.disconnect();
            }
        });

        socket.on('join-error', (payload) => {
            setConnecting(false);
            setInWaitingRoom(false);
            setAskForUsername(true);
            setJoinError(payload?.message || 'Unable to join this meeting.');
            socket.disconnect();
        });

        socket.on('waiting-for-host', () => {
            setConnecting(false);
            setJoinError('');
            setInWaitingRoom(true);
        });

        socket.on('room-joined', (data) => {
            setConnecting(false);
            setInWaitingRoom(false);
            setJoinError('');
            setIsHost(Boolean(data.isHost));
            setIsLocked(Boolean(data.isLocked));
            setWaitingRoomEnabled(Boolean(data.waitingRoom));
            setParticipants(Array.isArray(data.participants) ? data.participants : []);
            setWaitingQueue(Array.isArray(data.waitingParticipants) ? data.waitingParticipants : []);
            setMessages(
                Array.isArray(data.messages)
                    ? data.messages.map((m) => ({
                          sender: m.sender,
                          data: m.data,
                          isHost: m.isHost,
                          socketIdSender: m.socketIdSender
                      }))
                    : []
            );
            setTranscriptLines(Array.isArray(data.transcript) ? data.transcript : []);
            setAskForUsername(false);
        });

        socket.on('waiting-queue-updated', (queue) => {
            const list = Array.isArray(queue) ? queue : [];
            setWaitingQueue((prev) => {
                if (list.length > prev.length) {
                    const latest = list[list.length - 1];
                    setNotice(`${latest.displayName} is in the waiting room`);
                }
                return list;
            });
        });

        socket.on('user-joined', async (joinedId, clients, participantsList) => {
            if (Array.isArray(participantsList)) {
                setParticipants(participantsList);
                if (joinedId !== socketIdRef.current) {
                    const joinedUser = participantsList.find((p) => p.socketId === joinedId);
                    if (joinedUser) {
                        setNotice(`${joinedUser.displayName} joined`);
                    }
                }
            }

            const newPeers = [];
            for (const clientId of clients || []) {
                if (clientId === socketIdRef.current) continue;
                const existed = Boolean(connectionsRef.current[clientId]);
                createPeerConnection(clientId);
                if (!existed) {
                    newPeers.push(clientId);
                }
            }

            if (joinedId === socketIdRef.current) {
                for (const peerId of newPeers) {
                    const pc = connectionsRef.current[peerId];
                    if (!pc) continue;
                    try {
                        const offer = await pc.createOffer();
                        await pc.setLocalDescription(offer);
                        socket.emit('signal', peerId, JSON.stringify({ sdp: pc.localDescription }));
                    } catch (err) {
                        // Continue connecting remaining peers
                    }
                }
            }
        });

        socket.on('participant-media-updated', ({ socketId, audioEnabled, videoEnabled, isScreenSharing }) => {
            setParticipants((prev) =>
                prev.map((p) =>
                    p.socketId === socketId
                        ? { ...p, audioEnabled, videoEnabled, isScreenSharing }
                        : p
                )
            );
            const stream = remoteStreamsRef.current[socketId];
            if (stream) {
                speakerMonitorRef.current?.setStream(socketId, stream, Boolean(audioEnabled));
            }
        });

        socket.on('signal', handleSignal);

        socket.on('user-left', (leftId, participantsList, meta) => {
            if (Array.isArray(participantsList)) {
                setParticipants(participantsList);
            }
            if (meta?.displayName) {
                setNotice(`${meta.displayName} left`);
            }
            speakerMonitorRef.current?.removeStream(leftId);
            delete remoteStreamsRef.current[leftId];
            if (connectionsRef.current[leftId]) {
                try {
                    connectionsRef.current[leftId].close();
                } catch (e) {
                    // ignore
                }
                delete connectionsRef.current[leftId];
            }
            delete pendingIceRef.current[leftId];
            setVideos((prev) => prev.filter((v) => v.socketId !== leftId));
        });

        socket.on('chat-message', (data, sender, socketIdSender, meta) => {
            setMessages((prev) => [
                ...prev,
                { sender, data, isHost: Boolean(meta?.isHost), socketIdSender }
            ]);
            setTranscriptLines((prev) => [
                ...prev.slice(-499),
                { speaker: sender, text: data, source: 'chat', timestamp: meta?.timestamp || new Date().toISOString() }
            ]);
            if (socketIdSender !== socketIdRef.current && !showModalRef.current) {
                setNewMessages((prev) => prev + 1);
            }
        });

        socket.on('transcript-updated', (entry) => {
            if (!entry?.text) return;
            setTranscriptLines((prev) => [...prev.slice(-499), entry]);
        });

        socket.on('room-lock-updated', (payload) => {
            const locked = Boolean(payload?.isLocked);
            setIsLocked(locked);
            setNotice(locked ? 'Meeting locked by host' : 'Meeting unlocked by host');
        });

        socket.on('room-waiting-updated', (payload) => {
            const enabled = Boolean(payload?.waitingRoom);
            setWaitingRoomEnabled(enabled);
            setNotice(enabled ? 'Waiting room enabled' : 'Waiting room disabled');
        });

        socket.on('force-mute', (payload) => {
            const tracks = localStreamRef.current?.getAudioTracks() || [];
            tracks.forEach((t) => {
                t.enabled = false;
            });
            setAudio(false);
            setNotice(`You were muted by ${payload?.by || 'the host'}`);
        });

        socket.on('kicked-from-call', (payload) => {
            cleanupSession();
            setTerminalDialog({
                title: 'Removed from Meeting',
                message: payload?.message || 'You were removed from the meeting by the host.'
            });
        });

        socket.on('meeting-ended', (payload) => {
            cleanupSession();
            setTerminalDialog({
                title: 'Meeting Ended',
                message: payload?.message || 'The host ended the meeting for all participants.'
            });
        });

        socket.on('room-error', (payload) => {
            setNotice(payload?.message || 'Action not authorized.');
        });
    }, [cleanupSession, closeAllPeerConnections, createPeerConnection, handleSignal, passcode, roomCode]);

    const handleToggleVideo = useCallback(async () => {
        if (screen) {
            setNotice('Stop screen sharing before toggling camera.');
            return;
        }
        if (cameraBusyRef.current) return;
        cameraBusyRef.current = true;

        try {
            const next = !video;
            const currentTrack = localStreamRef.current?.getVideoTracks()?.[0];

            if (next) {
                if (videoAvailable && currentTrack && !currentTrack._isPlaceholder && currentTrack.readyState === 'live') {
                    currentTrack.enabled = true;
                    setVideo(true);
                    emitMediaState({ videoEnabled: true });
                } else {
                    const camStream = await navigator.mediaDevices.getUserMedia({
                        video: { facingMode: facingModeRef.current }
                    });
                    const camTrack = camStream.getVideoTracks()[0];
                    if (camTrack) {
                        await replaceTrackAcrossPeers('video', camTrack);
                        setVideoAvailable(true);
                        setVideo(true);
                        emitMediaState({ videoEnabled: true });
                        refreshCameraCount();
                    }
                }
            } else {
                // Release physical camera hardware & any active blur pipeline
                stopBlurResources(true);
                setBlurLevel(0);
                const blackTrack = createBlackTrack();
                await replaceTrackAcrossPeers('video', blackTrack);
                setVideo(false);
                emitMediaState({ videoEnabled: false });
            }
        } catch (err) {
            setNotice('Camera is unavailable or permission was denied.');
        } finally {
            cameraBusyRef.current = false;
        }
    }, [emitMediaState, refreshCameraCount, replaceTrackAcrossPeers, screen, stopBlurResources, video, videoAvailable]);

    const handleToggleAudio = useCallback(async () => {
        const next = !audio;
        const currentTrack = localStreamRef.current?.getAudioTracks()?.[0];

        if (next) {
            if (audioAvailable && currentTrack && !currentTrack._isPlaceholder && currentTrack.readyState === 'live') {
                currentTrack.enabled = true;
                setAudio(true);
                emitMediaState({ audioEnabled: true });
            } else {
                try {
                    const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
                    const micTrack = micStream.getAudioTracks()[0];
                    if (micTrack) {
                        await replaceTrackAcrossPeers('audio', micTrack);
                        setAudioAvailable(true);
                        setAudio(true);
                        emitMediaState({ audioEnabled: true });
                    }
                } catch (err) {
                    setNotice('Microphone is unavailable or permission was denied.');
                }
            }
        } else {
            if (currentTrack) {
                currentTrack.enabled = false;
            }
            setAudio(false);
            emitMediaState({ audioEnabled: false });
        }
    }, [audio, audioAvailable, emitMediaState, replaceTrackAcrossPeers]);

    const handleFlipCamera = useCallback(async () => {
        if (!video || screen || cameraBusyRef.current) return;
        cameraBusyRef.current = true;

        const prevFacing = facingModeRef.current;
        const nextFacing = prevFacing === 'user' ? 'environment' : 'user';
        const prevBlur = blurLevelRef.current;

        try {
            const currentTrack = rawCameraTrackRef.current || localStreamRef.current?.getVideoTracks()?.[0];
            const currentDeviceId = currentTrack?.getSettings?.()?.deviceId;

            let nextDeviceId = null;
            if (navigator.mediaDevices?.enumerateDevices) {
                const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
                const cams = devices.filter((d) => d.kind === 'videoinput');
                if (cams.length > 1) {
                    const desiredPattern = nextFacing === 'environment'
                        ? /back|rear|environment/i
                        : /front|user|selfie/i;
                    const labeledMatch = cams.find((d) => d.deviceId !== currentDeviceId && desiredPattern.test(d.label));
                    if (labeledMatch) {
                        nextDeviceId = labeledMatch.deviceId;
                    } else {
                        const curIdx = cams.findIndex((d) => d.deviceId === currentDeviceId);
                        nextDeviceId = cams[(curIdx + 1) % cams.length]?.deviceId || null;
                    }
                }
            }

            // Mobile hardware drivers often lock exclusive camera access; stop blur & active tracks first
            stopBlurResources(true);
            (localStreamRef.current?.getVideoTracks() || []).forEach((t) => {
                try {
                    t.stop();
                } catch (e) {
                    // ignore
                }
            });

            let camStream = null;
            const attempts = [
                { video: { facingMode: { exact: nextFacing } } },
                nextDeviceId ? { video: { deviceId: { exact: nextDeviceId } } } : null,
                { video: { facingMode: nextFacing } }
            ].filter(Boolean);

            for (const constraints of attempts) {
                try {
                    camStream = await navigator.mediaDevices.getUserMedia(constraints);
                    if (camStream?.getVideoTracks?.().length > 0) break;
                } catch (attemptErr) {
                    camStream = null;
                }
            }

            if (!camStream) {
                try {
                    const fallbackStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: prevFacing } });
                    const restored = fallbackStream.getVideoTracks()[0];
                    if (restored) {
                        await replaceTrackAcrossPeers('video', restored);
                    }
                } catch (restoreErr) {
                    // ignore
                }
                setBlurLevel(0);
                setNotice('Unable to switch camera on this device.');
                return;
            }

            const newTrack = camStream.getVideoTracks()[0];
            facingModeRef.current = nextFacing;
            setIsRearCamera(nextFacing === 'environment');

            if (prevBlur > 0) {
                try {
                    rawCameraTrackRef.current = newTrack;
                    const pipeline = await createBlurredCameraPipeline(newTrack, prevBlur);
                    blurPipelineRef.current = pipeline;
                    await replaceTrackAcrossPeers('video', pipeline.track, { stopReplaced: false });
                } catch (blurErr) {
                    stopBlurResources(false);
                    rawCameraTrackRef.current = null;
                    setBlurLevel(0);
                    await replaceTrackAcrossPeers('video', newTrack);
                }
            } else {
                await replaceTrackAcrossPeers('video', newTrack);
            }
            setNotice(nextFacing === 'environment' ? 'Switched to rear camera' : 'Switched to front camera');
        } catch (err) {
            setBlurLevel(0);
            setNotice('Unable to switch camera on this device.');
        } finally {
            cameraBusyRef.current = false;
        }
    }, [replaceTrackAcrossPeers, screen, stopBlurResources, video]);

    const handleToggleBlur = useCallback(async () => {
        if (screen || !video) {
            setNotice('Turn on your camera first to use AI background blur.');
            return;
        }
        if (blurLoading || cameraBusyRef.current) return;

        if (blurLevel === 0) {
            const currentTrack = localStreamRef.current?.getVideoTracks()?.[0];
            if (!currentTrack || currentTrack._isPlaceholder || currentTrack.readyState !== 'live') {
                setNotice('Camera stream is not active.');
                return;
            }
            setBlurLoading(true);
            try {
                rawCameraTrackRef.current = currentTrack;
                const pipeline = await createBlurredCameraPipeline(currentTrack, 12);
                blurPipelineRef.current = pipeline;
                await replaceTrackAcrossPeers('video', pipeline.track, { stopReplaced: false });
                setBlurLevel(12);
                setNotice('AI Background Blur: Soft');
            } catch (err) {
                stopBlurResources(false);
                rawCameraTrackRef.current = null;
                setNotice('Unable to start AI background blur on this device.');
            } finally {
                setBlurLoading(false);
            }
        } else if (blurLevel === 12) {
            blurPipelineRef.current?.setBlurPx(20);
            setBlurLevel(20);
            setNotice('AI Background Blur: Studio');
        } else {
            const rawTrack = rawCameraTrackRef.current;
            rawCameraTrackRef.current = null;
            if (rawTrack && rawTrack.readyState === 'live') {
                await replaceTrackAcrossPeers('video', rawTrack, { stopReplaced: true });
            } else {
                try {
                    const camStream = await navigator.mediaDevices.getUserMedia({
                        video: { facingMode: facingModeRef.current }
                    });
                    const fresh = camStream.getVideoTracks()[0];
                    if (fresh) await replaceTrackAcrossPeers('video', fresh, { stopReplaced: true });
                } catch (e) {
                    // ignore
                }
            }
            stopBlurResources(false);
            setBlurLevel(0);
            setNotice('AI Background Blur: Off');
        }
    }, [blurLevel, blurLoading, replaceTrackAcrossPeers, screen, stopBlurResources, video]);

    const handleGenerateAiSummary = async () => {
        if (!userData) {
            setAiError('Sign in to generate and save AI meeting summaries.');
            return;
        }
        setAiSummaryLoading(true);
        setAiError('');
        try {
            const res = await summarizeMeeting(roomCode);
            setAiSummary(res.aiSummary);
            setNotice('AI Meeting Notes updated');
        } catch (err) {
            setAiError(err?.response?.data?.message || 'Unable to generate AI summary.');
        } finally {
            setAiSummaryLoading(false);
        }
    };

    const handleAskCopilot = async (questionInput) => {
        const q = (typeof questionInput === 'string' ? questionInput : aiQuestion).trim();
        if (!q || aiAskLoading) return;
        if (!userData) {
            setAiError('Sign in to use CONFERA AI Copilot.');
            return;
        }

        setAiAskLoading(true);
        setAiError('');
        if (typeof questionInput !== 'string') setAiQuestion('');
        setAiQaHistory((prev) => [...prev, { role: 'user', text: q }]);

        try {
            const res = await askMeetingCopilot(roomCode, q);
            setAiQaHistory((prev) => [...prev, { role: 'assistant', text: res.answer }]);
        } catch (err) {
            const msg = err?.response?.data?.message || 'Unable to get AI Copilot response.';
            setAiError(msg);
            setAiQaHistory((prev) => [...prev, { role: 'assistant', text: msg, isError: true }]);
        } finally {
            setAiAskLoading(false);
        }
    };

    const stopScreenShare = useCallback(async () => {
        if (screenStreamRef.current) {
            screenStreamRef.current.getTracks().forEach((t) => t.stop());
            screenStreamRef.current = null;
        }

        let restoredTrack = null;
        if (videoAvailableRef.current && videoEnabledRef.current) {
            try {
                const camStream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: facingModeRef.current }
                });
                restoredTrack = camStream.getVideoTracks()[0] || null;
            } catch (err) {
                restoredTrack = null;
            }
        }
        if (!restoredTrack) {
            restoredTrack = createBlackTrack();
            if (restoredTrack) restoredTrack.enabled = false;
        }

        await replaceTrackAcrossPeers('video', restoredTrack);
        setScreen(false);
        emitMediaState({ isScreenSharing: false, videoEnabled: Boolean(videoEnabledRef.current) });
    }, [emitMediaState, replaceTrackAcrossPeers]);

    const handleToggleScreen = useCallback(async () => {
        if (screen) {
            await stopScreenShare();
            return;
        }

        if (!navigator.mediaDevices?.getDisplayMedia) {
            setNotice('Screen sharing is not supported in this browser.');
            return;
        }

        try {
            const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
            const screenTrack = displayStream.getVideoTracks()[0];
            if (!screenTrack) return;

            stopBlurResources(true);
            setBlurLevel(0);

            screenStreamRef.current = displayStream;
            screenTrack.onended = () => {
                stopScreenShare();
            };

            await replaceTrackAcrossPeers('video', screenTrack);
            setScreen(true);
            emitMediaState({ isScreenSharing: true, videoEnabled: true });
        } catch (err) {
            // User cancelled screen share dialog
        }
    }, [emitMediaState, replaceTrackAcrossPeers, screen, stopBlurResources, stopScreenShare]);

    const handleEndCall = () => {
        socketRef.current?.emit('leave-call');
        leaveAndRedirect();
    };

    const handleToggleDrawer = useCallback((tabIndex) => {
        setShowModal((prevOpen) => {
            if (prevOpen && drawerTab === tabIndex) {
                return false;
            }
            setDrawerTab(tabIndex);
            if (tabIndex === 0) {
                setNewMessages(0);
            }
            return true;
        });
    }, [drawerTab]);

    useEffect(() => {
        if (askForUsername) return undefined;
        const onKeyDown = (e) => {
            const tag = e.target?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) {
                return;
            }
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            const key = e.key.toLowerCase();
            if (key === 'm') {
                e.preventDefault();
                handleToggleAudio();
            } else if (key === 'v') {
                e.preventDefault();
                handleToggleVideo();
            } else if (key === 'c') {
                e.preventDefault();
                handleToggleDrawer(0);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [askForUsername, handleToggleAudio, handleToggleDrawer, handleToggleVideo]);

    const sendMessage = (e) => {
        e.preventDefault();
        const trimmed = message.trim();
        if (!trimmed || !socketRef.current) return;
        socketRef.current.emit('chat-message', trimmed);
        setMessage('');
    };

    const handleLobbyConnect = (e) => {
        e.preventDefault();
        if (connecting) return;

        const trimmedName = username.trim();
        if (!trimmedName) {
            setJoinError('Please enter your display name to join.');
            return;
        }

        setJoinError('');
        setConnecting(true);
        connectToSocketServer(trimmedName);
    };

    const handleCopyInvite = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setNotice(`Copied invite link for ${roomCode}`);
        } catch (err) {
            setNotice(`Meeting code: ${roomCode}`);
        }
    };

    const toggleTileFit = (socketId) => {
        setFitModes((prev) => ({
            ...prev,
            [socketId]: prev[socketId] === 'contain' ? 'cover' : 'contain'
        }));
    };

    if (!isValidCode) {
        return (
            <Box className="authOuterStage" sx={{ flexDirection: 'column', gap: 2 }}>
                <Container maxWidth="sm">
                    <Box sx={{ mb: 4 }}>
                        <ConferaLogo variant="light" />
                    </Box>
                    <Alert severity="error" sx={{ mb: 3 }}>
                        Invalid meeting code in URL. Meeting codes must be 3-64 characters using letters, numbers, &apos;-&apos; or &apos;_&apos;.
                    </Alert>
                    <Button variant="contained" color="primary" onClick={() => navigate(userData ? '/home' : '/')}>
                        Return to CONFERA
                    </Button>
                </Container>
            </Box>
        );
    }

    const blockedInLobby = Boolean(
        roomInfo && ((roomInfo.isLocked && !roomInfo.isHost) || (!roomInfo.allowGuests && !userData))
    );

    const localDisplayName = username.trim() || userData?.name || 'You';

    return (
        <div>
            {askForUsername ? (
                <Box
                    sx={{
                        minHeight: '100vh',
                        backgroundColor: '#050918',
                        backgroundImage:
                            'radial-gradient(ellipse 55% 50% at 85% 15%, rgba(79,70,229,0.24), transparent 65%), radial-gradient(ellipse 45% 40% at 12% 88%, rgba(37,99,235,0.2), transparent 65%)',
                        color: '#F8FAFC'
                    }}
                >
                    <Box
                        sx={{
                            bgcolor: 'rgba(8, 13, 34, 0.85)',
                            backdropFilter: 'blur(16px)',
                            borderBottom: '1px solid rgba(148,163,255,0.14)',
                            py: 1.5
                        }}
                    >
                        <Container maxWidth="lg" sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <ConferaLogo variant="light" size="small" />
                            <Button size="small" sx={{ color: '#CBD5E1' }} onClick={leaveAndRedirect}>
                                {userData ? 'Back to Workspace' : 'Back to Home'}
                            </Button>
                        </Container>
                    </Box>

                    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 6 } }}>
                        <Grid container spacing={4} alignItems="center">
                            <Grid item xs={12} md={7}>
                                <Box
                                    sx={{
                                        position: 'relative',
                                        borderRadius: 4,
                                        overflow: 'hidden',
                                        bgcolor: '#0B122E',
                                        aspectRatio: '16/9',
                                        border: '1px solid rgba(148,163,255,0.24)',
                                        boxShadow: '0 24px 60px rgba(2, 6, 23, 0.65), 0 0 40px rgba(37,99,235,0.16)'
                                    }}
                                >
                                    <video
                                        ref={localVideoref}
                                        autoPlay
                                        muted
                                        playsInline
                                        className={!isRearCamera ? styles.localVideoMirrored : ''}
                                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                    />

                                    {!video && (
                                        <Box className={styles.avatarFallbackOverlay}>
                                            <Avatar
                                                sx={{
                                                    width: 72,
                                                    height: 72,
                                                    fontSize: '1.5rem',
                                                    fontWeight: 700,
                                                    bgcolor: getAvatarColor(localDisplayName)
                                                }}
                                            >
                                                {getInitials(localDisplayName)}
                                            </Avatar>
                                            <Typography variant="body2" sx={{ color: '#CBD5E1' }}>
                                                Camera is off
                                            </Typography>
                                        </Box>
                                    )}

                                    <Box
                                        sx={{
                                            position: 'absolute',
                                            top: 14,
                                            left: 14,
                                            display: 'flex',
                                            gap: 1,
                                            flexWrap: 'wrap',
                                            zIndex: 2
                                        }}
                                    >
                                        <Chip
                                            size="small"
                                            label={video ? 'Camera Ready' : 'Camera Off'}
                                            sx={{ bgcolor: 'rgba(15, 23, 42, 0.78)', color: '#F8FAFC' }}
                                        />
                                        <Chip
                                            size="small"
                                            label={audio ? 'Mic Active' : 'Mic Muted'}
                                            sx={{ bgcolor: 'rgba(15, 23, 42, 0.78)', color: '#F8FAFC' }}
                                        />
                                    </Box>

                                    <Box
                                        sx={{
                                            position: 'absolute',
                                            bottom: 16,
                                            left: '50%',
                                            transform: 'translateX(-50%)',
                                            display: 'flex',
                                            gap: 1.5,
                                            zIndex: 2
                                        }}
                                    >
                                        <Tooltip title={audio ? 'Mute microphone' : 'Unmute microphone'}>
                                            <IconButton
                                                onClick={handleToggleAudio}
                                                sx={{
                                                    width: 46,
                                                    height: 46,
                                                    bgcolor: audio ? 'rgba(15, 23, 42, 0.85)' : '#DC2626',
                                                    color: '#FFFFFF',
                                                    '&:hover': { bgcolor: audio ? '#1E293B' : '#B91C1C' }
                                                }}
                                                aria-label={audio ? 'Mute microphone' : 'Unmute microphone'}
                                            >
                                                {audio ? <MicIcon /> : <MicOffIcon />}
                                            </IconButton>
                                        </Tooltip>
                                        <Tooltip title={video ? 'Turn camera off' : 'Turn camera on'}>
                                            <IconButton
                                                onClick={handleToggleVideo}
                                                sx={{
                                                    width: 46,
                                                    height: 46,
                                                    bgcolor: video ? 'rgba(15, 23, 42, 0.85)' : '#DC2626',
                                                    color: '#FFFFFF',
                                                    '&:hover': { bgcolor: video ? '#1E293B' : '#B91C1C' }
                                                }}
                                                aria-label={video ? 'Turn camera off' : 'Turn camera on'}
                                            >
                                                {video ? <VideocamIcon /> : <VideocamOffIcon />}
                                            </IconButton>
                                        </Tooltip>
                                        {video && (
                                            <Tooltip title={blurLevel > 0 ? 'Adjust or turn off background blur' : 'Enable AI background blur'}>
                                                <IconButton
                                                    onClick={handleToggleBlur}
                                                    disabled={blurLoading}
                                                    sx={{
                                                        width: 46,
                                                        height: 46,
                                                        bgcolor: blurLevel > 0 ? '#0369A1' : 'rgba(15, 23, 42, 0.85)',
                                                        color: '#FFFFFF',
                                                        '&:hover': { bgcolor: blurLevel > 0 ? '#075985' : '#1E293B' }
                                                    }}
                                                    aria-label="Toggle AI background blur"
                                                >
                                                    {blurLevel > 0 ? <BlurOnIcon /> : <BlurOffIcon />}
                                                </IconButton>
                                            </Tooltip>
                                        )}
                                    </Box>
                                </Box>
                            </Grid>

                            <Grid item xs={12} md={5}>
                                <Paper
                                    variant="outlined"
                                    sx={{
                                        p: { xs: 3, sm: 4 },
                                        borderRadius: 4,
                                        bgcolor: 'rgba(13, 21, 50, 0.84)',
                                        backdropFilter: 'blur(18px)',
                                        borderColor: 'rgba(148, 163, 255, 0.2)',
                                        boxShadow: '0 24px 56px rgba(2, 6, 23, 0.6)'
                                    }}
                                >
                                    {inWaitingRoom ? (
                                        <Box sx={{ textAlign: 'center', py: 2 }}>
                                            <CircularProgress size={36} color="secondary" sx={{ mb: 2 }} />
                                            <Typography variant="h5" sx={{ color: '#FFFFFF', mb: 1 }}>
                                                In Waiting Room
                                            </Typography>
                                            <Typography variant="body2" sx={{ color: '#94A3B8', mb: 3 }}>
                                                Please wait — the host of <strong style={{ color: '#E2E8F0' }}>{roomInfo?.title || roomCode}</strong> has been notified and will admit you shortly.
                                            </Typography>
                                            <Button variant="outlined" color="error" onClick={leaveAndRedirect}>
                                                Leave Waiting Room
                                            </Button>
                                        </Box>
                                    ) : (
                                        <>
                                            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
                                                <Chip
                                                    label={`Room: ${roomCode}`}
                                                    size="small"
                                                    sx={{ fontWeight: 700, bgcolor: 'rgba(37,99,235,0.2)', color: '#BFDBFE' }}
                                                />
                                                {roomInfo?.isHost && <Chip label="Host Access" size="small" color="secondary" />}
                                                {roomInfo?.waitingRoom && (
                                                    <Chip icon={<HourglassTopIcon />} label="Waiting Room" size="small" variant="outlined" />
                                                )}
                                                {roomInfo?.isLocked && <Chip icon={<LockIcon />} label="Locked" size="small" color="error" />}
                                            </Stack>

                                            <Typography variant="h5" sx={{ color: '#FFFFFF', mb: 0.5 }}>
                                                {roomInfo?.title || 'Ready to join?'}
                                            </Typography>
                                            <Typography variant="body2" sx={{ color: '#94A3B8', mb: 3 }}>
                                                {roomInfo?.hostUsername
                                                    ? `Hosted by @${roomInfo.hostUsername} · Check audio and video before entering.`
                                                    : 'Verify your display name and preview before joining the room.'}
                                            </Typography>

                                            {roomInfo && !roomInfo.allowGuests && !userData && (
                                                <Alert
                                                    severity="warning"
                                                    sx={{ mb: 2 }}
                                                    action={
                                                        <Button
                                                            color="inherit"
                                                            size="small"
                                                            onClick={() => navigate('/auth', { state: { from: location } })}
                                                        >
                                                            Sign In
                                                        </Button>
                                                    }
                                                >
                                                    This corporate room requires an authenticated CONFERA account.
                                                </Alert>
                                            )}

                                            {roomInfo?.isLocked && !roomInfo?.isHost && (
                                                <Alert severity="error" sx={{ mb: 2 }}>
                                                    This meeting is currently locked by the host.
                                                </Alert>
                                            )}

                                            <Box component="form" onSubmit={handleLobbyConnect} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                                <TextField
                                                    id="lobby-display-name"
                                                    name="displayName"
                                                    label="Your Display Name"
                                                    value={username}
                                                    required
                                                    onChange={(e) => {
                                                        setUsername(e.target.value);
                                                        if (joinError) setJoinError('');
                                                    }}
                                                />

                                                {roomInfo?.requiresPasscode && !roomInfo?.isHost && (
                                                    <TextField
                                                        id="lobby-passcode"
                                                        name="passcode"
                                                        type="password"
                                                        label="Meeting Passcode"
                                                        value={passcode}
                                                        required
                                                        onChange={(e) => {
                                                            setPasscode(e.target.value);
                                                            if (joinError) setJoinError('');
                                                        }}
                                                    />
                                                )}

                                                {joinError && <Alert severity="error">{joinError}</Alert>}

                                                <Button
                                                    type="submit"
                                                    variant="contained"
                                                    color="secondary"
                                                    size="large"
                                                    disabled={connecting || blockedInLobby}
                                                >
                                                    {connecting ? 'Connecting to Room...' : 'Join Meeting'}
                                                </Button>
                                            </Box>
                                        </>
                                    )}
                                </Paper>
                            </Grid>
                        </Grid>
                    </Container>
                </Box>
            ) : (
                <div className={styles.meetVideoContainer}>
                    <div className={styles.topBar}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                            <Box sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>
                                <ConferaLogo variant="light" size="small" />
                            </Box>
                            <Typography
                                variant="subtitle2"
                                fontWeight={700}
                                sx={{ color: '#F8FAFC', display: { xs: 'none', md: 'block' }, whiteSpace: 'nowrap' }}
                            >
                                {roomInfo?.title || 'CONFERA Meeting'}
                            </Typography>
                            <Chip
                                label={roomCode}
                                size="small"
                                sx={{ bgcolor: '#1E293B', color: '#E2E8F0', fontWeight: 600, maxWidth: 135 }}
                            />
                            <Chip
                                label={formatDuration(elapsedSeconds)}
                                size="small"
                                sx={{ bgcolor: 'rgba(3, 105, 161, 0.28)', color: '#E0F2FE', fontVariantNumeric: 'tabular-nums' }}
                            />
                            <Tooltip title="Copy invite link">
                                <IconButton size="small" sx={{ color: '#CBD5E1' }} onClick={handleCopyInvite} aria-label="Copy invite link">
                                    <ContentCopyIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                            {isHost && (
                                <Chip
                                    label="Host"
                                    size="small"
                                    color="secondary"
                                    sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
                                />
                            )}
                            {isLocked && <Chip icon={<LockIcon />} label="Locked" size="small" color="error" />}
                        </Box>

                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexShrink: 0 }}>
                            {isHost && (
                                <>
                                    <Tooltip title={isLocked ? 'Unlock Room' : 'Lock Room'}>
                                        <IconButton
                                            size="small"
                                            sx={{
                                                color: isLocked ? '#FCA5A5' : '#E2E8F0',
                                                border: '1px solid rgba(148,163,184,0.35)'
                                            }}
                                            aria-label={isLocked ? 'Unlock Room' : 'Lock Room'}
                                            onClick={() => socketRef.current?.emit('toggle-room-lock')}
                                        >
                                            {isLocked ? <LockOpenIcon fontSize="small" /> : <LockIcon fontSize="small" />}
                                        </IconButton>
                                    </Tooltip>
                                    <Button
                                        size="small"
                                        variant="contained"
                                        color="error"
                                        sx={{ minHeight: 32, px: 1.5, fontSize: '0.78rem' }}
                                        onClick={() => setConfirmEndOpen(true)}
                                    >
                                        End
                                    </Button>
                                </>
                            )}
                            <Badge badgeContent={waitingQueue.length} color="warning">
                                <Button
                                    size="small"
                                    variant="outlined"
                                    startIcon={<PeopleOutlineIcon />}
                                    sx={{
                                        color: '#E2E8F0',
                                        borderColor: 'rgba(148,163,184,0.35)',
                                        minHeight: 32,
                                        px: 1.25
                                    }}
                                    onClick={() => handleToggleDrawer(1)}
                                >
                                    {participants.length}
                                </Button>
                            </Badge>
                        </Box>
                    </div>

                    {reconnecting && (
                        <Alert severity="warning" sx={{ borderRadius: 0, py: 0.5 }}>
                            Network connection interrupted — attempting to reconnect...
                        </Alert>
                    )}

                    <div className={styles.mainStage}>
                        <div className={styles.conferenceView} data-count={videos.length}>
                            {videos.length === 0 ? (
                                <Box
                                    sx={{
                                        mx: 'auto',
                                        maxWidth: 460,
                                        textAlign: 'center',
                                        p: 4,
                                        borderRadius: 3,
                                        bgcolor: 'rgba(15, 23, 42, 0.85)',
                                        border: '1px solid rgba(148, 163, 184, 0.2)',
                                        color: '#F8FAFC'
                                    }}
                                >
                                    <Typography variant="h6" gutterBottom>
                                        Waiting for team members to join
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: '#94A3B8', mb: 2.5 }}>
                                        Share meeting code <strong>{roomCode}</strong> or copy the invite link below.
                                    </Typography>
                                    <Button
                                        variant="contained"
                                        color="secondary"
                                        startIcon={<ContentCopyIcon />}
                                        onClick={handleCopyInvite}
                                    >
                                        Copy Invite Link
                                    </Button>
                                </Box>
                            ) : (
                                videos.map((remoteVideo) => {
                                    const participant = participants.find((item) => item.socketId === remoteVideo.socketId);
                                    const remoteName = participant?.displayName || 'Participant';
                                    const isRemoteHost = Boolean(participant?.isHost);
                                    const isRemoteMuted = participant ? !participant.audioEnabled : false;
                                    const showAvatarFallback = participant
                                        ? (!participant.videoEnabled && !participant.isScreenSharing)
                                        : false;
                                    const isSpeaking = !isRemoteMuted && activeSpeakers.has(remoteVideo.socketId);
                                    const fitMode = fitModes[remoteVideo.socketId] || (participant?.isScreenSharing ? 'contain' : 'cover');

                                    return (
                                        <div
                                            key={remoteVideo.socketId}
                                            className={`${styles.videoTile} ${isSpeaking ? styles.videoTileSpeaking : ''}`}
                                        >
                                            <video
                                                data-socket={remoteVideo.socketId}
                                                className={fitMode === 'contain' ? styles.tileFitContain : styles.tileFitCover}
                                                ref={(ref) => {
                                                    if (ref && remoteVideo.stream && ref.srcObject !== remoteVideo.stream) {
                                                        ref.srcObject = remoteVideo.stream;
                                                        ref.play?.().catch(() => {});
                                                    }
                                                }}
                                                autoPlay
                                                playsInline
                                            />

                                            {showAvatarFallback && (
                                                <div className={styles.avatarFallbackOverlay}>
                                                    <Avatar
                                                        sx={{
                                                            width: 72,
                                                            height: 72,
                                                            fontSize: '1.5rem',
                                                            fontWeight: 700,
                                                            bgcolor: getAvatarColor(remoteName)
                                                        }}
                                                    >
                                                        {getInitials(remoteName)}
                                                    </Avatar>
                                                    <Chip
                                                        icon={<VideocamOffIcon sx={{ fontSize: 15, color: '#CBD5E1 !important' }} />}
                                                        label="Camera off"
                                                        size="small"
                                                        sx={{ bgcolor: 'rgba(15,23,42,0.75)', color: '#CBD5E1' }}
                                                    />
                                                </div>
                                            )}

                                            <div className={styles.tileTopActions}>
                                                <Tooltip title={fitMode === 'contain' ? 'Fill frame' : 'Fit entire video'}>
                                                    <IconButton
                                                        size="small"
                                                        aria-label="Toggle video fit mode"
                                                        onClick={() => toggleTileFit(remoteVideo.socketId)}
                                                        sx={{
                                                            bgcolor: 'rgba(15, 23, 42, 0.72)',
                                                            color: '#E2E8F0',
                                                            '&:hover': { bgcolor: 'rgba(15, 23, 42, 0.92)' }
                                                        }}
                                                    >
                                                        <AspectRatioIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            </div>

                                            <span className={styles.tileLabel}>
                                                {isRemoteMuted && <MicOffIcon sx={{ fontSize: 15, color: '#F87171' }} />}
                                                <span>{remoteName}{isRemoteHost ? ' (Host)' : ''}</span>
                                            </span>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        {showModal && (
                            <div className={styles.chatRoom}>
                                <Tabs
                                    value={drawerTab}
                                    onChange={(_, val) => {
                                        setDrawerTab(val);
                                        if (val === 0) setNewMessages(0);
                                    }}
                                    variant="fullWidth"
                                    textColor="primary"
                                    indicatorColor="primary"
                                    sx={{
                                        borderBottom: '1px solid rgba(148,163,255,0.14)',
                                        '& .MuiTab-root': { color: '#94A3B8', fontWeight: 600, minHeight: 46 },
                                        '& .Mui-selected': { color: '#60A5FA !important' }
                                    }}
                                >
                                    <Tab label="Chat" />
                                    <Tab label={`People (${participants.length}${waitingQueue.length ? ` · +${waitingQueue.length}` : ''})`} />
                                    <Tab icon={<AutoAwesomeIcon sx={{ fontSize: 16 }} />} iconPosition="start" label="AI" />
                                </Tabs>

                                {drawerTab === 0 ? (
                                    <div className={styles.chatContainer}>
                                        <div className={styles.chattingDisplay}>
                                            {messages.length > 0 ? (
                                                messages.map((item, index) => {
                                                    const isMine = item.socketIdSender === socketIdRef.current;
                                                    return (
                                                        <Box
                                                            key={index}
                                                            sx={{
                                                                alignSelf: isMine ? 'flex-end' : 'flex-start',
                                                                maxWidth: '88%',
                                                                bgcolor: isMine ? 'rgba(37,99,235,0.34)' : 'rgba(30,41,82,0.72)',
                                                                border: isMine
                                                                    ? '1px solid rgba(96,165,250,0.4)'
                                                                    : '1px solid rgba(148,163,255,0.16)',
                                                                px: 1.5,
                                                                py: 1,
                                                                borderRadius: 2.5
                                                            }}
                                                        >
                                                            <Typography variant="caption" fontWeight={700} sx={{ color: isMine ? '#BFDBFE' : '#93C5FD', display: 'block' }}>
                                                                {isMine ? 'You' : item.sender} {item.isHost ? '(Host)' : ''}
                                                            </Typography>
                                                            <Typography variant="body2" sx={{ wordBreak: 'break-word', color: '#F1F5F9' }}>
                                                                {item.data}
                                                            </Typography>
                                                        </Box>
                                                    );
                                                })
                                            ) : (
                                                <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', mt: 4 }}>
                                                    No messages yet. Start the conversation!
                                                </Typography>
                                            )}
                                        </div>

                                        <form className={styles.chattingArea} onSubmit={sendMessage}>
                                            <TextField
                                                size="small"
                                                fullWidth
                                                value={message}
                                                onChange={(e) => setMessage(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                                                        sendMessage(e);
                                                    }
                                                }}
                                                id="chat-message-input"
                                                placeholder="Message participants..."
                                                variant="outlined"
                                            />
                                            <IconButton
                                                type="submit"
                                                color="secondary"
                                                aria-label="Send chat message"
                                                sx={{ bgcolor: '#0369A1', color: '#FFFFFF', '&:hover': { bgcolor: '#075985' } }}
                                            >
                                                <SendIcon fontSize="small" />
                                            </IconButton>
                                        </form>
                                    </div>
                                ) : drawerTab === 1 ? (
                                    <Box sx={{ p: 2, overflowY: 'auto', flex: 1 }}>
                                        {isHost && (
                                            <Box
                                                sx={{
                                                    mb: 2,
                                                    p: 1.5,
                                                    bgcolor: 'rgba(20, 30, 68, 0.78)',
                                                    borderRadius: 2.5,
                                                    border: '1px solid rgba(148,163,255,0.18)'
                                                }}
                                            >
                                                <Typography variant="caption" fontWeight={700} sx={{ color: '#60A5FA', display: 'block', mb: 1 }}>
                                                    HOST CONTROLS
                                                </Typography>
                                                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                                    <Button
                                                        size="small"
                                                        variant={isLocked ? 'contained' : 'outlined'}
                                                        color={isLocked ? 'error' : 'primary'}
                                                        onClick={() => socketRef.current?.emit('toggle-room-lock')}
                                                    >
                                                        {isLocked ? 'Unlock Room' : 'Lock Room'}
                                                    </Button>
                                                    <Button
                                                        size="small"
                                                        variant={waitingRoomEnabled ? 'contained' : 'outlined'}
                                                        color="secondary"
                                                        onClick={() => socketRef.current?.emit('toggle-waiting-room')}
                                                    >
                                                        {waitingRoomEnabled ? 'Waiting Room On' : 'Waiting Room Off'}
                                                    </Button>
                                                </Stack>
                                            </Box>
                                        )}

                                        {isHost && waitingQueue.length > 0 && (
                                            <Box sx={{ mb: 2 }}>
                                                <Typography variant="caption" fontWeight={700} color="warning.main" display="block" sx={{ mb: 1 }}>
                                                    WAITING ROOM ({waitingQueue.length})
                                                </Typography>
                                                {waitingQueue.map((w) => (
                                                    <Box
                                                        key={w.socketId}
                                                        sx={{
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'space-between',
                                                            py: 1,
                                                            px: 1.25,
                                                            mb: 1,
                                                            bgcolor: 'rgba(245, 158, 11, 0.14)',
                                                            border: '1px solid rgba(251, 191, 36, 0.36)',
                                                            borderRadius: 2
                                                        }}
                                                    >
                                                        <Box>
                                                            <Typography variant="body2" fontWeight={600} sx={{ color: '#FEF3C7' }}>
                                                                {w.displayName}
                                                            </Typography>
                                                            <Typography variant="caption" color="text.secondary">
                                                                {w.isGuest ? 'Guest' : `@${w.username}`}
                                                            </Typography>
                                                        </Box>
                                                        <Stack direction="row" spacing={0.5}>
                                                            <Tooltip title="Admit">
                                                                <IconButton
                                                                    size="small"
                                                                    color="success"
                                                                    aria-label={`Admit ${w.displayName}`}
                                                                    onClick={() => socketRef.current?.emit('admit-participant', w.socketId)}
                                                                >
                                                                    <CheckIcon fontSize="small" />
                                                                </IconButton>
                                                            </Tooltip>
                                                            <Tooltip title="Decline">
                                                                <IconButton
                                                                    size="small"
                                                                    color="error"
                                                                    aria-label={`Decline ${w.displayName}`}
                                                                    onClick={() => socketRef.current?.emit('decline-participant', w.socketId)}
                                                                >
                                                                    <CloseIcon fontSize="small" />
                                                                </IconButton>
                                                            </Tooltip>
                                                        </Stack>
                                                    </Box>
                                                ))}
                                                <Divider sx={{ my: 1.5 }} />
                                            </Box>
                                        )}

                                        {participants.map((p) => (
                                            <Box
                                                key={p.socketId}
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    py: 1.25,
                                                    borderBottom: '1px solid rgba(148,163,255,0.12)'
                                                }}
                                            >
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                                    <Avatar sx={{ width: 32, height: 32, fontSize: '0.8rem', bgcolor: p.isHost ? '#2563EB' : getAvatarColor(p.displayName) }}>
                                                        {getInitials(p.displayName)}
                                                    </Avatar>
                                                    <Box>
                                                        <Typography variant="body2" fontWeight={600} sx={{ color: '#F8FAFC' }}>
                                                            {p.displayName} {p.socketId === socketIdRef.current ? '(You)' : ''}
                                                        </Typography>
                                                        <Typography variant="caption" color="text.secondary">
                                                            {p.isHost ? 'Host' : p.isGuest ? 'Guest' : `@${p.username}`}
                                                            {!p.audioEnabled ? ' · Muted' : ''}
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                                {isHost && p.socketId !== socketIdRef.current && (
                                                    <Box>
                                                        <Tooltip title="Mute participant">
                                                            <IconButton
                                                                size="small"
                                                                aria-label={`Mute ${p.displayName}`}
                                                                onClick={() => socketRef.current?.emit('mute-participant', p.socketId)}
                                                            >
                                                                <VolumeOffIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                        <Tooltip title="Remove from call">
                                                            <IconButton
                                                                size="small"
                                                                color="error"
                                                                aria-label={`Remove ${p.displayName}`}
                                                                onClick={() => socketRef.current?.emit('kick-participant', p.socketId)}
                                                            >
                                                                <PersonRemoveIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    </Box>
                                                )}
                                            </Box>
                                        ))}
                                    </Box>
                                ) : (
                                    <Box sx={{ p: 2, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 1.75 }}>
                                        <Box
                                            sx={{
                                                p: 1.5,
                                                bgcolor: 'rgba(20, 30, 68, 0.8)',
                                                borderRadius: 2.5,
                                                border: '1px solid rgba(148,163,255,0.18)'
                                            }}
                                        >
                                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
                                                <Typography variant="subtitle2" fontWeight={700} sx={{ color: '#F8FAFC' }}>
                                                    CONFERA AI Copilot
                                                </Typography>
                                                <Chip
                                                    size="small"
                                                    label={`${transcriptLines.length} lines`}
                                                    sx={{
                                                        bgcolor: 'rgba(99,102,241,0.22)',
                                                        color: '#C7D2FE',
                                                        border: '1px solid rgba(129,140,248,0.34)'
                                                    }}
                                                />
                                            </Box>

                                            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                                {speechSupported && (
                                                    <Button
                                                        size="small"
                                                        variant={speechEnabled ? 'contained' : 'outlined'}
                                                        color={speechEnabled ? 'secondary' : 'primary'}
                                                        startIcon={<ClosedCaptionIcon />}
                                                        onClick={() => setSpeechEnabled((prev) => !prev)}
                                                    >
                                                        {speechEnabled ? 'Listening...' : 'Auto-Captions'}
                                                    </Button>
                                                )}
                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    color="secondary"
                                                    startIcon={<AutoAwesomeIcon />}
                                                    disabled={aiSummaryLoading || !userData}
                                                    onClick={handleGenerateAiSummary}
                                                >
                                                    {aiSummaryLoading ? 'Summarizing...' : 'AI Brief'}
                                                </Button>
                                            </Stack>
                                        </Box>

                                        {!userData && (
                                            <Alert severity="info">
                                                Sign in with a CONFERA account to generate AI summaries and ask AI Copilot.
                                            </Alert>
                                        )}

                                        {!aiStatus.configured && (
                                            <Alert severity="warning">
                                                Server <code>GEMINI_API_KEY</code> is not set yet. Configure it in Render or <code>backend/.env</code>.
                                            </Alert>
                                        )}

                                        {aiError && <Alert severity="error">{aiError}</Alert>}

                                        {aiSummary && (
                                            <Box
                                                sx={{
                                                    p: 1.5,
                                                    borderRadius: 2.5,
                                                    bgcolor: 'rgba(37, 99, 235, 0.16)',
                                                    border: '1px solid rgba(96, 165, 250, 0.34)'
                                                }}
                                            >
                                                <Typography variant="caption" fontWeight={700} sx={{ color: '#93C5FD', display: 'block' }} gutterBottom>
                                                    AI MEETING BRIEF
                                                </Typography>
                                                <Typography variant="body2" sx={{ mb: 1.25, color: '#F8FAFC' }}>
                                                    {aiSummary.overview}
                                                </Typography>
                                                {aiSummary.keyDecisions?.length > 0 && (
                                                    <Box sx={{ mb: 1 }}>
                                                        <Typography variant="caption" fontWeight={700} display="block">
                                                            Decisions
                                                        </Typography>
                                                        {aiSummary.keyDecisions.map((d, i) => (
                                                            <Typography key={i} variant="caption" display="block" color="text.secondary">
                                                                • {d}
                                                            </Typography>
                                                        ))}
                                                    </Box>
                                                )}
                                                {aiSummary.actionItems?.length > 0 && (
                                                    <Box>
                                                        <Typography variant="caption" fontWeight={700} display="block">
                                                            Action Items
                                                        </Typography>
                                                        {aiSummary.actionItems.map((item, i) => (
                                                            <Typography key={i} variant="caption" display="block" color="text.secondary">
                                                                • [{item.priority}] <strong>{item.owner}:</strong> {item.task}
                                                            </Typography>
                                                        ))}
                                                    </Box>
                                                )}
                                            </Box>
                                        )}

                                        <Box>
                                            <Typography variant="caption" fontWeight={700} color="text.secondary" display="block" sx={{ mb: 0.75 }}>
                                                ASK COPILOT
                                            </Typography>
                                            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
                                                {['Catch me up', 'List action items', 'Key decisions'].map((prompt) => (
                                                    <Chip
                                                        key={prompt}
                                                        label={prompt}
                                                        size="small"
                                                        onClick={() => handleAskCopilot(prompt)}
                                                        disabled={aiAskLoading || !userData}
                                                        sx={{ cursor: 'pointer' }}
                                                    />
                                                ))}
                                            </Stack>
                                        </Box>

                                        <Box sx={{ flex: 1, minHeight: 110, maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1 }}>
                                            {aiQaHistory.length === 0 ? (
                                                <Typography variant="caption" color="text.secondary">
                                                    Ask anything about the ongoing discussion or chat messages.
                                                </Typography>
                                            ) : (
                                                aiQaHistory.map((item, idx) => (
                                                    <Box
                                                        key={idx}
                                                        sx={{
                                                            alignSelf: item.role === 'user' ? 'flex-end' : 'flex-start',
                                                            maxWidth: '90%',
                                                            px: 1.25,
                                                            py: 0.9,
                                                            borderRadius: 2,
                                                            bgcolor:
                                                                item.role === 'user'
                                                                    ? '#2563EB'
                                                                    : item.isError
                                                                        ? 'rgba(239,68,68,0.2)'
                                                                        : 'rgba(30,41,82,0.8)',
                                                            border: item.isError ? '1px solid rgba(248,113,113,0.4)' : 'none',
                                                            color: item.isError ? '#FECACA' : '#F8FAFC'
                                                        }}
                                                    >
                                                        <Typography variant="caption" sx={{ whiteSpace: 'pre-wrap', display: 'block' }}>
                                                            {item.text}
                                                        </Typography>
                                                    </Box>
                                                ))
                                            )}
                                        </Box>

                                        <Box
                                            component="form"
                                            onSubmit={(e) => {
                                                e.preventDefault();
                                                handleAskCopilot();
                                            }}
                                            sx={{ display: 'flex', gap: 1, pt: 1, borderTop: '1px solid rgba(148,163,255,0.14)' }}
                                        >
                                            <TextField
                                                size="small"
                                                fullWidth
                                                id="ai-copilot-question"
                                                placeholder="Ask CONFERA AI..."
                                                value={aiQuestion}
                                                disabled={!userData || aiAskLoading}
                                                onChange={(e) => setAiQuestion(e.target.value)}
                                            />
                                            <IconButton
                                                type="submit"
                                                color="secondary"
                                                disabled={!userData || aiAskLoading || !aiQuestion.trim()}
                                                aria-label="Ask AI Copilot"
                                                sx={{ bgcolor: '#0369A1', color: '#FFFFFF', '&:hover': { bgcolor: '#075985' } }}
                                            >
                                                <SendIcon fontSize="small" />
                                            </IconButton>
                                        </Box>
                                    </Box>
                                )}
                            </div>
                        )}
                    </div>

                    <div
                        className={`${styles.meetUserVideoWrap} ${
                            audio && activeSpeakers.has('local') ? styles.meetUserVideoWrapSpeaking : ''
                        }`}
                    >
                        <video
                            className={`${styles.meetUserVideo} ${!screen && !isRearCamera ? styles.localVideoMirrored : ''}`}
                            ref={localVideoref}
                            autoPlay
                            muted
                            playsInline
                        />
                        {!video && !screen && (
                            <div className={styles.avatarFallbackOverlay}>
                                <Avatar
                                    sx={{
                                        width: 40,
                                        height: 40,
                                        fontSize: '0.9rem',
                                        fontWeight: 700,
                                        bgcolor: getAvatarColor(localDisplayName)
                                    }}
                                >
                                    {getInitials(localDisplayName)}
                                </Avatar>
                            </div>
                        )}
                        {!audio && (
                            <span className={styles.pipMuteBadge} aria-label="You are muted">
                                <MicOffIcon sx={{ fontSize: 13 }} />
                            </span>
                        )}
                        <span className={styles.pipLabel}>You</span>
                    </div>

                    <div className={styles.dockWrapper}>
                        {mutedSpeakAlert && !audio && (
                            <div className={styles.smartBanner} role="status">
                                <MicOffIcon sx={{ fontSize: 16, color: '#F87171' }} />
                                <span>You appear to be speaking while muted</span>
                                <Button
                                    size="small"
                                    variant="contained"
                                    color="secondary"
                                    sx={{ minHeight: 26, py: 0.25, px: 1.25, fontSize: '0.72rem' }}
                                    onClick={handleToggleAudio}
                                >
                                    Unmute
                                </Button>
                                <IconButton
                                    size="small"
                                    sx={{ color: '#94A3B8', p: 0.25 }}
                                    aria-label="Dismiss mute reminder"
                                    onClick={() => setMutedSpeakAlert(false)}
                                >
                                    <CloseIcon sx={{ fontSize: 15 }} />
                                </IconButton>
                            </div>
                        )}

                        {speechEnabled && liveCaption && (
                            <div className={styles.captionOverlay} aria-live="polite">
                                {liveCaption}
                            </div>
                        )}

                        <div className={styles.buttonContainers}>
                            <Tooltip title={video ? 'Turn camera off (V)' : 'Turn camera on (V)'}>
                                <IconButton
                                    className={video ? styles.controlBtn : styles.controlBtnMuted}
                                    onClick={handleToggleVideo}
                                    style={{ color: 'white' }}
                                    aria-label={video ? 'Turn camera off' : 'Turn camera on'}
                                >
                                    {video ? <VideocamIcon /> : <VideocamOffIcon />}
                                </IconButton>
                            </Tooltip>

                            <Tooltip title={audio ? 'Mute microphone (M)' : 'Unmute microphone (M)'}>
                                <IconButton
                                    className={audio ? styles.controlBtn : styles.controlBtnMuted}
                                    onClick={handleToggleAudio}
                                    style={{ color: 'white' }}
                                    aria-label={audio ? 'Mute microphone' : 'Unmute microphone'}
                                >
                                    {audio ? <MicIcon /> : <MicOffIcon />}
                                </IconButton>
                            </Tooltip>

                            {hasMultipleCameras && video && !screen && (
                                <Tooltip title="Switch camera">
                                    <IconButton
                                        className={styles.controlBtn}
                                        onClick={handleFlipCamera}
                                        style={{ color: 'white' }}
                                        aria-label="Switch front or back camera"
                                    >
                                        <CameraswitchIcon />
                                    </IconButton>
                                </Tooltip>
                            )}

                            {video && !screen && (
                                <Tooltip title={blurLevel === 0 ? 'AI Background Blur' : blurLevel === 12 ? 'Blur: Soft (tap for Studio)' : 'Blur: Studio (tap to turn off)'}>
                                    <IconButton
                                        className={styles.controlBtn}
                                        disabled={blurLoading}
                                        onClick={handleToggleBlur}
                                        style={{ color: blurLevel > 0 ? '#38BDF8' : 'white' }}
                                        aria-label="Toggle AI background blur"
                                    >
                                        {blurLevel > 0 ? <BlurOnIcon /> : <BlurOffIcon />}
                                    </IconButton>
                                </Tooltip>
                            )}

                            {speechSupported && (
                                <Tooltip title={speechEnabled ? 'Turn off live captions' : 'Turn on live captions & AI transcript'}>
                                    <IconButton
                                        className={styles.controlBtn}
                                        onClick={() => setSpeechEnabled((prev) => !prev)}
                                        style={{ color: speechEnabled ? '#38BDF8' : 'white' }}
                                        aria-label="Toggle live captions"
                                    >
                                        <ClosedCaptionIcon />
                                    </IconButton>
                                </Tooltip>
                            )}

                            <Tooltip title="CONFERA AI Copilot">
                                <IconButton
                                    className={styles.controlBtn}
                                    onClick={() => handleToggleDrawer(2)}
                                    style={{ color: showModal && drawerTab === 2 ? '#38BDF8' : 'white' }}
                                    aria-label="Toggle AI Copilot"
                                >
                                    <AutoAwesomeIcon />
                                </IconButton>
                            </Tooltip>

                            {screenAvailable && (
                                <Tooltip title={screen ? 'Stop screen share' : 'Share screen'}>
                                    <IconButton
                                        className={styles.controlBtn}
                                        onClick={handleToggleScreen}
                                        style={{ color: screen ? '#38BDF8' : 'white' }}
                                        aria-label={screen ? 'Stop screen share' : 'Start screen share'}
                                    >
                                        {screen ? <StopScreenShareIcon /> : <ScreenShareIcon />}
                                    </IconButton>
                                </Tooltip>
                            )}

                            <Tooltip title="Room Chat (C)">
                                <Badge badgeContent={newMessages} max={99} color="secondary">
                                    <IconButton
                                        className={styles.controlBtn}
                                        onClick={() => handleToggleDrawer(0)}
                                        style={{ color: showModal && drawerTab === 0 ? '#38BDF8' : 'white' }}
                                        aria-label="Toggle chat"
                                    >
                                        <ChatIcon />
                                    </IconButton>
                                </Badge>
                            </Tooltip>

                            <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(148,163,184,0.28)' }} />

                            <Button
                                className={styles.endCallBtn}
                                onClick={handleEndCall}
                                startIcon={<CallEndIcon />}
                                style={{ color: 'white' }}
                                aria-label="Leave call"
                            >
                                Leave
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            <Dialog open={confirmEndOpen} onClose={() => setConfirmEndOpen(false)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>End Meeting for Everyone?</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" color="text.secondary">
                        This will disconnect all participants currently in <strong>{roomCode}</strong>.
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setConfirmEndOpen(false)}>Cancel</Button>
                    <Button
                        variant="contained"
                        color="error"
                        onClick={() => {
                            setConfirmEndOpen(false);
                            socketRef.current?.emit('end-meeting');
                        }}
                    >
                        End Meeting
                    </Button>
                </DialogActions>
            </Dialog>

            <Dialog open={Boolean(terminalDialog)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>{terminalDialog?.title}</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" color="text.secondary">
                        {terminalDialog?.message}
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button
                        variant="contained"
                        color="secondary"
                        onClick={() => {
                            setTerminalDialog(null);
                            leaveAndRedirect();
                        }}
                    >
                        Continue
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={Boolean(notice)}
                autoHideDuration={3500}
                onClose={() => setNotice('')}
                message={notice}
                action={
                    waitingQueue.length > 0 && isHost && (!showModal || drawerTab !== 1) ? (
                        <Button
                            color="secondary"
                            size="small"
                            onClick={() => {
                                setDrawerTab(1);
                                setShowModal(true);
                                setNotice('');
                            }}
                        >
                            View
                        </Button>
                    ) : null
                }
            />
        </div>
    );
}
