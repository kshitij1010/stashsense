import { StashSignIn } from "./StashSignIn";

/**
 * Unauthenticated fallback: the branded StashSense sign-in screen.
 *
 * It submits through the credentials-aware auth provider (TaruviBase's allauth
 * JSON API), which creates the same session as the hosted page. Rendering it
 * in-app both standalone and inside the platform preview iframe (where the
 * hosted login page is blocked by `X-Frame-Options: DENY`) keeps a single,
 * consistent sign-in experience.
 */
export const LoginRedirect: React.FC = () => <StashSignIn />;
