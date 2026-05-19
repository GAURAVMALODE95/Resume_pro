/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./public/index.html"
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Space Grotesk"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
      colors: {
        bauhaus: {
          black: "#000000",
          white: "#FFFFFF",
          red: "#E63329",
          blue: "#2B5BF0",
          yellow: "#F5C400",
          gray: "#9A9A9A",
          ink: "#0A0A0A",
          paper: "#F4F1EA",
        },
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
      },
      borderRadius: {
        lg: '2px',
        md: '2px',
        sm: '2px',
      },
      boxShadow: {
        bauhaus: "4px 4px 0px 0px #000000",
        "bauhaus-lg": "6px 6px 0px 0px #000000",
        "bauhaus-xl": "8px 8px 0px 0px #000000",
        "bauhaus-red": "6px 6px 0px 0px #E63329",
        "bauhaus-blue": "6px 6px 0px 0px #2B5BF0",
        "bauhaus-yellow": "6px 6px 0px 0px #F5C400",
      },
      keyframes: {
        "marquee-x": {
          "0%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(-50%)" },
        },
        "fill-bar": {
          "0%": { width: "0%" },
          "100%": { width: "100%" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "pop-in": {
          "0%": { opacity: "0", transform: "scale(0.85)" },
          "60%": { opacity: "1", transform: "scale(1.05)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        "spin-slow": {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        "blink": {
          "0%, 49%": { opacity: "1" },
          "50%, 100%": { opacity: "0.25" },
        },
      },
      animation: {
        "marquee-x": "marquee-x 22s linear infinite",
        "fill-bar": "fill-bar 1.5s linear forwards",
        "fade-up": "fade-up 0.4s ease-out forwards",
        "pop-in": "pop-in 0.5s cubic-bezier(.2,1.4,.4,1) forwards",
        "spin-slow": "spin-slow 16s linear infinite",
        "blink": "blink 0.9s steps(2) infinite",
      },
    }
  },
  plugins: [require("tailwindcss-animate")],
};
