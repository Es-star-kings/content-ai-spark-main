import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/landing/Navbar";
import { Hero } from "@/components/landing/Hero";
import { Features } from "@/components/landing/Features";
import { Templates } from "@/components/landing/Templates";
import { Testimonials } from "@/components/landing/Testimonials";
import { Pricing } from "@/components/landing/Pricing";
import { FAQ } from "@/components/landing/FAQ";
import { Footer } from "@/components/landing/Footer";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ContentNaija AI — Nigerian Marketing Workspace" },
      { name: "description", content: "Create Nigerian marketing content, WhatsApp campaigns, ads, video plans and growth strategies with ContentNaija AI." },
      { property: "og:title", content: "ContentNaija AI — Nigerian Marketing Workspace" },
      { property: "og:description", content: "Create, market and grow with AI built for Nigerian businesses." },
    ],
  }),
  component: Index,
});

function Index() {
  return <div className="theme-surface min-h-screen bg-background"><Navbar /><main><Hero /><Features /><Templates /><Testimonials /><Pricing /><FAQ /></main><Footer /></div>;
}
