import React from 'react';
import { Box, Typography } from '@mui/material';

export default function ConferaLogo({ variant = 'light', size = 'medium', showTagline = false }) {
    const isLightText = variant === 'light';
    const iconSize = size === 'small' ? 30 : size === 'large' ? 42 : 36;
    const fontSize = size === 'small' ? '1.05rem' : size === 'large' ? '1.5rem' : '1.22rem';
    const gradId = `confera-logo-grad-${size}`;

    return (
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25, userSelect: 'none' }}>
            <svg
                width={iconSize}
                height={iconSize}
                viewBox="0 0 40 40"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                style={{ filter: 'drop-shadow(0 6px 14px rgba(59, 130, 246, 0.42))', flexShrink: 0 }}
            >
                <defs>
                    <linearGradient id={gradId} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#3B82F6" />
                        <stop offset="55%" stopColor="#2563EB" />
                        <stop offset="100%" stopColor="#6D28D9" />
                    </linearGradient>
                </defs>
                <rect width="40" height="40" rx="11" fill={`url(#${gradId})`} />
                <rect x="7.5" y="11.5" width="17" height="17" rx="4.5" stroke="#FFFFFF" strokeWidth="2.4" />
                <path
                    d="M25.5 16.5L32.8 12.6V27.4L25.5 23.5V16.5Z"
                    fill="#E0F2FE"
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
                        letterSpacing: '0.07em',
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
                            color: isLightText ? '#94A3B8' : '#64748B',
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
