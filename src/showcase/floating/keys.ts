export const TOOL_KEY = {
  pen: "floating.tool.pen",
  brush: "floating.tool.brush",
  rectangle: "floating.tool.rectangle",
  eraser: "floating.tool.eraser",
} as const;

export const SWATCH_KEY = [
  "floating.swatch.ink",
  "floating.swatch.orange",
  "floating.swatch.blue",
  "floating.swatch.green",
  "floating.swatch.purple",
  "floating.swatch.amber",
] as const;

export const LAYER_KEY = ["floating.layer.background", "floating.layer.sketch", "floating.layer.details"] as const;

export const PALETTE_TITLE_KEY = {
  Tools: "floating.palette.tools",
  Colors: "floating.palette.colors",
  Layers: "floating.palette.layers",
} as const;

export const DOCK_KEY = {
  top: "floating.dock.top",
  bottom: "floating.dock.bottom",
  left: "floating.dock.left",
  right: "floating.dock.right",
  "top left": "floating.dock.top_left",
  "top right": "floating.dock.top_right",
  "bottom left": "floating.dock.bottom_left",
  "bottom right": "floating.dock.bottom_right",
} as const;
