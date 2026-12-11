import { Link, createFileRoute } from "@tanstack/react-router";
import { useAppForm } from "@/client/components/form/useAppForm";
import { cn } from "cn";
import { Btn, btnClass } from "@/client/components/optic";
import {
  AuthPageCard,
  AuthPageShell,
  authRedirectSearchSchema,
} from "@/client/features/auth/AuthPage";
import { Note } from "@/client/features/settings/optic/layout";
import { passwordSchema } from "@/client/features/auth/passwordSchema";
import { getFormError } from "@/client/lib/forms";
import { authClient } from "@/lib/auth-client";
import { isHostedClientAuthMode } from "@/lib/auth-mode";
import { getSignInSearch, normalizeAuthRedirect } from "@/lib/auth-redirect";
import { z } from "zod";
import { wordmarkPreloadLinks } from "@/client/components/Wordmark";
import { pageHead } from "@/client/lib/pageHead";

const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Las contraseñas no coinciden.",
    path: ["confirmPassword"],
  });

const resetPasswordSearchSchema = authRedirectSearchSchema.extend({
  error: z.string().optional(),
  token: z.string().optional(),
});

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    ...pageHead("Restablecer contraseña"),
    links: wordmarkPreloadLinks,
  }),
  validateSearch: resetPasswordSearchSchema,
  component: ResetPasswordPage,
});

function getResetPasswordErrorMessage(error: string | undefined) {
  switch ((error ?? "").toLowerCase()) {
    case "invalid_token":
      return "Este enlace ya no es válido. Pide otro para continuar.";
    case "token_expired":
      return "Este enlace ha caducado. Pide otro para continuar.";
    default:
      return error
        ? "Este enlace ya no se puede usar. Pide otro y vuelve a intentarlo."
        : null;
  }
}

function getResetPasswordPageCopy({
  isHostedMode,
  isComplete,
  routeError,
  hasToken,
}: {
  isHostedMode: boolean;
  isComplete: boolean;
  routeError: string | null;
  hasToken: boolean;
}) {
  if (!isHostedMode) {
    return {
      title: "Restablecer contraseña",
      helperText: "Ahora mismo no se puede restablecer la contraseña.",
    };
  }

  if (isComplete) {
    return {
      title: "Contraseña actualizada",
      helperText:
        "Tu contraseña se ha actualizado. Inicia sesión con la nueva.",
    };
  }

  if (routeError || !hasToken) {
    return {
      title: "Enlace caducado",
      helperText:
        routeError || "Este enlace ya no es válido. Pide otro para continuar.",
    };
  }

  return {
    title: "Restablecer contraseña",
    helperText: "Elige una contraseña nueva para tu cuenta.",
  };
}

function ResetPasswordPage() {
  const search = Route.useSearch();
  const redirectTo = normalizeAuthRedirect(search.redirect);
  const isHostedMode = isHostedClientAuthMode();
  const routeError = getResetPasswordErrorMessage(search.error);
  const token = search.token;
  const form = useAppForm({
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
    validators: {
      onSubmit: resetPasswordSchema,
    },
    // The form only renders when the URL carries a token.
    onSubmit: async ({ formApi, value }) => {
      try {
        const result = await authClient.resetPassword({
          newPassword: value.password,
          token,
        });

        if (result.error) {
          formApi.setErrorMap({
            onSubmit: {
              form:
                result.error.code === "INVALID_TOKEN" || !result.error.message
                  ? "Este enlace ya no es válido. Pide otro y vuelve a intentarlo."
                  : result.error.message,
              fields: {},
            },
          });
          return;
        }
      } catch {
        formApi.setErrorMap({
          onSubmit: {
            form: "Ahora mismo no podemos actualizar tu contraseña. Vuelve a intentarlo.",
            fields: {},
          },
        });
      }
    },
  });

  return (
    <AuthPageShell>
      <form.Subscribe
        selector={(state) => ({
          isComplete: state.isSubmitSuccessful && !state.errorMap.onSubmit,
          submitError: state.errorMap.onSubmit,
          isSubmitting: state.isSubmitting,
        })}
      >
        {({ isComplete, submitError, isSubmitting }) => {
          const errorMessage = getFormError(submitError);
          const pageCopy = getResetPasswordPageCopy({
            isHostedMode,
            isComplete,
            routeError,
            hasToken: !!token,
          });

          return (
            <AuthPageCard
              title={pageCopy.title}
              helperText={pageCopy.helperText}
              footer={
                isComplete ? undefined : (
                  <p>
                    <Link
                      to="/sign-in"
                      search={getSignInSearch(redirectTo)}
                      className="o-auth-link o-auth-link-quiet"
                    >
                      Inicia sesión
                    </Link>
                  </p>
                )
              }
            >
              {!isHostedMode ? null : isComplete ? (
                <Link
                  to="/sign-in"
                  search={getSignInSearch(redirectTo)}
                  className={cn(btnClass("secondary", "lg"), "w-full")}
                >
                  Ir a iniciar sesión
                </Link>
              ) : routeError || !token ? (
                <Link
                  to="/forgot-password"
                  search={getSignInSearch(redirectTo)}
                  className={cn(btnClass("secondary", "lg"), "w-full")}
                >
                  Pedir otro enlace
                </Link>
              ) : (
                <form.AppForm>
                  <form.Form className="space-y-4">
                    <form.AppField name="password">
                      {(field) => (
                        <field.TextField
                          label="Contraseña nueva"
                          type="password"
                          placeholder="Contraseña nueva..."
                          autoComplete="new-password"
                          required
                        />
                      )}
                    </form.AppField>
                    <form.AppField name="confirmPassword">
                      {(field) => (
                        <field.TextField
                          label="Confirma la contraseña nueva"
                          type="password"
                          placeholder="Confirma la contraseña nueva..."
                          autoComplete="new-password"
                          required
                        />
                      )}
                    </form.AppField>

                    {errorMessage ? (
                      <Note tone="bad">{errorMessage}</Note>
                    ) : null}
                    <Btn
                      type="submit"
                      size="lg"
                      className="w-full"
                      pending={isSubmitting}
                    >
                      {isSubmitting
                        ? "Actualizando contraseña..."
                        : "Actualizar contraseña"}
                    </Btn>
                  </form.Form>
                </form.AppForm>
              )}
            </AuthPageCard>
          );
        }}
      </form.Subscribe>
    </AuthPageShell>
  );
}
