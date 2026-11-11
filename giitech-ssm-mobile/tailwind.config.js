/** @type {import('tailwindcss').Config} */
module.exports = {
  // NOTE: Update this to include the paths to all files that contain Nativewind classes.
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: "#1E3A8A",   // Blue
        secondary: "#FACC15", // Yellow
        light: "#FFFFFF",     // White
        accent1: "#0EA5E9",   // Sky blue
        accent2: "#10B981",   // Green
        neutral: "#64748B",   // Slate gray
        dark: "#0F172A",      // Navy black
        red: "#EF4444",       // 🔴 Added red (Tailwind default red-500)
        "primary-dark": "#172554",
        "surface-muted": "#F8FAFC",
      },
      fontFamily: {
        sans: ["Inter"],
      },
      borderRadius: {
        card: "1.25rem",
        control: "0.875rem",
      },
    },
  },
  plugins: [],
};
