import { createTheme } from '@mui/material/styles';

const conferaTheme = createTheme({
    palette: {
        mode: 'light',
        primary: {
            main: '#0F172A',
            light: '#334155',
            dark: '#020617',
            contrastText: '#FFFFFF'
        },
        secondary: {
            main: '#0369A1',
            light: '#0284C7',
            dark: '#075985',
            contrastText: '#FFFFFF'
        },
        background: {
            default: '#F8FAFC',
            paper: '#FFFFFF'
        },
        text: {
            primary: '#0F172A',
            secondary: '#475569'
        },
        error: {
            main: '#DC2626'
        },
        warning: {
            main: '#D97706'
        },
        divider: '#E2E8F0'
    },
    typography: {
        fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        h1: { fontWeight: 800, letterSpacing: '-0.025em' },
        h2: { fontWeight: 700, letterSpacing: '-0.02em' },
        h3: { fontWeight: 700, letterSpacing: '-0.02em' },
        h4: { fontWeight: 700, letterSpacing: '-0.015em' },
        h5: { fontWeight: 700, letterSpacing: '-0.01em' },
        h6: { fontWeight: 600 },
        button: {
            textTransform: 'none',
            fontWeight: 600
        }
    },
    shape: {
        borderRadius: 10
    },
    components: {
        MuiButton: {
            styleOverrides: {
                root: {
                    borderRadius: 8,
                    paddingInline: '18px',
                    minHeight: '42px',
                    boxShadow: 'none',
                    '&:hover': {
                        boxShadow: 'none'
                    }
                }
            }
        },
        MuiPaper: {
            styleOverrides: {
                outlined: {
                    borderColor: '#E2E8F0'
                }
            }
        },
        MuiTextField: {
            defaultProps: {
                variant: 'outlined'
            }
        }
    }
});

export default conferaTheme;
