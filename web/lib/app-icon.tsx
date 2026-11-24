import { ImageResponse } from "next/og";

/** The app icon at any size: a gold K on black. Used by the favicon, the Apple icon and the manifest icons. */
export function appIcon(size: number): ImageResponse {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#000000",
          color: "#e4b65c",
          fontSize: size * 0.7,
          fontWeight: 700,
        }}
      >
        K
      </div>
    ),
    { width: size, height: size },
  );
}
