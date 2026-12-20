import React, { useContext, useState } from 'react';
import '../App.css';
import { useNavigate } from 'react-router-dom';
import {
    Box,
    Button,
    Container,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Grid,
    Stack,
    TextField,
    Typography
} from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import BlurOnIcon from '@mui/icons-material/BlurOn';
import DevicesIcon from '@mui/icons-material/Devices';
import GridViewIcon from '@mui/icons-material/GridView';
import HdIcon from '@mui/icons-material/Hd';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import VideocamIcon from '@mui/icons-material/Videocam';
import { AuthContext } from '../contexts/AuthContext';
import ConferaLogo from '../components/ConferaLogo';
import heroConferenceImg from '../assets/hero-conference.jpg';

const generateGuestCode = () => {
    const part = Math.random().toString(36).slice(2, 8);
    return `cnf-${part}`;
};

const TRUST_BADGES = [
    { icon: <HdIcon fontSize="small" />, label: 'HD Quality' },
    { icon: <ShieldOutlinedIcon fontSize="small" />, label: 'Secure & Private' },
    { icon: <AutoAwesomeIcon fontSize="small" />, label: 'AI Copilot & Notes' },
    { icon: <DevicesIcon fontSize="small" />, label: 'Cross-Platform' }
];

const CAPABILITIES = [
    {
        icon: <AutoAwesomeIcon sx={{ color: '#60A5FA', fontSize: 26 }} />,
        accent: 'rgba(59, 130, 246, 0.16)',
        title: 'Gemini AI Meeting Briefs',
        body: 'Capture live captions and chat into MongoDB, then generate executive summaries, key decisions, and prioritized action items with Ask AI Copilot.'
    },
    {
        icon: <BlurOnIcon sx={{ color: '#A78BFA', fontSize: 26 }} />,
        accent: 'rgba(139, 92, 246, 0.18)',
        title: 'In-Browser AI Blur & Alerts',
        body: 'Real-time MediaPipe background blur runs directly on your device with Soft and Studio modes, plus smart speaking-while-muted reminders.'
    },
    {
        icon: <VerifiedUserIcon sx={{ color: '#38BDF8', fontSize: 26 }} />,
        accent: 'rgba(56, 189, 248, 0.16)',
        title: 'Revocable Session Security',
        body: 'Signed JWT authentication backed by persisted session IDs ensures instant sign-out revocation across both REST APIs and Socket.IO.'
    },
    {
        icon: <LockOutlinedIcon sx={{ color: '#818CF8', fontSize: 26 }} />,
        accent: 'rgba(99, 102, 241, 0.18)',
        title: 'Host Governance & Waiting Room',
        body: 'Protect rooms with passcodes, waiting room admit/decline queues, live room locking, one-click muting, and instant meeting termination.'
    }
];

