import { AppProvider, useApp } from "./AppState";
import { Card, Layout, useDeveloperAccess } from "./components/Layout";
import { CommentaryPage, RecordPage, UploadPage } from "./pages/CapturePages";
import { DeveloperPage } from "./pages/DeveloperPage";
import { HomePage } from "./pages/HomePage";
import { AssistantPage, CookPage, RecipePage, VaultPage } from "./pages/RecipePages";
import { FullMediaPage } from "./pages/FullMediaPage";
import { ListenPage, VideosPage } from "./pages/StepMediaPages";
import { useRoute, type RoutePath } from "./router";

function Page({ route, onHideDeveloper }: { route: RoutePath; onHideDeveloper: () => void }) {
  switch (route) {
    case "/record":
      return <RecordPage />;
    case "/upload":
      return <UploadPage />;
    case "/commentary":
      return <CommentaryPage />;
    case "/recipe":
      return <RecipePage />;
    case "/cook":
      return <CookPage />;
    case "/full":
      return <FullMediaPage />;
    case "/videos":
      return <VideosPage />;
    case "/listen":
      return <ListenPage />;
    case "/assistant":
      return <AssistantPage />;
    case "/vault":
      return <VaultPage />;
    case "/developer":
      return <DeveloperPage onHide={onHideDeveloper} />;
    default:
      return <HomePage />;
  }
}

function Shell() {
  const route = useRoute();
  const [showDeveloper, hideDeveloper] = useDeveloperAccess(route);
  const { backendReachable } = useApp();

  return (
    <Layout route={route} showDeveloper={showDeveloper}>
      {!backendReachable && route !== "/developer" && (
        <Card className="mb-6 border-red-200 bg-red-50">
          <p className="text-sm font-semibold text-red-800">The app can&apos;t reach its server right now. Please try again in a minute.</p>
        </Card>
      )}
      <Page route={route} onHideDeveloper={hideDeveloper} />
    </Layout>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
