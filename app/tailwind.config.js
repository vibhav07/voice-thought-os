/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        arena: {
          950: "#0E0B09",
          900: "#17120E",
          850: "#201914",
          800: "#2C221B",
          700: "#3E3026",
          600: "#544134",
        },
        court: {
          300: "#FDBA74",
          400: "#FB923C",
          500: "#EA580C",
          600: "#C2410C",
          700: "#9A3412",
        },
        brass: {
          300: "#FDE68A",
          400: "#F5C451",
          500: "#D99B26",
          600: "#B47B14",
        },
        chalk: {
          50: "#FFFDF9",
          100: "#FAF4EB",
          200: "#E8DDD0",
          300: "#C7B8A5",
          400: "#9E8C79",
        },
        turf: {
          400: "#6EE7B7",
          500: "#34D399",
        },
      },
      fontFamily: {
        display: ["Oswald", "ui-sans-serif", "system-ui", "sans-serif"],
        sans: ["Plus Jakarta Sans", "ui-sans-serif", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        arena: "0 20px 60px -20px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(245, 196, 81, 0.08)",
        leather: "0 12px 32px -8px rgba(234, 88, 12, 0.45), inset 0 1px 0 rgba(255, 237, 213, 0.25)",
        amp: "inset 0 1px 0 rgba(245, 196, 81, 0.14), inset 0 -1px 0 rgba(0, 0, 0, 0.55)",
      },
    },
  },
  plugins: [],
};
