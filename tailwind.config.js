/** @type {import('tailwindcss').Config} */
export default {
  // Tema único oscuro inspirado en iOS: negro, grises del sistema e interacción en blanco.
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Superficies
        canvas: '#000000', // fondo de la app
        paper: '#1C1C1E', // tarjetas / hojas
        inset: '#2C2C2E', // rellenos dentro de tarjetas
        line: '#38383A', // separadores

        // Texto
        ink: {
          DEFAULT: '#F5F5F7', // principal
          soft: '#D1D1D6',
          muted: '#A1A1A6', // secundario
          faint: '#86868B', // terciario / metadatos
        },

        // Interacción monocroma: botones, enlaces, pestaña activa, estados hechos.
        brand: {
          500: '#F5F5F7',
          600: '#F5F5F7',
          700: '#D1D1D6',
        },

        // Cambio positivo en métricas (sube la fuerza, se cumple una meta).
        success: '#30D158',

        // Paleta de datos; espejo de src/lib/palette.ts para estilos en JS.
        macro: {
          cal: '#FF8C42',
          protein: '#FF5C8A',
          carbs: '#FFD055',
          fat: '#3FD4B6',
          water: '#4DA3FF',
          sleep: '#5AC8FA',
        },

        // Acciones destructivas
        danger: {
          50: '#2B1210',
          200: '#5E211C',
          400: '#FF6961',
          500: '#FF453A',
          600: '#FF453A',
          700: '#FF6961',
        },
      },

      fontFamily: {
        // SF Pro en dispositivos Apple; Inter con tamaño óptico como equivalente en el resto.
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          '"SF Pro Display"',
          '"Helvetica Neue"',
          '"Inter Variable"',
          'Segoe UI',
          'sans-serif',
        ],
      },

      // Escala de estilos de texto de iOS (caption, subheadline, body, title, large title).
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '0.8125rem', letterSpacing: '0.01em' }],
        xs: ['0.75rem', { lineHeight: '1rem', letterSpacing: '0' }],
        sm: ['0.875rem', { lineHeight: '1.25rem', letterSpacing: '-0.01em' }],
        base: ['1rem', { lineHeight: '1.375rem', letterSpacing: '-0.02em' }],
        lg: ['1.125rem', { lineHeight: '1.5rem', letterSpacing: '-0.015em' }],
        xl: ['1.25rem', { lineHeight: '1.625rem', letterSpacing: '-0.015em' }],
        '2xl': ['1.5rem', { lineHeight: '1.875rem', letterSpacing: '-0.018em' }],
        '3xl': ['1.875rem', { lineHeight: '2.25rem', letterSpacing: '-0.022em' }],
        '4xl': ['2.5rem', { lineHeight: '2.75rem', letterSpacing: '-0.025em' }],
      },

      // SF no usa pesos Heavy en la interfaz: extrabold se limita a bold.
      fontWeight: {
        extrabold: '700',
      },

      borderRadius: {
        lg: '0.625rem',
        xl: '0.75rem',
        '2xl': '1.25rem',
        '3xl': '1.75rem',
      },

      boxShadow: {
        card: 'none',
        lift: '0 30px 80px -20px rgb(0 0 0 / 0.8)',
      },

      letterSpacing: {
        tightest: '-0.03em',
      },

      spacing: {
        'safe-top': 'env(safe-area-inset-top)',
        'safe-bottom': 'env(safe-area-inset-bottom)',
      },

      // Curva de las hojas y transiciones de iOS.
      transitionTimingFunction: {
        ascend: 'cubic-bezier(0.32, 0.72, 0, 1)',
      },

      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'sheet-up': { from: { transform: 'translateY(100%)' }, to: { transform: 'none' } },
        pop: {
          from: { transform: 'scale(0.94)', opacity: '0' },
          to: { transform: 'none', opacity: '1' },
        },
        drop: {
          from: { transform: 'translateY(-130%)', opacity: '0' },
          to: { transform: 'none', opacity: '1' },
        },
        rise: {
          from: { transform: 'translateY(12px)', opacity: '0' },
          to: { transform: 'none', opacity: '1' },
        },
        // Menú desplegable: crece desde el botón que lo abre, como los menús de iOS.
        menu: {
          from: { transform: 'scale(0.35)', opacity: '0', filter: 'blur(6px)' },
          to: { transform: 'none', opacity: '1', filter: 'none' },
        },
      },

      animation: {
        'fade-in': 'fade-in 0.3s ease-out both',
        'sheet-up': 'sheet-up 0.5s ease-ascend both',
        pop: 'pop 0.35s ease-ascend both',
        drop: 'drop 0.5s ease-ascend both',
        rise: 'rise 0.5s ease-ascend both',
        menu: 'menu 0.45s ease-ascend both',
        // Sin relleno hacia adelante: al terminar no deja transform y no altera los position: fixed.
        page: 'rise 0.5s ease-ascend backwards',
      },
    },
  },
  plugins: [],
};
