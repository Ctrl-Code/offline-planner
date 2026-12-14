/** Cerulean Flow tokens (design-system/cerulean_flow_design_system.md). Colour values per theme live in src/index.css. */
const color = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const type = (size, lineHeight, letterSpacing, fontWeight) => [size, { lineHeight, letterSpacing, fontWeight }];

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  future: { hoverOnlyWhenSupported: true }, // a tap must not leave the hover style behind
  theme: {
    extend: {
      screens: { touch: { raw: '(pointer: coarse)' } }, // finger-sized targets on any screen width
      colors: Object.fromEntries(
        [
          'primary', 'on-primary', 'surface', 'card', 'card-head', 'surface-container', 'on-surface', 'on-surface-variant',
          'outline', 'outline-variant', 'secondary-container', 'on-secondary-container', 'error', 'error-container',
          'on-error-container', 'warning-container', 'on-warning-container', 'inverse-surface', 'inverse-on-surface',
        ].map((name) => [name, color(name)]),
      ),
      borderRadius: { sm: '6px', DEFAULT: '10px', md: '12px', lg: '16px' },
      boxShadow: { ambient: '0 4px 20px -2px rgb(0 80 125 / 0.08), 0 1px 4px -1px rgb(0 80 125 / 0.04)' },
      fontFamily: {
        sans: ['Cabin', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        headline: ['"Bricolage Grotesque"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"DM Mono"', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        'headline-lg': type('32px', '38px', '-0.025em', '600'),
        'title-lg': type('20px', '28px', '0', '600'),
        'body-lg': type('16px', '24px', '0', '400'),
        'body-md': type('14px', '21px', '0.1px', '400'),
        'body-sm': type('12px', '18px', '0.15px', '400'),
        'label-lg': type('14px', '20px', '0.1px', '600'),
        'label-md': type('12px', '16px', '0.25px', '600'),
        'mono-sm': type('12px', '16px', '0', '400'),
      },
      transitionDuration: { DEFAULT: '120ms' },
      transitionTimingFunction: { DEFAULT: 'ease-out' },
    },
  },
  plugins: [],
};
