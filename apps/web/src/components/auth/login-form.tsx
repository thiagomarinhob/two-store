"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
  Store,
} from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type LoginApiResponse = {
  data?: {
    accessToken?: string;
  };
  error?: {
    message?: string | string[];
  };
};

type TenantContext = {
  slug: string | null;
  isTenantHost: boolean;
  label: string;
};

const ACCESS_TOKEN_STORAGE_KEY = "moda.accessToken";

function getTenantContext(): TenantContext {
  if (typeof window === "undefined") {
    return {
      slug: null,
      isTenantHost: false,
      label: "Detectando loja...",
    };
  }

  const hostname = window.location.hostname;
  const [slug = ""] = hostname.split(".");
  const isTenantHost = Boolean(slug) && slug !== "localhost" && slug !== "app";

  return {
    slug: isTenantHost ? slug : null,
    isTenantHost,
    label: isTenantHost
      ? `${slug}.moda.app`
      : "Acesse pelo subdomínio da loja",
  };
}

function getApiBaseUrl(): string {
  const configuredUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  if (configuredUrl) return configuredUrl;

  if (typeof window === "undefined") return "";

  const { protocol, hostname, port } = window.location;
  const isLocalWeb = port === "3000" || hostname === "localhost" || hostname.endsWith(".localhost");

  if (isLocalWeb) {
    return `${protocol}//${hostname}:3001`;
  }

  return "";
}

function getErrorMessage(response: LoginApiResponse): string {
  const message = response.error?.message;
  if (Array.isArray(message)) return message.join(" ");
  return message ?? "Não foi possível entrar agora. Tente novamente.";
}

