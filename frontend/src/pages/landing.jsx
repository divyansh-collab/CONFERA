import React, { useContext, useState } from 'react';
import '../App.css';
import { useNavigate } from 'react-router-dom';
import {
    Avatar,
    Box,
    Button,
    Chip,
    Container,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    Grid,
    Stack,
    TextField,
    Typography
} from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CallEndIcon from '@mui/icons-material/CallEnd';
import GroupsIcon from '@mui/icons-material/Groups';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import MicIcon from '@mui/icons-material/Mic';
import MicOffIcon from '@mui/icons-material/MicOff';
import ScreenShareIcon from '@mui/icons-material/ScreenShare';
import SecurityIcon from '@mui/icons-material/Security';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import VideocamIcon from '@mui/icons-material/Videocam';
import { AuthContext } from '../contexts/AuthContext';
import ConferaLogo from '../components/ConferaLogo';

const generateGuestCode = () => {
    const part = Math.random().toString(36).slice(2, 8);
    return `cnf-${part}`;
};

const PREVIEW_PARTICIPANTS = [
    { initials: 'AR', name: 'Ananya Rao', role: 'Host', active: true, muted: false, bg: '#0369A1' },
    { initials: 'MT', name: 'Marcus Trent', role: 'Engineering', active: false, muted: false, bg: '#334155' },
    { initials: 'PS', name: 'Priya Sharma', role: 'Product', active: false, muted: true, bg: '#0F766E' },
    { initials: 'DK', name: 'David Kim', role: 'Security', active: false, muted: true, bg: '#475569' }
];

