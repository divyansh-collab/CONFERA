import React, { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Alert,
    Box,
    Button,
    Card,
    CardActions,
    CardContent,
    Chip,
    CircularProgress,
    Container,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    Grid,
    InputAdornment,
    Snackbar,
    Stack,
    TextField,
    Typography
} from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import SearchIcon from '@mui/icons-material/Search';
import VideoCallIcon from '@mui/icons-material/VideoCall';
import { AuthContext } from '../contexts/AuthContext';
import withAuth from '../utils/withAuth';
import WorkspaceHeader from '../components/WorkspaceHeader';
import '../App.css';

function History() {
    const { getHistoryOfUser, getMeetingNotes, summarizeMeeting } = useContext(AuthContext);
    const [meetings, setMeetings] = useState([]);
    const [filter, setFilter] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [copiedCode, setCopiedCode] = useState('');

    const [notesDialogOpen, setNotesDialogOpen] = useState(false);
    const [notesLoading, setNotesLoading] = useState(false);
    const [notesData, setNotesData] = useState(null);
    const [notesError, setNotesError] = useState('');
    const [generatingSummary, setGeneratingSummary] = useState(false);

    const routeTo = useNavigate();

    useEffect(() => {
        let active = true;
        const fetchHistory = async () => {
            try {
                const history = await getHistoryOfUser();
                if (active) {
                    setMeetings(Array.isArray(history) ? history : []);
                }
            } catch (err) {
                if (active) {
                    setError(err?.response?.data?.message || 'Unable to load meeting history.');
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        };

        fetchHistory();
        return () => {
            active = false;
        };
    }, [getHistoryOfUser]);

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        if (Number.isNaN(date.getTime())) return 'Unknown date';
        const day = date.getDate().toString().padStart(2, '0');
        const month = (date.getMonth() + 1).toString().padStart(2, '0');
        const year = date.getFullYear();
        const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return `${day}/${month}/${year} · ${time}`;
    };

    const handleCopy = async (code) => {
        try {
            await navigator.clipboard.writeText(code);
            setCopiedCode(`Copied "${code}"`);
        } catch (err) {
            setCopiedCode(`Code: ${code}`);
        }
    };

    const handleOpenAiNotes = async (meetingCode) => {
        setNotesDialogOpen(true);
        setNotesLoading(true);
        setNotesError('');
        setNotesData({ meetingCode });
        try {
            const data = await getMeetingNotes(meetingCode);
            setNotesData(data);
        } catch (err) {
            setNotesError(err?.response?.data?.message || 'Unable to load AI notes for this meeting.');
        } finally {
            setNotesLoading(false);
        }
    };

    const handleGenerateNotesFromHistory = async () => {
        if (!notesData?.meetingCode) return;
        setGeneratingSummary(true);
        setNotesError('');
        try {
            const res = await summarizeMeeting(notesData.meetingCode);
            setNotesData((prev) => ({
                ...prev,
                aiSummary: res.aiSummary
            }));
        } catch (err) {
            setNotesError(err?.response?.data?.message || 'Unable to generate AI summary.');
        } finally {
            setGeneratingSummary(false);
        }
    };

    const filteredMeetings = meetings.filter((item) =>
        (item.meetingCode || '').toLowerCase().includes(filter.trim().toLowerCase())
    );

    return (
        <Box className="workspaceShell">
            <WorkspaceHeader />

            <Container maxWidth="lg" sx={{ py: { xs: 4, md: 5 } }}>
                <Box
                    sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: { xs: 'stretch', sm: 'center' },
                        flexDirection: { xs: 'column', sm: 'row' },
                        gap: 2,
                        mb: 3.5
                    }}
                >
                    <div>
                        <Typography variant="overline" sx={{ color: '#0369A1', fontWeight: 700, letterSpacing: '0.08em' }}>
                            ACTIVITY & AI ARCHIVE
                        </Typography>
                        <Typography variant="h4" sx={{ color: '#0F172A' }}>
                            Meeting History
                        </Typography>
                    </div>

                    <search>
                        <TextField
                            size="small"
                            id="history-search"
                            label="Search meeting code"
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            sx={{ minWidth: { xs: '100%', sm: 260 }, bgcolor: '#FFFFFF' }}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon fontSize="small" />
                                    </InputAdornment>
                                )
                            }}
                        />
                    </search>
                </Box>

                {loading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                        <CircularProgress />
                    </Box>
                ) : error ? (
                    <Alert severity="error">{error}</Alert>
                ) : filteredMeetings.length === 0 ? (
                    <Alert severity="info">
                        {meetings.length === 0
                            ? "You haven't joined or hosted any CONFERA meetings yet."
                            : 'No meetings match your search filter.'}
                    </Alert>
                ) : (
                    <Grid container spacing={2.5}>
                        {filteredMeetings.map((e, i) => (
                            <Grid item xs={12} sm={6} md={4} key={e._id || `${e.meetingCode}-${i}`}>
                                <Card
                                    variant="outlined"
                                    sx={{
                                        height: '100%',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        justifyContent: 'space-between',
                                        borderRadius: 3
                                    }}
                                >
                                    <CardContent>
                                        <Typography variant="caption" sx={{ color: '#0369A1', fontWeight: 700 }}>
                                            MEETING CODE
                                        </Typography>
                                        <Typography variant="h6" sx={{ color: '#0F172A', mb: 1, wordBreak: 'break-word' }}>
                                            {e.meetingCode}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            {formatDate(e.date)}
                                        </Typography>
                                    </CardContent>
                                    <CardActions sx={{ px: 2, pb: 2, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                                        <Button
                                            size="small"
                                            startIcon={<ContentCopyIcon fontSize="small" />}
                                            onClick={() => handleCopy(e.meetingCode)}
                                        >
                                            Copy
                                        </Button>
                                        <Stack direction="row" spacing={1}>
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                color="secondary"
                                                startIcon={<AutoAwesomeIcon fontSize="small" />}
                                                onClick={() => handleOpenAiNotes(e.meetingCode)}
                                            >
                                                AI Notes
                                            </Button>
                                            <Button
                                                size="small"
                                                variant="contained"
                                                color="secondary"
                                                startIcon={<VideoCallIcon />}
                                                onClick={() => routeTo(`/${e.meetingCode}`)}
                                            >
                                                Rejoin
                                            </Button>
                                        </Stack>
                                    </CardActions>
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
                )}
            </Container>

            <Dialog open={notesDialogOpen} onClose={() => setNotesDialogOpen(false)} fullWidth maxWidth="sm">
                <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <AutoAwesomeIcon color="secondary" fontSize="small" />
                    <span>AI Notes · {notesData?.meetingCode}</span>
                </DialogTitle>
                <DialogContent dividers>
                    {notesLoading ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
                            <CircularProgress />
                        </Box>
                    ) : (
                        <Stack spacing={2.5}>
                            {notesError && <Alert severity="error">{notesError}</Alert>}

                            {notesData?.aiSummary ? (
                                <>
                                    {notesData.aiSummary.topics?.length > 0 && (
                                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                            {notesData.aiSummary.topics.map((t) => (
                                                <Chip key={t} label={t} size="small" color="secondary" variant="outlined" />
                                            ))}
                                        </Stack>
                                    )}

                                    <Box>
                                        <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                                            Executive Summary
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>
                                            {notesData.aiSummary.overview}
                                        </Typography>
                                    </Box>

                                    {notesData.aiSummary.keyDecisions?.length > 0 && (
                                        <Box>
                                            <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                                                Key Decisions
                                            </Typography>
                                            <Stack spacing={0.75}>
                                                {notesData.aiSummary.keyDecisions.map((d, idx) => (
                                                    <Typography key={idx} variant="body2" color="text.secondary">
                                                        • {d}
                                                    </Typography>
                                                ))}
                                            </Stack>
                                        </Box>
                                    )}

                                    {notesData.aiSummary.actionItems?.length > 0 && (
                                        <Box>
                                            <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                                                Action Items
                                            </Typography>
                                            <Stack spacing={1}>
                                                {notesData.aiSummary.actionItems.map((item, idx) => (
                                                    <Box
                                                        key={idx}
                                                        sx={{
                                                            p: 1.25,
                                                            borderRadius: 2,
                                                            bgcolor: '#F8FAFC',
                                                            border: '1px solid #E2E8F0',
                                                            display: 'flex',
                                                            justifyContent: 'space-between',
                                                            alignItems: 'center',
                                                            gap: 1
                                                        }}
                                                    >
                                                        <div>
                                                            <Typography variant="body2" fontWeight={600}>
                                                                {item.task}
                                                            </Typography>
                                                            <Typography variant="caption" color="text.secondary">
                                                                Owner: {item.owner}
                                                            </Typography>
                                                        </div>
                                                        <Chip
                                                            label={item.priority}
                                                            size="small"
                                                            color={
                                                                item.priority === 'High'
                                                                    ? 'error'
                                                                    : item.priority === 'Low'
                                                                        ? 'default'
                                                                        : 'warning'
                                                            }
                                                        />
                                                    </Box>
                                                ))}
                                            </Stack>
                                        </Box>
                                    )}
                                </>
                            ) : notesData?.transcript?.length > 0 ? (
                                <Alert
                                    severity="info"
                                    action={
                                        <Button
                                            color="secondary"
                                            size="small"
                                            disabled={generatingSummary}
                                            onClick={handleGenerateNotesFromHistory}
                                        >
                                            {generatingSummary ? 'Generating...' : 'Generate AI Brief'}
                                        </Button>
                                    }
                                >
                                    {notesData.transcript.length} transcript/chat messages saved. Generate your Gemini AI summary now.
                                </Alert>
                            ) : (
                                <Alert severity="info">
                                    No speech captions or chat messages were recorded during this meeting yet.
                                </Alert>
                            )}

                            {notesData?.transcript?.length > 0 && (
                                <>
                                    <Divider />
                                    <Box>
                                        <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                                            Captured Transcript & Chat ({notesData.transcript.length})
                                        </Typography>
                                        <Box sx={{ maxHeight: 200, overflowY: 'auto', bgcolor: '#F8FAFC', p: 1.5, borderRadius: 2 }}>
                                            {notesData.transcript.map((line, idx) => (
                                                <Typography key={idx} variant="caption" display="block" sx={{ mb: 0.75 }}>
                                                    <strong>{line.speaker}</strong> ({line.source}): {line.text}
                                                </Typography>
                                            ))}
                                        </Box>
                                    </Box>
                                </>
                            )}
                        </Stack>
                    )}
                </DialogContent>
                <DialogActions sx={{ px: 3, py: 1.75 }}>
                    {notesData?.aiSummary && notesData?.transcript?.length > 0 && (
                        <Button
                            color="secondary"
                            startIcon={<AutoAwesomeIcon />}
                            disabled={generatingSummary}
                            onClick={handleGenerateNotesFromHistory}
                        >
                            {generatingSummary ? 'Refreshing...' : 'Regenerate Brief'}
                        </Button>
                    )}
                    <Button onClick={() => setNotesDialogOpen(false)}>Close</Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={Boolean(copiedCode)}
                autoHideDuration={3000}
                onClose={() => setCopiedCode('')}
                message={copiedCode}
            />
        </Box>
    );
}

export default withAuth(History);
