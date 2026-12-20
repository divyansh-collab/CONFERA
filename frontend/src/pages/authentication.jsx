import * as React from 'react';
import { Navigate, useLocation, Link as RouterLink } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Snackbar from '@mui/material/Snackbar';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { AuthContext } from '../contexts/AuthContext';
import ConferaLogo from '../components/ConferaLogo';
import { conferaLightPanelTheme } from '../theme';
import authGlobeImg from '../assets/auth-globe.jpg';
import '../App.css';

export default function Authentication() {
    const [username, setUsername] = React.useState('');
    const [password, setPassword] = React.useState('');
    const [name, setName] = React.useState('');
    const [error, setError] = React.useState('');
    const [message, setMessage] = React.useState('');
    const [formState, setFormState] = React.useState(0); // 0 = Sign In, 1 = Create Account
    const [showPassword, setShowPassword] = React.useState(false);
    const [submitting, setSubmitting] = React.useState(false);
    const [open, setOpen] = React.useState(false);

    const { userData, authLoading, handleRegister, handleLogin } = React.useContext(AuthContext);
    const location = useLocation();
    const redirectTo = location.state?.from?.pathname || '/home';

    if (!authLoading && userData) {
        return <Navigate to={redirectTo} replace />;
    }

    const switchMode = (nextState) => {
        setFormState(nextState);
        setError('');
        setPassword('');
    };

    const validateFields = () => {
        const trimmedUser = username.trim();
        if (formState === 1) {
            const trimmedName = name.trim();
            if (trimmedName.length < 2) {
                return 'Full name must be at least 2 characters.';
            }
            if (!/^[a-zA-Z0-9_.-]{3,40}$/.test(trimmedUser)) {
                return 'Username must be 3-40 characters using letters, numbers, ., _, or -.';
            }
            if (password.length < 6) {
                return 'Password must be at least 6 characters.';
            }
        } else if (!trimmedUser || !password) {
            return 'Please enter both username and password.';
        }
        return '';
    };

    const handleAuth = async (event) => {
        event.preventDefault();
        if (submitting) return;

        const validationError = validateFields();
        if (validationError) {
            setError(validationError);
            return;
        }

        setSubmitting(true);
        setError('');

        try {
            if (formState === 0) {
                await handleLogin(username.trim(), password, redirectTo);
            } else {
                const result = await handleRegister(name.trim(), username.trim(), password);
                setName('');
                setUsername('');
                setPassword('');
                setMessage(result || 'Account created. You can now sign in.');
                setOpen(true);
                setFormState(0);
            }
        } catch (err) {
            const serverMessage = err?.response?.data?.message;
            setError(
                serverMessage ||
                    'Cannot reach the authentication server. Verify the backend is running.'
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Box component="main" className="authOuterStage">
            <Box className="authSplitCard">
                {/* Left cosmic visual panel matching mockup */}
                <Box
                    className="authBrandingPanel"
                    sx={{ backgroundImage: `url(${authGlobeImg})` }}
                >
                    <Box>
                        <ConferaLogo variant="light" size="medium" />
                        <Box sx={{ mt: 4, maxWidth: 320 }}>
                            <Typography variant="h4" sx={{ color: '#FFFFFF', fontWeight: 800, mb: 1.25 }}>
                                {formState === 0 ? 'Welcome back!' : 'Connect anywhere.'}
                            </Typography>
                            <Typography variant="body2" sx={{ color: '#CBD5E1', lineHeight: 1.65 }}>
                                {formState === 0
                                    ? 'Sign in to continue your conferencing journey with AI notes and secure rooms.'
                                    : 'Create your CONFERA account to host protected rooms and access Gemini AI summaries.'}
                            </Typography>
                        </Box>
                    </Box>

                    <Typography variant="caption" sx={{ color: 'rgba(226, 232, 240, 0.78)' }}>
                        CONFERA · Conferencing made effortless.
                    </Typography>
                </Box>

                {/* Right crisp white form panel */}
                <ThemeProvider theme={conferaLightPanelTheme}>
                    <Box className="authWhitePanel">
                        <Box sx={{ display: { xs: 'block', md: 'none' }, mb: 3 }}>
                            <ConferaLogo variant="dark" showTagline />
                        </Box>

                        {/* Underline Sign In / Sign Up tabs matching mockup */}
                        <Box
                            sx={{
                                display: 'grid',
                                gridTemplateColumns: '1fr 1fr',
                                borderBottom: '1px solid #E2E8F0',
                                mb: 3
                            }}
                        >
                            <Button
                                type="button"
                                onClick={() => switchMode(0)}
                                sx={{
                                    borderRadius: 0,
                                    pb: 1.25,
                                    fontWeight: 700,
                                    color: formState === 0 ? '#2563EB' : '#64748B',
                                    borderBottom: formState === 0 ? '2.5px solid #2563EB' : '2.5px solid transparent',
                                    '&:hover': { bgcolor: 'transparent', color: '#1D4ED8' }
                                }}
                            >
                                Sign In
                            </Button>
                            <Button
                                type="button"
                                onClick={() => switchMode(1)}
                                sx={{
                                    borderRadius: 0,
                                    pb: 1.25,
                                    fontWeight: 700,
                                    color: formState === 1 ? '#2563EB' : '#64748B',
                                    borderBottom: formState === 1 ? '2.5px solid #2563EB' : '2.5px solid transparent',
                                    '&:hover': { bgcolor: 'transparent', color: '#1D4ED8' }
                                }}
                            >
                                Sign Up
                            </Button>
                        </Box>

                        <Typography component="h1" variant="h5" sx={{ color: '#0F172A', fontWeight: 800, mb: 0.5 }}>
                            {formState === 0 ? 'Sign In' : 'Create Account'}
                        </Typography>
                        <Typography variant="body2" sx={{ color: '#64748B', mb: 2 }}>
                            {formState === 0
                                ? 'Enter your credentials to open your workspace.'
                                : 'Register your team profile in seconds.'}
                        </Typography>

                        <Box component="form" noValidate onSubmit={handleAuth}>
                            {formState === 1 && (
                                <TextField
                                    margin="dense"
                                    required
                                    fullWidth
                                    id="full-name"
                                    label="Full Name"
                                    name="name"
                                    autoComplete="name"
                                    value={name}
                                    autoFocus
                                    onChange={(e) => {
                                        setName(e.target.value);
                                        if (error) setError('');
                                    }}
                                    InputProps={{
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <PersonOutlineIcon fontSize="small" sx={{ color: '#94A3B8' }} />
                                            </InputAdornment>
                                        )
                                    }}
                                />
                            )}

                            <TextField
                                margin="dense"
                                required
                                fullWidth
                                id="auth-username"
                                label="Username"
                                name="username"
                                autoComplete="username"
                                inputProps={{
                                    autoCapitalize: 'none',
                                    autoCorrect: 'off',
                                    spellCheck: false
                                }}
                                value={username}
                                autoFocus={formState === 0}
                                onChange={(e) => {
                                    setUsername(e.target.value);
                                    if (error) setError('');
                                }}
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <PersonOutlineIcon fontSize="small" sx={{ color: '#94A3B8' }} />
                                        </InputAdornment>
                                    )
                                }}
                            />

                            <TextField
                                margin="dense"
                                required
                                fullWidth
                                id="auth-password"
                                name="password"
                                label="Password"
                                type={showPassword ? 'text' : 'password'}
                                autoComplete={formState === 0 ? 'current-password' : 'new-password'}
                                value={password}
                                helperText={formState === 1 ? 'Minimum 6 characters' : ''}
                                onChange={(e) => {
                                    setPassword(e.target.value);
                                    if (error) setError('');
                                }}
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <LockOutlinedIcon fontSize="small" sx={{ color: '#94A3B8' }} />
                                        </InputAdornment>
                                    ),
                                    endAdornment: (
                                        <InputAdornment position="end">
                                            <IconButton
                                                type="button"
                                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                                aria-pressed={showPassword}
                                                onClick={() => setShowPassword((prev) => !prev)}
                                                edge="end"
                                                size="small"
                                            >
                                                {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                                            </IconButton>
                                        </InputAdornment>
                                    )
                                }}
                            />

                            {error && (
                                <Alert severity="error" role="alert" sx={{ mt: 2 }}>
                                    {error}
                                </Alert>
                            )}

                            <Button
                                type="submit"
                                fullWidth
                                variant="contained"
                                color="primary"
                                disabled={submitting}
                                endIcon={!submitting ? <ArrowForwardIcon fontSize="small" /> : undefined}
                                sx={{ mt: 2.75, mb: 2, minHeight: 46, fontSize: '0.96rem' }}
                            >
                                {submitting ? (
                                    <CircularProgress size={22} color="inherit" />
                                ) : formState === 0 ? (
                                    'Sign In'
                                ) : (
                                    'Create Account'
                                )}
                            </Button>

                            <Divider sx={{ my: 2 }}>
                                <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                                    {formState === 0 ? 'New to CONFERA?' : 'Already registered?'}
                                </Typography>
                            </Divider>

                            <Box sx={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                                <Button
                                    type="button"
                                    size="small"
                                    onClick={() => switchMode(formState === 0 ? 1 : 0)}
                                    sx={{ color: '#2563EB', fontWeight: 700, minHeight: 34 }}
                                >
                                    {formState === 0 ? 'Create an account' : 'Sign in instead'}
                                </Button>
                                <Button
                                    component={RouterLink}
                                    to="/"
                                    size="small"
                                    sx={{ color: '#64748B', minHeight: 32 }}
                                >
                                    Back to CONFERA Home
                                </Button>
                            </Box>
                        </Box>
                    </Box>
                </ThemeProvider>
            </Box>

            <Snackbar
                open={open}
                autoHideDuration={4000}
                onClose={() => setOpen(false)}
                message={message}
            />
        </Box>
    );
}
