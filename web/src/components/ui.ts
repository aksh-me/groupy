// Shared control styles. Standard controls, rebuilt in Groupy's palette.
const base =
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";

export const btn = {
  primary: `${base} h-9 px-4 text-sm bg-you text-white hover:bg-you-hover`,
  secondary: `${base} h-9 px-4 text-sm border border-line bg-white text-text hover:border-line-strong hover:bg-ground`,
  danger: `${base} h-9 px-4 text-sm border border-danger/30 bg-white text-danger hover:bg-danger-soft`,
  dangerSolid: `${base} h-9 px-4 text-sm bg-danger text-white hover:bg-danger-hover`,
  smallPrimary: `${base} h-8 px-3 text-[13px] bg-you text-white hover:bg-you-hover`,
  smallSecondary: `${base} h-8 px-3 text-[13px] border border-line bg-white text-text-2 hover:border-line-strong hover:text-text`,
  smallDanger: `${base} h-8 px-3 text-[13px] border border-transparent text-danger hover:border-danger/30 hover:bg-danger-soft`,
  smallDangerSolid: `${base} h-8 px-3 text-[13px] bg-danger text-white hover:bg-danger-hover`,
};

export const input =
  "h-9 rounded-md border border-line bg-white px-3 text-sm text-text placeholder:text-text-3 hover:border-line-strong focus:border-you focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-you/30";

// Grows with its text (field-sizing) up to a cap, then scrolls.
export const textArea =
  "field-sizing-content min-h-8 max-h-40 w-full resize-none rounded-md border border-line bg-white px-2.5 py-[5px] text-[13px] leading-5 text-text placeholder:text-text-3 hover:border-line-strong focus:border-you focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-you/30";

export const select = `${input} pr-8`;

export const fieldLabel = "flex flex-col gap-1.5 text-[13px] font-medium text-text-2";

export const panel = "rounded-lg border border-line bg-white";

export const errorText = "text-sm font-medium text-danger";
