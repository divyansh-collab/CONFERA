import React, { useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
    Avatar,
    Box,
    Button,
    Chip,
    Drawer,
    IconButton,
    InputAdornment,
    Stack,
    TextField,
    Tooltip,
    Typography
} from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import HistoryIcon from '@mui/icons-material/History';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import LogoutIcon from '@mui/icons-material/Logout';
import MenuIcon from '@mui/icons-material/Menu';
import PublicIcon from '@mui/icons-material/Public';
import SearchIcon from '@mui/icons-material/Search';
import VideoCallOutlinedIcon from '@mui/icons-material/VideoCallOutlined';
import { AuthContext } from '../contexts/AuthContext';
import ConferaLogo from './ConferaLogo';
import '../App.css';

const getInitials = (name = '') => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export default function WorkspaceShell({
    children,
    searchValue = '',
    onSearchChange,
    searchPlaceholder = 'Search meetings...',
    onQuickStartMeeting
}) {
    const navigate = useNavigate();
    const location = useLocation();
    const { userData, handleLogout, getAiStatus } = useContext(AuthContext);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [aiReady, setAiReady] = useState(null);

    useEffect(() => {
        if (typeof getAiStatus !== 'function') return;
        let active = true;
        getAiStatus()
            .then((status) => {
                if (active) setAiReady(Boolean(status?.configured));
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, [getAiStatus]);

    const onHome = location.pathname === '/home';
    const onHistory = location.pathname === '/history';

    const navItems = [
        {
            label: 'Home',
            icon: <HomeOutlinedIcon fontSize="small" />,
            active: onHome,
            onClick: () => {
                navigate('/home');
                setMobileOpen(false);
            }
        },
        {
            label: 'Meetings',
            icon: <VideoCallOutlinedIcon fontSize="small" />,
            active: false,
            onClick: () => {
                setMobileOpen(false);
                if (onQuickStartMeeting) {
                    onQuickStartMeeting();
                } else {
                    navigate('/home');
                }
            }
        },
        {
            label: 'AI Notes & History',
            icon: <HistoryIcon fontSize="small" />,
            active: onHistory,
            onClick: () => {
                navigate('/history');
                setMobileOpen(false);
            }
        },
        {
            label: 'Overview',
            icon: <PublicIcon fontSize="small" />,
            active: false,
            onClick: () => {
                navigate('/');
                setMobileOpen(false);
            }
        }
    ];

    const sidebarContent = (
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Box
                role="button"
                tabIndex={0}
                onClick={() => {
                    navigate('/home');
                    setMobileOpen(false);
                }}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') navigate('/home');
                }}
                sx={{ cursor: 'pointer', px: 1, mb: 4, display: 'inline-flex', alignItems: 'center' }}
            >
                <ConferaLogo variant="light" size="medium" />
            </Box>

            <Stack spacing={0.75} sx={{ flex: 1 }}>
                {navItems.map((item) => (
                    <Button
                        key={item.label}
                        onClick={item.onClick}
                        startIcon={item.icon}
                        fullWidth
                        sx={{
                            justifyContent: 'flex-start',
                            px: 1.75,
                            py: 1.2,
                            borderRadius: 2.5,
                            fontSize: '0.9rem',
                            fontWeight: item.active ? 700 : 500,
                            color: item.active ? '#FFFFFF' : '#94A3B8',
                            background: item.active
                                ? 'linear-gradient(135deg, rgba(37,99,235,0.28) 0%, rgba(99,102,241,0.22) 100%)'
                                : 'transparent',
                            border: item.active
                                ? '1px solid rgba(96, 165, 250, 0.34)'
                                : '1px solid transparent',
                            '&:hover': {
                                color: '#FFFFFF',
                                bgcolor: item.active ? 'rgba(37,99,235,0.34)' : 'rgba(148,163,255,0.08)'
                            }
                        }}
                    >
                        {item.label}
                    </Button>
                ))}
            </Stack>

            <Box
                sx={{
                    p: 2,
                    borderRadius: 3,
                    mb: 2,
                    background: 'linear-gradient(145deg, rgba(30,41,105,0.75) 0%, rgba(88,28,135,0.5) 100%)',
                    border: '1px solid rgba(167,139,250,0.26)',
                    textAlign: 'center'
                }}
            >
                <Box
                    sx={{
                        width: 38,
                        height: 38,
                        borderRadius: '50%',
                        mx: 'auto',
                        mb: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'linear-gradient(135deg, #3B82F6 0%, #8B5CF6 100%)',
                        boxShadow: '0 6px 18px rgba(124, 58, 237, 0.4)'
                    }}
                >
                    <AutoAwesomeIcon sx={{ color: '#FFFFFF', fontSize: 20 }} />
                </Box>
                <Typography variant="subtitle2" sx={{ color: '#FFFFFF', fontWeight: 700, mb: 0.35 }}>
                    CONFERA AI Suite
                </Typography>
                <Typography variant="caption" sx={{ color: '#CBD5E1', display: 'block', mb: 1.25, lineHeight: 1.4 }}>
                    Gemini meeting briefs, live Copilot & MediaPipe blur
                </Typography>
                <Chip
                    size="small"
                    label={aiReady === true ? 'Gemini Ready' : aiReady === false ? 'Key Not Set' : 'AI Enabled'}
                    sx={{
                        fontSize: '0.7rem',
                        height: 22,
                        bgcolor: aiReady === false ? 'rgba(245,158,11,0.2)' : 'rgba(59,130,246,0.26)',
                        color: aiReady === false ? '#FCD34D' : '#BFDBFE',
                        border: '1px solid rgba(147,197,253,0.25)'
                    }}
                />
            </Box>

            <Button
                fullWidth
                startIcon={<LogoutIcon fontSize="small" />}
                onClick={handleLogout}
                sx={{
                    justifyContent: 'flex-start',
                    px: 1.75,
                    color: '#94A3B8',
                    '&:hover': {
                        color: '#FCA5A5',
                        bgcolor: 'rgba(239, 68, 68, 0.1)'
                    }
                }}
            >
                Logout
            </Button>
        </Box>
    );

    return (
        <Box className="workspaceShell">
            <Box component="aside" className="workspaceSidebar">
                {sidebarContent}
            </Box>

            <Drawer
                open={mobileOpen}
                onClose={() => setMobileOpen(false)}
                PaperProps={{
                    sx: {
                        width: 264,
                        p: 2.5,
                        bgcolor: '#080E22',
                        borderRight: '1px solid rgba(148,163,255,0.16)'
                    }
                }}
            >
                {sidebarContent}
            </Drawer>

            <Box className="workspaceMain">
                <Box component="header" className="workspaceTopBar">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flex: 1, minWidth: 0 }}>
                        <IconButton
                            aria-label="Open navigation menu"
                            onClick={() => setMobileOpen(true)}
                            sx={{ display: { xs: 'inline-flex', md: 'none' }, color: '#E2E8F0' }}
                        >
                            <MenuIcon />
                        </IconButton>

                        {onSearchChange && (
                            <TextField
                                size="small"
                                id="workspace-search"
                                value={searchValue}
                                onChange={(e) => onSearchChange(e.target.value)}
                                placeholder={searchPlaceholder}
                                sx={{
                                    maxWidth: 360,
                                    width: '100%',
                                    '& .MuiOutlinedInput-root': {
                                        borderRadius: 999,
                                        bgcolor: 'rgba(15,23,52,0.72)'
                                    }
                                }}
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <SearchIcon fontSize="small" sx={{ color: '#64748B' }} />
                                        </InputAdornment>
                                    )
                                }}
                            />
                        )}
                    </Box>

                    <Stack direction="row" spacing={1.25} alignItems="center">
                        <Tooltip title={aiReady ? 'Gemini AI Copilot active' : 'Open AI Notes Archive'}>
                            <IconButton
                                aria-label="AI Notes archive"
                                onClick={() => navigate('/history')}
                                sx={{
                                    width: 38,
                                    height: 38,
                                    bgcolor: 'rgba(15,23,52,0.75)',
                                    border: '1px solid rgba(148,163,255,0.16)',
                                    color: aiReady ? '#60A5FA' : '#94A3B8',
                                    '&:hover': { bgcolor: 'rgba(37,99,235,0.2)' }
                                }}
                            >
                                <AutoAwesomeIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>

                        {userData && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.1 }}>
                                <Avatar
                                    sx={{
                                        width: 36,
                                        height: 36,
                                        fontSize: '0.82rem',
                                        fontWeight: 700,
                                        background: 'linear-gradient(135deg, #2563EB 0%, #7C3AED 100%)',
                                        boxShadow: '0 4px 14px rgba(59,130,246,0.35)'
                                    }}
                                >
                                    {getInitials(userData.name)}
                                </Avatar>
                                <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
                                    <Typography variant="caption" sx={{ color: '#F8FAFC', fontWeight: 700, display: 'block', lineHeight: 1.2 }}>
                                        {userData.name}
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: '0.7rem', display: 'block', lineHeight: 1.15 }}>
                                        @{userData.username}
                                    </Typography>
                                </Box>
                            </Box>
                        )}
                    </Stack>
                </Box>

                <Box sx={{ flex: 1, p: { xs: 2, sm: 3, md: 4 }, maxWidth: 1280, width: '100%', mx: 'auto' }}>
                    {children}
                </Box>
            </Box>
        </Box>
    );
}
