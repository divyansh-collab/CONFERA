import React, { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Alert,
    Box,
    Button,
    Card,
    CardActions,
    CardContent,
    CircularProgress,
    Container,
    Grid,
    InputAdornment,
    Snackbar,
    TextField,
    Typography
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import SearchIcon from '@mui/icons-material/Search';
import VideoCallIcon from '@mui/icons-material/VideoCall';
import { AuthContext } from '../contexts/AuthContext';
import withAuth from '../utils/withAuth';
import WorkspaceHeader from '../components/WorkspaceHeader';
import '../App.css';

function History() {
    const { getHistoryOfUser } = useContext(AuthContext);
    const [meetings, setMeetings] = useState([]);
    const [filter, setFilter] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [copiedCode, setCopiedCode] = useState('');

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
                            ACTIVITY LOG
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
                                    <CardActions sx={{ px: 2, pb: 2, justifyContent: 'space-between' }}>
                                        <Button
                                            size="small"
                                            startIcon={<ContentCopyIcon fontSize="small" />}
                                            onClick={() => handleCopy(e.meetingCode)}
                                        >
                                            Copy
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
                                    </CardActions>
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
                )}
            </Container>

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
