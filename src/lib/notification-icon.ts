import { createElement } from "react";

import { renderToStaticMarkup } from "react-dom/server";

import { getCategoryIcon } from "@/features/categories/constants/icons";

const CATEGORY_HEX_COLORS: Record<string, string> = {
  amber: "#f59e0b",
  blue: "#3b82f6",
  cyan: "#06b6d4",
  emerald: "#10b981",
  fuchsia: "#d946ef",
  indigo: "#6366f1",
  lime: "#84cc16",
  orange: "#f97316",
  pink: "#ec4899",
  purple: "#a855f7",
  red: "#ef4444",
  rose: "#f43f5e",
  sky: "#0ea5e9",
  teal: "#14b8a6",
  violet: "#8b5cf6",
  yellow: "#eab308",
};

export function getCategoryHexColor(colorId?: string | null): string {
  if (!colorId) return CATEGORY_HEX_COLORS.orange;
  return CATEGORY_HEX_COLORS[colorId] ?? CATEGORY_HEX_COLORS.orange;
}

/**
 * Renders any Tabler icon from CATEGORY_ICONS in its category/project color
 * into a 96x96 transparent PNG base64 string for Android notification largeIcon.
 */
export async function renderNotificationLargeIconBase64(
  iconId?: string | null,
  colorId?: string | null,
): Promise<string> {
  if (!iconId || typeof document === "undefined" || typeof Image === "undefined") {
    return "";
  }

  try {
    const IconComp = getCategoryIcon(iconId);
    const hex = getCategoryHexColor(colorId);
    const svgMarkup = renderToStaticMarkup(
      createElement(IconComp, {
        color: hex,
        height: 96,
        stroke: 2,
        width: 96,
        xmlns: "http://www.w3.org/2000/svg",
      }),
    );

    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Failed to load SVG icon"));
        el.src = url;
      });

      const canvas = document.createElement("canvas");
      canvas.width = 96;
      canvas.height = 96;
      const ctx = canvas.getContext("2d");
      if (!ctx) return "";

      ctx.drawImage(img, 0, 0, 96, 96);
      const dataUrl = canvas.toDataURL("image/png");
      const prefix = "data:image/png;base64,";
      return dataUrl.startsWith(prefix) ? dataUrl.slice(prefix.length) : "";
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return "";
  }
}
