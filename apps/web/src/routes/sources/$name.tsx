import { createFileRoute, redirect } from "@tanstack/react-router";
import { type RawSearch, searchEnum, searchString, searchValidator } from "@/lib/search-params";

const validateSearch = searchValidator((search: RawSearch) => ({
  oauth: searchEnum(["done"], search.oauth),
  oauth_error: searchString(search.oauth_error),
}));

export const Route = createFileRoute("/sources/$name")({
  validateSearch,
  beforeLoad: ({ params, search }) => {
    throw redirect({ to: "/connectors/$name", params: { name: params.name }, search, replace: true });
  },
});