export default function LandingPage() {
    const navigate = useNavigate();
    const { userData, handleLogout } = useContext(AuthContext);

    const [guestDialogOpen, setGuestDialogOpen] = useState(false);
    const [guestCode, setGuestCode] = useState('');
    const [guestError, setGuestError] = useState('');

    const handleGuestJoin = (e) => {
        e.preventDefault();
        const code = guestCode.trim().toLowerCase();
        if (!/^[a-z0-9_-]{3,64}$/.test(code)) {
            setGuestError('Enter a meeting code (3-64 characters using letters, numbers, - or _).');
            return;
        }
        setGuestDialogOpen(false);
        navigate(`/${code}`);
    };

    const openGuestModal = () => {
        setGuestError('');
        setGuestCode('');
        setGuestDialogOpen(true);
    };

    return (
        <Box sx={{ bgcolor: '#050918', minHeight: '100vh', color: '#F8FAFC' }}>
            <Box className="conferaHeroShell">
                <Box component="header" className="conferaNavbar">
                    <Container maxWidth="lg">
                        <Box
                            component="nav"
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                py: 1.75,
                                gap: 2,
                                flexWrap: 'wrap'
                            }}
                        >
                            <ConferaLogo variant="light" />

                            <Stack
                                direction="row"
                                spacing={2.5}
                                alignItems="center"
                                sx={{ display: { xs: 'none', md: 'flex' } }}
                            >
                                <Button href="#features" sx={{ color: '#CBD5E1', minHeight: 36, '&:hover': { color: '#FFFFFF' } }}>
                                    Features
                                </Button>
                                <Button href="#ai-suite" sx={{ color: '#CBD5E1', minHeight: 36, '&:hover': { color: '#FFFFFF' } }}>
                                    AI Suite
                                </Button>
                                <Button href="#security" sx={{ color: '#CBD5E1', minHeight: 36, '&:hover': { color: '#FFFFFF' } }}>
                                    Security
                                </Button>
                            </Stack>

                            <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap">
                                <Button
                                    onClick={openGuestModal}
                                    sx={{
                                        color: '#E2E8F0',
                                        border: '1px solid rgba(148,163,255,0.26)',
                                        bgcolor: 'rgba(15,23,52,0.5)',
                                        borderRadius: 999,
                                        px: { xs: 1.5, sm: 2 },
                                        minHeight: 38,
                                        fontSize: { xs: '0.78rem', sm: '0.875rem' }
                                    }}
                                >
                                    Join as Guest
                                </Button>
                                {userData ? (
                                    <>
                                        <Button
                                            variant="contained"
                                            color="primary"
                                            onClick={() => navigate('/home')}
                                            sx={{ borderRadius: 999, px: 2.5, minHeight: 38 }}
                                        >
                                            Dashboard
                                        </Button>
                                        <Button
                                            onClick={handleLogout}
                                            sx={{ color: '#FCA5A5', minHeight: 38 }}
                                        >
                                            Sign Out
                                        </Button>
                                    </>
                                ) : (
                                    <>
                                        <Button
                                            onClick={() => navigate('/auth')}
                                            sx={{ color: '#E2E8F0', minHeight: 38, '&:hover': { color: '#FFFFFF' } }}
                                        >
                                            Sign in
                                        </Button>
                                        <Button
                                            variant="contained"
                                            color="primary"
                                            endIcon={<ArrowForwardIcon fontSize="small" />}
                                            onClick={() => navigate('/auth')}
                                            sx={{ borderRadius: 999, px: 2.5, minHeight: 38 }}
                                        >
                                            Get Started
                                        </Button>
                                    </>
                                )}
                            </Stack>
                        </Box>
                    </Container>
                </Box>

                {/* Hero section */}
                <Container maxWidth="lg" sx={{ position: 'relative', zIndex: 2, pt: { xs: 6, md: 9 }, pb: { xs: 10, md: 13 } }}>
                    <Grid container spacing={{ xs: 5, md: 6 }} alignItems="center">
                        <Grid item xs={12} md={6}>
                            <Typography
                                variant="caption"
                                sx={{
                                    display: 'inline-block',
                                    color: '#93C5FD',
                                    fontWeight: 600,
                                    letterSpacing: '0.08em',
                                    mb: 2,
                                    fontSize: '0.78rem'
                                }}
                            >
                                Connect · Collaborate · Communicate
                            </Typography>

                            <Typography
                                component="h1"
                                sx={{
                                    fontSize: { xs: '2.5rem', sm: '3.4rem', md: '3.8rem' },
                                    fontWeight: 800,
                                    lineHeight: 1.07,
                                    letterSpacing: '-0.03em',
                                    color: '#FFFFFF',
                                    mb: 2.5
                                }}
                            >
                                <Box
                                    component="span"
                                    sx={{
                                        display: 'block',
                                        fontSize: '0.8rem',
                                        letterSpacing: '0.2em',
                                        color: '#60A5FA',
                                        fontWeight: 700,
                                        mb: 1.25
                                    }}
                                >
                                    CONFERA
                                </Box>
                                Conferencing made{' '}
                                <Box component="span" className="conferaGradientText" sx={{ display: 'block' }}>
                                    effortless.
                                </Box>
                            </Typography>

                            <Typography
                                variant="body1"
                                sx={{
                                    color: '#CBD5E1',
                                    fontSize: '1.05rem',
                                    lineHeight: 1.72,
                                    maxWidth: 490,
                                    mb: 4
                                }}
                            >
                                Host secure, high-quality video meetings with Gemini AI summaries, live captions,
                                in-browser background blur, and host room controls from anywhere in the world.
                            </Typography>

                            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.75} sx={{ mb: 5 }}>
                                <Button
                                    variant="contained"
                                    color="primary"
                                    size="large"
                                    startIcon={<VideocamIcon />}
                                    endIcon={<ArrowForwardIcon />}
                                    onClick={() => navigate(userData ? '/home' : '/auth')}
                                    sx={{ borderRadius: 999, px: 3.5, py: 1.4, fontSize: '0.98rem' }}
                                >
                                    {userData ? 'Open Workspace' : 'Start a Meeting'}
                                </Button>
                                <Button
                                    variant="outlined"
                                    size="large"
                                    startIcon={<GridViewIcon fontSize="small" />}
                                    onClick={openGuestModal}
                                    sx={{
                                        borderRadius: 999,
                                        px: 3,
                                        py: 1.4,
                                        fontSize: '0.98rem',
                                        color: '#F8FAFC',
                                        bgcolor: 'rgba(15, 23, 52, 0.55)',
                                        borderColor: 'rgba(148, 163, 255, 0.3)',
                                        '&:hover': {
                                            borderColor: '#60A5FA',
                                            bgcolor: 'rgba(37, 99, 235, 0.14)'
                                        }
                                    }}
                                >
                                    Join with Code
                                </Button>
                            </Stack>

                            <Stack direction="row" spacing={{ xs: 2, sm: 3.5 }} flexWrap="wrap" useFlexGap>
                                {TRUST_BADGES.map((badge) => (
                                    <Box className="conferaTrustPill" key={badge.label}>
                                        <Box className="conferaTrustIconCircle">{badge.icon}</Box>
                                        <Typography variant="caption" sx={{ color: '#CBD5E1', fontWeight: 500, fontSize: '0.74rem' }}>
                                            {badge.label}
                                        </Typography>
                                    </Box>
                                ))}
                            </Stack>
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <Box className="conferaHeroImageWrap" aria-label="CONFERA HD video meeting preview">
                                <Box className="conferaHeroImageInner">
                                    <img
                                        src={heroConferenceImg}
                                        alt="CONFERA HD multi-participant video conference preview"
                                        loading="eager"
                                    />
                                </Box>
                            </Box>
                        </Grid>
                    </Grid>
                </Container>

                {/* Flowing blue-violet wave ribbon echoing the mockup */}
                <svg
                    className="conferaHeroWaveSvg"
                    viewBox="0 0 1440 260"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient id="conferaWaveGrad1" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.45" />
                            <stop offset="50%" stopColor="#4F46E5" stopOpacity="0.28" />
                            <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.52" />
                        </linearGradient>
                        <linearGradient id="conferaWaveGrad2" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.2" />
                            <stop offset="55%" stopColor="#6366F1" stopOpacity="0.34" />
                            <stop offset="100%" stopColor="#9333EA" stopOpacity="0.38" />
                        </linearGradient>
                    </defs>
                    <path
                        d="M0 175C220 90 420 225 700 170C980 115 1190 45 1440 125V260H0V175Z"
                        fill="url(#conferaWaveGrad1)"
                    />
                    <path
                        d="M0 205C260 145 500 245 810 185C1100 130 1260 95 1440 155V260H0V205Z"
                        fill="url(#conferaWaveGrad2)"
                    />
                </svg>
            </Box>

            {/* Capabilities & AI Suite */}
            <Container id="features" maxWidth="lg" sx={{ py: { xs: 7, md: 10 } }}>
                <Box id="ai-suite" sx={{ maxWidth: 660, mb: 5 }}>
                    <Typography
                        variant="overline"
                        sx={{ color: '#60A5FA', fontWeight: 700, letterSpacing: '0.12em' }}
                    >
                        MERN + AI PLATFORM
                    </Typography>
                    <Typography variant="h4" sx={{ mt: 0.75, mb: 1.5, color: '#FFFFFF' }}>
                        Built for crisp, intelligent, governed team collaboration
                    </Typography>
                    <Typography variant="body1" sx={{ color: '#94A3B8', lineHeight: 1.7 }}>
                        Every CONFERA call blends WebRTC HD video with Gemini-powered meeting intelligence,
                        in-browser MediaPipe blur, and strict server-verified session controls.
                    </Typography>
                </Box>

                <Grid id="security" container spacing={3}>
                    {CAPABILITIES.map((cap) => (
                        <Grid item xs={12} sm={6} key={cap.title}>
                            <Box className="conferaFeatureCard">
                                <Box
                                    sx={{
                                        width: 50,
                                        height: 50,
                                        borderRadius: 3,
                                        bgcolor: cap.accent,
                                        border: '1px solid rgba(148,163,255,0.2)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        mb: 2.25
                                    }}
                                >
                                    {cap.icon}
                                </Box>
                                <Typography variant="h6" sx={{ mb: 1, color: '#F8FAFC' }}>
                                    {cap.title}
                                </Typography>
                                <Typography variant="body2" sx={{ color: '#94A3B8', lineHeight: 1.7 }}>
                                    {cap.body}
                                </Typography>
                            </Box>
                        </Grid>
                    ))}
                </Grid>
            </Container>

            <Box sx={{ borderTop: '1px solid rgba(148,163,255,0.12)', py: 4 }}>
                <Container maxWidth="lg">
                    <Box
                        sx={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 2
                        }}
                    >
                        <ConferaLogo variant="light" size="small" />
                        <Typography variant="body2" sx={{ color: '#94A3B8' }}>
                            CONFERA — Conferencing made effortless.
                        </Typography>
                    </Box>
                </Container>
            </Box>

            <Dialog open={guestDialogOpen} onClose={() => setGuestDialogOpen(false)} fullWidth maxWidth="xs">
                <form onSubmit={handleGuestJoin}>
                    <DialogTitle sx={{ fontWeight: 700, color: '#F8FAFC' }}>Join a CONFERA Meeting</DialogTitle>
                    <DialogContent>
                        <Typography variant="body2" sx={{ color: '#94A3B8', mb: 2 }}>
                            Enter the meeting code shared by your host or launch an instant guest room.
                        </Typography>
                        <TextField
                            autoFocus
                            margin="dense"
                            id="guest-meeting-code"
                            label="Meeting Code"
                            placeholder="e.g. cnf-842-k9p"
                            fullWidth
                            value={guestCode}
                            error={Boolean(guestError)}
                            helperText={guestError || 'Allowed: letters, numbers, hyphens, and underscores.'}
                            inputProps={{
                                autoCapitalize: 'none',
                                autoCorrect: 'off',
                                spellCheck: false
                            }}
                            onChange={(e) => {
                                setGuestCode(e.target.value);
                                if (guestError) setGuestError('');
                            }}
                        />
                    </DialogContent>
                    <DialogActions sx={{ px: 3, pb: 2.5, justifyContent: 'space-between' }}>
                        <Button
                            type="button"
                            color="secondary"
                            onClick={() => {
                                setGuestDialogOpen(false);
                                navigate(`/${generateGuestCode()}`);
                            }}
                        >
                            New Guest Room
                        </Button>
                        <Stack direction="row" spacing={1}>
                            <Button type="button" onClick={() => setGuestDialogOpen(false)} sx={{ color: '#CBD5E1' }}>
                                Cancel
                            </Button>
                            <Button type="submit" variant="contained" color="primary">
                                Join
                            </Button>
                        </Stack>
                    </DialogActions>
                </form>
            </Dialog>
        </Box>
    );
}
