import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ListSkeleton } from "@/components/ui/display/list-skeleton";
import { RouteError } from "@/components/ui/display/route-error";
import { finishOAuthTab } from "@/lib/oauth-tab";
import { type RawSearch, searchEnum, searchString, searchValidator } from "@/lib/search-params";
import { sourceQuery } from "@/modules/sources/api/sources.api";
import { SourceDetail } from "@/modules/sources/components/source-detail";

const validateSearch = searchValidator((search: RawSearch) => ({
  oauth: searchEnum(["done"], search.oauth),
  oauth_error: searchString(search.oauth_error),
}));

export const Route = createFileRoute("/_app/connectors/$name")({
  validateSearch,
  beforeLoad: ({ params, search }) => {
    if (search.oauth) finishOAuthTab({ name: params.name, error: search.oauth_error });
  },
  loader: ({ context, params }) => context.queryClient.ensureQueryData(sourceQuery(params.name)),
  pendingComponent: ListSkeleton,
  errorComponent: RouteError,
  component: ConnectorPage,
});

function ConnectorPage() {
  const { name } = Route.useParams();
  const { oauth_error: oauthError } = Route.useSearch();
  const { data: source } = useSuspenseQuery(sourceQuery(name));
  return <SourceDetail source={source} oauthError={oauthError} />;
}
