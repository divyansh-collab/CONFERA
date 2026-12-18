import React from 'react';
import { Box, Typography } from '@mui/material';

export default function ConferaLogo({ variant = 'dark', size = 'medium', showTagline = false }) {
    const isLightText = variant === 'light';
    const iconSize = size === 'small' ? 28 : size === 'large' ? 40 : 34;
    const fontSize = size === 'small' ? '1.05rem' : size === 'large' ? '1.5rem' : '1.25rem';

    return (
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25, userSelect: 'none' }}>
            <svg
                width={iconSize}
                height={iconSize}
                viewBox="0 0 40 40"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
            >
                <rect width="40" height="40" rx="10" fill="#0369A1" />
                <rect x="7" y="11" width="18" height="18" rx="4" stroke="#FFFFFF" strokeWidth="2.5" />
                <path
                    d="M25 16.5L33 12.2V27.8L25 23.5V16.5Z"
                    fill="#38BDF8"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                    strokeLinejoin="round"
                />
            </svg>
            <Box>
                <Typography
                    component="span"
                    sx={{
                        display: 'block',
                        fontWeight: 800,
                        fontSize,
                        letterSpacing: '0.08em',
                        lineHeight: 1.1,
                        color: isLightText ? '#FFFFFF' : '#0F172A'
                    }}
                >
                    CONFERA
                </Typography>
                {showTagline && (
                    <Typography
                        component="span"
                        sx={{
                            display: 'block',
                            fontSize: '0.72rem',
                            fontWeight: 500,
                            color: isLightText ? '#94A3B8' : '#475569',
                            letterSpacing: '0.01em'
                        }}
                    >
                        Conferencing made effortless.
                    </Typography>
                )}
            </Box>
        </Box>
    );
}