export function LoginForm({
  displayFontClassName,
  bodyFontClassName,
}: {
  displayFontClassName: string;
  bodyFontClassName: string;
}) {
  const router = useRouter();
  const [tenantContext, setTenantContext] = useState<TenantContext>({
    slug: null,
    isTenantHost: false,
    label: "Detectando loja...",
  });
  const [email, setEmail] = useState("admin@minhaloja.com");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setTenantContext(getTenantContext());
  }, []);

  const passwordIsValid = password.length >= 8;
  const emailIsValid = /\S+@\S+\.\S+/.test(email);
  const canSubmit = emailIsValid && passwordIsValid && !isSubmitting;

  const tenantStatus = useMemo(() => {
    if (tenantContext.isTenantHost) {
      return {
        tone: "text-emerald-950",
        bg: "bg-emerald-100",
        icon: CheckCircle2,
        text: "Tenant detectado pelo subdomínio",
      };
    }

    return {
      tone: "text-amber-950",
      bg: "bg-amber-100",
      icon: AlertCircle,
      text: "Use demo.localhost em desenvolvimento",
    };
  }, [tenantContext.isTenantHost]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (!tenantContext.isTenantHost) {
      setErrorMessage(
        "O login precisa ser feito pelo subdomínio do tenant. Exemplo local: http://demo.localhost:3000/login.",
      );
      return;
    }

    if (!canSubmit) return;

    setIsSubmitting(true);

    try {
      const response = await fetch(`${getApiBaseUrl()}/api/v1/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const payload = (await response.json()) as LoginApiResponse;

      if (!response.ok || !payload.data?.accessToken) {
        throw new Error(getErrorMessage(payload));
      }

      sessionStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, payload.data.accessToken);
      router.push("/");
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Não foi possível validar suas credenciais.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const TenantStatusIcon = tenantStatus.icon;

  return (
    <main
      className={cn(
        "relative min-h-screen overflow-hidden bg-[#f4efe4] text-[#19140e]",
        bodyFontClassName,
      )}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_14%_18%,rgba(173,87,42,0.22),transparent_28%),radial-gradient(circle_at_88%_12%,rgba(31,67,49,0.22),transparent_30%),linear-gradient(135deg,rgba(25,20,14,0.08)_0,transparent_42%)]" />
      <div className="absolute inset-0 opacity-[0.18] [background-image:linear-gradient(rgba(25,20,14,0.13)_1px,transparent_1px),linear-gradient(90deg,rgba(25,20,14,0.13)_1px,transparent_1px)] [background-size:44px_44px]" />
      <div className="absolute -left-24 top-24 h-72 w-72 rounded-full border border-[#19140e]/15" />
      <div className="absolute bottom-[-12rem] right-[-8rem] h-[32rem] w-[32rem] rounded-full bg-[#1f4331] opacity-95" />

      <section className="relative z-10 grid min-h-screen grid-cols-1 lg:grid-cols-[1.08fr_0.92fr]">
        <div className="flex min-h-[46rem] flex-col justify-between px-6 py-7 sm:px-10 lg:px-14 lg:py-12">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-full bg-[#19140e] text-[#f4efe4] shadow-[0_18px_50px_rgba(25,20,14,0.22)]">
                <Store className="size-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-black uppercase tracking-[0.28em] text-[#19140e]/70">
                  Moda System
                </p>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8d4b2f]">
                  Tenant Admin
                </p>
              </div>
            </div>

            <div
              className={cn(
                "flex items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold uppercase tracking-[0.16em]",
                tenantStatus.bg,
                tenantStatus.tone,
              )}
            >
              <TenantStatusIcon className="size-4" aria-hidden="true" />
              {tenantStatus.text}
            </div>
          </header>

          <div className="max-w-3xl py-16 lg:py-20">
            <div className="mb-8 inline-flex rotate-[-2deg] items-center gap-2 border border-[#19140e] bg-[#e9c46a] px-4 py-2 text-xs font-black uppercase tracking-[0.18em] shadow-[6px_6px_0_#19140e]">
              <Sparkles className="size-4" aria-hidden="true" />
              Gestão isolada por tenant
            </div>

            <h1
              className={cn(
                "max-w-[12ch] text-[clamp(4.5rem,13vw,11rem)] font-black leading-[0.78] tracking-[-0.075em] text-[#19140e]",
                displayFontClassName,
              )}
            >
              Sua loja entra em cena.
            </h1>

            <div className="mt-10 grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-3">
              {[
                ["Subdomínio", tenantContext.label],
                ["Sessão", "Refresh seguro em cookie HTTP-only"],
                ["Escopo", "JWT validado no tenant atual"],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="border-l border-[#19140e]/30 bg-[#f8f1e4]/60 px-4 py-3 backdrop-blur"
                >
                  <p className="text-[0.65rem] font-black uppercase tracking-[0.22em] text-[#8d4b2f]">
                    {label}
                  </p>
                  <p className="mt-2 text-sm font-bold leading-snug text-[#19140e]">
                    {value}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <footer className="grid gap-4 border-t border-[#19140e]/20 pt-5 text-sm text-[#19140e]/70 sm:grid-cols-[1fr_auto]">
            <p>
              O sistema nunca pede o tenant no formulário. A loja é identificada pelo
              endereço acessado e validada novamente pela API.
            </p>
            <p className="font-black uppercase tracking-[0.18em] text-[#19140e]">
              Row-level tenancy
            </p>
          </footer>
        </div>

        <div className="relative flex items-center justify-center px-6 pb-10 pt-0 sm:px-10 lg:px-14 lg:py-12">
          <div className="absolute left-[-8%] top-[12%] hidden h-36 w-36 rotate-12 border border-[#19140e]/25 bg-[#f8f1e4]/50 lg:block" />
          <div className="absolute bottom-[10%] right-[10%] hidden h-28 w-28 rounded-full bg-[#e9c46a] shadow-[10px_10px_0_#19140e] lg:block" />

          <form
            onSubmit={handleSubmit}
            className="relative w-full max-w-[31rem] border border-[#19140e] bg-[#fffaf0] p-5 shadow-[14px_14px_0_#19140e] sm:p-7"
          >
            <div className="absolute -top-5 left-6 rounded-full border border-[#19140e] bg-[#1f4331] px-4 py-2 text-xs font-black uppercase tracking-[0.16em] text-[#fffaf0]">
              Acesso administrativo
            </div>

            <div className="mt-4 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-black uppercase tracking-[0.24em] text-[#8d4b2f]">
                  Entrar no painel
                </p>
                <h2
                  className={cn(
                    "mt-3 text-5xl font-black leading-none tracking-[-0.045em] text-[#19140e]",
                    displayFontClassName,
                  )}
                >
                  Operação pronta.
                </h2>
              </div>
              <div className="grid size-12 place-items-center rounded-full bg-[#ead8bd]">
                <ShieldCheck className="size-6 text-[#1f4331]" aria-hidden="true" />
              </div>
            </div>

            <div className="mt-8 space-y-5">
              <label className="block">
                <span className="text-xs font-black uppercase tracking-[0.18em] text-[#19140e]/65">
                  E-mail
                </span>
                <span className="mt-2 flex items-center gap-3 border border-[#19140e]/35 bg-white px-4 py-3 transition focus-within:border-[#19140e] focus-within:shadow-[5px_5px_0_#e9c46a]">
                  <Mail className="size-5 text-[#8d4b2f]" aria-hidden="true" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-base font-bold text-[#19140e] outline-none placeholder:text-[#19140e]/35"
                    placeholder="admin@minhaloja.com"
                    required
                  />
                </span>
              </label>

              <label className="block">
                <span className="text-xs font-black uppercase tracking-[0.18em] text-[#19140e]/65">
                  Senha
                </span>
                <span className="mt-2 flex items-center gap-3 border border-[#19140e]/35 bg-white px-4 py-3 transition focus-within:border-[#19140e] focus-within:shadow-[5px_5px_0_#e9c46a]">
                  <LockKeyhole className="size-5 text-[#8d4b2f]" aria-hidden="true" />
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-base font-bold text-[#19140e] outline-none placeholder:text-[#19140e]/35"
                    placeholder="mínimo de 8 caracteres"
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="rounded-full p-1 text-[#19140e]/60 transition hover:bg-[#ead8bd] hover:text-[#19140e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#19140e]"
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  >
                    {showPassword ? (
                      <EyeOff className="size-5" aria-hidden="true" />
                    ) : (
                      <Eye className="size-5" aria-hidden="true" />
                    )}
                  </button>
                </span>
              </label>
            </div>

            <div className="mt-5 grid gap-3 text-sm">
              <div className="flex items-center justify-between gap-4 border border-[#19140e]/20 bg-[#f4efe4] px-4 py-3">
                <span className="font-bold text-[#19140e]/70">
                  O refresh token será salvo pela API em cookie HTTP-only.
                </span>
                <LockKeyhole className="size-4 shrink-0 text-[#1f4331]" aria-hidden="true" />
              </div>

              {errorMessage ? (
                <div
                  className="border border-[#9f2d20] bg-[#ffe8df] px-4 py-3 text-sm font-bold text-[#7b1f17]"
                  role="alert"
                >
                  {errorMessage}
                </div>
              ) : null}
            </div>

            <Button
              type="submit"
              disabled={!canSubmit}
              className="mt-6 h-14 w-full rounded-none border border-[#19140e] bg-[#19140e] text-base font-black uppercase tracking-[0.16em] text-[#fffaf0] shadow-[7px_7px_0_#e9c46a] transition hover:-translate-y-0.5 hover:bg-[#2a2118] hover:shadow-[10px_10px_0_#e9c46a] disabled:shadow-none"
            >
              {isSubmitting ? "Validando acesso..." : "Entrar no painel"}
              <ArrowRight className="size-5" aria-hidden="true" />
            </Button>

            <p className="mt-5 text-center text-xs font-bold uppercase tracking-[0.16em] text-[#19140e]/50">
              TenantGuard → JwtAuthGuard → PermissionGuard
            </p>
          </form>
        </div>
      </section>
    </main>
  );
}
