import { forwardToBackend } from "@/features/api-proxy/forward";

async function handle(request: Request, { params }: RouteContext<"/api/[...path]">) {
  const { path } = await params;
  return forwardToBackend(request, path, {
    url: process.env.BACKEND_URL,
    proxySecret: process.env.BACKEND_PROXY_SECRET,
  });
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
