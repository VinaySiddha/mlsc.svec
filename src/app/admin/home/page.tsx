import Link from "next/link";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, Image as ImageIcon, Images, Layers, Sparkles, Users } from "lucide-react";

import { HeroManager } from "@/components/admin/home/hero-manager";
import { AmbassadorManager } from "@/components/admin/home/ambassador-manager";
import { GalleryManager } from "@/components/admin/home/gallery-manager";
import { ChapterManager } from "@/components/admin/home/chapter-manager";

export default function HomeManagementPage() {
    return (
        <div className="space-y-6">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-[#4285F4]/25 bg-[#4285F4]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#669DF6] mb-2">
                        <Sparkles className="h-3 w-3" />
                        Landing Page CMS
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                        Home Page Management
                    </h1>
                    <p className="text-xs sm:text-sm text-white/45 mt-1">
                        Curate hero banners, ambassadors, gallery highlights, and chapter cards live.
                    </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                    <Badge
                        variant="outline"
                        className="hidden sm:inline-flex gap-1.5 px-3 py-1.5 bg-[#0B0B0D] border-white/[0.08] rounded-full text-xs font-medium text-white/60"
                    >
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        Auto-revalidates on save
                    </Badge>
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-9 rounded-xl border-white/[0.1] bg-[#0B0B0D] text-white/85 hover:bg-white/[0.06] hover:text-white"
                    >
                        <Link href="/" target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                            View Live Site
                        </Link>
                    </Button>
                </div>
            </div>

            {/* Section Tabs */}
            <Tabs defaultValue="hero" className="w-full space-y-5">
                <div className="overflow-x-auto pb-1 -mx-1 px-1">
                    <TabsList className="inline-flex h-auto w-full sm:w-auto min-w-max items-center gap-1 rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-1.5">
                        <TabsTrigger
                            value="hero"
                            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white/55 transition-all data-[state=active]:bg-[#4285F4]/15 data-[state=active]:text-[#8AB4F8] data-[state=active]:shadow-[inset_0_0_0_1px_rgba(66,133,244,0.3)] hover:text-white/85"
                        >
                            <ImageIcon className="h-3.5 w-3.5" />
                            Hero Section
                        </TabsTrigger>
                        <TabsTrigger
                            value="ambassadors"
                            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white/55 transition-all data-[state=active]:bg-[#4285F4]/15 data-[state=active]:text-[#8AB4F8] data-[state=active]:shadow-[inset_0_0_0_1px_rgba(66,133,244,0.3)] hover:text-white/85"
                        >
                            <Users className="h-3.5 w-3.5" />
                            Ambassadors
                        </TabsTrigger>
                        <TabsTrigger
                            value="gallery"
                            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white/55 transition-all data-[state=active]:bg-[#4285F4]/15 data-[state=active]:text-[#8AB4F8] data-[state=active]:shadow-[inset_0_0_0_1px_rgba(66,133,244,0.3)] hover:text-white/85"
                        >
                            <Images className="h-3.5 w-3.5" />
                            Gallery
                        </TabsTrigger>
                        <TabsTrigger
                            value="chapters"
                            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white/55 transition-all data-[state=active]:bg-[#4285F4]/15 data-[state=active]:text-[#8AB4F8] data-[state=active]:shadow-[inset_0_0_0_1px_rgba(66,133,244,0.3)] hover:text-white/85"
                        >
                            <Layers className="h-3.5 w-3.5" />
                            Chapters
                        </TabsTrigger>
                    </TabsList>
                </div>

                <TabsContent value="hero" className="mt-0 focus-visible:outline-none">
                    <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] overflow-hidden">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-4 sm:px-6">
                            <div className="flex items-center gap-3">
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#4285F4]/25 bg-[#4285F4]/10 text-[#669DF6]">
                                    <ImageIcon className="h-4 w-4" />
                                </div>
                                <div>
                                    <h2 className="text-sm font-semibold text-white">Hero Carousel</h2>
                                    <p className="text-xs text-white/45">
                                        Manage the sliding widescreen banners displayed at the top of the home page.
                                    </p>
                                </div>
                            </div>
                            <span className="text-[11px] text-white/40 font-medium">Recommended: 16:9 ratio</span>
                        </div>
                        <div className="p-5 sm:p-6">
                            <HeroManager />
                        </div>
                    </section>
                </TabsContent>

                <TabsContent value="ambassadors" className="mt-0 focus-visible:outline-none">
                    <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] overflow-hidden">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-4 sm:px-6">
                            <div className="flex items-center gap-3">
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#4285F4]/25 bg-[#4285F4]/10 text-[#669DF6]">
                                    <Users className="h-4 w-4" />
                                </div>
                                <div>
                                    <h2 className="text-sm font-semibold text-white">Ambassadors</h2>
                                    <p className="text-xs text-white/45">
                                        Feature student ambassadors and leads showcased on the home page.
                                    </p>
                                </div>
                            </div>
                            <span className="text-[11px] text-white/40 font-medium">Recommended: 1:1 portrait</span>
                        </div>
                        <div className="p-5 sm:p-6">
                            <AmbassadorManager />
                        </div>
                    </section>
                </TabsContent>

                <TabsContent value="gallery" className="mt-0 focus-visible:outline-none">
                    <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] overflow-hidden">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-4 sm:px-6">
                            <div className="flex items-center gap-3">
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#4285F4]/25 bg-[#4285F4]/10 text-[#669DF6]">
                                    <Images className="h-4 w-4" />
                                </div>
                                <div>
                                    <h2 className="text-sm font-semibold text-white">Gallery</h2>
                                    <p className="text-xs text-white/45">
                                        Organize community Moments and Milestone photography across the site.
                                    </p>
                                </div>
                            </div>
                            <span className="text-[11px] text-white/40 font-medium">Categories: Moments & Milestones</span>
                        </div>
                        <div className="p-5 sm:p-6">
                            <GalleryManager />
                        </div>
                    </section>
                </TabsContent>

                <TabsContent value="chapters" className="mt-0 focus-visible:outline-none">
                    <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] overflow-hidden">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-4 sm:px-6">
                            <div className="flex items-center gap-3">
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#4285F4]/25 bg-[#4285F4]/10 text-[#669DF6]">
                                    <Layers className="h-4 w-4" />
                                </div>
                                <div>
                                    <h2 className="text-sm font-semibold text-white">Chapters</h2>
                                    <p className="text-xs text-white/45">
                                        Build chapter sections and attach structured highlight cards.
                                    </p>
                                </div>
                            </div>
                            <span className="text-[11px] text-white/40 font-medium">Nested card builder</span>
                        </div>
                        <div className="p-5 sm:p-6">
                            <ChapterManager />
                        </div>
                    </section>
                </TabsContent>
            </Tabs>
        </div>
    );
}
