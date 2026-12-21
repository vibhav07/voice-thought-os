/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#FBFBFD",
        surface: "#FFFFFF",
        subtle: "#F5F5F7",
        ink: {
          primary: "#1D1D1F",
          body: "#424245",
          secondary: "#6E6E73",
          tertiary: "#86868B",
        },
        apple: {
          blue: "#0071E3",
          blueHover: "#0077ED",
          green: "#34C759",
          orange: "#FF9500",
          purple: "#AF52DE",
          red: "#FF3B30",
          indigo: "#5856D6",
        },
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          '"SF Pro Text"',
          "Inter",
          "system-ui",
          "sans-serif",
        ],
        mono: [
          '"SF Mono"',
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
      boxShadow: {
        "apple-sm": "0 2px 12px rgba(0, 0, 0, 0.04)",
        "apple-md": "0 8px 32px rgba(0, 0, 0, 0.06)",
        "apple-lg": "0 16px 48px rgba(0, 0, 0, 0.08)",
      },
    },
  },
  plugins: [],
};
