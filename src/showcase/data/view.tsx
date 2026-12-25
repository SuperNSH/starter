import type { JSX } from "nsh";
import { ListDetail } from "../../ui/Columns";
import { FeedPage } from "./feed";
import { DataItemPage } from "./item";
import { useFeed } from "./queries";
import { openedPost, openPost } from "./state";

export function DataPage(): JSX.Element {
  const feed = useFeed();
  const shown = () => openedPost() ?? feed.data?.pages[0]?.posts[0]?.id ?? null;
  return (
    <ListDetail
      testID="data-split"
      list={(wide) => (
        <FeedPage
          feed={feed}
          selected={() => (wide() ? shown() : null)}
          open={(id) => (wide() ? openedPost.set(id) : openPost(id))}
        />
      )}
      detail={() => (
        <Each of={shown() === null ? [] : [shown()!]} key={(id) => id}>
          {(id) => <DataItemPage id={id()} />}
        </Each>
      )}
    />
  );
}
