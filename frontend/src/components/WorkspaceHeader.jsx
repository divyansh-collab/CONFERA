import React, { useContext } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Avatar, Box, Button, Container, Stack, Typography } from '@mui/material';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import HistoryIcon from '@mui/icons-material/History';
import LogoutIcon from '@mui/icons-material/Logout';
import { AuthContext } from '../contexts/AuthContext';
import ConferaLogo from './ConferaLogo';

const getInitials = (name = '') => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export default function WorkspaceHeader() {
    const navigate = useNavigate();
    const location = useLocation();
    const { userData, handleLogout } = useContext(AuthContext);

    const onHome = location.pathname === '/home';
    const onHistory = location.pathname === '/history';

    return (
        <Box component="header" className="workspaceHeader">
            <Container maxWidth="lg">
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        py: 1.5,
                        gap: 2,
                        flexWrap: 'wrap'
                    }}
                >
                    <Box
                        onClick={() => navigate('/home')}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') navigate('/home');
                        }}
                        sx={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                    >
                        <ConferaLogo size="small" />
                    </Box>

                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Button
                            size="small"
                            startIcon={<DashboardOutlinedIcon />}
                            variant={onHome ? 'contained' : 'text'}
                            color={onHome ? 'primary' : 'inherit'}
                            onClick={() => navigate('/home')}
                        >
                            Workspace
                        </Button>
                        <Button
                            size="small"
                            startIcon={<HistoryIcon />}
                            variant={onHistory ? 'contained' : 'text'}
                            color={onHistory ? 'primary' : 'inherit'}
                            onClick={() => navigate('/history')}
                        >
                            History
                        </Button>

                        {userData && (
                            <Box
                                sx={{
                                    display: { xs: 'none', sm: 'flex' },
                                    alignItems: 'center',
                                    gap: 1,
                                    px: 1.5,
                                    py: 0.5,
                                    bgcolor: '#F1F5F9',
                                    borderRadius: 2
                                }}
                            >
                                <Avatar
                                    sx={{
                                        width: 28,
                                        height: 28,
                                        fontSize: '0.75rem',
                                        bgcolor: '#0369A1',
                                        fontWeight: 700
                                    }}
                                >
                                    {getInitials(userData.name)}
                                </Avatar>
                                <Box>
                                    <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', lineHeight: 1.2 }}>
                                        {userData.name}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', display: 'block', lineHeight: 1.1 }}>
                                        @{userData.username}
                                    </Typography>
                                </Box>
                            </Box>
                        )}

                        <Button
                            size="small"
                            variant="outlined"
                            color="error"
                            startIcon={<LogoutIcon />}
                            onClick={handleLogout}
                        >
                            Sign Out
                        </Button>
                    </Stack>
                </Box>
            </Container>
        </Box>
    );
}
