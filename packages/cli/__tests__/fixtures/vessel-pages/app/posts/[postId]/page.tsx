import type { ActionContext, LoadContext, PageProps } from "vessel-react";

export function generateStaticParams() {
  return [{ postId: "hello" }];
}

export async function load({ params }: LoadContext<"postId">) {
  return { postId: params.postId };
}

export function action({ headers }: ActionContext<"postId">) {
  headers.set("location", "/");
}

export default function PostPage({ data }: PageProps<typeof load>) {
  return <h1>{data.postId}</h1>;
}
