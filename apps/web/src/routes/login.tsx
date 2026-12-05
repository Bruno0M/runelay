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
    <main className="grid min-h-dvh md:grid-cols-2">
      <div className="flex items-center justify-center px-4 py-10">
        <LoginForm mode={mode ?? "signin"} setupToken={token} redirectTo={redirect} needsSetup={needsSetup} />
      </div>
      <aside aria-hidden="true" className="relative m-3 hidden overflow-hidden rounded-3xl bg-black md:block">
        <video
          className="absolute inset-0 size-full object-cover"
          src="/art/glass.mp4"
          poster="/art/glass.jpg"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
        />
      </aside>
    </main>
  );
}
