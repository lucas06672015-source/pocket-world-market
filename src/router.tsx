import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import Amigos from "./pages/Amigos";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  // Adiciona a rota de Amigos como filho da raiz para evitar erro 404
  router.addRoute({
    id: "amigos",
    path: "/amigos",
    component: Amigos,
    parentId: "root",
  });

  return router;
};