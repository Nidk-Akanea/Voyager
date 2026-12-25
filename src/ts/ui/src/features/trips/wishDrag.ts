// A wish dragged from a column of the board to another, by its identifier only. The type is Voyager's own: a column
// ignores anything else dragged over it, such as a file or a link, and other programs find no text of the wish.
const WISH_TYPE = 'application/x-voyager-wish';

export function startWishDrag(data: DataTransfer, wishId: string): void {
  // The browser may have put there the text selected on the page, which another program would read.
  data.clearData();
  data.setData(WISH_TYPE, wishId);
  data.effectAllowed = 'move';
}

/** Whether a wish is being dragged. Which one is known only once it is dropped: the browser hides it until then. */
export function isWishDrag(data: DataTransfer): boolean {
  return data.types.includes(WISH_TYPE);
}

export function droppedWishId(data: DataTransfer): string {
  return data.getData(WISH_TYPE);
}
