import { Authenticated, Refine } from "@refinedev/core";
import { RefineKbarProvider } from "@refinedev/kbar";
import { RefineSnackbarProvider, useNotificationProvider } from "@refinedev/mui";
import CssBaseline from "@mui/material/CssBaseline";
import routerProvider, { DocumentTitleHandler } from "@refinedev/react-router";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router";
import {
  taruviDataProvider,
  taruviAuthProvider,
  taruviStorageProvider,
  taruviAppProvider,
  taruviUserProvider,
} from "./providers/refineProviders";
import { ErrorBoundary } from "./components";
import { LoginRedirect } from "./components/auth/LoginRedirect";
import { AuthCheckPending } from "./components/auth/AuthCheckPending";
import { ColorModeContextProvider } from "./contexts/color-mode";
import { LibraryProvider } from "./contexts/library";
import { AppShell } from "./components/layout/AppShell";
import { StashGlobalStyles } from "./theme/globalStyles";
import { Login } from "./pages/login";
import { LibraryPage, FavoritesPage, ArchivePage } from "./pages/library";
import { ItemPage } from "./pages/item";
import { CollectionsPage, CollectionDetailPage } from "./pages/collections";
import { SharedCollectionPage } from "./pages/shared";
import { DashboardPage } from "./pages/dashboard";
import { SettingsPage } from "./pages/settings";
import { DigestPage } from "./pages/digest";
import { SavePage } from "./pages/save";
import { EmptyState } from "./components/ui/EmptyState";
import "./lib/devHook";

const NotFound = () => (
  <EmptyState kind="no-results" title="Page not found" body="That page doesn't exist. Head back to your library." />
);

const AppContent = () => (
  <RefineSnackbarProvider>
    <Refine
      dataProvider={{
        default: taruviDataProvider,
        storage: taruviStorageProvider,
        app: taruviAppProvider,
        user: taruviUserProvider,
      }}
      notificationProvider={useNotificationProvider}
      routerProvider={routerProvider}
      authProvider={taruviAuthProvider}
      resources={[
        { name: "stash_items", list: "/", show: "/item/:id" },
        { name: "stash_collections", list: "/collections", show: "/collections/:id" },
        { name: "stash_item_collections" },
      ]}
      options={{
        syncWithLocation: true,
        warnWhenUnsavedChanges: false,
        projectId: "obEpHJ-M7JimA-31GF1J",
      }}
    >
      <Routes>
        <Route
          element={
            <Authenticated key="login-route" fallback={<Outlet />} loading={<AuthCheckPending />}>
              <Navigate to="/" replace />
            </Authenticated>
          }
        >
          <Route path="/login" element={<Login />} />
        </Route>

        <Route
          element={
            <Authenticated key="authenticated-inner" fallback={<LoginRedirect />} loading={<AuthCheckPending />}>
              {/* Library data is fetched only once a session exists */}
              <LibraryProvider>
                <AppShell />
              </LibraryProvider>
            </Authenticated>
          }
        >
          <Route
            index
            element={
              <ErrorBoundary>
                <LibraryPage />
              </ErrorBoundary>
            }
          />
          <Route path="/favorites" element={<FavoritesPage />} />
          <Route path="/archive" element={<ArchivePage />} />
          <Route path="/collections" element={<CollectionsPage />} />
          <Route path="/collections/:id" element={<CollectionDetailPage />} />
          <Route path="/shared/:id" element={<SharedCollectionPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/digest" element={<DigestPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/save" element={<SavePage />} />
          <Route path="/item/:id" element={<ItemPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      <DocumentTitleHandler handler={() => "StashSense"} />
    </Refine>
  </RefineSnackbarProvider>
);

function App() {
  return (
    <BrowserRouter>
      <RefineKbarProvider>
        <ColorModeContextProvider>
          <CssBaseline />
          <StashGlobalStyles />
          <AppContent />
        </ColorModeContextProvider>
      </RefineKbarProvider>
    </BrowserRouter>
  );
}

export default App;
