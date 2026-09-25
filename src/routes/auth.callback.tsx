import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/auth/callback")({
  head: () => ({
    meta: [
      { title: "Signing you in — ContentNaija AI" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthCallback,
});

function isSafeRelativePath(
  path: string | null | undefined,
): path is string {
  return !!path && path.startsWith("/") && !path.startsWith("//");
}

function AuthCallback() {
  const navigate = useNavigate();
  const [message, setMessage] = useState("Finishing sign in…");

  useEffect(() => {
    let cancelled = false;

    async function finishAuth() {
      try {
        const url = new URL(window.location.href);

        // Handle OAuth errors returned by Supabase.
        const error = url.searchParams.get("error");
        const errorDescription = url.searchParams.get("error_description");

        if (error) {
          throw new Error(
            errorDescription
              ? decodeURIComponent(errorDescription)
              : error,
          );
        }

        // PKCE returns an authorization code.
        const code = url.searchParams.get("code");

        if (code) {
          const { error: exchangeError } =
            await supabase.auth.exchangeCodeForSession(code);

          if (exchangeError) {
            throw exchangeError;
          }
        }

        // Confirm that the session now exists.
        const { data, error: sessionError } =
          await supabase.auth.getSession();

        if (sessionError) {
          throw sessionError;
        }

        if (!data.session) {
          throw new Error(
            "Sign-in completed but no session was created. Please try again.",
          );
        }

        if (cancelled) return;

        const storedRedirect =
          sessionStorage.getItem("post_login_redirect");

        sessionStorage.removeItem("post_login_redirect");

        const destination = isSafeRelativePath(storedRedirect)
          ? storedRedirect
          : "/dashboard";

        toast.success("Signed in successfully");

        navigate({
          to: destination,
          replace: true,
        });
      } catch (err) {
        if (cancelled) return;

        console.error("OAuth callback error:", err);

        const errorMessage =
          err instanceof Error
            ? err.message
            : "We couldn't complete sign in.";

        setMessage(errorMessage);
        toast.error(errorMessage);

        setTimeout(() => {
          if (!cancelled) {
            navigate({
              to: "/auth",
              replace: true,
            });
          }
        }, 2500);
      }
    }

    void finishAuth();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  return (
    <div className="grid min-h-screen place-items-center bg-muted/30 p-6">
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-primary">
          <Sparkles className="h-6 w-6 text-primary-foreground" />
        </span>

        <Loader2 className="h-6 w-6 animate-spin text-primary" />

        <p className="text-sm text-muted-foreground">
          {message}
        </p>
      </div>
    </div>
  );
}