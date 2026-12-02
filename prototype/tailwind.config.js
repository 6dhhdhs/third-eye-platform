/**
 * 信师通（InfoTeach）· 极简现代设计令牌（v2.0）
 * 融合 AI design skills / Apple HIG / Emil Kowalski 极简留白规范：
 *   - 柔和云白画布 (#F8F9FB) + 纯白抬升面 (#FFFFFF)
 *   - 单一克制主强调色：清透钴蓝 (#2563EB)
 *   - 双层物理阴影 + 非线性留白节奏
 */
const puhuitiStack = [
  "Alibaba PuHuiTi 3",
  "-apple-system",
  "BlinkMacSystemFont",
  "PingFang SC",
  "Hiragino Sans GB",
  "Microsoft YaHei",
  "system-ui",
  "sans-serif",
];

const monoStack = [
  "ui-monospace",
  "SFMono-Regular",
  "Menlo",
  "Monaco",
  "Consolas",
  "monospace",
];

module.exports = {
  darkMode: "class",
  content: [
    "./index.html",
    "./pages/**/*.html",
    "./assets/js/**/*.js",
  ],
  theme: {
    extend: {
      colors: {
        // 核心文字与强调色（单一清透钴蓝 + 深曜石墨）
        primary: "#111827",
        accent: "#2563EB",
        "accent-hover": "#1D4ED8",
        "accent-soft": "#EFF6FF",
        // 语义辅助色（克制出现）
        tertiary: "#059669",
        "tertiary-soft": "#ECFDF5",
        warning: "#D97706",
        "warning-soft": "#FFFBEB",
        error: "#DC2626",
        "error-container": "#FEF2F2",
        // 中性画布与表面（微冷低饱和，告别死板纯灰）
        surface: "#F8F9FB",
        "surface-container-lowest": "#FFFFFF",
        "surface-container-low": "#F3F5F8",
        "surface-container": "#EBF0F5",
        "surface-container-high": "#E2E8F0",
        "on-surface": "#111827",
        "on-surface-variant": "#475569",
        "on-primary": "#FFFFFF",
        outline: "#64748B",
        "outline-variant": "#E5E9F0",
        "secondary-container": "#EFF6FF",
        "on-primary-container": "#1D4ED8",
      },
      fontFamily: {
        sans: puhuitiStack,
        serif: puhuitiStack,
        mono: monoStack,
      },
      boxShadow: {
        // Two-part stacked shadow: 紧贴接触阴影 + 柔和环境漫射阴影
        card: "0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px -12px rgba(15, 23, 42, 0.07)",
        floating: "0 2px 6px rgba(15, 23, 42, 0.05), 0 20px 44px -16px rgba(15, 23, 42, 0.12)",
        subtle: "0 1px 2px rgba(15, 23, 42, 0.03)",
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.25rem",
        "3xl": "1.75rem",
      },
    },
  },
  plugins: [],
};
