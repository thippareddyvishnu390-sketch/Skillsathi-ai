import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/space-grotesk/index.css";
import "@fontsource-variable/noto-sans-telugu/index.css";
import "@fontsource-variable/noto-sans-devanagari/index.css";
import "@xyflow/react/dist/style.css";
import "./globals.css";
import OnboardingProvider from "./onboarding";
export const metadata = {
  title: "SkillSathi AI | Stop memorizing. Start understanding.",
  description:
    "Turn any topic into an interactive visual lesson in English, Telugu, or Hindi.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><OnboardingProvider>{children}</OnboardingProvider></body>
    </html>
  );
}
