import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/admin/blog/$postId")({
  component: EditBlogPostPage,
});

function EditBlogPostPage() {
  const { postId } = Route.useParams();

  return (
    <div className="p-6 lg:p-8">
      <h1 className="text-2xl font-bold">Edit blog post</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Editing post: {postId}
      </p>
    </div>
  );
}