const CAPABILITIES = [
    {
        icon: <VerifiedUserIcon sx={{ color: '#0369A1', fontSize: 28 }} />,
        title: 'Revocable Session Security',
        body: 'Signed JWT authentication backed by persisted session IDs ensures tokens expire cleanly and revoke immediately on sign-out across both REST and Socket.IO.'
    },
    {
        icon: <LockOutlinedIcon sx={{ color: '#0369A1', fontSize: 28 }} />,
        title: 'Host Governance & Passcodes',
        body: 'Protect executive rooms with optional passcodes, guest gating, live room locking, one-click participant muting, and instant meeting termination.'
    },
    {
        icon: <GroupsIcon sx={{ color: '#0369A1', fontSize: 28 }} />,
        title: 'Effortless Real-Time Meetings',
        body: 'Pre-join camera and audio verification, adaptive device fallbacks, screen sharing, and server-verified room chat keep teams aligned without friction.'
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
        <Box sx={{ bgcolor: '#F8FAFC', minHeight: '100vh' }}>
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

                            <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap">
                                <Button
                                    href="#capabilities"
                                    sx={{ color: '#CBD5E1', display: { xs: 'none', sm: 'inline-flex' }, '&:hover': { color: '#FFFFFF' } }}
                                >
                                    Capabilities
                                </Button>
                                <Button
                                    onClick={openGuestModal}
                                    sx={{ color: '#E2E8F0', border: '1px solid rgba(148,163,184,0.28)' }}
                                >
                                    Join as Guest
                                </Button>
                                {userData ? (
                                    <>
                                        <Button
                                            variant="contained"
                                            color="secondary"
                                            onClick={() => navigate('/home')}
                                        >
                                            Dashboard
                                        </Button>
                                        <Button
                                            onClick={handleLogout}
                                            sx={{ color: '#FCA5A5' }}
                                        >
                                            Sign Out
                                        </Button>
                                    </>
                                ) : (
                                    <>
                                        <Button
                                            onClick={() => navigate('/auth')}
                                            sx={{ color: '#FFFFFF' }}
                                        >
                                            Sign In
                                        </Button>
                                        <Button
                                            variant="contained"
                                            color="secondary"
                                            onClick={() => navigate('/auth')}
                                        >
                                            Get Started
                                        </Button>
                                    </>
                                )}
                            </Stack>
                        </Box>
                    </Container>
                </Box>

                <Container maxWidth="lg" sx={{ py: { xs: 7, md: 11 } }}>
                    <Grid container spacing={6} alignItems="center">
                        <Grid item xs={12} md={6}>
                            <Chip
                                icon={<SecurityIcon sx={{ fontSize: 16, color: '#38BDF8 !important' }} />}
                                label="CORPORATE VIDEO CONFERENCING"
                                sx={{
                                    mb: 3,
                                    bgcolor: 'rgba(3, 105, 161, 0.2)',
                                    color: '#E0F2FE',
                                    border: '1px solid rgba(56, 189, 248, 0.3)',
                                    fontWeight: 700,
                                    fontSize: '0.72rem',
                                    letterSpacing: '0.06em'
                                }}
                            />

                            <Typography
                                component="h1"
                                variant="h2"
                                sx={{
                                    fontSize: { xs: '2.35rem', sm: '3.1rem', md: '3.45rem' },
                                    lineHeight: 1.12,
                                    color: '#FFFFFF',
                                    mb: 2.5
                                }}
                            >
                                CONFERA.{' '}
                                <Box component="span" sx={{ color: '#38BDF8', display: 'block' }}>
                                    Conferencing made effortless.
                                </Box>
                            </Typography>

                            <Typography
                                variant="body1"
                                sx={{
                                    color: '#CBD5E1',
                                    fontSize: '1.08rem',
                                    lineHeight: 1.7,
                                    maxWidth: 520,
                                    mb: 4
                                }}
                            >
                                Designed for corporate teams that value clarity and control. Launch instant WebRTC
                                video rooms, enforce host passcodes and room locks, and collaborate seamlessly from any device.
                            </Typography>

                            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.75} sx={{ mb: 4.5 }}>
                                <Button
                                    variant="contained"
                                    color="secondary"
                                    size="large"
                                    endIcon={<ArrowForwardIcon />}
                                    onClick={() => navigate(userData ? '/home' : '/auth')}
                                    sx={{ px: 3.5, py: 1.4, fontSize: '1rem' }}
                                >
                                    {userData ? 'Open Workspace' : 'Start a Meeting'}
                                </Button>
                                <Button
                                    variant="outlined"
                                    size="large"
                                    onClick={openGuestModal}
                                    sx={{
                                        px: 3,
                                        py: 1.4,
                                        fontSize: '1rem',
                                        color: '#FFFFFF',
                                        borderColor: 'rgba(148, 163, 184, 0.45)',
                                        '&:hover': {
                                            borderColor: '#FFFFFF',
                                            bgcolor: 'rgba(255, 255, 255, 0.06)'
                                        }
                                    }}
                                >
                                    Join with Code
                                </Button>
                            </Stack>

                            <Stack
                                direction="row"
                                spacing={3}
                                flexWrap="wrap"
                                useFlexGap
                                sx={{ color: '#94A3B8', fontSize: '0.86rem', fontWeight: 500 }}
                            >
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                    <VerifiedUserIcon sx={{ fontSize: 18, color: '#38BDF8' }} />
                                    <span>Revocable JWT Auth</span>
                                </Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                    <LockOutlinedIcon sx={{ fontSize: 18, color: '#38BDF8' }} />
                                    <span>Passcode & Lock Controls</span>
                                </Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                    <ScreenShareIcon sx={{ fontSize: 18, color: '#38BDF8' }} />
                                    <span>HD Screen Share & Chat</span>
                                </Box>
                            </Stack>
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <Box className="conferaPreviewCard" aria-label="CONFERA meeting workspace preview">
                                <Box
                                    sx={{
                                        px: 2.5,
                                        py: 1.5,
                                        borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 1
                                    }}
                                >
                                    <Box>
                                        <Typography variant="subtitle2" sx={{ color: '#F8FAFC', fontWeight: 700 }}>
                                            Q4 Architecture Sync
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                                            Room: cnf-842-k9p · 4 participants
                                        </Typography>
                                    </Box>
                                    <Chip
                                        icon={<LockOutlinedIcon sx={{ fontSize: 14, color: '#38BDF8 !important' }} />}
                                        label="Protected"
                                        size="small"
                                        sx={{
                                            bgcolor: 'rgba(3, 105, 161, 0.25)',
                                            color: '#E0F2FE',
                                            fontWeight: 600
                                        }}
                                    />
                                </Box>

                                <Box sx={{ p: 2 }}>
                                    <Grid container spacing={1.5}>
                                        {PREVIEW_PARTICIPANTS.map((person) => (
                                            <Grid item xs={6} key={person.initials}>
                                                <Box
                                                    className={`conferaPreviewTile ${
                                                        person.active ? 'conferaPreviewTileActive' : ''
                                                    }`}
                                                >
                                                    <Avatar
                                                        sx={{
                                                            bgcolor: person.bg,
                                                            width: 44,
                                                            height: 44,
                                                            fontSize: '0.95rem',
                                                            fontWeight: 700
                                                        }}
                                                    >
                                                        {person.initials}
                                                    </Avatar>
                                                    <Box sx={{ textAlign: 'center' }}>
                                                        <Typography
                                                            variant="caption"
                                                            sx={{ color: '#F8FAFC', fontWeight: 600, display: 'block' }}
                                                        >
                                                            {person.name}
                                                        </Typography>
                                                        <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: '0.7rem' }}>
                                                            {person.role} {person.muted ? '· Muted' : ''}
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                            </Grid>
                                        ))}
                                    </Grid>
                                </Box>

                                <Box
                                    sx={{
                                        px: 2.5,
                                        py: 1.5,
                                        bgcolor: 'rgba(2, 6, 23, 0.6)',
                                        borderTop: '1px solid rgba(148, 163, 184, 0.14)',
                                        display: 'flex',
                                        justifyContent: 'center',
                                        gap: 1.5
                                    }}
                                >
                                    {[
                                        { icon: <MicIcon fontSize="small" />, bg: '#1E293B' },
                                        { icon: <VideocamIcon fontSize="small" />, bg: '#1E293B' },
                                        { icon: <ScreenShareIcon fontSize="small" />, bg: '#0369A1' },
                                        { icon: <MicOffIcon fontSize="small" />, bg: '#1E293B' },
                                        { icon: <CallEndIcon fontSize="small" />, bg: '#DC2626' }
                                    ].map((item, idx) => (
                                        <Box
                                            key={idx}
                                            sx={{
                                                width: 36,
                                                height: 36,
                                                borderRadius: '50%',
                                                bgcolor: item.bg,
                                                color: '#FFFFFF',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center'
                                            }}
                                        >
                                            {item.icon}
                                        </Box>
                                    ))}
                                </Box>
                            </Box>
                        </Grid>
                    </Grid>
                </Container>
            </Box>

            <Container id="capabilities" maxWidth="lg" sx={{ py: { xs: 7, md: 10 } }}>
                <Box sx={{ maxWidth: 640, mb: 5 }}>
                    <Typography variant="overline" sx={{ color: '#0369A1', fontWeight: 700, letterSpacing: '0.08em' }}>
                        ENTERPRISE CAPABILITIES
                    </Typography>
                    <Typography variant="h4" sx={{ mt: 0.75, mb: 1.5, color: '#0F172A' }}>
                        Built for reliable, governed corporate collaboration
                    </Typography>
                    <Typography variant="body1" color="text.secondary">
                        Every session combines modern WebRTC media transport with strict server-verified authentication and host access control.
                    </Typography>
                </Box>

                <Grid container spacing={3}>
                    {CAPABILITIES.map((cap) => (
                        <Grid item xs={12} md={4} key={cap.title}>
                            <Box className="conferaFeatureCard">
                                <Box
                                    sx={{
                                        width: 48,
                                        height: 48,
                                        borderRadius: 2.5,
                                        bgcolor: '#E0F2FE',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        mb: 2.25
                                    }}
                                >
                                    {cap.icon}
                                </Box>
                                <Typography variant="h6" sx={{ mb: 1, color: '#0F172A' }}>
                                    {cap.title}
                                </Typography>
                                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>
                                    {cap.body}
                                </Typography>
                            </Box>
                        </Grid>
                    ))}
                </Grid>
            </Container>

            <Divider />
            <Container maxWidth="lg" sx={{ py: 3.5 }}>
                <Box
                    sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 2
                    }}
                >
                    <ConferaLogo size="small" />
                    <Typography variant="body2" color="text.secondary">
                        CONFERA — Conferencing made effortless.
                    </Typography>
                </Box>
            </Container>

            <Dialog open={guestDialogOpen} onClose={() => setGuestDialogOpen(false)} fullWidth maxWidth="xs">
                <form onSubmit={handleGuestJoin}>
                    <DialogTitle sx={{ fontWeight: 700 }}>Join a CONFERA Meeting</DialogTitle>
                    <DialogContent>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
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
                            <Button type="button" onClick={() => setGuestDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" variant="contained" color="secondary">
                                Join
                            </Button>
                        </Stack>
                    </DialogActions>
                </form>
            </Dialog>
        </Box>
    );
}
