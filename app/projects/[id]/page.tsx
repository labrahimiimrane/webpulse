import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { ArrowLeft, Globe, SearchX } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { AddSiteForm } from "@/components/projects/AddSiteForm";
import { SiteCard } from "@/components/projects/SiteCard";
import { Card } from "@/components/ui/card";
import type { Strategy } from "@/lib/website-url";
import { listMonitors } from "@/lib/workspace/monitors";
import { latestBySite, PROJECT_MESSAGES, PROJECT_SITE_LIMIT, type SiteView } from "@/lib/workspace/project-view";
import { getProject, type ProjectDetail } from "@/lib/workspace/projects";
import { listAnalyses } from "@/lib/workspace/saved-analyses";

// The project name stays out of the title, so it never ends up in browser history titles
// shared by mistake; the page is noindex like the rest of the workspace.
export const metadata: Metadata = { title: "Project", robots: { index: false, follow: false } };

function BackToProjects() {
  return (
    <Link href="/projects" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline">
      <ArrowLeft className="size-4" aria-hidden="true" />
      All projects
    </Link>
  );
}

type Loaded = { project: ProjectDetail; sites: SiteView[]; monitored: Map<string, Strategy[]> };

async function load(userId: string, id: string): Promise<Loaded | null | "error"> {
  try {
    const project = await getProject(userId, id);
    if (!project) return null;
    const [entries, monitors] = await Promise.all([listAnalyses(userId), listMonitors(userId)]);
    const monitored = new Map<string, Strategy[]>();
    for (const m of monitors) monitored.set(m.url, [...(monitored.get(m.url) ?? []), m.strategy]);
    return { project, sites: latestBySite(entries, project.sites), monitored };
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "unknown";
    console.error(`Project failed to load (code: ${code}).`);
    return "error";
  }
}

async function ProjectDetails({ params }: { params: Promise<{ id: string }> }) {
  const { userId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn();
  const { id } = await params;
  const loaded = await load(userId, id);

  if (loaded === "error") {
    return (
      <p role="alert" className="text-sm text-poor">
        This project couldn&apos;t be loaded. Try again in a moment.
      </p>
    );
  }
  if (loaded === null) {
    // A made-up, malformed or someone else's id all look the same.
    return (
      <div className="grid gap-4">
        <Card className="flex-row items-start gap-3 border border-dashed border-border bg-na-soft p-5 ring-0">
          <SearchX className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium">{PROJECT_MESSAGES.missing}</p>
        </Card>
        <BackToProjects />
      </div>
    );
  }

  const { project, sites, monitored } = loaded;
  return (
    <>
      <div className="mb-5">
        <BackToProjects />
      </div>
      <h1 className="text-2xl font-semibold tracking-tight break-words">{project.name}</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        {sites.length} of {PROJECT_SITE_LIMIT} websites. Scores are the latest saved runs from your history.
      </p>

      {sites.length === 0 ? (
        <Card className="mb-6 flex-row items-start gap-3 border border-dashed border-border bg-na-soft p-5 ring-0">
          <Globe className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium">No websites in this project yet</p>
        </Card>
      ) : (
        <ul className="mb-6 grid gap-3">
          {sites.map((view) => (
            <SiteCard key={view.url} projectId={project.id} view={view} monitored={monitored.get(view.url) ?? []} />
          ))}
        </ul>
      )}

      <Card className="p-5">
        <AddSiteForm projectId={project.id} />
      </Card>
    </>
  );
}

export default function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Container className="max-w-3xl py-8 sm:py-12">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading project</p>}>
        <ProjectDetails params={params} />
      </Suspense>
    </Container>
  );
}
