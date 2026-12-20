import React, { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    Grid,
    Snackbar,
    Stack,
    Typography
} from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import VideoCallIcon from '@mui/icons-material/VideoCall';
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined';
import { AuthContext } from '../contexts/AuthContext';
import withAuth from '../utils/withAuth';
import WorkspaceShell from '../components/WorkspaceShell';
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
        } catch {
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
        <WorkspaceShell
            searchValue={filter}
            onSearchChange={setFilter}
            searchPlaceholder="Search meeting code..."
        >
            <Box sx={{ mb: 3.5 }}>
                <Typography variant="overline" sx={{ color: '#60A5FA', fontWeight: 700, letterSpacing: '0.12em' }}>
                    ACTIVITY & AI ARCHIVE
                </Typography>
                <Typography variant="h4" sx={{ color: '#FFFFFF', fontWeight: 800, mt: 0.25 }}>
                    Meeting History & AI Notes
                </Typography>
                <Typography variant="body2" sx={{ color: '#94A3B8', mt: 0.5 }}>
                    Rejoin previous rooms or open Gemini executive briefs, key decisions, and action items.
                </Typography>
            </Box>

            {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                    <CircularProgress color="secondary" />
                </Box>
            ) : error ? (
                <Alert severity="error">{error}</Alert>
            ) : filteredMeetings.length === 0 ? (
                <Box className="conferaGlassCard" sx={{ p: 5, textAlign: 'center' }}>
                    <Typography variant="body1" sx={{ color: '#CBD5E1', mb: 1 }}>
                        {meetings.length === 0
                            ? "You haven't joined or hosted any CONFERA meetings yet."
                            : 'No meetings match your search filter.'}
                    </Typography>
                    <Button variant="contained" color="primary" sx={{ mt: 2, borderRadius: 999 }} onClick={() => routeTo('/home')}>
                        Go to Dashboard
                    </Button>
                </Box>
            ) : (
                <Grid container spacing={2.5}>
                    {filteredMeetings.map((e, i) => (
                        <Grid item xs={12} sm={6} md={4} key={e._id || `${e.meetingCode}-${i}`}>
                            <Box
                                className="conferaGlassCard"
                                sx={{
                                    height: '100%',
                                    p: 2.5,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    justifyContent: 'space-between',
                                    gap: 2.5
                                }}
                            >
                                <Box>
                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                                        <Box
                                            sx={{
                                                width: 40,
                                                height: 40,
                                                borderRadius: 2.5,
                                                bgcolor: 'rgba(59, 130, 246, 0.16)',
                                                border: '1px solid rgba(96, 165, 250, 0.28)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                color: '#60A5FA'
                                            }}
                                        >
                                            <VideocamOutlinedIcon fontSize="small" />
                                        </Box>
                                        <Button
                                            size="small"
                                            startIcon={<ContentCopyIcon fontSize="small" />}
                                            onClick={() => handleCopy(e.meetingCode)}
                                            sx={{ color: '#94A3B8', minHeight: 30 }}
                                        >
                                            Copy
                                        </Button>
                                    </Box>
                                    <Typography variant="caption" sx={{ color: '#818CF8', fontWeight: 700, letterSpacing: '0.06em' }}>
                                        MEETING CODE
                                    </Typography>
                                    <Typography variant="h6" sx={{ color: '#FFFFFF', fontWeight: 700, mb: 0.5, wordBreak: 'break-word' }}>
                                        {e.meetingCode}
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: '#94A3B8' }}>
                                        {formatDate(e.date)}
                                    </Typography>
                                </Box>

                                <Stack direction="row" spacing={1.25}>
                                    <Button
                                        size="small"
                                        fullWidth
                                        variant="outlined"
                                        startIcon={<AutoAwesomeIcon fontSize="small" />}
                                        onClick={() => handleOpenAiNotes(e.meetingCode)}
                                        sx={{ color: '#C4B5FD', borderColor: 'rgba(167,139,250,0.34)' }}
                                    >
                                        AI Notes
                                    </Button>
                                    <Button
                                        size="small"
                                        fullWidth
                                        variant="contained"
                                        color="primary"
                                        startIcon={<VideoCallIcon fontSize="small" />}
                                        onClick={() => routeTo(`/${e.meetingCode}`)}
                                    >
                                        Rejoin
                                    </Button>
                                </Stack>
                            </Box>
                        </Grid>
                    ))}
                </Grid>
            )}

            <Dialog open={notesDialogOpen} onClose={() => setNotesDialogOpen(false)} fullWidth maxWidth="sm">
                <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1, color: '#FFFFFF' }}>
                    <AutoAwesomeIcon sx={{ color: '#818CF8' }} fontSize="small" />
                    <span>AI Notes · {notesData?.meetingCode}</span>
                </DialogTitle>
                <DialogContent dividers sx={{ borderColor: 'rgba(148,163,255,0.16)' }}>
                    {notesLoading ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
                            <CircularProgress color="secondary" />
                        </Box>
                    ) : (
                        <Stack spacing={2.5}>
                            {notesError && <Alert severity="error">{notesError}</Alert>}

                            {notesData?.aiSummary ? (
                                <>
                                    {notesData.aiSummary.topics?.length > 0 && (
                                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                            {notesData.aiSummary.topics.map((t) => (
                                                <Chip
                                                    key={t}
                                                    label={t}
                                                    size="small"
                                                    sx={{
                                                        bgcolor: 'rgba(99,102,241,0.2)',
                                                        color: '#C7D2FE',
                                                        border: '1px solid rgba(129,140,248,0.35)'
                                                    }}
                                                />
                                            ))}
                                        </Stack>
                                    )}

                                    <Box>
                                        <Typography variant="subtitle2" fontWeight={700} color="#F8FAFC" gutterBottom>
                                            Executive Summary
                                        </Typography>
                                        <Typography variant="body2" sx={{ color: '#CBD5E1', lineHeight: 1.65 }}>
                                            {notesData.aiSummary.overview}
                                        </Typography>
                                    </Box>

                                    {notesData.aiSummary.keyDecisions?.length > 0 && (
                                        <Box>
                                            <Typography variant="subtitle2" fontWeight={700} color="#F8FAFC" gutterBottom>
                                                Key Decisions
                                            </Typography>
                                            <Stack spacing={0.75}>
                                                {notesData.aiSummary.keyDecisions.map((d, idx) => (
                                                    <Typography key={idx} variant="body2" sx={{ color: '#CBD5E1' }}>
                                                        • {d}
                                                    </Typography>
                                                ))}
                                            </Stack>
                                        </Box>
                                    )}

                                    {notesData.aiSummary.actionItems?.length > 0 && (
                                        <Box>
                                            <Typography variant="subtitle2" fontWeight={700} color="#F8FAFC" gutterBottom>
                                                Action Items
                                            </Typography>
                                            <Stack spacing={1}>
                                                {notesData.aiSummary.actionItems.map((item, idx) => (
                                                    <Box
                                                        key={idx}
                                                        sx={{
                                                            p: 1.5,
                                                            borderRadius: 2.5,
                                                            bgcolor: 'rgba(7, 12, 31, 0.72)',
                                                            border: '1px solid rgba(148, 163, 255, 0.16)',
                                                            display: 'flex',
                                                            justifyContent: 'space-between',
                                                            alignItems: 'center',
                                                            gap: 1
                                                        }}
                                                    >
                                                        <div>
                                                            <Typography variant="body2" fontWeight={600} sx={{ color: '#F8FAFC' }}>
                                                                {item.task}
                                                            </Typography>
                                                            <Typography variant="caption" sx={{ color: '#94A3B8' }}>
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
                                            color="inherit"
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
                                        <Typography variant="subtitle2" fontWeight={700} color="#F8FAFC" gutterBottom>
                                            Captured Transcript & Chat ({notesData.transcript.length})
                                        </Typography>
                                        <Box
                                            sx={{
                                                maxHeight: 200,
                                                overflowY: 'auto',
                                                bgcolor: 'rgba(7, 12, 31, 0.72)',
                                                border: '1px solid rgba(148,163,255,0.14)',
                                                p: 1.5,
                                                borderRadius: 2
                                            }}
                                        >
                                            {notesData.transcript.map((line, idx) => (
                                                <Typography key={idx} variant="caption" display="block" sx={{ mb: 0.75, color: '#CBD5E1' }}>
                                                    <strong style={{ color: '#93C5FD' }}>{line.speaker}</strong> ({line.source}): {line.text}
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
                            variant="contained"
                            color="secondary"
                            startIcon={<AutoAwesomeIcon />}
                            disabled={generatingSummary}
                            onClick={handleGenerateNotesFromHistory}
                        >
                            {generatingSummary ? 'Refreshing...' : 'Regenerate Brief'}
                        </Button>
                    )}
                    <Button onClick={() => setNotesDialogOpen(false)} sx={{ color: '#CBD5E1' }}>
                        Close
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={Boolean(copiedCode)}
                autoHideDuration={3000}
                onClose={() => setCopiedCode('')}
                message={copiedCode}
            />
        </WorkspaceShell>
    );
}

export default withAuth(History);
