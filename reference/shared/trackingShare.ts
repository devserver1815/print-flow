export function createTrackingShareData(projectTitle: string, trackingUrl: string) {
  return {
    title: `PrintFlow order progress · ${projectTitle}`,
    text: `Track the production progress for ${projectTitle}.`,
    url: trackingUrl,
  };
}

type TrackingNavigator = {
  share?: (data: { title: string; text: string; url: string }) => Promise<void>;
  clipboard?: { writeText: (value: string) => Promise<void> };
};

export async function copyTrackingLink(navigatorApi: TrackingNavigator, trackingUrl: string) {
  if (!navigatorApi.clipboard) throw new Error("Copy is not available in this browser.");
  await navigatorApi.clipboard.writeText(trackingUrl);
}

export async function shareTrackingLink(navigatorApi: TrackingNavigator, projectTitle: string, trackingUrl: string) {
  const shareData = createTrackingShareData(projectTitle, trackingUrl);
  if (navigatorApi.share) {
    try {
      await navigatorApi.share(shareData);
      return "shared" as const;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled" as const;
    }
  }
  await copyTrackingLink(navigatorApi, trackingUrl);
  return "copied" as const;
}
