import React, { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Alert,
    Box,
    Button,
    Chip,
    Container,
    Divider,
    FormControlLabel,
    Grid,
    Paper,
    Snackbar,
    Stack,
    Switch,
    TextField,
    Typography
} from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import HistoryIcon from '@mui/icons-material/History';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import VideoCallIcon from '@mui/icons-material/VideoCall';
import withAuth from '../utils/withAuth';
import { AuthContext } from '../contexts/AuthContext';
import WorkspaceHeader from '../components/WorkspaceHeader';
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

    useEffect(() => {
        let active = true;
        getHistoryOfUser()
            .then((items) => {
                if (active && Array.isArray(items)) {
                    setRecentMeetings(items.slice(0, 4));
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

    const handleCreateMeeting = async (e) => {
        e.preventDefault();
        setBusy(true);
        setErrorMessage('');
        try {
            const room = await createMeetingRoom({
                title: meetingTitle.trim() || 'Executive Sync',
                allowGuests,
                waitingRoom,
                passcode: passcode.trim() || undefined
            });
            navigate(`/${room.meetingCode}`);
        } catch (err) {
            setErrorMessage(err?.response?.data?.message || 'Unable to create a meeting room.');
        } finally {
            setBusy(false);
        }
    };

    const formatShortDate = (dateStr) => {
        const d = new Date(dateStr);
        if (Number.isNaN(d.getTime())) return '';
        return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    };

    return (
        <Box className="workspaceShell">
            <WorkspaceHeader />

            <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 } }}>
                <Box sx={{ mb: 4 }}>
                    <Typography variant="overline" sx={{ color: '#0369A1', fontWeight: 700, letterSpacing: '0.08em' }}>
                        CONFERA WORKSPACE
                    </Typography>
                    <Typography variant="h4" sx={{ mt: 0.5, color: '#0F172A' }}>
                        Welcome back{userData?.name ? `, ${userData.name}` : ''}
                    </Typography>
                    <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5 }}>
                        Conferencing made effortless — host a secured meeting room or join an ongoing session.
                    </Typography>
                </Box>

                {errorMessage && (
                    <Alert severity="error" sx={{ mb: 3 }} onClose={() => setErrorMessage('')}>
                        {errorMessage}
                    </Alert>
                )}

                <Grid container spacing={3}>
                    <Grid item xs={12} md={7}>
                        <Stack spacing={3}>
                            <Paper variant="outlined" sx={{ p: { xs: 3, sm: 3.5 }, borderRadius: 3 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                                    <Box>
                                        <Typography variant="h6" sx={{ color: '#0F172A' }}>
                                            Host a New Meeting
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            Create a dedicated room where you hold host moderation and lock privileges.
                                        </Typography>
                                    </Box>
                                    <Chip
                                        icon={<LockOutlinedIcon sx={{ fontSize: 16 }} />}
                                        label="Host Mode"
                                        size="small"
                                        color="secondary"
                                        variant="outlined"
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

                                        <FormControlLabel
                                            control={
                                                <Switch
                                                    checked={allowGuests}
                                                    color="secondary"
                                                    onChange={(e) => setAllowGuests(e.target.checked)}
                                                />
                                            }
                                            label={
                                                <Typography variant="body2" color="text.secondary">
                                                    Allow external guests to join with code (without CONFERA account)
                                                </Typography>
                                            }
                                        />

                                        <FormControlLabel
                                            control={
                                                <Switch
                                                    checked={waitingRoom}
                                                    color="secondary"
                                                    onChange={(e) => setWaitingRoom(e.target.checked)}
                                                />
                                            }
                                            label={
                                                <Typography variant="body2" color="text.secondary">
                                                    Enable Waiting Room (Host must admit participants before entry)
                                                </Typography>
                                            }
                                        />

                                        <Box>
                                            <Button
                                                type="submit"
                                                variant="contained"
                                                color="secondary"
                                                size="large"
                                                startIcon={<VideoCallIcon />}
                                                disabled={busy}
                                            >
                                                Launch Instant Meeting
                                            </Button>
                                        </Box>
                                    </Stack>
                                </Box>
                            </Paper>

                            <Paper variant="outlined" sx={{ p: { xs: 3, sm: 3.5 }, borderRadius: 3 }}>
                                <Typography variant="h6" sx={{ color: '#0F172A', mb: 0.5 }}>
                                    Join by Meeting Code
                                </Typography>
                                <Typography variant="body2" color="text.secondary" sx={{ mb: 2.25 }}>
                                    Enter an invite code to enter the pre-call studio lobby.
                                </Typography>

                                <Box component="form" onSubmit={handleJoinVideoCall}>
                                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                                        <TextField
                                            id="join-meeting-code"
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
                                            sx={{ minWidth: 140 }}
                                        >
                                            Join Call
                                        </Button>
                                    </Stack>
                                </Box>
                            </Paper>
                        </Stack>
                    </Grid>

                    <Grid item xs={12} md={5}>
                        <Stack spacing={3}>
                            <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                                    <Typography variant="h6" sx={{ color: '#0F172A' }}>
                                        Recent Meetings
                                    </Typography>
                                    <Button
                                        size="small"
                                        startIcon={<HistoryIcon />}
                                        onClick={() => navigate('/history')}
                                    >
                                        View All
                                    </Button>
                                </Box>

                                {recentMeetings.length === 0 ? (
                                    <Box sx={{ py: 3, textAlign: 'center', bgcolor: '#F8FAFC', borderRadius: 2 }}>
                                        <Typography variant="body2" color="text.secondary">
                                            No meetings recorded yet. Start or join a meeting to see quick rejoin links here.
                                        </Typography>
                                    </Box>
                                ) : (
                                    <Stack divider={<Divider />} spacing={1.25}>
                                        {recentMeetings.map((item, idx) => (
                                            <Box
                                                key={item._id || `${item.meetingCode}-${idx}`}
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    pt: idx === 0 ? 0 : 1.25
                                                }}
                                            >
                                                <Box>
                                                    <Typography variant="body2" fontWeight={700} color="#0F172A">
                                                        {item.meetingCode}
                                                    </Typography>
                                                    <Typography variant="caption" color="text.secondary">
                                                        {formatShortDate(item.date)}
                                                    </Typography>
                                                </Box>
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    onClick={() => navigate(`/${item.meetingCode}`)}
                                                >
                                                    Rejoin
                                                </Button>
                                            </Box>
                                        ))}
                                    </Stack>
                                )}
                            </Paper>

                            <Paper
                                variant="outlined"
                                sx={{
                                    p: 3,
                                    borderRadius: 3,
                                    bgcolor: '#0F172A',
                                    color: '#FFFFFF',
                                    borderColor: '#1E293B'
                                }}
                            >
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.25 }}>
                                    <VerifiedUserOutlinedIcon sx={{ color: '#38BDF8' }} />
                                    <Typography variant="subtitle1" fontWeight={700}>
                                        Security & Session Status
                                    </Typography>
                                </Box>
                                <Typography variant="body2" sx={{ color: '#CBD5E1', lineHeight: 1.65 }}>
                                    Your session token is verified on the CONFERA server. Creating a room assigns you host governance to lock rooms, mute participants, or end calls for everyone.
                                </Typography>
                            </Paper>
                        </Stack>
                    </Grid>
                </Grid>
            </Container>

            <Snackbar
                open={Boolean(errorMessage)}
                autoHideDuration={4000}
                onClose={() => setErrorMessage('')}
                message={errorMessage}
            />
        </Box>
    );
}

export default withAuth(HomeComponent);
