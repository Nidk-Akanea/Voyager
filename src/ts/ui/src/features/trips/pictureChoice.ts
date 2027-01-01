import { Backdrop } from '@voyager/grpc-client';

/** A picture of the group; the server then decides on the image of the collection that replaces it, if it is removed. */
export function pictureChoice(pictureId: string): { readonly backdrop: Backdrop; readonly pictureId: string } {
  return { backdrop: Backdrop.UNSPECIFIED, pictureId };
}
