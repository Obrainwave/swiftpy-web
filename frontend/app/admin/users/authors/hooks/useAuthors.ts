import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createAuthorApi,
  deleteAuthorApi,
  getAuthorsApi,
  updateAuthorApi,
} from "../api/author.api";

const AUTHORS_QUERY_KEY = ["admin-authors"];

export function useAuthors() {
  const queryClient = useQueryClient();
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: AUTHORS_QUERY_KEY });
    queryClient.invalidateQueries({ queryKey: ["admin-blog", "authors"] });
  };
  const query = useQuery({ queryKey: AUTHORS_QUERY_KEY, queryFn: getAuthorsApi });
  return {
    ...query,
    authors: query.data ?? [],
    createAuthor: useMutation({ mutationFn: createAuthorApi, onSuccess: refresh }),
    updateAuthor: useMutation({ mutationFn: updateAuthorApi, onSuccess: refresh }),
    deleteAuthor: useMutation({ mutationFn: deleteAuthorApi, onSuccess: refresh }),
  };
}
