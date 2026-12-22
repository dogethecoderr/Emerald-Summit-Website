/** @type {import('tailwindcss').Config} */
module.exports = {
  // hover: styles only apply where a real pointer can hover, so a tap on a
  // phone doesn't leave a button stuck in its hover state.
  future: { hoverOnlyWhenSupported: true },
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Instrument Sans"', 'system-ui', 'sans-serif'],
        display: ['"Satoshi"', 'system-ui', 'sans-serif'],
        // Landing-page display + label faces (scoped, not global headings)
        hero: ['"Satoshi"', 'system-ui', 'sans-serif'],
        // Hero title only — Audiowide (single weight: 400)
        title: ['"Audiowide"', 'system-ui', 'sans-serif'],
        // Handwritten notes only (the arrow to the Summit Schedule)
        hand: ['"Covered By Your Grace"', '"Bradley Hand"', '"Segoe Print"', 'cursive'],
        mono: ['"Spline Sans Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        // Brand
        emerald: {
          DEFAULT: '#0C7A55',
          deep: '#0A5F43',
          bright: '#22C55E',
          mint: '#0A5F43',
          glow: '#0C7A55',
        },
        // Dark navy accent — footer/section bg stays DEFAULT (very dark);
        // `navy-bright` is a more visibly-blue shade for headline text on
        // white backgrounds, where the DEFAULT reads too close to black.
        // Both come from index.css so the dark theme can turn navy black.
        navy: {
          DEFAULT: 'rgb(var(--navy) / <alpha-value>)',
          bright: 'rgb(var(--navy-bright) / <alpha-value>)',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        xl: 'var(--radius)',
        '2xl': 'var(--radius)',
        '3xl': 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(14px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'drift': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-12px)' },
        },
        // Light catching a cut stone: the highlight rests off the letters for
        // most of the cycle, then sweeps across once, left to right.
        // Slow drift of the dashboard hero's emerald gradient.
        // Moved with transform (not background-position) so it never repaints.
        'gradient-pan': {
          '0%, 100%': { transform: 'translateX(0)' },
          '50%': { transform: 'translateX(-66.667%)' },
        },
        'glint': {
          '0%, 80%': { backgroundPosition: '100%' },
          '100%': { backgroundPosition: '0%' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        'fade-up': 'fade-up 0.5s cubic-bezier(0.16, 1, 0.3, 1) both',
        'fade-in': 'fade-in 0.4s ease both',
        drift: 'drift 7s ease-in-out infinite',
        glint: 'glint 4.5s linear infinite',
        'gradient-pan': 'gradient-pan 12s ease-in-out infinite',
      },
      // Named so `ease-brand-out` doesn't collide with tailwindcss-animate's
      // own arbitrary-value `ease-[...]` utility (the ambiguous-class build warning).
      transitionTimingFunction: {
        'brand-out': 'var(--ease-out)',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
