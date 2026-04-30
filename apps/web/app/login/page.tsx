import type { Metadata } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";

import { LoginForm } from "@/components/auth/login-form";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-display",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-login-sans",
});

export const metadata: Metadata = {
  title: "Login | Moda System",
  description: "Acesse o painel administrativo do tenant no Moda System.",
};

export default function LoginPage() {
  return (
    <LoginForm
      displayFontClassName={cormorant.className}
      bodyFontClassName={manrope.className}
    />
  );
}
