import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/admin/blog/new")({
  component: NewBlogPostPage,
});

function NewBlogPostPage() {
  return (
    <div className="p-6 lg:p-8">
      <h1 className="text-2xl font-bold">New blog post</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Blog editor coming next.
      </p>
    </div>
  );
}
