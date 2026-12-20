import { createTheme } from '@mui/material/styles';

const fontFamily = "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

const conferaTheme = createTheme({
    palette: {
        mode: 'dark',
        primary: {
            main: '#2563EB',
            light: '#60A5FA',
            dark: '#1D4ED8',
            contrastText: '#FFFFFF'
        },
        secondary: {
            main: '#3B82F6',
            light: '#818CF8',
            dark: '#2563EB',
            contrastText: '#FFFFFF'
        },
        info: {
            main: '#38BDF8'
        },
        background: {
            default: '#050918',
            paper: '#0E1633'
        },
        text: {
            primary: '#F8FAFC',
            secondary: '#94A3B8'
        },
        error: {
            main: '#EF4444'
        },
        warning: {
            main: '#F59E0B'
        },
        success: {
            main: '#10B981'
        },
        divider: 'rgba(148, 163, 255, 0.14)'
    },
    typography: {
        fontFamily,
        h1: { fontWeight: 800, letterSpacing: '-0.03em' },
        h2: { fontWeight: 800, letterSpacing: '-0.028em' },
        h3: { fontWeight: 700, letterSpacing: '-0.022em' },
        h4: { fontWeight: 700, letterSpacing: '-0.018em' },
        h5: { fontWeight: 700, letterSpacing: '-0.012em' },
        h6: { fontWeight: 600 },
        button: {
            textTransform: 'none',
            fontWeight: 600
        }
    },
    shape: {
        borderRadius: 12
    },
    components: {
        MuiButton: {
            styleOverrides: {
                root: {
                    borderRadius: 10,
                    paddingInline: '18px',
                    minHeight: '42px',
                    boxShadow: 'none',
                    transition: 'transform 0.18s ease, box-shadow 0.2s ease, background-color 0.2s ease, border-color 0.2s ease',
                    '&:hover': {
                        boxShadow: 'none'
                    }
                },
                containedPrimary: {
                    background: 'linear-gradient(135deg, #2563EB 0%, #3B82F6 60%, #4F46E5 100%)',
                    boxShadow: '0 8px 24px rgba(37, 99, 235, 0.34)',
                    '&:hover': {
                        background: 'linear-gradient(135deg, #1D4ED8 0%, #2563EB 60%, #4338CA 100%)',
                        boxShadow: '0 10px 28px rgba(59, 130, 246, 0.48)',
                        transform: 'translateY(-1px)'
                    }
                },
                containedSecondary: {
                    background: 'linear-gradient(135deg, #2563EB 0%, #4F46E5 60%, #7C3AED 100%)',
                    boxShadow: '0 8px 22px rgba(79, 70, 229, 0.32)',
                    '&:hover': {
                        background: 'linear-gradient(135deg, #1D4ED8 0%, #4338CA 60%, #6D28D9 100%)',
                        boxShadow: '0 10px 26px rgba(109, 40, 217, 0.45)',
                        transform: 'translateY(-1px)'
                    }
                },
                outlined: {
                    borderColor: 'rgba(148, 163, 255, 0.24)',
                    '&:hover': {
                        borderColor: 'rgba(96, 165, 250, 0.55)',
                        backgroundColor: 'rgba(59, 130, 246, 0.08)'
                    }
                }
            }
        },
        MuiPaper: {
            styleOverrides: {
                root: {
                    backgroundImage: 'none'
                },
                outlined: {
                    borderColor: 'rgba(148, 163, 255, 0.16)',
                    backgroundColor: 'rgba(14, 22, 51, 0.8)'
                }
            }
        },
        MuiDialog: {
            styleOverrides: {
                paper: {
                    backgroundColor: '#0E1633',
                    border: '1px solid rgba(148, 163, 255, 0.2)',
                    boxShadow: '0 24px 64px rgba(2, 6, 23, 0.78)',
                    borderRadius: 18
                }
            }
        },
        MuiTextField: {
            defaultProps: {
                variant: 'outlined'
            }
        },
        MuiOutlinedInput: {
            styleOverrides: {
                root: {
                    borderRadius: 10,
                    backgroundColor: 'rgba(7, 12, 31, 0.65)',
                    '& .MuiOutlinedInput-notchedOutline': {
                        borderColor: 'rgba(148, 163, 255, 0.18)'
                    },
                    '&:hover .MuiOutlinedInput-notchedOutline': {
                        borderColor: 'rgba(96, 165, 250, 0.42)'
                    },
                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                        borderColor: '#3B82F6'
                    }
                }
            }
        },
        MuiChip: {
            styleOverrides: {
                root: {
                    fontWeight: 600
                }
            }
        }
    }
});

/**
 * Dedicated high-contrast light theme strictly for the white Sign In / Sign Up panel
 * so inputs, focus states, tabs, and validation text match the split-card mockup cleanly.
 */
export const conferaLightPanelTheme = createTheme({
    palette: {
        mode: 'light',
        primary: {
            main: '#2563EB',
            light: '#3B82F6',
            dark: '#1D4ED8',
            contrastText: '#FFFFFF'
        },
        secondary: {
            main: '#4F46E5',
            contrastText: '#FFFFFF'
        },
        background: {
            default: '#FFFFFF',
            paper: '#FFFFFF'
        },
        text: {
            primary: '#0F172A',
            secondary: '#64748B'
        },
        error: {
            main: '#DC2626'
        },
        divider: '#E2E8F0'
    },
    typography: {
        fontFamily,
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
                    borderRadius: 10,
                    minHeight: '44px',
                    boxShadow: 'none'
                },
                containedPrimary: {
                    background: 'linear-gradient(135deg, #2563EB 0%, #3B82F6 100%)',
                    boxShadow: '0 8px 22px rgba(37, 99, 235, 0.28)',
                    '&:hover': {
                        background: 'linear-gradient(135deg, #1D4ED8 0%, #2563EB 100%)',
                        boxShadow: '0 10px 26px rgba(37, 99, 235, 0.38)'
                    }
                }
            }
        },
        MuiOutlinedInput: {
            styleOverrides: {
                root: {
                    borderRadius: 10,
                    backgroundColor: '#F8FAFC',
                    '& .MuiOutlinedInput-notchedOutline': {
                        borderColor: '#CBD5E1'
                    },
                    '&:hover .MuiOutlinedInput-notchedOutline': {
                        borderColor: '#60A5FA'
                    },
                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                        borderColor: '#2563EB'
                    }
                }
            }
        }
    }
});

export default conferaTheme;
