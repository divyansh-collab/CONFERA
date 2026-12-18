import * as React from 'react';
import { Navigate, useLocation, Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Paper from '@mui/material/Paper';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { AuthContext } from '../contexts/AuthContext';
import ConferaLogo from '../components/ConferaLogo';
import '../App.css';

const TRUST_POINTS = [
    'Server-verified JWT sessions with instant sign-out revocation',
    'Host-controlled room passcodes, guest gating, and room locks',
    'Peer-to-peer WebRTC video, audio, screen share, and room chat'
];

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
        <Grid container component="main" sx={{ minHeight: '100vh', bgcolor: '#F8FAFC' }}>
            <Grid
                item
                xs={false}
                md={6}
                className="authBrandingPanel"
                sx={{
                    display: { xs: 'none', md: 'flex' },
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    p: 6
                }}
            >
                <ConferaLogo variant="light" size="large" />

                <Box sx={{ maxWidth: 460 }}>
                    <Typography variant="h3" sx={{ color: '#FFFFFF', mb: 2, lineHeight: 1.18 }}>
                        Conferencing made effortless.
                    </Typography>
                    <Typography variant="body1" sx={{ color: '#CBD5E1', mb: 4, lineHeight: 1.7 }}>
                        Sign in to your corporate CONFERA workspace to schedule or host protected meetings and review session history.
                    </Typography>

                    <Stack spacing={2}>
                        {TRUST_POINTS.map((point) => (
                            <Box key={point} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25 }}>
                                <CheckCircleOutlineIcon sx={{ color: '#38BDF8', mt: '2px', fontSize: 20 }} />
                                <Typography variant="body2" sx={{ color: '#E2E8F0', lineHeight: 1.55 }}>
                                    {point}
                                </Typography>
                            </Box>
                        ))}
                    </Stack>
                </Box>

                <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                    CONFERA Corporate Video Conferencing
                </Typography>
            </Grid>

            <Grid
                item
                xs={12}
                md={6}
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    p: { xs: 2.5, sm: 5 }
                }}
            >
                <Paper
                    variant="outlined"
                    sx={{
                        width: '100%',
                        maxWidth: 440,
                        p: { xs: 3, sm: 4.5 },
                        borderRadius: 3,
                        boxShadow: '0 10px 30px rgba(15, 23, 42, 0.05)'
                    }}
                >
                    <Box sx={{ display: { xs: 'block', md: 'none' }, mb: 3 }}>
                        <ConferaLogo showTagline />
                    </Box>

                    <Typography component="h1" variant="h5" sx={{ color: '#0F172A', mb: 0.75 }}>
                        {formState === 0 ? 'Sign In' : 'Create Account'}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                        {formState === 0
                            ? 'Access your CONFERA workspace and host controls.'
                            : 'Register your team profile to host secure rooms.'}
                    </Typography>

                    <Box
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 1fr',
                            gap: 1,
                            p: 0.5,
                            bgcolor: '#F1F5F9',
                            borderRadius: 2,
                            mb: 2.5
                        }}
                    >
                        <Button
                            type="button"
                            variant={formState === 0 ? 'contained' : 'text'}
                            color={formState === 0 ? 'primary' : 'inherit'}
                            onClick={() => switchMode(0)}
                            sx={{ minHeight: 38 }}
                        >
                            Sign In
                        </Button>
                        <Button
                            type="button"
                            variant={formState === 1 ? 'contained' : 'text'}
                            color={formState === 1 ? 'primary' : 'inherit'}
                            onClick={() => switchMode(1)}
                            sx={{ minHeight: 38 }}
                        >
                            Sign Up
                        </Button>
                    </Box>

                    <Box component="form" noValidate onSubmit={handleAuth}>
                        {formState === 1 && (
                            <TextField
                                margin="normal"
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
                            />
                        )}

                        <TextField
                            margin="normal"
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
                        />

                        <TextField
                            margin="normal"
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
                                endAdornment: (
                                    <InputAdornment position="end">
                                        <IconButton
                                            type="button"
                                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                                            aria-pressed={showPassword}
                                            onClick={() => setShowPassword((prev) => !prev)}
                                            edge="end"
                                        >
                                            {showPassword ? <VisibilityOff /> : <Visibility />}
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
                            color="secondary"
                            disabled={submitting}
                            sx={{ mt: 3, mb: 2, minHeight: 46, fontSize: '0.98rem' }}
                        >
                            {submitting ? (
                                <CircularProgress size={22} color="inherit" />
                            ) : formState === 0 ? (
                                'Sign In to Workspace'
                            ) : (
                                'Create Account'
                            )}
                        </Button>

                        <Box sx={{ textAlign: 'center' }}>
                            <Button component={RouterLink} to="/" size="small" color="primary">
                                Back to CONFERA Home
                            </Button>
                        </Box>
                    </Box>
                </Paper>
            </Grid>

            <Snackbar
                open={open}
                autoHideDuration={4000}
                onClose={() => setOpen(false)}
                message={message}
            />
        </Grid>
    );
}
