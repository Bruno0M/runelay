import { createFileRoute } from "@tanstack/react-router";
import { type RawSearch, searchEnum, searchString, searchValidator } from "@/lib/search-params";
import { setupStatusQuery } from "@/modules/auth/api/session.api";
import { LoginForm } from "@/modules/auth/components/login-form";

const validateSearch = searchValidator((search: RawSearch) => ({
  mode: searchEnum(["signin", "signup"], search.mode),
  token: searchString(search.token),
  redirect: searchString(search.redirect),
}));

export const Route = createFileRoute("/login")({
  validateSearch,
  loader: ({ context }) => context.queryClient.fetchQuery(setupStatusQuery).catch(() => ({ needsSetup: false })),
  component: LoginPage,
});

function LoginPage() {
  const { mode, token, redirect } = Route.useSearch();
  const { needsSetup } = Route.useLoaderData();
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <LoginForm mode={mode ?? "signin"} setupToken={token} redirectTo={redirect} needsSetup={needsSetup} />
    </main>
  );
}
