/**
 * The grid every row of the idea sheet uses, the header row included: on a
 * phone three columns (number, the idea as a stack, the likes), from `sm` up
 * one column per field like a sheet. Shared by the server-rendered rows and
 * the client-side ones you type into.
 */
export const IDEA_ROW =
  "grid grid-cols-[28px_minmax(0,1fr)_auto] gap-x-3 px-3 py-2.5 sm:grid-cols-[28px_120px_minmax(0,1.1fr)_minmax(0,2.4fr)_minmax(0,1.3fr)_96px] lg:gap-x-6 sm:items-start sm:gap-x-4 sm:px-4";

/**
 * Inside the idea's cell: the three lines (lib/idea-pitch.ts), each a small
 * label and what was written beside it, in the rows you read and the ones
 * you type into alike.
 */
export const PITCH_GRID = "grid min-w-0 grid-cols-[40px_minmax(0,1fr)] items-start gap-x-2";
export const PITCH_LABEL = "font-mono text-[10px] uppercase leading-none tracking-[0.12em] text-ink-2";
