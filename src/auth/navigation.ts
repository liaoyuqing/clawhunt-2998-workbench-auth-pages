/**
 * Outbound navigation used when a federated sign-in provider must be visited.
 * Wrapped in an object so tests can replace it without touching window.location.
 */
export const externalNavigation = {
  goto(url: string): void {
    window.location.assign(url);
  },
};
