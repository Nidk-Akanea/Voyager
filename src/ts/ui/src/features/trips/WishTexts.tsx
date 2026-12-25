// The texts of some wishes, for a warning that names them.
import type { Wish } from '@voyager/grpc-client';

export function WishTexts({ wishes }: { readonly wishes: readonly Wish[] }) {
  return (
    <ul>
      {wishes.map((wish) => (
        <li key={wish.wishId}>{wish.text}</li>
      ))}
    </ul>
  );
}
