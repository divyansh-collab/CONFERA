import React, { useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Alert,
    Box,
    Button,
    Chip,
    FormControlLabel,
    Grid,
    IconButton,
    Snackbar,
    Stack,
    Switch,
    TextField,
    Tooltip,
    Typography
} from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import GroupsIcon from '@mui/icons-material/Groups';
import HistoryIcon from '@mui/icons-material/History';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import LoginIcon from '@mui/icons-material/Login';
import VideoCallIcon from '@mui/icons-material/VideoCall';
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined';
import withAuth from '../utils/withAuth';
import { AuthContext } from '../contexts/AuthContext';
import WorkspaceShell from '../components/WorkspaceShell';
import dashboardCameraImg from '../assets/dashboard-camera.jpg';
import '../App.css';

function HomeComponent() {
    const navigate = useNavigate();
    const {
        userData,
        addToUserHistory,
        createMeetingRoom,
        getHistoryOfUser
    } = useContext(AuthContext);

    const [meetingCode, setMeetingCode] = useState('');
    const [meetingTitle, setMeetingTitle] = useState('');
    const [passcode, setPasscode] = useState('');
    const [allowGuests, setAllowGuests] = useState(true);
    const [waitingRoom, setWaitingRoom] = useState(false);
    const [busy, setBusy] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [recentMeetings, setRecentMeetings] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [toastMessage, setToastMessage] = useState('');

    const joinInputRef = useRef(null);

    useEffect(() => {
        let active = true;
        getHistoryOfUser()
            .then((items) => {
                if (active && Array.isArray(items)) {
                    setRecentMeetings(items);
                }
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, [getHistoryOfUser]);

    const handleJoinVideoCall = async (e) => {
        e.preventDefault();
        const normalized = meetingCode.trim().toLowerCase();
        if (!/^[a-z0-9_-]{3,64}$/.test(normalized)) {
            setErrorMessage("Enter a valid meeting code (3-64 characters: letters, numbers, '-' or '_').");
            return;
        }

        setBusy(true);
        setErrorMessage('');
        try {
            await addToUserHistory(normalized);
            navigate(`/${normalized}`);
        } catch (err) {
            setErrorMessage(err?.response?.data?.message || 'Unable to join meeting right now.');
        } finally {
            setBusy(false);
        }
    };

    const launchRoom = async (overrideDefaults = false) => {
        if (busy) return;
        setBusy(true);
        setErrorMessage('');
        try {
            const room = await createMeetingRoom({
                title: (!overrideDefaults && meetingTitle.trim()) || 'Executive Sync',
                allowGuests: overrideDefaults ? true : allowGuests,
                waitingRoom: overrideDefaults ? false : waitingRoom,
                passcode: !overrideDefaults && passcode.trim() ? passcode.trim() : undefined
            });
            navigate(`/${room.meetingCode}`);
        } catch (err) {
            setErrorMessage(err?.response?.data?.message || 'Unable to create a meeting room.');
        } finally {
            setBusy(false);
        }
    };

    const handleCreateMeeting = (e) => {
        e.preventDefault();
        launchRoom(false);
    };

    const focusJoinInput = () => {
        joinInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => joinInputRef.current?.focus(), 200);
    };

    const copyLatestInvite = async () => {
        const latest = recentMeetings[0]?.meetingCode;
        if (!latest) {
            setToastMessage('Start a meeting first to share an invite link.');
            return;
        }
        const url = `${window.location.origin}/${latest}`;
        try {
            await navigator.clipboard.writeText(url);
            setToastMessage(`Copied invite link for ${latest}`);
        } catch {
            setToastMessage(`Meeting code: ${latest}`);
        }
    };

    const formatShortDate = (dateStr) => {
        const d = new Date(dateStr);
        if (Number.isNaN(d.getTime())) return 'Recent';
        return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    };

    const filteredRecent = recentMeetings
        .filter((item) =>
            (item.meetingCode || '').toLowerCase().includes(searchQuery.trim().toLowerCase())
        )
        .slice(0, 5);

    const quickActions = [
        {
            icon: <VideoCallIcon sx={{ color: '#60A5FA' }} />,
            label: 'New Meeting',
            onClick: () => launchRoom(true)
        },
        {
            icon: <LoginIcon sx={{ color: '#818CF8' }} />,
            label: 'Join with Code',
            onClick: focusJoinInput
        },
        {
            icon: <AutoAwesomeIcon sx={{ color: '#A78BFA' }} />,
            label: 'AI Notes',
            onClick: () => navigate('/history')
        },
        {
            icon: <ContentCopyIcon sx={{ color: '#38BDF8' }} />,
            label: 'Copy Invite',
            onClick: copyLatestInvite
        }
    ];

    return (
        <WorkspaceShell
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search meetings..."
            onQuickStartMeeting={() => launchRoom(true)}
        >
            <Stack spacing={3}>
                {/* Welcome Banner echoing the top-right Dashboard mockup */}
                <Box className="workspaceWelcomeBanner">
                    <Box
                        component="img"
                        src={dashboardCameraImg}
                        alt=""
                        aria-hidden="true"
                        sx={{
                            position: 'absolute',
                            right: 0,
                            top: 0,
                            height: '100%',
                            width: { xs: '100%', md: '56%' },
                            objectFit: 'cover',
                            opacity: { xs: 0.25, md: 0.92 },
                            pointerEvents: 'none',
                            maskImage: 'linear-gradient(to left, rgba(0,0,0,1) 45%, rgba(0,0,0,0) 100%)',
                            WebkitMaskImage: 'linear-gradient(to left, rgba(0,0,0,1) 45%, rgba(0,0,0,0) 100%)'
                        }}
                    />

                    <Box sx={{ position: 'relative', zIndex: 1, p: { xs: 3, sm: 4 }, maxWidth: 580 }}>
                        <Typography variant="h4" sx={{ color: '#FFFFFF', fontWeight: 800, mb: 0.75, fontSize: { xs: '1.65rem', sm: '2.1rem' } }}>
                            Welcome back{userData?.name ? `, ${userData.name}` : ''}
                        </Typography>
                        <Typography variant="body1" sx={{ color: '#DBEAFE', mb: 3, opacity: 0.92 }}>
                            Ready to connect? Start an instant HD room or join a meeting with code.
                        </Typography>
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                            <Button
                                variant="contained"
                                color="primary"
                                size="large"
                                startIcon={<VideocamOutlinedIcon />}
                                disabled={busy}
                                onClick={() => launchRoom(true)}
                                sx={{ borderRadius: 999, px: 3 }}
                            >
                                Start Meeting
                            </Button>
                            <Button
                                variant="outlined"
                                size="large"
                                startIcon={<GroupsIcon fontSize="small" />}
                                onClick={focusJoinInput}
                                sx={{
                                    borderRadius: 999,
                                    px: 3,
                                    color: '#FFFFFF',
                                    bgcolor: 'rgba(10, 16, 42, 0.5)',
                                    borderColor: 'rgba(255,255,255,0.28)',
                                    '&:hover': {
                                        bgcolor: 'rgba(255,255,255,0.12)',
                                        borderColor: 'rgba(255,255,255,0.5)'
                                    }
                                }}
                            >
                                Join with Code
                            </Button>
                        </Stack>
                    </Box>
                </Box>

                {errorMessage && (
                    <Alert severity="error" onClose={() => setErrorMessage('')}>
                        {errorMessage}
                    </Alert>
                )}

                <Grid container spacing={3}>
                    {/* Left main workspace column */}
                    <Grid item xs={12} lg={7.5}>
                        <Stack spacing={3}>
                            {/* Host a custom protected room */}
                            <Box className="conferaGlassCard" sx={{ p: { xs: 2.5, sm: 3.25 } }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', mb: 2 }}>
                                    <Box>
                                        <Typography variant="h6" sx={{ color: '#F8FAFC', fontWeight: 700 }}>
                                            Host a Protected Room
                                        </Typography>
                                        <Typography variant="body2" sx={{ color: '#94A3B8' }}>
                                            Configure title, passcode, guest access, and waiting room controls.
                                        </Typography>
                                    </Box>
                                    <Chip
                                        icon={<LockOutlinedIcon sx={{ fontSize: 15, color: '#60A5FA !important' }} />}
                                        label="Host Mode"
                                        size="small"
                                        sx={{
                                            bgcolor: 'rgba(37, 99, 235, 0.2)',
                                            color: '#BFDBFE',
                                            border: '1px solid rgba(96, 165, 250, 0.3)'
                                        }}
                                    />
                                </Box>

                                <Box component="form" onSubmit={handleCreateMeeting}>
                                    <Stack spacing={2}>
                                        <Grid container spacing={2}>
                                            <Grid item xs={12} sm={6}>
                                                <TextField
                                                    id="new-meeting-title"
                                                    label="Meeting Title (optional)"
                                                    placeholder="e.g. Quarterly Review"
                                                    fullWidth
                                                    size="small"
                                                    value={meetingTitle}
                                                    onChange={(e) => setMeetingTitle(e.target.value)}
                                                />
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <TextField
                                                    id="new-meeting-passcode"
                                                    label="Room Passcode (optional)"
                                                    placeholder="Leave blank for open"
                                                    fullWidth
                                                    size="small"
                                                    type="password"
                                                    autoComplete="off"
                                                    value={passcode}
                                                    onChange={(e) => setPasscode(e.target.value)}
                                                />
                                            </Grid>
                                        </Grid>

                                        <Stack spacing={0.5}>
                                            <FormControlLabel
                                                control={
                                                    <Switch
                                                        checked={allowGuests}
                                                        color="primary"
                                                        onChange={(e) => setAllowGuests(e.target.checked)}
                                                    />
                                                }
                                                label={
                                                    <Typography variant="body2" sx={{ color: '#CBD5E1' }}>
                                                        Allow external guests to join with code
                                                    </Typography>
                                                }
                                            />
                                            <FormControlLabel
                                                control={
                                                    <Switch
                                                        checked={waitingRoom}
                                                        color="primary"
                                                        onChange={(e) => setWaitingRoom(e.target.checked)}
                                                    />
                                                }
                                                label={
                                                    <Typography variant="body2" sx={{ color: '#CBD5E1' }}>
                                                        Enable Waiting Room (host must admit participants)
                                                    </Typography>
                                                }
                                            />
                                        </Stack>

                                        <Box>
                                            <Button
                                                type="submit"
                                                variant="contained"
                                                color="secondary"
                                                startIcon={<VideoCallIcon />}
                                                disabled={busy}
                                                sx={{ borderRadius: 2.5, px: 3 }}
                                            >
                                                Launch Instant Meeting
                                            </Button>
                                        </Box>
                                    </Stack>
                                </Box>
                            </Box>

                            {/* Quick Actions row matching mockup */}
                            <Box>
                                <Typography variant="subtitle1" sx={{ color: '#F8FAFC', fontWeight: 700, mb: 1.5 }}>
                                    Quick Actions
                                </Typography>
                                <Grid container spacing={1.75}>
                                    {quickActions.map((action) => (
                                        <Grid item xs={6} sm={3} key={action.label}>
                                            <button
                                                type="button"
                                                className="workspaceQuickAction"
                                                onClick={action.onClick}
                                                disabled={busy}
                                            >
                                                <Box
                                                    sx={{
                                                        width: 42,
                                                        height: 42,
                                                        borderRadius: 2.5,
                                                        bgcolor: 'rgba(37, 99, 235, 0.14)',
                                                        border: '1px solid rgba(148, 163, 255, 0.18)',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center'
                                                    }}
                                                >
                                                    {action.icon}
                                                </Box>
                                                <Typography variant="caption" sx={{ fontWeight: 600, color: '#E2E8F0' }}>
                                                    {action.label}
                                                </Typography>
                                            </button>
                                        </Grid>
                                    ))}
                                </Grid>
                            </Box>

                            {/* Join by Meeting Code */}
                            <Box className="conferaGlassCard" sx={{ p: { xs: 2.5, sm: 3 } }}>
                                <Typography variant="subtitle1" sx={{ color: '#F8FAFC', fontWeight: 700, mb: 0.5 }}>
                                    Join by Meeting Code
                                </Typography>
                                <Typography variant="body2" sx={{ color: '#94A3B8', mb: 2 }}>
                                    Enter an invite code to open the pre-call studio lobby.
                                </Typography>

                                <Box component="form" onSubmit={handleJoinVideoCall}>
                                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                                        <TextField
                                            id="join-meeting-code"
                                            inputRef={joinInputRef}
                                            name="meetingCode"
                                            label="Meeting Code"
                                            placeholder="e.g. cnf-842-k9p"
                                            fullWidth
                                            size="small"
                                            value={meetingCode}
                                            inputProps={{
                                                autoCapitalize: 'none',
                                                autoCorrect: 'off',
                                                spellCheck: false
                                            }}
                                            onChange={(e) => {
                                                setMeetingCode(e.target.value);
                                                if (errorMessage) setErrorMessage('');
                                            }}
                                        />
                                        <Button
                                            type="submit"
                                            variant="contained"
                                            color="primary"
                                            disabled={busy}
                                            endIcon={<ArrowForwardIcon />}
                                            sx={{ minWidth: 140, borderRadius: 2.5 }}
                                        >
                                            Join Call
                                        </Button>
                                    </Stack>
                                </Box>
                            </Box>
                        </Stack>
                    </Grid>

                    {/* Right sidebar column: Recent Meetings + Quote card */}
                    <Grid item xs={12} lg={4.5}>
                        <Stack spacing={3}>
                            <Box className="conferaGlassCard" sx={{ p: 2.75 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                                    <Typography variant="h6" sx={{ color: '#F8FAFC', fontWeight: 700 }}>
                                        Recent Meetings
                                    </Typography>
                                    <Button
                                        size="small"
                                        endIcon={<HistoryIcon fontSize="small" />}
                                        onClick={() => navigate('/history')}
                                        sx={{ color: '#93C5FD', minHeight: 32 }}
                                    >
                                        View All
                                    </Button>
                                </Box>

                                {filteredRecent.length === 0 ? (
                                    <Box
                                        sx={{
                                            py: 4,
                                            px: 2,
                                            textAlign: 'center',
                                            bgcolor: 'rgba(7, 12, 31, 0.55)',
                                            borderRadius: 3,
                                            border: '1px dashed rgba(148,163,255,0.2)'
                                        }}
                                    >
                                        <Typography variant="body2" sx={{ color: '#94A3B8' }}>
                                            {searchQuery.trim()
                                                ? 'No recent meetings match your search.'
                                                : 'No meetings yet. Start or join a room to see quick rejoin links here.'}
                                        </Typography>
                                    </Box>
                                ) : (
                                    <Stack spacing={1.25}>
                                        {filteredRecent.map((item, idx) => (
                                            <Box
                                                key={item._id || `${item.meetingCode}-${idx}`}
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    gap: 1.25,
                                                    p: 1.5,
                                                    borderRadius: 3,
                                                    bgcolor: 'rgba(7, 12, 31, 0.58)',
                                                    border: '1px solid rgba(148, 163, 255, 0.1)',
                                                    transition: 'border-color 0.2s ease',
                                                    '&:hover': {
                                                        borderColor: 'rgba(96, 165, 250, 0.36)'
                                                    }
                                                }}
                                            >
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                                                    <Box
                                                        sx={{
                                                            width: 36,
                                                            height: 36,
                                                            borderRadius: '50%',
                                                            flexShrink: 0,
                                                            bgcolor: 'rgba(79, 70, 229, 0.24)',
                                                            border: '1px solid rgba(129, 140, 248, 0.3)',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            color: '#A5B4FC'
                                                        }}
                                                    >
                                                        <VideocamOutlinedIcon fontSize="small" />
                                                    </Box>
                                                    <Box sx={{ minWidth: 0 }}>
                                                        <Typography
                                                            variant="body2"
                                                            fontWeight={700}
                                                            sx={{ color: '#F8FAFC', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                                                        >
                                                            {item.meetingCode}
                                                        </Typography>
                                                        <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                                                            {formatShortDate(item.date)}
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                                <Tooltip title="Rejoin meeting">
                                                    <IconButton
                                                        size="small"
                                                        aria-label={`Rejoin ${item.meetingCode}`}
                                                        onClick={() => navigate(`/${item.meetingCode}`)}
                                                        sx={{
                                                            color: '#93C5FD',
                                                            bgcolor: 'rgba(37, 99, 235, 0.14)',
                                                            '&:hover': { bgcolor: 'rgba(37, 99, 235, 0.3)' }
                                                        }}
                                                    >
                                                        <ArrowForwardIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            </Box>
                                        ))}
                                    </Stack>
                                )}
                            </Box>

                            <Box className="workspaceQuoteCard">
                                <Typography variant="subtitle1" sx={{ color: '#FFFFFF', fontWeight: 700, mb: 0.5, fontStyle: 'italic' }}>
                                    “Great things happen together.”
                                </Typography>
                                <Typography variant="caption" sx={{ color: '#DDD6FE' }}>
                                    CONFERA · Conferencing made effortless.
                                </Typography>
                            </Box>
                        </Stack>
                    </Grid>
                </Grid>
            </Stack>

            <Snackbar
                open={Boolean(toastMessage)}
                autoHideDuration={3200}
                onClose={() => setToastMessage('')}
                message={toastMessage}
            />
        </WorkspaceShell>
    );
}

export default withAuth(HomeComponent);
