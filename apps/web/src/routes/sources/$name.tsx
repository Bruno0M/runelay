import { createFileRoute, redirect } from "@tanstack/react-router";
import { type RawSearch, searchEnum, searchString } from "@/lib/search-params";

export const Route = createFileRoute("/sources/$name")({
  validateSearch: (search: RawSearch) => ({
    oauth: searchEnum(["done"], search.oauth),
    oauth_error: searchString(search.oauth_error),
  }),
  beforeLoad: ({ params, search }) => {
    throw redirect({ to: "/connectors/$name", params: { name: params.name }, search, replace: true });
  },
});
