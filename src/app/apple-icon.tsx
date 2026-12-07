import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0b0f14",
          borderRadius: 36,
          border: "4px solid #232a36",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 54,
            fontWeight: 800,
            color: "#10B981",
            letterSpacing: "-0.04em",
          }}
        >
          FIRE
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 4,
            width: 86,
            height: 6,
            borderRadius: 4,
            backgroundColor: "#38BDF8",
          }}
        />
      </div>
    ),
    {
      ...size,
    }
  );
}
